"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentsController = void 0;
const common_1 = require("@nestjs/common");
const payments_service_1 = require("./payments.service");
const stripe_service_1 = require("./stripe.service");
const auth_guard_1 = require("../auth/auth.guard");
const roles_guard_1 = require("../auth/roles.guard");
const roles_decorator_1 = require("../auth/roles.decorator");
let PaymentsController = class PaymentsController {
    paymentsService;
    stripeService;
    constructor(paymentsService, stripeService) {
        this.paymentsService = paymentsService;
        this.stripeService = stripeService;
    }
    resolveAuthorizedUserId(req, requestedUserId) {
        const authUserId = req?.user?.id;
        if (!authUserId) {
            throw new common_1.UnauthorizedException('Authenticated user is required');
        }
        if (requestedUserId && requestedUserId !== authUserId && req.user?.role !== 'admin') {
            throw new common_1.ForbiddenException('Cannot perform payment operation for another user');
        }
        return req.user?.role === 'admin' && requestedUserId ? requestedUserId : authUserId;
    }
    async createSetupIntentWholesale(body, req) {
        const userId = this.resolveAuthorizedUserId(req, body?.userId);
        let customerId = body?.customerId;
        if (!customerId) {
            const customer = await this.paymentsService.getOrCreateCustomer(userId);
            customerId = customer.id;
        }
        return this.stripeService.createSetupIntent({
            customerId,
            userId,
            ein: body?.ein,
            terms_version: body?.terms_version,
            metadata: body?.metadata,
        });
    }
    async createIntent(body, req) {
        const userId = this.resolveAuthorizedUserId(req, body?.userId);
        let customerId = body?.customerId;
        if (!customerId) {
            const customer = await this.paymentsService.getOrCreateCustomer(userId);
            customerId = customer.id;
        }
        const { userId: _ignoredUserId, ...intentPayload } = body;
        return this.paymentsService.createPaymentIntent({
            ...intentPayload,
            customerId,
            customerEmail: body.customerEmail || req.user?.email,
        });
    }
    async createSetupIntent(req) {
        return this.paymentsService.createSetupIntent(req.user.id);
    }
    async getPaymentMethods(req) {
        return this.paymentsService.getPaymentMethods(req.user.id);
    }
    async deletePaymentMethod(id, req) {
        return this.paymentsService.deletePaymentMethod(req.user.id, id);
    }
    async createCustomerPortal(req) {
        return this.paymentsService.createCustomerPortalSession(req.user.id);
    }
    async createSettlementLink(body, req) {
        if (req.user?.role !== 'admin' && body.clientId && body.clientId !== req.user.id) {
            body.clientId = req.user.id;
        }
        return this.paymentsService.createSettlementLink(body);
    }
    async createRefund(body) {
        return this.paymentsService.createRefund(body);
    }
    async handleWebhook(req, signature, body) {
        const rawPayload = req.rawBody || body;
        return this.paymentsService.handleWebhook(rawPayload, signature);
    }
};
exports.PaymentsController = PaymentsController;
__decorate([
    (0, common_1.Post)('create-setup-intent'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createSetupIntentWholesale", null);
__decorate([
    (0, common_1.Post)('create-intent'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createIntent", null);
__decorate([
    (0, common_1.Post)('setup-intent'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createSetupIntent", null);
__decorate([
    (0, common_1.Get)('payment-methods'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "getPaymentMethods", null);
__decorate([
    (0, common_1.Delete)('payment-methods/:id'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "deletePaymentMethod", null);
__decorate([
    (0, common_1.Post)('customer-portal'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createCustomerPortal", null);
__decorate([
    (0, common_1.Post)('create-settlement-link'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createSettlementLink", null);
__decorate([
    (0, common_1.Post)('refund'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "createRefund", null);
__decorate([
    (0, common_1.Post)('webhook'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('stripe-signature')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "handleWebhook", null);
exports.PaymentsController = PaymentsController = __decorate([
    (0, common_1.Controller)('payments'),
    __metadata("design:paramtypes", [payments_service_1.PaymentsService,
        stripe_service_1.StripeService])
], PaymentsController);
//# sourceMappingURL=payments.controller.js.map