import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../users/user.entity';

export type AgreementType = 'TERMS_AND_CONDITIONS' | 'PERSONAL_GUARANTY';

@Entity('legal_agreements')
@Index('idx_legal_agreements_user_id', ['user_id'])
@Index('idx_legal_agreements_type', ['agreement_type'])
export class LegalAgreement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  user_id: string;

  @ManyToOne(() => User, (user) => user.legalAgreements, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar' })
  agreement_type: 'TERMS_AND_CONDITIONS' | 'PERSONAL_GUARANTY' | string;

  @Column({ type: 'varchar' })
  terms_version: string;

  @Column({ type: 'varchar' })
  signer_name: string;

  @Column({ type: 'varchar', nullable: true })
  signer_title?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_phone?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_email?: string | null;

  @Column({ type: 'text', nullable: true })
  guarantor_home_address?: string | null;

  @Column({ type: 'varchar', nullable: true })
  business_type?: string | null;

  @Column({ type: 'text', nullable: true })
  owner_names?: string | null;

  @Column({ type: 'varchar' })
  signature_text: string;

  @Column({ type: 'text', nullable: true })
  consents_json?: string | null;

  @Column({ type: 'text', nullable: true })
  full_legal_text?: string | null;

  @Column({ type: 'varchar', nullable: true })
  ip_address?: string | null;

  @Column({ type: 'text', nullable: true })
  user_agent?: string | null;

  @CreateDateColumn({ type: 'datetime' })
  signed_at: Date;

  @CreateDateColumn({ type: 'datetime' })
  created_at: Date;
}
