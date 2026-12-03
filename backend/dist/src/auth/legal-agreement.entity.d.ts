import { User } from '../users/user.entity';
export type AgreementType = 'TERMS_AND_CONDITIONS' | 'PERSONAL_GUARANTY';
export declare class LegalAgreement {
    id: string;
    user_id: string;
    user?: User;
    agreement_type: 'TERMS_AND_CONDITIONS' | 'PERSONAL_GUARANTY' | string;
    terms_version: string;
    signer_name: string;
    signer_title?: string | null;
    signer_phone?: string | null;
    signer_email?: string | null;
    guarantor_home_address?: string | null;
    business_type?: string | null;
    owner_names?: string | null;
    signature_text: string;
    consents_json?: string | null;
    full_legal_text?: string | null;
    ip_address?: string | null;
    user_agent?: string | null;
    signed_at: Date;
    created_at: Date;
}
