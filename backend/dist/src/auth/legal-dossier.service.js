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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var LegalDossierService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LegalDossierService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const pdf_lib_1 = require("pdf-lib");
const crypto = __importStar(require("crypto"));
const user_entity_1 = require("../users/user.entity");
const legal_agreement_entity_1 = require("./legal-agreement.entity");
let LegalDossierService = LegalDossierService_1 = class LegalDossierService {
    userRepository;
    legalAgreementRepository;
    logger = new common_1.Logger(LegalDossierService_1.name);
    constructor(userRepository, legalAgreementRepository) {
        this.userRepository = userRepository;
        this.legalAgreementRepository = legalAgreementRepository;
    }
    async generateLegalDossierPdf(userId) {
        const user = await this.userRepository.findOne({
            where: { id: userId },
            relations: ['profile'],
        });
        if (!user) {
            throw new common_1.NotFoundException(`User with ID ${userId} not found`);
        }
        const agreements = await this.legalAgreementRepository.find({
            where: { user_id: userId },
            order: { signed_at: 'ASC' },
        });
        const pdfDoc = await pdf_lib_1.PDFDocument.create();
        const fontBold = await pdfDoc.embedFont(pdf_lib_1.StandardFonts.HelveticaBold);
        const fontRegular = await pdfDoc.embedFont(pdf_lib_1.StandardFonts.Helvetica);
        const fontOblique = await pdfDoc.embedFont(pdf_lib_1.StandardFonts.HelveticaOblique);
        const margin = 40;
        const pageWidth = 612;
        const pageHeight = 792;
        let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
        let y = pageHeight - margin;
        const checkPageBreak = (neededHeight) => {
            if (y - neededHeight < margin) {
                currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
                y = pageHeight - margin;
            }
        };
        currentPage.drawRectangle({
            x: margin,
            y: y - 55,
            width: pageWidth - margin * 2,
            height: 55,
            color: (0, pdf_lib_1.rgb)(0.08, 0.12, 0.2),
        });
        currentPage.drawText('JHOANES BAKERY & COFFEE LLC — B2B WHOLESALE', {
            x: margin + 14,
            y: y - 22,
            size: 13,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(1, 1, 1),
        });
        currentPage.drawText('LEGAL DOSSIER & ELECTRONIC SIGNATURE AUDIT TRAIL', {
            x: margin + 14,
            y: y - 38,
            size: 9,
            font: fontRegular,
            color: (0, pdf_lib_1.rgb)(0.8, 0.85, 0.95),
        });
        currentPage.drawText(`GENERATED: ${new Date().toISOString()} (UTC)`, {
            x: margin + 14,
            y: y - 49,
            size: 7,
            font: fontOblique,
            color: (0, pdf_lib_1.rgb)(0.65, 0.72, 0.85),
        });
        y -= 75;
        checkPageBreak(50);
        currentPage.drawRectangle({
            x: margin,
            y: y - 40,
            width: pageWidth - margin * 2,
            height: 40,
            color: (0, pdf_lib_1.rgb)(0.96, 0.97, 0.99),
            borderColor: (0, pdf_lib_1.rgb)(0.8, 0.85, 0.92),
            borderWidth: 1,
        });
        currentPage.drawText('LEGAL COMPLIANCE & E-SIGN ACT DISCLOSURE', {
            x: margin + 10,
            y: y - 14,
            size: 8,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(0.15, 0.25, 0.45),
        });
        currentPage.drawText('Executed pursuant to the Federal E-SIGN Act (15 U.S.C. § 7001 et seq.) and the New York Electronic Signatures and Records Act (ESRA, State Technology Law §§ 301-309). This immutable record constitutes legal proof of agreement and guaranty.', {
            x: margin + 10,
            y: y - 28,
            size: 7,
            font: fontRegular,
            color: (0, pdf_lib_1.rgb)(0.3, 0.35, 0.4),
            maxWidth: pageWidth - margin * 2 - 20,
            lineHeight: 9,
        });
        y -= 55;
        checkPageBreak(120);
        currentPage.drawText('1. CUSTOMER & ENTITY INFORMATION', {
            x: margin,
            y: y,
            size: 10,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(0.1, 0.15, 0.25),
        });
        y -= 15;
        const entityRows = [
            ['Customer User ID:', user.id],
            ['Legal Business Name:', user.legal_business_name || user.profile?.company_name || 'N/A'],
            ['DBA (Trade Name):', user.dba || 'N/A'],
            ['Federal EIN / Tax ID:', user.ein || user.profile?.tax_id || 'N/A'],
            ['Business Type:', user.business_type || 'N/A'],
            ['Owner Name(s):', user.owner_names || 'N/A'],
            ['Account Email:', user.email],
            ['Signer Name & Title:', `${user.signer_name || user.profile?.full_name || 'N/A'} ${user.signer_title ? `(${user.signer_title})` : ''}`],
            ['Commercial Account Type:', user.account_type === 'credit' ? `CREDIT (Limit: $${Number(user.credit_limit || 0).toFixed(2)})` : 'CASH / PREPAID'],
            ['Check Payment Status:', user.check_enabled ? 'ENABLED' : 'DISABLED'],
            ['Personal Guaranty Status:', user.personal_guaranty_status || 'NOT_REQUIRED'],
            ['Current Terms Version:', user.terms_version || 'N/A'],
        ];
        for (const [label, val] of entityRows) {
            checkPageBreak(13);
            currentPage.drawText(label, {
                x: margin + 8,
                y,
                size: 8,
                font: fontBold,
                color: (0, pdf_lib_1.rgb)(0.2, 0.25, 0.3),
            });
            currentPage.drawText(String(val || 'N/A').slice(0, 75), {
                x: margin + 160,
                y,
                size: 8,
                font: fontRegular,
                color: (0, pdf_lib_1.rgb)(0.05, 0.05, 0.05),
            });
            y -= 12;
        }
        y -= 10;
        checkPageBreak(50);
        currentPage.drawText(`2. AUDIT TRAIL OF ACCEPTED AGREEMENTS (${agreements.length} RECORD${agreements.length === 1 ? '' : 'S'})`, {
            x: margin,
            y: y,
            size: 10,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(0.1, 0.15, 0.25),
        });
        y -= 15;
        if (agreements.length === 0) {
            checkPageBreak(25);
            currentPage.drawText('No agreements recorded in the immutable legal ledger yet.', {
                x: margin + 8,
                y,
                size: 8,
                font: fontOblique,
                color: (0, pdf_lib_1.rgb)(0.5, 0.5, 0.5),
            });
            y -= 20;
        }
        else {
            let index = 1;
            for (const agr of agreements) {
                checkPageBreak(130);
                const isGuaranty = agr.agreement_type === 'PERSONAL_GUARANTY';
                const boxBg = isGuaranty ? (0, pdf_lib_1.rgb)(0.98, 0.95, 0.92) : (0, pdf_lib_1.rgb)(0.95, 0.98, 0.95);
                const boxBorder = isGuaranty ? (0, pdf_lib_1.rgb)(0.9, 0.7, 0.5) : (0, pdf_lib_1.rgb)(0.6, 0.8, 0.6);
                currentPage.drawRectangle({
                    x: margin,
                    y: y - 110,
                    width: pageWidth - margin * 2,
                    height: 110,
                    color: boxBg,
                    borderColor: boxBorder,
                    borderWidth: 1,
                });
                currentPage.drawText(`ENTRY #${index} — ${isGuaranty ? 'PERSONAL GUARANTY (SECTION 4.9)' : 'B2B TERMS & CONDITIONS'}`, {
                    x: margin + 10,
                    y: y - 14,
                    size: 9,
                    font: fontBold,
                    color: isGuaranty ? (0, pdf_lib_1.rgb)(0.6, 0.25, 0.05) : (0, pdf_lib_1.rgb)(0.1, 0.45, 0.2),
                });
                const dateStr = agr.signed_at ? new Date(agr.signed_at).toISOString() : 'N/A';
                const fields = [
                    ['Terms Version:', agr.terms_version || 'N/A'],
                    ['Timestamp (UTC):', dateStr],
                    ['Signer Name / Title:', `${agr.signer_name || 'N/A'} ${agr.signer_title ? `(${agr.signer_title})` : ''}`],
                    ['Typed Signature:', agr.signature_text || 'N/A'],
                    ['Signer IP Address:', agr.ip_address || 'N/A'],
                    ['Signer Phone / Email:', `${agr.signer_phone || 'N/A'} / ${agr.signer_email || 'N/A'}`],
                ];
                if (isGuaranty && agr.guarantor_home_address) {
                    fields.push(['Guarantor Home Address:', agr.guarantor_home_address]);
                }
                let fieldY = y - 27;
                for (const [fLabel, fVal] of fields) {
                    currentPage.drawText(fLabel, {
                        x: margin + 10,
                        y: fieldY,
                        size: 7.5,
                        font: fontBold,
                        color: (0, pdf_lib_1.rgb)(0.25, 0.3, 0.35),
                    });
                    currentPage.drawText(String(fVal || 'N/A').slice(0, 80), {
                        x: margin + 140,
                        y: fieldY,
                        size: 7.5,
                        font: fontRegular,
                        color: (0, pdf_lib_1.rgb)(0.1, 0.1, 0.1),
                    });
                    fieldY -= 10;
                }
                if (agr.consents_json) {
                    try {
                        const parsed = JSON.parse(agr.consents_json);
                        const consentsStr = Object.entries(parsed)
                            .filter(([_, v]) => Boolean(v))
                            .map(([k]) => `[X] ${k}`)
                            .join('  ');
                        if (consentsStr) {
                            currentPage.drawText(`Confirmed Consents: ${consentsStr}`.slice(0, 100), {
                                x: margin + 10,
                                y: fieldY,
                                size: 6.5,
                                font: fontOblique,
                                color: (0, pdf_lib_1.rgb)(0.2, 0.4, 0.2),
                            });
                        }
                    }
                    catch (_) { }
                }
                y -= 125;
                index++;
            }
        }
        checkPageBreak(120);
        currentPage.drawText('3. RELEVANT STATUTORY CONTRACT CLAUSES SUBSCRIBED', {
            x: margin,
            y: y,
            size: 10,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(0.1, 0.15, 0.25),
        });
        y -= 15;
        const clauses = [
            {
                title: 'Section 1.7 — Personal responsibility of the signer:',
                text: 'If the Customer is an individual, a sole proprietor or a business that is not legally registered, the person who accepts these Terms is the Customer and is personally responsible for all amounts owed under them. The signer is also personally responsible for all amounts owed if he or she was not authorized to bind the Customer, or if any information given about the Customer\'s legal existence, ownership or registration was false.',
            },
            {
                title: 'Section 3.2 — Payment terms (Credit & Check condition):',
                text: 'Credit terms are offered only after Jhoanes approves a written credit application. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign the personal guaranty in Section 4.9.',
            },
            {
                title: 'Section 4.9 — Personal guaranty for credit and check accounts:',
                text: 'Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign this personal guaranty. In consideration of that credit, the owner who accepts it (the "Guarantor") personally and unconditionally guarantees prompt payment of all amounts the Customer owes or will owe to Jhoanes, including late charges, fees and collection costs under this Section 4...',
            },
        ];
        for (const cl of clauses) {
            checkPageBreak(50);
            currentPage.drawText(cl.title, {
                x: margin + 8,
                y,
                size: 7.5,
                font: fontBold,
                color: (0, pdf_lib_1.rgb)(0.15, 0.2, 0.3),
            });
            y -= 10;
            currentPage.drawText(cl.text, {
                x: margin + 8,
                y,
                size: 7,
                font: fontRegular,
                color: (0, pdf_lib_1.rgb)(0.25, 0.3, 0.35),
                maxWidth: pageWidth - margin * 2 - 16,
                lineHeight: 8.5,
            });
            y -= 35;
        }
        checkPageBreak(40);
        const rawPayload = `${user.id}:${user.legal_business_name}:${agreements.map((a) => a.id).join(',')}:${new Date().toISOString()}`;
        const auditHash = crypto.createHash('sha256').update(rawPayload).digest('hex');
        currentPage.drawRectangle({
            x: margin,
            y: margin,
            width: pageWidth - margin * 2,
            height: 25,
            color: (0, pdf_lib_1.rgb)(0.95, 0.95, 0.95),
        });
        currentPage.drawText(`E-SIGN AUDIT SHA-256 INTEGRITY HASH: ${auditHash}`, {
            x: margin + 8,
            y: margin + 8,
            size: 6.5,
            font: fontBold,
            color: (0, pdf_lib_1.rgb)(0.3, 0.3, 0.3),
        });
        const pdfBytes = await pdfDoc.save();
        const buffer = Buffer.from(pdfBytes);
        const safeName = (user.legal_business_name || user.email || 'customer')
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .toLowerCase();
        const filename = `legal-dossier-${safeName}-${user.id.slice(0, 8)}.pdf`;
        return {
            buffer,
            filename,
            auditHash,
        };
    }
};
exports.LegalDossierService = LegalDossierService;
exports.LegalDossierService = LegalDossierService = LegalDossierService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(legal_agreement_entity_1.LegalAgreement)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], LegalDossierService);
//# sourceMappingURL=legal-dossier.service.js.map