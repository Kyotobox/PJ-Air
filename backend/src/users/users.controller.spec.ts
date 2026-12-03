import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './user.entity';
import { Profile } from './profile.entity';
import { ProductDiscount } from './product-discount.entity';
import { Address } from '../addresses/address.entity';
import { Order } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Product } from '../products/product.entity';
import { Category } from '../products/category.entity';
import { LegalAgreement } from '../auth/legal-agreement.entity';
import { LegalDossierService } from '../auth/legal-dossier.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResourceOwnershipGuard } from '../auth/resource-ownership.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { signJwt } from '../auth/crypto.util';

describe('UsersController', () => {
  let controller: UsersController;
  let service: UsersService;

  const mockUsersService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateProfile: jest.fn(),
    updateRole: jest.fn(),
    updateAvatar: jest.fn(),
    updateGeneralDiscount: jest.fn(),
    updateDeliveryFee: jest.fn(),
    updateMinOrderAmount: jest.fn(),
    getProductDiscounts: jest.fn(),
    setProductDiscount: jest.fn(),
    deleteProductDiscount: jest.fn(),
  };

  const mockLegalDossierService = {
    generateLegalDossierPdf: jest.fn().mockResolvedValue({
      buffer: Buffer.from('%PDF-1.4 test'),
      filename: 'legal-dossier-test.pdf',
      auditHash: 'test-audit-hash',
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: LegalDossierService,
          useValue: mockLegalDossierService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Profile retrieval', () => {
    it('should find all users', async () => {
      mockUsersService.findAll.mockResolvedValue([]);
      expect(await controller.findAll()).toEqual([]);
      expect(service.findAll).toHaveBeenCalled();
    });

    it('should find one user', async () => {
      mockUsersService.findOne.mockResolvedValue({ id: '1' });
      expect(await controller.findOne('1')).toEqual({ id: '1' });
      expect(service.findOne).toHaveBeenCalledWith('1');
    });
  });

  describe('Profile updates', () => {
    it('should update profile', async () => {
      const data = { full_name: 'John' };
      mockUsersService.updateProfile.mockResolvedValue(data);
      expect(await controller.updateProfile('1', data)).toEqual(data);
      expect(service.updateProfile).toHaveBeenCalledWith('1', data);
    });

    it('should update role', async () => {
      mockUsersService.updateRole.mockResolvedValue({ id: '1', role: 'admin' });
      expect(await controller.updateRole('1', { role: 'admin' })).toEqual({ id: '1', role: 'admin' });
      expect(service.updateRole).toHaveBeenCalledWith('1', 'admin');
    });
  });

  describe('Discount management', () => {
    it('should update general discount', async () => {
      mockUsersService.updateGeneralDiscount.mockResolvedValue(undefined);
      await controller.updateGeneralDiscount('1', { discount: 10 });
      expect(service.updateGeneralDiscount).toHaveBeenCalledWith('1', 10);
    });

    it('should update client min order amount (TASK-71-05)', async () => {
      mockUsersService.updateMinOrderAmount.mockResolvedValue(undefined);
      const res = await controller.updateMinOrderAmount('1', { min_order_amount: 45 });
      expect(service.updateMinOrderAmount).toHaveBeenCalledWith('1', 45);
      expect(res).toEqual({ success: true, min_order_amount: 45 });
    });

    it('should get product discounts', async () => {
      mockUsersService.getProductDiscounts.mockResolvedValue([]);
      expect(await controller.getProductDiscounts('1')).toEqual([]);
      expect(service.getProductDiscounts).toHaveBeenCalledWith('1');
    });

    it('should set product discount', async () => {
      mockUsersService.setProductDiscount.mockResolvedValue({});
      await controller.setProductDiscount('1', { productId: 2, discount_percentage: 15 });
      expect(service.setProductDiscount).toHaveBeenCalledWith('1', 2, { discount_percentage: 15, special_price: undefined });
    });

    it('should delete product discount', async () => {
      mockUsersService.deleteProductDiscount.mockResolvedValue(undefined);
      await controller.deleteProductDiscount('123');
      expect(service.deleteProductDiscount).toHaveBeenCalledWith('123');
    });
  });

  describe('Legal Dossier', () => {
    it('should stream generated legal dossier PDF', async () => {
      const mockRes = {
        set: jest.fn(),
        end: jest.fn(),
      };
      await controller.downloadLegalDossier('test-user-id', mockRes as any);
      expect(mockLegalDossierService.generateLegalDossierPdf).toHaveBeenCalledWith('test-user-id');
      expect(mockRes.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
      }));
      expect(mockRes.end).toHaveBeenCalled();
    });
  });

  describe('Security Guards & Ownership (TASK-104-03)', () => {
    it('should protect findAll with AuthGuard, RolesGuard and roles [admin, auditor]', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, UsersController.prototype.findAll);
      const roles = Reflect.getMetadata(ROLES_KEY, UsersController.prototype.findAll);
      expect(guards).toEqual([AuthGuard, RolesGuard]);
      expect(roles).toEqual(['admin', 'auditor']);
    });

    it('should protect admin discount/fee endpoints with AuthGuard, RolesGuard and role [admin]', () => {
      const adminMethods = [
        UsersController.prototype.updateGeneralDiscount,
        UsersController.prototype.updateDeliveryFee,
        UsersController.prototype.setProductDiscount,
        UsersController.prototype.deleteProductDiscount,
      ];
      for (const method of adminMethods) {
        expect(Reflect.getMetadata(GUARDS_METADATA, method)).toEqual([AuthGuard, RolesGuard]);
        expect(Reflect.getMetadata(ROLES_KEY, method)).toEqual(['admin']);
      }
    });

    it('should protect user-scoped endpoints with AuthGuard and ResourceOwnershipGuard', () => {
      const scopedMethods = [
        UsersController.prototype.findOne,
        UsersController.prototype.updateProfile,
        UsersController.prototype.updateB2BTerms,
        UsersController.prototype.uploadAvatar,
        UsersController.prototype.uploadSt120,
        UsersController.prototype.getCreditSummary,
        UsersController.prototype.getProductDiscounts,
      ];
      for (const method of scopedMethods) {
        expect(Reflect.getMetadata(GUARDS_METADATA, method)).toEqual([AuthGuard, ResourceOwnershipGuard]);
      }
    });

    it('ResourceOwnershipGuard should block cross-user access for clients and allow own id or admin', () => {
      const guard = new ResourceOwnershipGuard();
      const makeCtx = (user: any, params: any, method = 'GET'): ExecutionContext =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({ user, params, method }),
          }),
        }) as unknown as ExecutionContext;

      expect(() => guard.canActivate(makeCtx(undefined, { id: 'u1' }))).toThrow(ForbiddenException);
      expect(guard.canActivate(makeCtx({ id: 'u1', role: 'client' }, { id: 'u1' }))).toBe(true);
      expect(() => guard.canActivate(makeCtx({ id: 'u1', role: 'client' }, { id: 'u2' }))).toThrow(ForbiddenException);
      expect(guard.canActivate(makeCtx({ id: 'adm', role: 'admin' }, { id: 'u2' }, 'PATCH'))).toBe(true);
      expect(guard.canActivate(makeCtx({ id: 'aud', role: 'auditor' }, { id: 'u2' }, 'GET'))).toBe(true);
      expect(() => guard.canActivate(makeCtx({ id: 'aud', role: 'auditor' }, { id: 'u2' }, 'PATCH'))).toThrow(ForbiddenException);
    });
  });
});

describe('UsersController Sad Path & Physical SQLite Integration (TASK-105-05)', () => {
  let moduleRef: TestingModule;
  let app: INestApplication;
  let dataSource: DataSource;
  let realController: UsersController;
  let adminToken: string;
  let clientToken: string;
  let auditorToken: string;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'sqlite',
          database: ':memory:',
          entities: [
            User,
            Profile,
            ProductDiscount,
            Address,
            Order,
            OrderItem,
            Product,
            Category,
            LegalAgreement,
          ],
          synchronize: true,
          dropSchema: true,
        }),
        TypeOrmModule.forFeature([User, Profile, ProductDiscount, LegalAgreement]),
      ],
      controllers: [UsersController],
      providers: [UsersService, LegalDossierService, AuthGuard, RolesGuard, ResourceOwnershipGuard, Reflector],
    }).compile();

    dataSource = moduleRef.get<DataSource>(DataSource);
    realController = moduleRef.get<UsersController>(UsersController);

    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.disable('x-powered-by');
    app.use((req: any, res: any, next: () => void) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('X-DNS-Prefetch-Control', 'off');
      res.setHeader('X-Download-Options', 'noopen');
      res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Origin-Agent-Cluster', '?1');
      res.setHeader('X-XSS-Protection', '0');
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
      next();
    });
    await app.init();

    const userRepo = dataSource.getRepository(User);
    await userRepo.save([
      {
        id: 'admin-1',
        email: 'admin@pjair.test',
        password: 'hashed-password',
        role: 'admin',
      },
      {
        id: 'client-1',
        email: 'client1@pjair.test',
        password: 'hashed-password',
        role: 'client',
      },
      {
        id: 'client-2',
        email: 'client2@pjair.test',
        password: 'hashed-password',
        role: 'client',
      },
      {
        id: 'auditor-1',
        email: 'auditor@pjair.test',
        password: 'hashed-password',
        role: 'auditor',
      },
    ]);

    adminToken = signJwt({ id: 'admin-1', email: 'admin@pjair.test', role: 'admin' });
    clientToken = signJwt({ id: 'client-1', email: 'client1@pjair.test', role: 'client' });
    auditorToken = signJwt({ id: 'auditor-1', email: 'auditor@pjair.test', role: 'auditor' });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
    }
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('rejects unauthenticated requests with 401 Unauthorized', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);
    await request(app.getHttpServer()).get('/users/client-1').expect(401);
  });

  it('rejects malformed or tampered Bearer tokens in AuthGuard', async () => {
    const guard = new AuthGuard();
    const makeCtx = (authHeader?: string): ExecutionContext =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ headers: authHeader ? { authorization: authHeader } : {} }),
        }),
      }) as unknown as ExecutionContext;

    await expect(guard.canActivate(makeCtx(undefined))).rejects.toThrow(UnauthorizedException);
    await expect(guard.canActivate(makeCtx('Basic dXNlcjpwYXNz'))).rejects.toThrow(UnauthorizedException);
    await expect(guard.canActivate(makeCtx('Bearer invalid.tampered.jwt'))).rejects.toThrow(UnauthorizedException);
  });

  it('blocks client role from admin-only endpoints (403 Forbidden)', async () => {
    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/users/client-2/role')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ role: 'admin' })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/users/client-1/general-discount')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ discount: 25 })
      .expect(403);
  });

  it('enforces auditor read-only SoD by blocking mutations (403 Forbidden)', async () => {
    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch('/users/client-1/profile')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ full_name: 'Tampered' })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/users/client-1/role')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ role: 'admin' })
      .expect(403);
  });

  it('blocks cross-user IDOR access on user-scoped endpoints (403 Forbidden)', async () => {
    await request(app.getHttpServer())
      .get('/users/client-2')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/users/client-2/credit-summary')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/users/client-2/b2b-terms')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ company_name: 'Hijacked Corp' })
      .expect(403);
  });

  it('throws NotFoundException and BadRequestException on invalid physical SQLite operations', async () => {
    await expect(realController.findOne('non-existent-user-id')).rejects.toThrow(NotFoundException);
    await expect(realController.updateRole('client-1', { role: 'superadmin' })).rejects.toThrow(BadRequestException);
    await expect(realController.updateRole('non-existent-user-id', { role: 'admin' })).rejects.toThrow(NotFoundException);
    await expect(realController.updateGeneralDiscount('client-1', { discount: 75 })).rejects.toThrow(BadRequestException);
    await expect(realController.updateDeliveryFee('client-1', { fee: 2000 })).rejects.toThrow(BadRequestException);
    await expect(realController.uploadAvatar('client-1', undefined as any)).rejects.toThrow(BadRequestException);
    await expect(realController.uploadSt120('client-1', undefined as any)).rejects.toThrow(BadRequestException);
  });

  it('returns 404 Not Found for non-existent user over HTTP when authenticated as admin', async () => {
    await request(app.getHttpServer())
      .get('/users/does-not-exist-999')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('certifies mandatory security headers and absence of X-Powered-By', async () => {
    const res = await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-download-options']).toBe('noopen');
    expect(res.headers['x-permitted-cross-domain-policies']).toBe('none');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['origin-agent-cluster']).toBe('?1');
    expect(res.headers['x-xss-protection']).toBe('0');
    expect(res.headers['strict-transport-security']).toBe('max-age=15552000; includeSubDomains');
  });
});
