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
exports.XeroModule = exports.XeroController = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const auth_guard_1 = require("../../auth/auth.guard");
const roles_guard_1 = require("../../auth/roles.guard");
const roles_decorator_1 = require("../../auth/roles.decorator");
const xero_testing_only_guard_1 = require("./xero-testing-only.guard");
const xero_service_1 = require("./xero.service");
let XeroController = class XeroController {
    xeroService;
    constructor(xeroService) {
        this.xeroService = xeroService;
    }
    authorize(env, shouldRedirect, res) {
        const url = this.xeroService.getAuthorizationUrl(env);
        if (shouldRedirect === 'true' && res && typeof res.redirect === 'function') {
            return res.redirect(url);
        }
        if (res && typeof res.json === 'function') {
            return res.json({ url });
        }
        return { url };
    }
    async callback(code, state, oauthError, res) {
        const frontendBase = (process.env.FRONTEND_URL || 'https://testing.jhoanes.com').replace(/\/$/, '');
        if (oauthError) {
            if (res && typeof res.redirect === 'function') {
                return res.redirect(`${frontendBase}/admin/settings?xero=error&reason=${encodeURIComponent(oauthError)}`);
            }
            throw new common_1.BadRequestException(`Xero authorization error: ${oauthError}`);
        }
        if (!code || !code.trim()) {
            throw new common_1.BadRequestException('Authorization code is required');
        }
        const { env } = this.xeroService.verifySignedState(state);
        const tokenRecord = await this.xeroService.exchangeCodeForTokens(code, env);
        if (res && typeof res.redirect === 'function') {
            return res.redirect(`${frontendBase}/admin/settings?xero=connected`);
        }
        return {
            success: true,
            message: 'Xero integration authenticated successfully',
            data: {
                environment: tokenRecord.environment,
                tenantId: tokenRecord.tenant_id,
                tenantName: tokenRecord.tenant_name,
                expiresAt: tokenRecord.expires_at,
            },
        };
    }
    async status(env) {
        return this.xeroService.getConnectionStatus(env);
    }
    async refresh(env) {
        const refreshed = await this.xeroService.refreshAccessToken(env);
        return {
            success: true,
            message: 'Xero token refreshed successfully',
            data: {
                environment: refreshed.environment,
                tenantId: refreshed.tenant_id,
                expiresAt: refreshed.expires_at,
            },
        };
    }
    async disconnect(env) {
        await this.xeroService.disconnect(env);
        return {
            success: true,
            message: 'Xero integration disconnected successfully',
        };
    }
    async accounts(env) {
        const items = await this.xeroService.getAccounts(env);
        return { accounts: items };
    }
    async sync(body) {
        return this.xeroService.syncData(body || {});
    }
    async logs(limit) {
        const items = await this.xeroService.getSyncLogs(limit ? parseInt(limit, 10) : 50);
        return { logs: items };
    }
};
exports.XeroController = XeroController;
__decorate([
    (0, common_1.Get)('authorize'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Query)('environment')),
    __param(1, (0, common_1.Query)('redirect')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], XeroController.prototype, "authorize", null);
__decorate([
    (0, common_1.Get)('callback'),
    __param(0, (0, common_1.Query)('code')),
    __param(1, (0, common_1.Query)('state')),
    __param(2, (0, common_1.Query)('error')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "callback", null);
__decorate([
    (0, common_1.Get)('status'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Query)('environment')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "status", null);
__decorate([
    (0, common_1.Post)('refresh'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Body)('environment')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "refresh", null);
__decorate([
    (0, common_1.Post)('disconnect'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Body)('environment')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "disconnect", null);
__decorate([
    (0, common_1.Get)('accounts'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Query)('environment')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "accounts", null);
__decorate([
    (0, common_1.Post)('sync'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "sync", null);
__decorate([
    (0, common_1.Get)('logs'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __param(0, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], XeroController.prototype, "logs", null);
exports.XeroController = XeroController = __decorate([
    (0, common_1.Controller)(['integrations/xero', 'api/integrations/xero']),
    (0, common_1.UseGuards)(xero_testing_only_guard_1.XeroTestingOnlyGuard),
    __metadata("design:paramtypes", [xero_service_1.XeroService])
], XeroController);
let XeroModule = class XeroModule {
};
exports.XeroModule = XeroModule;
exports.XeroModule = XeroModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([])],
        controllers: [XeroController],
        providers: [xero_service_1.XeroService, xero_testing_only_guard_1.XeroTestingOnlyGuard],
        exports: [xero_service_1.XeroService],
    })
], XeroModule);
//# sourceMappingURL=xero.module.js.map