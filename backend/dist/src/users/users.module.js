"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const users_service_1 = require("./users.service");
const users_controller_1 = require("./users.controller");
const user_entity_1 = require("./user.entity");
const profile_entity_1 = require("./profile.entity");
const product_discount_entity_1 = require("./product-discount.entity");
const legal_agreement_entity_1 = require("../auth/legal-agreement.entity");
const legal_dossier_service_1 = require("../auth/legal-dossier.service");
let UsersModule = class UsersModule {
};
exports.UsersModule = UsersModule;
exports.UsersModule = UsersModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([user_entity_1.User, profile_entity_1.Profile, product_discount_entity_1.ProductDiscount, legal_agreement_entity_1.LegalAgreement])],
        controllers: [users_controller_1.UsersController],
        providers: [users_service_1.UsersService, legal_dossier_service_1.LegalDossierService],
        exports: [users_service_1.UsersService, legal_dossier_service_1.LegalDossierService],
    })
], UsersModule);
//# sourceMappingURL=users.module.js.map