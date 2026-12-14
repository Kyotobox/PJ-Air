import { BadRequestException, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
export declare class XeroIntegrationException extends BadRequestException {
    readonly details?: any | undefined;
    constructor(message: string, details?: any | undefined);
}
export interface XeroTokenRecord {
    id: number;
    environment: 'demo' | 'production';
    tenant_id: string;
    tenant_name: string;
    access_token: string;
    refresh_token: string;
    id_token?: string;
    expires_at: string;
    scopes: string;
    created_at: string;
    updated_at: string;
}
export interface XeroConnectionStatus {
    connected: boolean;
    environment: 'demo' | 'production';
    tenantId: string | null;
    tenantName: string | null;
    expiresAt: string | null;
    isExpired: boolean;
}
export interface XeroConfigOptions {
    clientId?: string;
    clientSecret?: string;
    redirectUri?: string;
    scopes?: string;
    environment?: 'demo' | 'production';
}
export interface XeroAccountInfo {
    accountId: string;
    code: string;
    name: string;
    type: string;
    taxType: string;
}
export interface XeroSyncOptions {
    environment?: 'demo' | 'production';
    limit?: number;
    startDate?: string;
    endDate?: string;
    accountCode?: string;
    taxType?: string;
}
export interface XeroSyncLogRecord {
    id: number;
    entity_type: 'contact' | 'invoice';
    local_id: string;
    xero_id: string | null;
    status: 'SUCCESS' | 'FAILED';
    error_message: string | null;
    synced_at: string;
}
export interface XeroSyncSummary {
    processedOrders: number;
    contactsSynced: number;
    invoicesSynced: number;
    failedCount: number;
    results: Array<{
        orderId: string;
        invoiceNumber: string;
        status: 'SUCCESS' | 'FAILED';
        xeroInvoiceId?: string;
        error?: string;
    }>;
}
export declare class XeroService implements OnModuleInit {
    private readonly dataSource;
    private readonly logger;
    private clientId;
    private clientSecret;
    private redirectUri;
    private scopes;
    private environment;
    private httpClient;
    private readonly refreshLocks;
    constructor(dataSource: DataSource);
    onModuleInit(): Promise<void>;
    initDatabaseSchema(): Promise<void>;
    setHttpClient(client: typeof fetch): void;
    setCredentials(options: XeroConfigOptions): void;
    private getStateSecret;
    createSignedState(env?: 'demo' | 'production'): string;
    verifySignedState(state?: string): {
        env: 'demo' | 'production';
    };
    getAuthorizationUrl(environment?: 'demo' | 'production', customRedirectUri?: string, state?: string): string;
    exchangeCodeForTokens(code: string, environment?: 'demo' | 'production', customRedirectUri?: string): Promise<XeroTokenRecord>;
    refreshAccessToken(environment?: 'demo' | 'production'): Promise<XeroTokenRecord>;
    private _executeRefreshAccessToken;
    getValidTokenRecord(environment?: 'demo' | 'production'): Promise<XeroTokenRecord>;
    getValidToken(environment?: 'demo' | 'production'): Promise<string>;
    getConnectionStatus(environment?: 'demo' | 'production'): Promise<XeroConnectionStatus>;
    disconnect(environment?: 'demo' | 'production'): Promise<void>;
    getStoredTokens(environment?: 'demo' | 'production'): Promise<XeroTokenRecord | null>;
    persistTokenRecord(record: {
        environment: 'demo' | 'production';
        tenant_id: string;
        tenant_name: string;
        access_token: string;
        refresh_token: string;
        id_token?: string | null;
        expires_at: string;
        scopes: string;
    }): Promise<void>;
    getAccounts(environment?: 'demo' | 'production'): Promise<XeroAccountInfo[]>;
    syncData(options?: XeroSyncOptions): Promise<XeroSyncSummary>;
    private upsertContact;
    private upsertInvoice;
    private xeroApiFetch;
    logSync(entityType: 'contact' | 'invoice', localId: string, xeroId: string | null, status: 'SUCCESS' | 'FAILED', errorMessage: string | null): Promise<void>;
    getSyncLogs(limit?: number): Promise<XeroSyncLogRecord[]>;
}
