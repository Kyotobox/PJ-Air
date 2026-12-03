import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { LegalDossierService } from '../auth/legal-dossier.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResourceOwnershipGuard } from '../auth/resource-ownership.guard';
import { ROLES_KEY } from '../auth/roles.decorator';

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
