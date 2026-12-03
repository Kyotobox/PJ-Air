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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const auth_service_1 = require("./auth.service");
const auth_guard_1 = require("./auth.guard");
const accept_terms_dto_1 = require("./dto/accept-terms.dto");
let AuthController = class AuthController {
    authService;
    constructor(authService) {
        this.authService = authService;
    }
    async signup(body) {
        try {
            return await this.authService.signup(body);
        }
        catch (error) {
            throw new common_1.BadRequestException(error.message);
        }
    }
    async login(body) {
        const { email, password } = body;
        if (!email || !password) {
            throw new common_1.BadRequestException('Email and password are required');
        }
        return this.authService.login(email, password);
    }
    async recoverPassword(body) {
        if (!body.identifier) {
            throw new common_1.BadRequestException('Identifier is required');
        }
        return this.authService.recoverPassword(body.identifier);
    }
    async resetPassword(body) {
        if (!body || !body.token || !body.newPassword) {
            throw new common_1.BadRequestException('Token y nueva contraseña son requeridos');
        }
        return this.authService.resetPassword(body.token, body.newPassword);
    }
    async changePassword(body) {
        const { userId, currentPassword, newPassword } = body;
        if (!userId || !currentPassword || !newPassword) {
            throw new common_1.BadRequestException('All fields are required');
        }
        return this.authService.changePassword(userId, currentPassword, newPassword);
    }
    async verifyPhone(req, body) {
        const userId = req.user?.id;
        return this.authService.verifyPhone(userId, body);
    }
    async verifyPhoneToken(req, body) {
        const userId = req.user?.id;
        return this.authService.verifyPhone(userId, body);
    }
    async sendSmsOtp(body) {
        if (!body || !body.phone) {
            throw new common_1.BadRequestException('Phone is required');
        }
        return this.authService.sendSmsOtp(body.phone);
    }
    async verifySmsOtp(body) {
        if (!body || !body.phone || !body.code) {
            throw new common_1.BadRequestException('Phone and code are required');
        }
        return this.authService.verifySmsOtp(body);
    }
    async acceptUpdatedTerms(req, body) {
        const userId = req.user?.id || body.userId;
        if (!userId) {
            throw new common_1.UnauthorizedException('Authentication required');
        }
        const ip = req.ip || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress;
        const userAgent = req.headers?.['user-agent'];
        return this.authService.acceptUpdatedTerms(userId, body, ip, userAgent);
    }
    async signPersonalGuaranty(req, body) {
        const userId = req.user?.id || body.userId;
        if (!userId) {
            throw new common_1.UnauthorizedException('Authentication required');
        }
        const ip = req.ip || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress;
        const userAgent = req.headers?.['user-agent'];
        return this.authService.signPersonalGuaranty(userId, body, ip, userAgent);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('signup'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "signup", null);
__decorate([
    (0, common_1.Post)('login'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('recover-password'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "recoverPassword", null);
__decorate([
    (0, common_1.Post)('reset-password'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "resetPassword", null);
__decorate([
    (0, common_1.Patch)('change-password'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "changePassword", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('verify-phone'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyPhone", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('verify-phone-token'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyPhoneToken", null);
__decorate([
    (0, common_1.Post)('send-sms-otp'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "sendSmsOtp", null);
__decorate([
    (0, common_1.Post)('verify-sms-otp'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifySmsOtp", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('accept-updated-terms'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, accept_terms_dto_1.AcceptUpdatedTermsDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "acceptUpdatedTerms", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('sign-personal-guaranty'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, accept_terms_dto_1.SignPersonalGuarantyDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "signPersonalGuaranty", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)(['auth', 'api/auth']),
    __metadata("design:paramtypes", [auth_service_1.AuthService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map