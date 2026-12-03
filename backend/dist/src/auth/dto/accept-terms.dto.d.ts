export declare class AcceptUpdatedTermsDto {
    business_type: string;
    owner_names: string;
    signature_text: string;
    terms_consent_1?: boolean;
    terms_consent_2?: boolean;
    terms_consent_3?: boolean;
    terms_consent_4?: boolean;
    accept_terms?: boolean;
    registered_business?: boolean;
    charge_authorization?: boolean;
    electronic_signature?: boolean;
    consents?: Record<string, boolean> | boolean[];
    signer_name?: string;
    signer_title?: string;
    signer_phone?: string;
    signer_email?: string;
    terms_version?: string;
    full_legal_text?: string;
    locale?: string;
    ip_address?: string;
    user_agent?: string;
    userId?: string;
}
export declare class SignPersonalGuarantyDto {
    guarantor_name?: string;
    signer_name?: string;
    guarantor_home_address?: string;
    residential_address?: string;
    guarantor_phone?: string;
    signer_phone?: string;
    guarantor_email?: string;
    signer_email?: string;
    clause_4_9_consent?: boolean;
    personal_guaranty_clause_4_9?: boolean;
    consents?: Record<string, boolean>;
    signature_text: string;
    signer_title?: string;
    business_type?: string;
    owner_names?: string;
    terms_version?: string;
    full_legal_text?: string;
    locale?: string;
    ip_address?: string;
    user_agent?: string;
    userId?: string;
}
