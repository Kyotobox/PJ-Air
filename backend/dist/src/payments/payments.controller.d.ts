import { PaymentsService } from './payments.service';
import { StripeService } from './stripe.service';
export declare class PaymentsController {
    private readonly paymentsService;
    private readonly stripeService;
    constructor(paymentsService: PaymentsService, stripeService: StripeService);
    private resolveAuthorizedUserId;
    createSetupIntentWholesale(body: {
        customerId?: string;
        userId?: string;
        ein?: string;
        terms_version?: string;
        metadata?: Record<string, any>;
    }, req: any): Promise<import("./stripe.service").SetupIntentResult>;
    createIntent(body: {
        amount: number;
        currency?: string;
        orderId?: string;
        userId?: string;
        customerEmail?: string;
        description?: string;
        customerId?: string;
        paymentMethodId?: string;
        saveCard?: boolean;
        paymentMethodType?: string;
    }, req: any): Promise<{
        clientSecret: string;
        paymentIntentId: string;
        amount: number;
        status?: string;
    }>;
    createSetupIntent(req: any): Promise<{
        clientSecret: string;
        customerId: string;
    }>;
    getPaymentMethods(req: any): Promise<any[]>;
    deletePaymentMethod(id: string, req: any): Promise<{
        success: boolean;
        id: string;
    }>;
    createCustomerPortal(req: any): Promise<{
        url: string;
    }>;
    createSettlementLink(body: {
        orderId?: string;
        clientId?: string;
        clientEmail?: string;
        paymentMethod?: string;
    }, req: any): Promise<{
        url: string;
        clientSecret?: string;
        paymentIntentId?: string;
        amount?: number;
        balance?: number;
        feeAmount?: number;
        feeMethod?: string;
        totalDebt?: number;
        orderId?: string;
        orderCount?: number;
        customerEmail?: string;
    }>;
    createRefund(body: {
        orderId: string;
        amount?: number;
        reason?: string;
    }): Promise<{
        success: boolean;
        orderId: string;
        refundedAmount: number;
        totalRefunded: number;
        paymentStatus: string;
        reason: string;
    }>;
    handleWebhook(req: any, signature: string, body: any): Promise<{
        received: boolean;
        status: string;
    }>;
}
