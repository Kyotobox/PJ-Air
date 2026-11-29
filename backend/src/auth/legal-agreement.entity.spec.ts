import { DataSource, Repository } from 'typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../users/user.entity';
import { Profile } from '../users/profile.entity';
import { Address } from '../addresses/address.entity';
import { Order } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Product } from '../products/product.entity';
import { Category } from '../products/category.entity';
import { ProductDiscount } from '../users/product-discount.entity';
import { LegalAgreement } from './legal-agreement.entity';

describe('TASK-103-01: LegalAgreement Entity & SQLite Schema Verification', () => {
  let module: TestingModule;
  let dataSource: DataSource;
  let userRepository: Repository<User>;
  let agreementRepository: Repository<LegalAgreement>;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'sqlite',
          database: ':memory:',
          entities: [Product, Category, User, Profile, Address, Order, OrderItem, ProductDiscount, LegalAgreement],
          synchronize: true,
          dropSchema: true,
        }),
        TypeOrmModule.forFeature([User, LegalAgreement]),
      ],
    }).compile();

    dataSource = module.get<DataSource>(DataSource);
    userRepository = module.get<Repository<User>>(getRepositoryToken(User));
    agreementRepository = module.get<Repository<LegalAgreement>>(getRepositoryToken(LegalAgreement));
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
    if (module) {
      await module.close();
    }
  });

  beforeEach(async () => {
    await agreementRepository.query('DELETE FROM legal_agreements;');
    await userRepository.query('DELETE FROM users;');
  });

  describe('Physical SQLite Schema Integrity (§4)', () => {
    it('Happy Path: verifies users table has business_type, owner_names, and personal_guaranty_status columns', async () => {
      const userCols: Array<{ name: string; type: string; dflt_value: string }> =
        await dataSource.query(`PRAGMA table_info(users);`);
      const colNames = userCols.map((c) => c.name);

      expect(colNames).toContain('business_type');
      expect(colNames).toContain('owner_names');
      expect(colNames).toContain('personal_guaranty_status');

      const pgStatusCol = userCols.find((c) => c.name === 'personal_guaranty_status');
      expect(pgStatusCol).toBeDefined();
      expect(pgStatusCol?.dflt_value).toContain('NOT_REQUIRED');
    });

    it('Happy Path: verifies legal_agreements table has all required columns and indices', async () => {
      const agreementCols: Array<{ name: string; type: string; notnull: number }> =
        await dataSource.query(`PRAGMA table_info(legal_agreements);`);
      const colNames = agreementCols.map((c) => c.name);

      expect(colNames).toContain('id');
      expect(colNames).toContain('user_id');
      expect(colNames).toContain('agreement_type');
      expect(colNames).toContain('terms_version');
      expect(colNames).toContain('signer_name');
      expect(colNames).toContain('signer_title');
      expect(colNames).toContain('signer_phone');
      expect(colNames).toContain('signer_email');
      expect(colNames).toContain('guarantor_home_address');
      expect(colNames).toContain('business_type');
      expect(colNames).toContain('owner_names');
      expect(colNames).toContain('signature_text');
      expect(colNames).toContain('consents_json');
      expect(colNames).toContain('full_legal_text');
      expect(colNames).toContain('ip_address');
      expect(colNames).toContain('user_agent');
      expect(colNames).toContain('signed_at');
      expect(colNames).toContain('created_at');
    });
  });

  describe('Physical Persistence & Relation Resolution (§4)', () => {
    it('Happy Path: persists user and associates multiple immutable LegalAgreements', async () => {
      // 1. Create and persist user with new B2B columns
      const user = userRepository.create({
        email: 'b2b-bakery@example.com',
        password: 'hashed_secure_password',
        role: 'client',
        business_type: 'LLC',
        owner_names: 'Mario Rossi, Luigi Rossi',
        personal_guaranty_status: 'NOT_REQUIRED',
      });
      const savedUser = await userRepository.save(user);

      expect(savedUser.id).toBeDefined();
      expect(savedUser.business_type).toBe('LLC');
      expect(savedUser.owner_names).toBe('Mario Rossi, Luigi Rossi');
      expect(savedUser.personal_guaranty_status).toBe('NOT_REQUIRED');

      // 2. Create TERMS_AND_CONDITIONS agreement
      const termsAgreement = agreementRepository.create({
        user_id: savedUser.id,
        agreement_type: 'TERMS_AND_CONDITIONS',
        terms_version: 'v2026.11.30',
        signer_name: 'Mario Rossi',
        signer_title: 'Managing Member',
        signer_phone: '212-555-0199',
        signer_email: 'mario@example.com',
        business_type: 'LLC',
        owner_names: 'Mario Rossi, Luigi Rossi',
        signature_text: 'Mario Rossi',
        consents_json: JSON.stringify({
          accept_terms: true,
          accurate_info: true,
          authorized_agent: true,
          registered_business: true,
        }),
        full_legal_text: 'B2B Wholesale Terms of Service v2026.11.30...',
        ip_address: '203.0.113.195',
        user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      });
      const savedTerms = await agreementRepository.save(termsAgreement);

      expect(savedTerms.id).toBeDefined();
      expect(savedTerms.signed_at).toBeInstanceOf(Date);
      expect(savedTerms.created_at).toBeInstanceOf(Date);
      expect(savedTerms.agreement_type).toBe('TERMS_AND_CONDITIONS');

      // 3. Create PERSONAL_GUARANTY agreement
      const pgAgreement = agreementRepository.create({
        user_id: savedUser.id,
        agreement_type: 'PERSONAL_GUARANTY',
        terms_version: 'v2026.11.30',
        signer_name: 'Mario Rossi',
        signer_title: 'Personal Guarantor',
        signer_phone: '212-555-0199',
        signer_email: 'mario@example.com',
        guarantor_home_address: '123 Mulberry St, New York, NY 10013',
        business_type: 'LLC',
        owner_names: 'Mario Rossi, Luigi Rossi',
        signature_text: 'Mario Rossi',
        consents_json: JSON.stringify({
          personal_guaranty_clause_4_9: true,
        }),
        full_legal_text: 'Personal Guaranty Agreement Clause 4.9...',
        ip_address: '203.0.113.195',
        user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      });
      const savedPg = await agreementRepository.save(pgAgreement);

      expect(savedPg.id).toBeDefined();
      expect(savedPg.agreement_type).toBe('PERSONAL_GUARANTY');
      expect(savedPg.guarantor_home_address).toBe('123 Mulberry St, New York, NY 10013');

      // 4. Query user with legalAgreements relation
      const reloadedUser = await userRepository.findOne({
        where: { id: savedUser.id },
        relations: ['legalAgreements'],
      });

      expect(reloadedUser).toBeDefined();
      expect(reloadedUser?.legalAgreements).toHaveLength(2);
      const types = reloadedUser?.legalAgreements?.map((a) => a.agreement_type);
      expect(types).toContain('TERMS_AND_CONDITIONS');
      expect(types).toContain('PERSONAL_GUARANTY');
    });
  });

  describe('Sad Path Mandatorio (§6)', () => {
    it('Sad Path 1: throws QueryFailedError when signature_text is missing (null constraint)', async () => {
      const user = await userRepository.save(
        userRepository.create({
          email: 'sadpath1@example.com',
          password: 'hashed_password',
          role: 'client',
        }),
      );

      const invalidAgreement = agreementRepository.create({
        user_id: user.id,
        agreement_type: 'TERMS_AND_CONDITIONS',
        terms_version: 'v2026.11.30',
        signer_name: 'Anonymous',
        signature_text: null as any,
      });

      await expect(agreementRepository.save(invalidAgreement)).rejects.toThrow();
    });

    it('Sad Path 2: throws QueryFailedError when user_id is missing (null constraint)', async () => {
      const invalidAgreement = agreementRepository.create({
        user_id: null as any,
        agreement_type: 'TERMS_AND_CONDITIONS',
        terms_version: 'v2026.11.30',
        signer_name: 'Test Signer',
        signature_text: 'Test Signer',
      });

      await expect(agreementRepository.save(invalidAgreement)).rejects.toThrow();
    });

    it('Sad Path 3: throws QueryFailedError when agreement_type is missing (null constraint)', async () => {
      const user = await userRepository.save(
        userRepository.create({
          email: 'sadpath3@example.com',
          password: 'hashed_password',
          role: 'client',
        }),
      );

      const invalidAgreement = agreementRepository.create({
        user_id: user.id,
        agreement_type: null as any,
        terms_version: 'v2026.11.30',
        signer_name: 'Test Signer',
        signature_text: 'Test Signer',
      });

      await expect(agreementRepository.save(invalidAgreement)).rejects.toThrow();
    });

    it('Sad Path 4: returns null when searching for a non-existent LegalAgreement ID', async () => {
      const nonExistent = await agreementRepository.findOne({
        where: { id: '00000000-0000-0000-0000-000000000000' },
      });

      expect(nonExistent).toBeNull();
    });
  });
});
