import { describe, it, expect } from 'vitest';
import {
    validateWholesaleBusinessType,
    validateWholesaleOwnerNames,
    validateWholesaleRegistrationConsents,
    ALLOWED_BUSINESS_TYPES,
} from '@/components/auth/RegisterForm';
import {
    TERMS_FALLBACK_EN_V2026_11_30,
    TERMS_FALLBACK_ES_V2026_11_30,
} from '@/lib/terms-constants';

describe('TASK-103-03: Formulario de registro mayorista con business_type, owner_names y 4 casillas obligatorias', () => {
    describe('validateWholesaleBusinessType (Happy & Sad Paths - §6)', () => {
        it('Happy path: accepts all canonical business types', () => {
            for (const bType of ALLOWED_BUSINESS_TYPES) {
                expect(validateWholesaleBusinessType(bType)).toBe(true);
            }
        });

        it('Sad path (§6): throws error when business_type is empty or whitespace', () => {
            expect(() => validateWholesaleBusinessType('')).toThrow('Business entity type is required');
            expect(() => validateWholesaleBusinessType('   ')).toThrow('Business entity type is required');
            expect(() => validateWholesaleBusinessType(null)).toThrow('Business entity type is required');
            expect(() => validateWholesaleBusinessType(undefined)).toThrow('Business entity type is required');
        });

        it('Sad path (§6): throws error when business_type is not in the allowed list', () => {
            expect(() => validateWholesaleBusinessType('Partnership')).toThrow('Invalid business type');
            expect(() => validateWholesaleBusinessType('InvalidCorp')).toThrow('Invalid business type');
        });
    });

    describe('validateWholesaleOwnerNames (Happy & Sad Paths - §6)', () => {
        it('Happy path: accepts valid owner names', () => {
            expect(validateWholesaleOwnerNames('Jane Doe')).toBe(true);
            expect(validateWholesaleOwnerNames('John Smith & Maria Rossi')).toBe(true);
        });

        it('Sad path (§6): throws error when owner_names is empty, null or undefined', () => {
            expect(() => validateWholesaleOwnerNames('')).toThrow('Owner names are required');
            expect(() => validateWholesaleOwnerNames('   ')).toThrow('Owner names are required');
            expect(() => validateWholesaleOwnerNames(null)).toThrow('Owner names are required');
            expect(() => validateWholesaleOwnerNames(undefined)).toThrow('Owner names are required');
        });
    });

    describe('validateWholesaleRegistrationConsents (Happy & Sad Paths - §6)', () => {
        it('Happy path: accepts when all 4 mandatory consent checkboxes are true', () => {
            const valid = {
                terms_consent_1: true,
                terms_consent_2: true,
                terms_consent_3: true,
                terms_consent_4: true,
            };
            expect(validateWholesaleRegistrationConsents(valid)).toBe(true);
        });

        it('Sad path (§6): throws error when terms_consent_1 is false or missing', () => {
            expect(() => validateWholesaleRegistrationConsents({
                terms_consent_1: false,
                terms_consent_2: true,
                terms_consent_3: true,
                terms_consent_4: true,
            })).toThrow('All 4 mandatory legal consent checkboxes must be accepted');
        });

        it('Sad path (§6): throws error when terms_consent_2 (legally registered) is false or missing', () => {
            expect(() => validateWholesaleRegistrationConsents({
                terms_consent_1: true,
                terms_consent_2: false,
                terms_consent_3: true,
                terms_consent_4: true,
            })).toThrow('All 4 mandatory legal consent checkboxes must be accepted');
        });

        it('Sad path (§6): throws error when terms_consent_3 (stripe auth) is false or missing', () => {
            expect(() => validateWholesaleRegistrationConsents({
                terms_consent_1: true,
                terms_consent_2: true,
                terms_consent_3: false,
                terms_consent_4: true,
            })).toThrow('All 4 mandatory legal consent checkboxes must be accepted');
        });

        it('Sad path (§6): throws error when terms_consent_4 (e-sign) is false or missing', () => {
            expect(() => validateWholesaleRegistrationConsents({
                terms_consent_1: true,
                terms_consent_2: true,
                terms_consent_3: true,
                terms_consent_4: false,
            })).toThrow('All 4 mandatory legal consent checkboxes must be accepted');
        });
    });

    describe('Terms fallback v2026.11.30 integrity', () => {
        it('Happy path: English terms fallback includes version and mandatory clauses 1.7, 3.2 and 4.9', () => {
            expect(TERMS_FALLBACK_EN_V2026_11_30).toContain('v2026.11.30');
            expect(TERMS_FALLBACK_EN_V2026_11_30).toContain('1.7');
            expect(TERMS_FALLBACK_EN_V2026_11_30).toContain('3.2');
            expect(TERMS_FALLBACK_EN_V2026_11_30).toContain('4.9');
            expect(TERMS_FALLBACK_EN_V2026_11_30).toContain('Personal Guaranty of Business Obligations');
        });

        it('Happy path: Spanish terms fallback includes version and mandatory clauses 1.7, 3.2 and 4.9', () => {
            expect(TERMS_FALLBACK_ES_V2026_11_30).toContain('v2026.11.30');
            expect(TERMS_FALLBACK_ES_V2026_11_30).toContain('1.7');
            expect(TERMS_FALLBACK_ES_V2026_11_30).toContain('3.2');
            expect(TERMS_FALLBACK_ES_V2026_11_30).toContain('4.9');
            expect(TERMS_FALLBACK_ES_V2026_11_30).toContain('Garantía Personal de Obligaciones Comerciales');
        });
    });
});
