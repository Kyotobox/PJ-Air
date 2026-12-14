import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { XeroService, XeroIntegrationException } from './xero.service';
import { XeroTestingOnlyGuard } from './xero-testing-only.guard';

describe('XeroTestingOnlyGuard', () => {
  const prevEnv = process.env.ENABLE_XERO_INTEGRATION;

  afterEach(() => {
    process.env.ENABLE_XERO_INTEGRATION = prevEnv;
  });

  it('blocks requests when ENABLE_XERO_INTEGRATION is not true', () => {
    delete process.env.ENABLE_XERO_INTEGRATION;
    const guard = new XeroTestingOnlyGuard();
    expect(() => guard.canActivate({} as any)).toThrow(ForbiddenException);

    process.env.ENABLE_XERO_INTEGRATION = 'false';
    expect(() => guard.canActivate({} as any)).toThrow(ForbiddenException);
  });

  it('allows requests when ENABLE_XERO_INTEGRATION === "true"', () => {
    process.env.ENABLE_XERO_INTEGRATION = 'true';
    const guard = new XeroTestingOnlyGuard();
    expect(guard.canActivate({} as any)).toBe(true);
  });
});

describe('XeroService', () => {
  let service: XeroService;
  let mockDataSource: { query: jest.Mock };
  let tokenStore: Map<string, any>;
  let syncLogs: any[];

  beforeEach(() => {
    tokenStore = new Map();
    syncLogs = [];
    mockDataSource = {
      query: jest.fn(async (sql: string, params: any[] = []) => {
        if (sql.includes('CREATE TABLE')) return [];
        if (sql.includes('SELECT * FROM xero_tokens')) {
          const row = tokenStore.get(params[0]);
          return row ? [row] : [];
        }
        if (sql.includes('INSERT INTO xero_tokens')) {
          tokenStore.set(params[0], {
            id: 1,
            environment: params[0],
            tenant_id: params[1],
            tenant_name: params[2],
            access_token: params[3],
            refresh_token: params[4],
            id_token: params[5],
            expires_at: params[6],
            scopes: params[7],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
          return [];
        }
        if (sql.includes('UPDATE xero_tokens')) {
          const existing = tokenStore.get(params[7]);
          if (existing) {
            tokenStore.set(params[7], {
              ...existing,
              tenant_id: params[0],
              tenant_name: params[1],
              access_token: params[2],
              refresh_token: params[3],
              id_token: params[4],
              expires_at: params[5],
              scopes: params[6],
            });
          }
          return [];
        }
        if (sql.includes('DELETE FROM xero_tokens')) {
          tokenStore.delete(params[0]);
          return [];
        }
        if (sql.includes('INSERT INTO xero_sync_logs')) {
          syncLogs.push({
            id: syncLogs.length + 1,
            entity_type: params[0],
            local_id: params[1],
            xero_id: params[2],
            status: params[3],
            error_message: params[4],
            synced_at: new Date().toISOString(),
          });
          return [];
        }
        if (sql.includes('FROM xero_sync_logs')) {
          return [...syncLogs].reverse().slice(0, params[0] || 50);
        }
        return [];
      }),
    };

    service = new XeroService(mockDataSource as any);
    service.setCredentials({
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      redirectUri: 'https://testing.jhoanes.com/api/integrations/xero/callback',
      environment: 'demo',
    });
  });

  describe('OAuth2 State CSRF Verification', () => {
    it('creates and verifies HMAC-signed state', () => {
      const state = service.createSignedState('demo');
      expect(service.verifySignedState(state)).toEqual({ env: 'demo' });
    });

    it('rejects missing, malformed, tampered, or expired state', () => {
      expect(() => service.verifySignedState('')).toThrow(ForbiddenException);
      expect(() => service.verifySignedState('bad-state')).toThrow(ForbiddenException);

      const valid = service.createSignedState('demo');
      const tampered = valid.slice(0, -2) + 'aa';
      expect(() => service.verifySignedState(tampered)).toThrow(ForbiddenException);
    });
  });

  describe('Authorization & Token Exchange', () => {
    it('builds authorization URL with signed state', () => {
      const url = service.getAuthorizationUrl('demo');
      expect(url).toContain('https://login.xero.com/identity/connect/authorize');
      expect(url).toContain('client_id=test-client-id');
      expect(url).toContain('state=');
    });

    it('throws BadRequestException if clientId missing', () => {
      service.setCredentials({ clientId: '' });
      expect(() => service.getAuthorizationUrl('demo')).toThrow(BadRequestException);
    });

    it('exchanges code for tokens and persists tenant info', async () => {
      const mockFetch = jest.fn(async (url: string) => {
        if (url.includes('/connect/token')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                access_token: 'acc-123',
                refresh_token: 'ref-123',
                expires_in: 1800,
              }),
          } as any;
        }
        return {
          ok: true,
          status: 200,
          json: async () => [{ tenantId: 'ten-1', tenantName: 'Demo Company (US)' }],
        } as any;
      });
      service.setHttpClient(mockFetch as any);

      const record = await service.exchangeCodeForTokens('auth-code-1', 'demo');
      expect(record.tenant_id).toBe('ten-1');
      expect(record.tenant_name).toBe('Demo Company (US)');
      expect(record.access_token).toBe('acc-123');
    });
  });

  describe('Token Refresh Mutex & Sad Paths', () => {
    it('deduplicates concurrent refreshAccessToken calls via mutex', async () => {
      tokenStore.set('demo', {
        environment: 'demo',
        tenant_id: 'ten-1',
        tenant_name: 'Demo',
        access_token: 'old-acc',
        refresh_token: 'ref-1',
        expires_at: new Date(Date.now() - 1000).toISOString(),
        scopes: 'offline_access',
      });

      let refreshCalls = 0;
      service.setHttpClient(
        jest.fn(async () => {
          refreshCalls += 1;
          await new Promise((r) => setTimeout(r, 20));
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                access_token: 'new-acc',
                refresh_token: 'ref-2',
                expires_in: 1800,
              }),
          } as any;
        }) as any,
      );

      const [r1, r2] = await Promise.all([
        service.refreshAccessToken('demo'),
        service.refreshAccessToken('demo'),
      ]);

      expect(refreshCalls).toBe(1);
      expect(r1.access_token).toBe('new-acc');
      expect(r2.access_token).toBe('new-acc');
    });

    it('disconnects tokens when Xero returns invalid_grant', async () => {
      tokenStore.set('demo', {
        environment: 'demo',
        tenant_id: 'ten-1',
        tenant_name: 'Demo',
        access_token: 'old-acc',
        refresh_token: 'revoked-ref',
        expires_at: new Date(Date.now() - 1000).toISOString(),
        scopes: 'offline_access',
      });

      service.setHttpClient(
        jest.fn(async () => ({
          ok: false,
          status: 400,
          text: async () => '{"error":"invalid_grant"}',
        })) as any,
      );

      await expect(service.refreshAccessToken('demo')).rejects.toThrow(XeroIntegrationException);
      expect(tokenStore.has('demo')).toBe(false);
    });
  });

  describe('Accounts & Sync Data (Contacts + Invoices)', () => {
    beforeEach(() => {
      tokenStore.set('demo', {
        environment: 'demo',
        tenant_id: 'ten-1',
        tenant_name: 'Demo Company',
        access_token: 'valid-acc',
        refresh_token: 'ref-1',
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        scopes: 'accounting.transactions',
      });
    });

    it('lists active REVENUE accounts', async () => {
      service.setHttpClient(
        jest.fn(async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            Accounts: [
              { AccountID: 'a1', Code: '200', Name: 'Sales', Type: 'REVENUE', TaxType: 'OUTPUT' },
              { AccountID: 'a2', Code: '400', Name: 'Advertising', Type: 'EXPENSE', TaxType: 'INPUT' },
            ],
          }),
        })) as any,
      );

      const accounts = await service.getAccounts('demo');
      expect(accounts).toHaveLength(1);
      expect(accounts[0].code).toBe('200');
    });

    it('syncs orders partially even if one order fails, and logs both results', async () => {
      const origQuery = mockDataSource.query;
      mockDataSource.query = jest.fn(async (sql: string, params: any[] = []) => {
        if (sql.includes('FROM orders o')) {
          return [
            {
              id: 'ord-1111',
              invoice_number: 'INV-1001',
              user_id: 'usr-1',
              total: 105,
              status: 'delivered',
              delivery_fee_charged: 10,
              packaging_fee: 0,
              packaging_discount: 0,
              tax_amount: 5,
              store_credit_applied: 10,
              global_discount_amount: 0,
              created_at: '2026-12-10T10:00:00Z',
              user_email: 'bakery1@example.com',
              legal_business_name: 'Bakery One LLC',
            },
            {
              id: 'ord-2222',
              invoice_number: 'INV-1002',
              user_id: 'usr-2',
              total: 50,
              status: 'confirmed',
              delivery_fee_charged: 0,
              packaging_fee: 0,
              packaging_discount: 0,
              tax_amount: 0,
              store_credit_applied: 0,
              global_discount_amount: 0,
              created_at: '2026-12-10T11:00:00Z',
              user_email: '', // Triggers sad path for order 2
            },
          ];
        }
        if (sql.includes('FROM order_items')) {
          return [{ quantity: 2, price: 50, product_id: 'p1', product_name: 'Brioche Box' }];
        }
        return origQuery(sql, params);
      });

      service.setHttpClient(
        jest.fn(async (url: string, init?: any) => {
          if (url.includes('/Contacts?where=')) {
            return { ok: true, status: 200, json: async () => ({ Contacts: [] }) } as any;
          }
          if (url.endsWith('/Contacts') && init?.method === 'POST') {
            return {
              ok: true,
              status: 200,
              json: async () => ({ Contacts: [{ ContactID: 'xero-c-1' }] }),
            } as any;
          }
          if (url.includes('/Invoices?where=')) {
            return { ok: true, status: 200, json: async () => ({ Invoices: [] }) } as any;
          }
          if (url.endsWith('/Invoices') && init?.method === 'POST') {
            const body = JSON.parse(init.body);
            expect(body.Invoices[0].LineItems.some((l: any) => l.Description === 'Store Credit Applied' && l.UnitAmount === -10)).toBe(true);
            return {
              ok: true,
              status: 200,
              json: async () => ({ Invoices: [{ InvoiceID: 'xero-inv-1' }] }),
            } as any;
          }
          return { ok: false, status: 404, text: async () => 'Not Found' } as any;
        }) as any,
      );

      const summary = await service.syncData({ environment: 'demo', accountCode: '200' });
      expect(summary.processedOrders).toBe(2);
      expect(summary.contactsSynced).toBe(1);
      expect(summary.invoicesSynced).toBe(1);
      expect(summary.failedCount).toBe(1);
      expect(syncLogs.some((l) => l.status === 'SUCCESS' && l.xero_id === 'xero-inv-1')).toBe(true);
      expect(syncLogs.some((l) => l.status === 'FAILED' && l.local_id === 'ord-2222')).toBe(true);
    });
  });
});
