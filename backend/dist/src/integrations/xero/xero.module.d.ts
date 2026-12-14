import { XeroService } from './xero.service';
export declare class XeroController {
    private readonly xeroService;
    constructor(xeroService: XeroService);
    authorize(env?: 'demo' | 'production', shouldRedirect?: string, res?: any): any;
    callback(code: string, state?: string, oauthError?: string, res?: any): Promise<any>;
    status(env?: 'demo' | 'production'): Promise<import("./xero.service").XeroConnectionStatus>;
    refresh(env?: 'demo' | 'production'): Promise<{
        success: boolean;
        message: string;
        data: {
            environment: "production" | "demo";
            tenantId: string;
            expiresAt: string;
        };
    }>;
    disconnect(env?: 'demo' | 'production'): Promise<{
        success: boolean;
        message: string;
    }>;
    accounts(env?: 'demo' | 'production'): Promise<{
        accounts: import("./xero.service").XeroAccountInfo[];
    }>;
    sync(body: {
        environment?: 'demo' | 'production';
        limit?: number;
        startDate?: string;
        endDate?: string;
        accountCode?: string;
        taxType?: string;
    }): Promise<import("./xero.service").XeroSyncSummary>;
    logs(limit?: string): Promise<{
        logs: import("./xero.service").XeroSyncLogRecord[];
    }>;
}
export declare class XeroModule {
}
