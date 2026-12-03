import { Entity, Column, PrimaryGeneratedColumn, OneToOne, JoinColumn, OneToMany } from 'typeorm';
import { Address } from '../addresses/address.entity';
import { Order } from '../orders/order.entity';
import { ProductDiscount } from './product-discount.entity';
import { Profile } from './profile.entity';
import { LegalAgreement } from '../auth/legal-agreement.entity';

export type UserRole = 'client' | 'admin' | 'delivery' | 'produccion' | 'auditor';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false }) // Hide password by default
  password: string;

  @Column({ default: 'client' })
  role: 'client' | 'admin' | 'delivery' | 'produccion' | 'auditor';

  @OneToOne(() => Profile, (profile) => profile.user, { cascade: true })
  profile: Profile;

  @OneToMany(() => Address, (address) => address.user)
  addresses: Address[];

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];

  @Column('decimal', { precision: 5, scale: 2, default: 0 })
  general_discount: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  delivery_fee: number;

  @Column({ default: 'cash' })
  account_type: 'cash' | 'credit';

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  credit_limit: number;

  @Column({ default: false })
  credit_override: boolean;

  @Column({ default: false })
  credit_blocked: boolean;

  @Column({ nullable: true })
  stripe_customer_id: string;

  @Column({ type: 'varchar', nullable: true })
  tax_id?: string | null;

  @Column({ type: 'varchar', default: 'NONE' })
  st120_status: string;

  @Column({ type: 'varchar', nullable: true })
  st120_document_url?: string | null;

  @Column({ type: 'varchar', nullable: true })
  st120_pdf_url?: string | null;

  @Column({ type: 'boolean', default: false })
  tax_exempt: boolean;

  @Column({ type: 'varchar', nullable: true })
  legal_business_name?: string | null;

  @Column({ type: 'varchar', nullable: true })
  dba?: string | null;

  @Column({ type: 'varchar', nullable: true })
  ein?: string | null;

  @Column({ type: 'text', nullable: true })
  business_address?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_name?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_title?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_phone?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signer_email?: string | null;

  @Column({ type: 'varchar', default: 'v2026.10.29', nullable: true })
  terms_version?: string | null;

  @Column({ type: 'datetime', nullable: true })
  accepted_at?: Date | null;

  @Column({ type: 'varchar', nullable: true })
  ip_address?: string | null;

  @Column({ type: 'varchar', nullable: true })
  signature_text?: string | null;

  @Column({ type: 'varchar', nullable: true })
  card_last4?: string | null;

  @Column({ type: 'varchar', nullable: true })
  stripe_payment_method_id?: string | null;

  @Column({ type: 'boolean', default: false })
  check_enabled: boolean;

  @Column({ type: 'boolean', default: false })
  ach_enabled: boolean;

  @Column({ type: 'boolean', default: false })
  zelle_enabled: boolean;

  @Column({ type: 'boolean', default: false })
  free_delivery_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'varchar', nullable: true, select: false })
  reset_password_token?: string | null;

  @Column({ type: 'datetime', nullable: true, select: false })
  reset_password_expires?: Date | null;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  credit_balance: number;

  @Column('decimal', { precision: 10, scale: 2, nullable: true })
  min_order_amount?: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  utm_source?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  utm_medium?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  utm_campaign?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  utm_content?: string | null;

  @Column({ type: 'varchar', length: 30, default: 'APPROVED' })
  account_status: string;

  @Column({ type: 'varchar', nullable: true })
  business_type?: string | null;

  @Column({ type: 'text', nullable: true })
  owner_names?: string | null;

  @Column({ type: 'varchar', default: 'NOT_REQUIRED' })
  personal_guaranty_status: string;

  @OneToMany(() => LegalAgreement, (la) => la.user)
  legalAgreements: LegalAgreement[];

  @OneToMany(() => ProductDiscount, (pd) => pd.user)
  productDiscounts: ProductDiscount[];
}
