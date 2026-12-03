"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const core_1 = require("@nestjs/core");
const auth_service_1 = require("./auth.service");
const auth_controller_1 = require("./auth.controller");
const auth_guard_1 = require("./auth.guard");
const roles_guard_1 = require("./roles.guard");
const users_module_1 = require("../users/users.module");
const sms_module_1 = require("../sms/sms.module");
const mail_module_1 = require("../mail/mail.module");
const tax_module_1 = require("../tax/tax.module");
const system_config_entity_1 = require("../system-configs/system-config.entity");
const address_entity_1 = require("../addresses/address.entity");
const legal_agreement_entity_1 = require("./legal-agreement.entity");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            users_module_1.UsersModule,
            sms_module_1.SmsModule,
            mail_module_1.MailModule,
            tax_module_1.TaxModule,
            typeorm_1.TypeOrmModule.forFeature([system_config_entity_1.SystemConfig, address_entity_1.Address, legal_agreement_entity_1.LegalAgreement]),
        ],
        providers: [auth_service_1.AuthService, auth_guard_1.AuthGuard, roles_guard_1.RolesGuard, core_1.Reflector],
        controllers: [auth_controller_1.AuthController],
        exports: [auth_service_1.AuthService, auth_guard_1.AuthGuard, roles_guard_1.RolesGuard, core_1.Reflector, typeorm_1.TypeOrmModule],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map