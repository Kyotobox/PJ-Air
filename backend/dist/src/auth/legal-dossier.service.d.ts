import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { LegalAgreement } from './legal-agreement.entity';
export interface LegalDossierResult {
    buffer: Buffer;
    filename: string;
    auditHash: string;
}
export declare class LegalDossierService {
    private readonly userRepository;
    private readonly legalAgreementRepository;
    private readonly logger;
    constructor(userRepository: Repository<User>, legalAgreementRepository: Repository<LegalAgreement>);
    generateLegalDossierPdf(userId: string): Promise<LegalDossierResult>;
}
