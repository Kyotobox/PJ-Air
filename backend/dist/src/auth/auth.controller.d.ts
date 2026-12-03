import { AuthService } from './auth.service';
import { AcceptUpdatedTermsDto, SignPersonalGuarantyDto } from './dto/accept-terms.dto';
export declare class AuthController {
    private authService;
    constructor(authService: AuthService);
    signup(body: any): Promise<{
        address?: import("../addresses/address.entity").Address | undefined;
        message: string;
        account_status: string;
        user: {
            id: any;
            email: any;
            account_status: any;
            app_metadata: {};
            user_metadata: {
                full_name: any;
            };
            aud: string;
            created_at: string;
        };
        session: null;
    } | {
        address?: import("../addresses/address.entity").Address | undefined;
        message: string;
        account_status: any;
        user: {
            id: any;
            email: any;
            account_status: any;
            app_metadata: {};
            user_metadata: {
                full_name: any;
            };
            aud: string;
            created_at: string;
        };
        session: {
            access_token: string;
            refresh_token: string;
            expires_in: number;
            token_type: string;
            user: {
                id: any;
                email: any;
            };
        };
    }>;
    login(body: any): Promise<any>;
    recoverPassword(body: {
        identifier: string;
    }): Promise<{
        success: boolean;
        message: string;
        email: string;
    }>;
    resetPassword(body: {
        token: string;
        newPassword: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    changePassword(body: any): Promise<{
        message: string;
    }>;
    verifyPhone(req: any, body: {
        phone: string;
        verificationCode?: string;
        idToken?: string;
    }): Promise<{
        success: boolean;
        phone_verified: boolean;
        phone: string;
    }>;
    verifyPhoneToken(req: any, body: {
        phone: string;
        verificationCode?: string;
        idToken?: string;
    }): Promise<{
        success: boolean;
        phone_verified: boolean;
        phone: string;
    }>;
    sendSmsOtp(body: {
        phone: string;
    }): Promise<{
        success: boolean;
        verificationId: string;
        phone: string;
        message: string;
    }>;
    verifySmsOtp(body: {
        phone: string;
        code: string;
        verificationId?: string;
    }): Promise<{
        success: boolean;
        idToken: string;
        phone: string;
    }>;
    acceptUpdatedTerms(req: any, body: AcceptUpdatedTermsDto): Promise<{
        success: boolean;
        message: string;
        agreement: import("./legal-agreement.entity").LegalAgreement;
        user: {
            id: string;
            email: string;
            business_type: string;
            owner_names: string;
            terms_version: string;
            accepted_at: Date;
            personal_guaranty_status: string;
        };
    }>;
    signPersonalGuaranty(req: any, body: SignPersonalGuarantyDto): Promise<{
        success: boolean;
        message: string;
        agreement: import("./legal-agreement.entity").LegalAgreement;
        user: {
            id: string;
            email: string;
            personal_guaranty_status: string;
        };
    }>;
}
