import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { DevtoolsController } from './devtools.controller';
import { DevtoolsService } from './devtools.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';

describe('DevtoolsController', () => {
  let controller: DevtoolsController;
  let service: DevtoolsService;
  let originalEnv: string | undefined;

  beforeEach(async () => {
    originalEnv = process.env.NODE_ENV;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DevtoolsController],
      providers: [
        Reflector,
        {
          provide: DevtoolsService,
          useValue: {
            seedProducts: jest.fn().mockResolvedValue({ message: 'Success' }),
            seedAdmin: jest.fn().mockResolvedValue({ message: 'Success' }),
            seedReports: jest.fn().mockResolvedValue({ message: 'Success' }),
          },
        },
      ],
    }).compile();

    controller = module.get<DevtoolsController>(DevtoolsController);
    service = module.get<DevtoolsService>(DevtoolsService);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Non-Production Execution', () => {
    it('should delegate seed endpoints to DevtoolsService when NODE_ENV !== production', async () => {
      process.env.NODE_ENV = 'test';

      await expect(controller.seed()).resolves.toEqual({ message: 'Success' });
      await expect(controller.seedAdmin()).resolves.toEqual({ message: 'Success' });
      await expect(controller.seedReports()).resolves.toEqual({ message: 'Success' });

      expect(service.seedProducts).toHaveBeenCalledTimes(1);
      expect(service.seedAdmin).toHaveBeenCalledTimes(1);
      expect(service.seedReports).toHaveBeenCalledTimes(1);
    });
  });

  describe('Production Environment Security (Unit)', () => {
    it('should throw ForbiddenException when executing devtools endpoints in production (NODE_ENV === "production")', async () => {
      process.env.NODE_ENV = 'production';

      await expect(controller.seed()).rejects.toThrow(ForbiddenException);
      await expect(controller.seedAdmin()).rejects.toThrow(ForbiddenException);
      await expect(controller.seedReports()).rejects.toThrow(ForbiddenException);

      expect(service.seedProducts).not.toHaveBeenCalled();
      expect(service.seedAdmin).not.toHaveBeenCalled();
      expect(service.seedReports).not.toHaveBeenCalled();
    });

    it('should exclude DevtoolsModule from AppModule imports when NODE_ENV === "production"', () => {
      process.env.NODE_ENV = 'production';
      jest.isolateModules(() => {
        jest.doMock('../auth/firebase-admin.util', () => ({}));
        const { AppModule } = require('../app.module');
        const { DevtoolsModule } = require('./devtools.module');
        const imports = Reflect.getMetadata('imports', AppModule) || [];
        expect(imports).not.toContain(DevtoolsModule);
      });
    });

    it('should include DevtoolsModule in AppModule imports when NODE_ENV !== "production"', () => {
      process.env.NODE_ENV = 'test';
      jest.isolateModules(() => {
        jest.doMock('../auth/firebase-admin.util', () => ({}));
        const { AppModule } = require('../app.module');
        const { DevtoolsModule } = require('./devtools.module');
        const imports = Reflect.getMetadata('imports', AppModule) || [];
        expect(imports).toContain(DevtoolsModule);
      });
    });
  });

  describe('Security Guards & RBAC', () => {
    const makeContext = (
      handler: Function,
      req: { headers?: Record<string, string>; user?: { role?: string }; method?: string },
    ): ExecutionContext =>
      ({
        getHandler: () => handler,
        getClass: () => DevtoolsController,
        switchToHttp: () => ({
          getRequest: () => req,
        }),
      }) as unknown as ExecutionContext;

    it('should decorate DevtoolsController with AuthGuard, RolesGuard, and @Roles("admin")', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, DevtoolsController);
      const roles = Reflect.getMetadata(ROLES_KEY, DevtoolsController);

      expect(guards).toEqual([AuthGuard, RolesGuard]);
      expect(roles).toEqual(['admin']);
    });

    it('should reject unauthenticated requests via AuthGuard', async () => {
      const authGuard = new AuthGuard();
      const ctx = makeContext(DevtoolsController.prototype.seed, {
        headers: {},
        method: 'POST',
      });

      await expect(authGuard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    });

    it('should reject non-admin roles (client, auditor) via RolesGuard', () => {
      const rolesGuard = new RolesGuard(new Reflector());

      const clientCtx = makeContext(DevtoolsController.prototype.seed, {
        user: { role: 'client' },
        method: 'POST',
      });
      expect(() => rolesGuard.canActivate(clientCtx)).toThrow(ForbiddenException);

      const auditorCtx = makeContext(DevtoolsController.prototype.seedAdmin, {
        user: { role: 'auditor' },
        method: 'POST',
      });
      expect(() => rolesGuard.canActivate(auditorCtx)).toThrow(ForbiddenException);
    });

    it('should allow admin role via RolesGuard', () => {
      const rolesGuard = new RolesGuard(new Reflector());
      const adminCtx = makeContext(DevtoolsController.prototype.seedReports, {
        user: { role: 'admin' },
        method: 'POST',
      });

      expect(rolesGuard.canActivate(adminCtx)).toBe(true);
    });
  });
});
