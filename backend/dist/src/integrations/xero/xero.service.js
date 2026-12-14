"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var XeroService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.XeroService = exports.XeroIntegrationException = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const crypto = __importStar(require("crypto"));
class XeroIntegrationException extends common_1.BadRequestException {
    details;
    constructor(message, details) {
        super({ message, details, code: 'XERO_INTEGRATION_ERROR' });
        this.details = details;
        this.name = 'XeroIntegrationException';
    }
}
exports.XeroIntegrationException = XeroIntegrationException;
let XeroService = XeroService_1 = class XeroService {
    dataSource;
    logger = new common_1.Logger(XeroService_1.name);
    clientId;
    clientSecret;
    redirectUri;
    scopes;
    environment;
    httpClient = fetch;
    refreshLocks = new Map();
    constructor(dataSource) {
        this.dataSource = dataSource;
        this.clientId = process.env.XERO_CLIENT_ID || '';
        this.clientSecret = process.env.XERO_CLIENT_SECRET || '';
        this.redirectUri =
            process.env.XERO_REDIRECT_URI || 'https://testing.jhoanes.com/api/integrations/xero/callback';
        this.scopes =
            process.env.XERO_SCOPES ||
                'offline_access openid profile email accounting.transactions accounting.contacts accounting.settings';
        this.environment =
            process.env.XERO_ENVIRONMENT || 'demo';
    }
    async onModuleInit() {
        if (process.env.ENABLE_XERO_INTEGRATION === 'true') {
            await this.initDatabaseSchema();
        }
    }
    async initDatabaseSchema() {
        try {
            await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS xero_tokens (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          environment TEXT NOT NULL UNIQUE,
          tenant_id TEXT NOT NULL,
          tenant_name TEXT,
          access_token TEXT NOT NULL,
          refresh_token TEXT NOT NULL,
          id_token TEXT,
          expires_at TEXT NOT NULL,
          scopes TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `);
            await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS xero_sync_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity_type TEXT NOT NULL,
          local_id TEXT NOT NULL,
          xero_id TEXT,
          status TEXT NOT NULL,
          error_message TEXT,
          synced_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `);
            this.logger.log('Xero physical tables verified in SQLite.');
        }
        catch (err) {
            this.logger.warn(`Could not verify Xero tables: ${err.message}`);
        }
    }
    setHttpClient(client) {
        this.httpClient = client;
    }
    setCredentials(options) {
        if (options.clientId !== undefined)
            this.clientId = options.clientId;
        if (options.clientSecret !== undefined)
            this.clientSecret = options.clientSecret;
        if (options.redirectUri !== undefined)
            this.redirectUri = options.redirectUri;
        if (options.scopes !== undefined)
            this.scopes = options.scopes;
        if (options.environment !== undefined)
            this.environment = options.environment;
    }
    getStateSecret() {
        return process.env.JWT_SECRET || 'pj-air-xero-testing-state-secret';
    }
    createSignedState(env = 'demo') {
        const payload = `${env}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`;
        const sig = crypto.createHmac('sha256', this.getStateSecret()).update(payload).digest('hex');
        return Buffer.from(`${payload}:${sig}`).toString('base64url');
    }
    verifySignedState(state) {
        if (!state || !state.trim()) {
            throw new common_1.ForbiddenException('Missing OAuth2 state parameter');
        }
        let decoded;
        try {
            decoded = Buffer.from(state, 'base64url').toString('utf8');
        }
        catch {
            throw new common_1.ForbiddenException('Malformed OAuth2 state parameter');
        }
        const parts = decoded.split(':');
        if (parts.length !== 4) {
            throw new common_1.ForbiddenException('Invalid OAuth2 state structure');
        }
        const [envRaw, tsRaw, nonce, sig] = parts;
        const payload = `${envRaw}:${tsRaw}:${nonce}`;
        const expectedSig = crypto.createHmac('sha256', this.getStateSecret()).update(payload).digest('hex');
        const sigBuf = Buffer.from(sig, 'utf8');
        const expectedBuf = Buffer.from(expectedSig, 'utf8');
        if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
            throw new common_1.ForbiddenException('Invalid OAuth2 state signature');
        }
        const ts = Number(tsRaw);
        if (!Number.isFinite(ts) || Date.now() - ts > 5 * 60 * 1000) {
            throw new common_1.ForbiddenException('Expired OAuth2 state parameter');
        }
        const env = envRaw === 'production' ? 'production' : 'demo';
        return { env };
    }
    getAuthorizationUrl(environment, customRedirectUri, state) {
        const env = environment || this.environment || 'demo';
        const clientId = this.clientId || process.env.XERO_CLIENT_ID;
        const redirectUri = customRedirectUri || this.redirectUri || process.env.XERO_REDIRECT_URI;
        if (!clientId) {
            throw new common_1.BadRequestException('XERO_CLIENT_ID is not configured');
        }
        if (!redirectUri) {
            throw new common_1.BadRequestException('XERO_REDIRECT_URI is not configured');
        }
        const stateParam = state || this.createSignedState(env);
        const params = new URLSearchParams({
            response_type: 'code',
            client_id: clientId,
            redirect_uri: redirectUri,
            scope: this.scopes,
            state: stateParam,
        });
        return `https://login.xero.com/identity/connect/authorize?${params.toString()}`;
    }
    async exchangeCodeForTokens(code, environment, customRedirectUri) {
        if (!code || !code.trim()) {
            throw new XeroIntegrationException('Authorization code is required');
        }
        const env = environment || this.environment || 'demo';
        const clientId = this.clientId || process.env.XERO_CLIENT_ID;
        const clientSecret = this.clientSecret || process.env.XERO_CLIENT_SECRET;
        const redirectUri = (customRedirectUri || this.redirectUri || process.env.XERO_REDIRECT_URI || '').trim();
        if (!clientId || !clientSecret) {
            throw new XeroIntegrationException('Xero client credentials (XERO_CLIENT_ID, XERO_CLIENT_SECRET) are missing');
        }
        if (!redirectUri) {
            throw new XeroIntegrationException('Xero redirect URI is not configured');
        }
        const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const body = new URLSearchParams({
            grant_type: 'authorization_code',
            code: code.trim(),
            redirect_uri: redirectUri,
        });
        let tokenData;
        try {
            const res = await this.httpClient('https://identity.xero.com/connect/token', {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: body.toString(),
            });
            const rawText = await res.text();
            if (!res.ok) {
                this.logger.error(`Xero token exchange failed: HTTP ${res.status} - ${rawText}`);
                throw new XeroIntegrationException(`Xero token exchange failed (HTTP ${res.status})`, {
                    status: res.status,
                    body: rawText,
                });
            }
            tokenData = JSON.parse(rawText);
        }
        catch (err) {
            if (err instanceof XeroIntegrationException)
                throw err;
            throw new XeroIntegrationException(`Network error during Xero token exchange: ${err.message}`);
        }
        if (!tokenData.access_token || !tokenData.refresh_token) {
            throw new XeroIntegrationException('Invalid token response from Xero: missing access_token or refresh_token');
        }
        let tenantId = 'default_tenant';
        let tenantName = 'Xero Organization';
        try {
            const connRes = await this.httpClient('https://api.xero.com/connections', {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${tokenData.access_token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (connRes.ok) {
                const connections = (await connRes.json());
                if (Array.isArray(connections) && connections.length > 0) {
                    tenantId = connections[0].tenantId || tenantId;
                    tenantName = connections[0].tenantName || tenantName;
                }
            }
        }
        catch (connErr) {
            this.logger.warn(`Failed to query Xero connections: ${connErr.message}`);
        }
        const expiresInSec = Number(tokenData.expires_in) || 1800;
        const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
        await this.persistTokenRecord({
            environment: env,
            tenant_id: tenantId,
            tenant_name: tenantName,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            id_token: tokenData.id_token || null,
            expires_at: expiresAt,
            scopes: tokenData.scope || this.scopes,
        });
        const saved = await this.getStoredTokens(env);
        if (!saved) {
            throw new XeroIntegrationException('Failed to persist Xero token record in database');
        }
        return saved;
    }
    async refreshAccessToken(environment) {
        const env = environment || this.environment || 'demo';
        const existingLock = this.refreshLocks.get(env);
        if (existingLock) {
            return existingLock;
        }
        const refreshPromise = this._executeRefreshAccessToken(env).finally(() => {
            this.refreshLocks.delete(env);
        });
        this.refreshLocks.set(env, refreshPromise);
        return refreshPromise;
    }
    async _executeRefreshAccessToken(env) {
        const existing = await this.getStoredTokens(env);
        if (!existing) {
            throw new XeroIntegrationException(`No Xero connection found for environment: ${env}`);
        }
        if (!existing.refresh_token) {
            throw new XeroIntegrationException('Stored Xero connection has no refresh_token');
        }
        const clientId = this.clientId || process.env.XERO_CLIENT_ID;
        const clientSecret = this.clientSecret || process.env.XERO_CLIENT_SECRET;
        if (!clientId || !clientSecret) {
            throw new XeroIntegrationException('Xero client credentials are missing for token refresh');
        }
        const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const body = new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: existing.refresh_token,
        });
        let tokenData;
        try {
            const res = await this.httpClient('https://identity.xero.com/connect/token', {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: body.toString(),
            });
            const rawText = await res.text();
            if (!res.ok) {
                if (rawText.includes('invalid_grant')) {
                    await this.disconnect(env);
                }
                throw new XeroIntegrationException(`Xero token refresh failed (HTTP ${res.status})`, {
                    status: res.status,
                    body: rawText,
                });
            }
            tokenData = JSON.parse(rawText);
        }
        catch (err) {
            if (err instanceof XeroIntegrationException)
                throw err;
            throw new XeroIntegrationException(`Network error during Xero token refresh: ${err.message}`);
        }
        const expiresInSec = Number(tokenData.expires_in) || 1800;
        const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
        await this.persistTokenRecord({
            environment: env,
            tenant_id: existing.tenant_id,
            tenant_name: existing.tenant_name,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token || existing.refresh_token,
            id_token: tokenData.id_token || existing.id_token || null,
            expires_at: expiresAt,
            scopes: tokenData.scope || existing.scopes,
        });
        const updated = await this.getStoredTokens(env);
        if (!updated) {
            throw new XeroIntegrationException('Failed to read refreshed token from database');
        }
        return updated;
    }
    async getValidTokenRecord(environment) {
        const env = environment || this.environment || 'demo';
        const existing = await this.getStoredTokens(env);
        if (!existing) {
            throw new XeroIntegrationException(`Xero is not connected for environment: ${env}`);
        }
        const expiresAtMs = new Date(existing.expires_at).getTime();
        if (Date.now() >= expiresAtMs - 60_000) {
            return this.refreshAccessToken(env);
        }
        return existing;
    }
    async getValidToken(environment) {
        const record = await this.getValidTokenRecord(environment);
        return record.access_token;
    }
    async getConnectionStatus(environment) {
        const env = environment || this.environment || 'demo';
        const existing = await this.getStoredTokens(env);
        if (!existing) {
            return {
                connected: false,
                environment: env,
                tenantId: null,
                tenantName: null,
                expiresAt: null,
                isExpired: true,
            };
        }
        const isExpired = Date.now() >= new Date(existing.expires_at).getTime();
        return {
            connected: true,
            environment: env,
            tenantId: existing.tenant_id,
            tenantName: existing.tenant_name,
            expiresAt: existing.expires_at,
            isExpired,
        };
    }
    async disconnect(environment) {
        const env = environment || this.environment || 'demo';
        await this.dataSource.query(`DELETE FROM xero_tokens WHERE environment = ?`, [env]);
    }
    async getStoredTokens(environment) {
        const env = environment || this.environment || 'demo';
        const rows = await this.dataSource.query(`SELECT * FROM xero_tokens WHERE environment = ? LIMIT 1`, [env]);
        if (!Array.isArray(rows) || rows.length === 0)
            return null;
        return rows[0];
    }
    async persistTokenRecord(record) {
        const existing = await this.getStoredTokens(record.environment);
        if (existing) {
            await this.dataSource.query(`UPDATE xero_tokens
         SET tenant_id = ?, tenant_name = ?, access_token = ?, refresh_token = ?, id_token = ?, expires_at = ?, scopes = ?, updated_at = datetime('now')
         WHERE environment = ?`, [
                record.tenant_id,
                record.tenant_name,
                record.access_token,
                record.refresh_token,
                record.id_token || null,
                record.expires_at,
                record.scopes,
                record.environment,
            ]);
        }
        else {
            await this.dataSource.query(`INSERT INTO xero_tokens (environment, tenant_id, tenant_name, access_token, refresh_token, id_token, expires_at, scopes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
                record.environment,
                record.tenant_id,
                record.tenant_name,
                record.access_token,
                record.refresh_token,
                record.id_token || null,
                record.expires_at,
                record.scopes,
            ]);
        }
    }
    async getAccounts(environment) {
        const tokenRecord = await this.getValidTokenRecord(environment);
        const res = await this.xeroApiFetch('https://api.xero.com/api.xro/2.0/Accounts?where=Status=="ACTIVE"', {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokenRecord.access_token}`,
                'xero-tenant-id': tokenRecord.tenant_id,
                Accept: 'application/json',
            },
        });
        const data = (await res.json());
        const accounts = Array.isArray(data?.Accounts) ? data.Accounts : [];
        return accounts
            .filter((a) => a.Type === 'REVENUE' || a.Type === 'SALES' || a.Class === 'REVENUE')
            .map((a) => ({
            accountId: a.AccountID,
            code: String(a.Code || ''),
            name: String(a.Name || ''),
            type: String(a.Type || ''),
            taxType: String(a.TaxType || 'NONE'),
        }));
    }
    async syncData(options = {}) {
        const env = options.environment || this.environment || 'demo';
        const limit = Math.min(Math.max(1, Number(options.limit) || 20), 20);
        const accountCode = (options.accountCode || process.env.XERO_SALES_ACCOUNT_CODE || '200').trim();
        const taxType = (options.taxType || process.env.XERO_TAX_TYPE || 'NONE').trim();
        const tokenRecord = await this.getValidTokenRecord(env);
        const params = [];
        let dateFilter = '';
        if (options.startDate) {
            dateFilter += ` AND date(o.created_at) >= date(?)`;
            params.push(options.startDate);
        }
        if (options.endDate) {
            dateFilter += ` AND date(o.created_at) <= date(?)`;
            params.push(options.endDate);
        }
        params.push(limit);
        const orders = await this.dataSource.query(`SELECT o.id, o.invoice_number, o.user_id, o.total, o.status, o.payment_status,
              o.packaging_fee, o.packaging_discount, o.delivery_fee_charged,
              o.tax_amount, o.store_credit_applied, o.global_discount_amount, o.created_at,
              u.email AS user_email, u.legal_business_name, u.tax_id,
              p.business_name AS profile_business_name, p.full_name AS profile_full_name
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE o.status NOT IN ('pending', 'cancelled') ${dateFilter}
       ORDER BY o.created_at DESC
       LIMIT ?`, params);
        const summary = {
            processedOrders: orders.length,
            contactsSynced: 0,
            invoicesSynced: 0,
            failedCount: 0,
            results: [],
        };
        const contactCache = new Map();
        for (let i = 0; i < orders.length; i++) {
            const order = orders[i];
            const invoiceNumber = order.invoice_number || `JHO-${String(order.id).slice(0, 8).toUpperCase()}`;
            try {
                let contactId = contactCache.get(order.user_id);
                if (!contactId) {
                    contactId = await this.upsertContact(order, tokenRecord);
                    contactCache.set(order.user_id, contactId);
                    summary.contactsSynced += 1;
                    await this.logSync('contact', order.user_id, contactId, 'SUCCESS', null);
                }
                const xeroInvoiceId = await this.upsertInvoice(order, invoiceNumber, contactId, tokenRecord, accountCode, taxType);
                summary.invoicesSynced += 1;
                await this.logSync('invoice', order.id, xeroInvoiceId, 'SUCCESS', null);
                summary.results.push({
                    orderId: order.id,
                    invoiceNumber,
                    status: 'SUCCESS',
                    xeroInvoiceId,
                });
            }
            catch (err) {
                summary.failedCount += 1;
                const msg = err?.message || 'Unknown Xero sync error';
                await this.logSync('invoice', order.id, null, 'FAILED', msg);
                summary.results.push({
                    orderId: order.id,
                    invoiceNumber,
                    status: 'FAILED',
                    error: msg,
                });
            }
            if (i < orders.length - 1) {
                await new Promise((r) => setTimeout(r, 250));
            }
        }
        return summary;
    }
    async upsertContact(order, tokenRecord) {
        const email = String(order.user_email || '').trim();
        if (!email) {
            throw new XeroIntegrationException(`User ${order.user_id} has no email for Xero Contact`);
        }
        const escapedEmail = email.replace(/"/g, '\\"');
        const searchUrl = `https://api.xero.com/api.xro/2.0/Contacts?where=${encodeURIComponent(`EmailAddress=="${escapedEmail}"`)}`;
        const searchRes = await this.xeroApiFetch(searchUrl, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokenRecord.access_token}`,
                'xero-tenant-id': tokenRecord.tenant_id,
                Accept: 'application/json',
            },
        });
        const searchData = (await searchRes.json());
        const existing = Array.isArray(searchData?.Contacts) ? searchData.Contacts[0] : null;
        const contactName = order.legal_business_name ||
            order.profile_business_name ||
            order.profile_full_name ||
            email;
        const payload = {
            Contacts: [
                {
                    ...(existing?.ContactID ? { ContactID: existing.ContactID } : {}),
                    Name: String(contactName).slice(0, 255),
                    EmailAddress: email,
                    AccountNumber: String(order.user_id).slice(0, 50),
                    ...(order.tax_id ? { TaxNumber: String(order.tax_id).slice(0, 50) } : {}),
                },
            ],
        };
        const upsertRes = await this.xeroApiFetch('https://api.xero.com/api.xro/2.0/Contacts', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${tokenRecord.access_token}`,
                'xero-tenant-id': tokenRecord.tenant_id,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify(payload),
        });
        const upsertData = (await upsertRes.json());
        const savedContact = upsertData?.Contacts?.[0];
        if (!savedContact?.ContactID) {
            throw new XeroIntegrationException('Xero did not return ContactID');
        }
        return savedContact.ContactID;
    }
    async upsertInvoice(order, invoiceNumber, contactId, tokenRecord, accountCode, taxType) {
        const items = await this.dataSource.query(`SELECT oi.quantity, oi.price, oi.product_id, p.name AS product_name
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?`, [order.id]);
        const lineItems = items.map((item) => ({
            Description: String(item.product_name || `Product ${item.product_id}`),
            Quantity: Number(item.quantity) || 1,
            UnitAmount: Number(item.price) || 0,
            AccountCode: accountCode,
            TaxType: taxType,
        }));
        const addAdjustmentLine = (desc, amount) => {
            if (Math.abs(amount) > 0.001) {
                lineItems.push({
                    Description: desc,
                    Quantity: 1,
                    UnitAmount: Number(amount.toFixed(2)),
                    AccountCode: accountCode,
                    TaxType: 'NONE',
                });
            }
        };
        addAdjustmentLine('Delivery Fee', Number(order.delivery_fee_charged || 0));
        addAdjustmentLine('Packaging Fee', Number(order.packaging_fee || 0));
        addAdjustmentLine('Packaging Discount', -Math.abs(Number(order.packaging_discount || 0)));
        addAdjustmentLine('Global Discount', -Math.abs(Number(order.global_discount_amount || 0)));
        addAdjustmentLine('Store Credit Applied', -Math.abs(Number(order.store_credit_applied || 0)));
        addAdjustmentLine('Sales Tax', Number(order.tax_amount || 0));
        if (lineItems.length === 0) {
            lineItems.push({
                Description: `Order ${invoiceNumber}`,
                Quantity: 1,
                UnitAmount: Number(order.total || 0),
                AccountCode: accountCode,
                TaxType: 'NONE',
            });
        }
        const searchUrl = `https://api.xero.com/api.xro/2.0/Invoices?where=${encodeURIComponent(`InvoiceNumber=="${invoiceNumber.replace(/"/g, '\\"')}"`)}`;
        const searchRes = await this.xeroApiFetch(searchUrl, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokenRecord.access_token}`,
                'xero-tenant-id': tokenRecord.tenant_id,
                Accept: 'application/json',
            },
        });
        const searchData = (await searchRes.json());
        const existing = Array.isArray(searchData?.Invoices) ? searchData.Invoices[0] : null;
        const invoiceDate = order.created_at
            ? new Date(order.created_at).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);
        const payload = {
            Invoices: [
                {
                    ...(existing?.InvoiceID ? { InvoiceID: existing.InvoiceID } : {}),
                    Type: 'ACCREC',
                    Contact: { ContactID: contactId },
                    InvoiceNumber: invoiceNumber,
                    Date: invoiceDate,
                    LineAmountTypes: 'Exclusive',
                    Status: existing?.Status || 'AUTHORISED',
                    LineItems: lineItems,
                },
            ],
        };
        const upsertRes = await this.xeroApiFetch('https://api.xero.com/api.xro/2.0/Invoices', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${tokenRecord.access_token}`,
                'xero-tenant-id': tokenRecord.tenant_id,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify(payload),
        });
        const upsertData = (await upsertRes.json());
        const savedInvoice = upsertData?.Invoices?.[0];
        if (!savedInvoice?.InvoiceID) {
            throw new XeroIntegrationException('Xero did not return InvoiceID');
        }
        return savedInvoice.InvoiceID;
    }
    async xeroApiFetch(url, init) {
        const res = await this.httpClient(url, init);
        if (!res.ok) {
            const body = await res.text();
            throw new XeroIntegrationException(`Xero API error (HTTP ${res.status})`, {
                status: res.status,
                body,
            });
        }
        return res;
    }
    async logSync(entityType, localId, xeroId, status, errorMessage) {
        await this.dataSource.query(`INSERT INTO xero_sync_logs (entity_type, local_id, xero_id, status, error_message)
       VALUES (?, ?, ?, ?, ?)`, [entityType, localId, xeroId, status, errorMessage]);
    }
    async getSyncLogs(limit = 50) {
        const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 100);
        const rows = await this.dataSource.query(`SELECT id, entity_type, local_id, xero_id, status, error_message, synced_at
       FROM xero_sync_logs
       ORDER BY id DESC
       LIMIT ?`, [safeLimit]);
        return Array.isArray(rows) ? rows : [];
    }
};
exports.XeroService = XeroService;
exports.XeroService = XeroService = XeroService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], XeroService);
//# sourceMappingURL=xero.service.js.map