import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { Address } from '../addresses/address.entity';
import { SystemConfig } from '../system-configs/system-config.entity';
import { SmsService } from '../sms/sms.service';
import { MailService } from '../mail/mail.service';
import { St120GeneratorService } from '../tax/st120-generator.service';
import { LegalAgreement } from './legal-agreement.entity';
import { AcceptUpdatedTermsDto, SignPersonalGuarantyDto } from './dto/accept-terms.dto';
export declare class AuthService {
    private usersService;
    private systemConfigRepository;
    private mailService?;
    private smsService?;
    private addressRepository?;
    private st120GeneratorService?;
    private legalAgreementRepository?;
    private readonly logger;
    private otpStore;
    constructor(usersService: UsersService, systemConfigRepository: Repository<SystemConfig>, mailService?: MailService | undefined, smsService?: SmsService | undefined, addressRepository?: Repository<Address> | undefined, st120GeneratorService?: St120GeneratorService | undefined, legalAgreementRepository?: Repository<LegalAgreement> | undefined);
    signup(body: any): Promise<{
        address?: Address | undefined;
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
        address?: Address | undefined;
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
    register(body: any): Promise<{
        address?: Address | undefined;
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
        address?: Address | undefined;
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
    login(identifierInput: string, password: string): Promise<any>;
    recoverPassword(identifier: string): Promise<{
        success: boolean;
        message: string;
        email: string;
    }>;
    resetPassword(token: string, newPassword: string): Promise<{
        success: boolean;
        message: string;
    }>;
    changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{
        message: string;
    }>;
    verifyFirebasePhoneToken(phone: string, idToken?: string): Promise<boolean>;
    verifyPhone(userId: string, body: {
        phone: string;
        verificationCode?: string;
        idToken?: string;
    }): Promise<{
        success: boolean;
        phone_verified: boolean;
        phone: string;
    }>;
    sendSmsOtp(input: string | {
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
    evaluateDistantAddress(params: {
        lat?: number | null;
        lng?: number | null;
        address?: string;
        city?: string;
        state?: string;
        zip?: string;
    }): {
        isDistant: boolean;
        miles?: number;
        reason?: string;
    };
    private getLegalAgreementRepo;
    acceptUpdatedTerms(userId: string, dto: AcceptUpdatedTermsDto, clientIp?: string, userAgent?: string): Promise<{
        success: boolean;
        message: string;
        agreement: LegalAgreement;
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
    signPersonalGuaranty(userId: string, dto: SignPersonalGuarantyDto, clientIp?: string, userAgent?: string): Promise<{
        success: boolean;
        message: string;
        agreement: LegalAgreement;
        user: {
            id: string;
            email: string;
            personal_guaranty_status: string;
        };
    }>;
    private getPersonalGuarantyClauseText;
}
