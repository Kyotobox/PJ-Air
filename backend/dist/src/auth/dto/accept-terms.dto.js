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
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignPersonalGuarantyDto = exports.AcceptUpdatedTermsDto = void 0;
const class_validator_1 = require("class-validator");
class AcceptUpdatedTermsDto {
    business_type;
    owner_names;
    signature_text;
    terms_consent_1;
    terms_consent_2;
    terms_consent_3;
    terms_consent_4;
    accept_terms;
    registered_business;
    charge_authorization;
    electronic_signature;
    consents;
    signer_name;
    signer_title;
    signer_phone;
    signer_email;
    terms_version;
    full_legal_text;
    locale;
    ip_address;
    user_agent;
    userId;
}
exports.AcceptUpdatedTermsDto = AcceptUpdatedTermsDto;
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: 'El tipo de entidad comercial (business_type) es obligatorio' }),
    (0, class_validator_1.IsString)({ message: 'business_type debe ser una cadena de texto' }),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "business_type", void 0);
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: 'Los nombres de los propietarios (owner_names) son obligatorios' }),
    (0, class_validator_1.IsString)({ message: 'owner_names debe ser una cadena de texto' }),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "owner_names", void 0);
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: 'La firma electrónica escrita (signature_text) es obligatoria' }),
    (0, class_validator_1.IsString)({ message: 'signature_text debe ser una cadena de texto' }),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "signature_text", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "terms_consent_1", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "terms_consent_2", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "terms_consent_3", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "terms_consent_4", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "accept_terms", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "registered_business", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "charge_authorization", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptUpdatedTermsDto.prototype, "electronic_signature", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], AcceptUpdatedTermsDto.prototype, "consents", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "signer_name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "signer_title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "signer_phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "signer_email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "terms_version", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "full_legal_text", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "locale", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "ip_address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "user_agent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AcceptUpdatedTermsDto.prototype, "userId", void 0);
class SignPersonalGuarantyDto {
    guarantor_name;
    signer_name;
    guarantor_home_address;
    residential_address;
    guarantor_phone;
    signer_phone;
    guarantor_email;
    signer_email;
    clause_4_9_consent;
    personal_guaranty_clause_4_9;
    consents;
    signature_text;
    signer_title;
    business_type;
    owner_names;
    terms_version;
    full_legal_text;
    locale;
    ip_address;
    user_agent;
    userId;
}
exports.SignPersonalGuarantyDto = SignPersonalGuarantyDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "guarantor_name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "signer_name", void 0);
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: 'La dirección residencial del garante (guarantor_home_address) es obligatoria' }),
    (0, class_validator_1.IsString)({ message: 'guarantor_home_address debe ser una cadena de texto' }),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "guarantor_home_address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "residential_address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "guarantor_phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "signer_phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "guarantor_email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "signer_email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SignPersonalGuarantyDto.prototype, "clause_4_9_consent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SignPersonalGuarantyDto.prototype, "personal_guaranty_clause_4_9", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], SignPersonalGuarantyDto.prototype, "consents", void 0);
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: 'La firma electrónica del garante es obligatoria' }),
    (0, class_validator_1.IsString)({ message: 'signature_text debe ser una cadena de texto' }),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "signature_text", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "signer_title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "business_type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "owner_names", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "terms_version", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "full_legal_text", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "locale", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "ip_address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "user_agent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SignPersonalGuarantyDto.prototype, "userId", void 0);
//# sourceMappingURL=accept-terms.dto.js.map