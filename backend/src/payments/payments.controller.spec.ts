import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { StripeService } from './stripe.service';
import { AuthGuard } from '../auth/auth.guard';

describe('PaymentsController', () => {
  let controller: PaymentsController;
  let mockPaymentsService: any;
  let mockStripeService: any;

  beforeEach(async () => {
    mockPaymentsService = {
      createPaymentIntent: jest.fn(),
      createSetupIntent: jest.fn(),
      getOrCreateCustomer: jest.fn(),
      getPaymentMethods: jest.fn(),
      deletePaymentMethod: jest.fn(),
      createCustomerPortalSession: jest.fn(),
      createSettlementLink: jest.fn(),
      createRefund: jest.fn(),
      handleWebhook: jest.fn(),
    };

    mockStripeService = {
      createSetupIntent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [
        Reflector,
        { provide: PaymentsService, useValue: mockPaymentsService },
        { provide: StripeService, useValue: mockStripeService },
      ],
    }).compile();

    controller = module.get<PaymentsController>(PaymentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('AuthGuard Metadata & Rejection', () => {
    it('should attach AuthGuard to createSetupIntentWholesale and createIntent', () => {
      const setupGuards = Reflect.getMetadata(
        GUARDS_METADATA,
        PaymentsController.prototype.createSetupIntentWholesale,
      );
      const intentGuards = Reflect.getMetadata(
        GUARDS_METADATA,
        PaymentsController.prototype.createIntent,
      );

      expect(setupGuards).toBeDefined();
      expect(setupGuards).toContain(AuthGuard);
      expect(intentGuards).toBeDefined();
      expect(intentGuards).toContain(AuthGuard);
    });

    it('AuthGuard should reject unauthenticated requests without Authorization header', async () => {
      const guard = new AuthGuard();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: {} }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('POST /payments/create-setup-intent', () => {
    it('should call stripeService.createSetupIntent with customerId, ein, and terms_version', async () => {
      mockStripeService.createSetupIntent.mockResolvedValue({
        client_secret: 'seti_test_secret_123',
        clientSecret: 'seti_test_secret_123',
        id: 'seti_test_123',
        customerId: 'cus_wholesale_1',
      });

      const body = {
        customerId: 'cus_wholesale_1',
        ein: '12-3456789',
        terms_version: 'v2026.10.29',
      };
      const req = { user: { id: 'user-1', role: 'client' } };

      const result = await controller.createSetupIntentWholesale(body, req);

      expect(mockStripeService.createSetupIntent).toHaveBeenCalledWith({
        customerId: 'cus_wholesale_1',
        userId: 'user-1',
        ein: '12-3456789',
        terms_version: 'v2026.10.29',
        metadata: undefined,
      });
      expect(result.client_secret).toBe('seti_test_secret_123');
    });

    it('should resolve customerId from paymentsService if customerId is not in body but user is logged in', async () => {
      mockPaymentsService.getOrCreateCustomer.mockResolvedValue({ id: 'cus_resolved_from_user' });
      mockStripeService.createSetupIntent.mockResolvedValue({
        client_secret: 'seti_resolved_secret',
        clientSecret: 'seti_resolved_secret',
        id: 'seti_resolved',
        customerId: 'cus_resolved_from_user',
      });

      const body = {
        ein: '99-8887776',
      };
      const req = { user: { id: 'user-logged-in', role: 'client' } };

      const result = await controller.createSetupIntentWholesale(body, req);

      expect(mockPaymentsService.getOrCreateCustomer).toHaveBeenCalledWith('user-logged-in');
      expect(mockStripeService.createSetupIntent).toHaveBeenCalledWith({
        customerId: 'cus_resolved_from_user',
        userId: 'user-logged-in',
        ein: '99-8887776',
        terms_version: undefined,
        metadata: undefined,
      });
      expect(result.client_secret).toBe('seti_resolved_secret');
    });

    it('should allow admin to create setup intent for a target userId', async () => {
      mockPaymentsService.getOrCreateCustomer.mockResolvedValue({ id: 'cus_target_1' });
      mockStripeService.createSetupIntent.mockResolvedValue({
        client_secret: 'seti_admin_secret',
        id: 'seti_admin_1',
      });

      await controller.createSetupIntentWholesale(
        { userId: 'target-user-1', ein: '11-2223334' },
        { user: { id: 'admin-1', role: 'admin' } },
      );

      expect(mockPaymentsService.getOrCreateCustomer).toHaveBeenCalledWith('target-user-1');
      expect(mockStripeService.createSetupIntent).toHaveBeenCalledWith({
        customerId: 'cus_target_1',
        userId: 'target-user-1',
        ein: '11-2223334',
        terms_version: undefined,
        metadata: undefined,
      });
    });

    it('should throw UnauthorizedException when req.user is missing (sad path)', async () => {
      await expect(
        controller.createSetupIntentWholesale({}, { user: undefined }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPaymentsService.getOrCreateCustomer).not.toHaveBeenCalled();
      expect(mockStripeService.createSetupIntent).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when non-admin user spoofs another userId (sad path)', async () => {
      await expect(
        controller.createSetupIntentWholesale(
          { userId: 'victim-user-2' },
          { user: { id: 'attacker-1', role: 'client' } },
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(mockPaymentsService.getOrCreateCustomer).not.toHaveBeenCalled();
      expect(mockStripeService.createSetupIntent).not.toHaveBeenCalled();
    });

    it('should propagate BadRequestException if stripeService throws (sad path)', async () => {
      mockPaymentsService.getOrCreateCustomer.mockResolvedValue({ id: '' });
      mockStripeService.createSetupIntent.mockRejectedValue(
        new BadRequestException('Customer ID is required to create a SetupIntent'),
      );

      await expect(
        controller.createSetupIntentWholesale({}, { user: { id: 'user-1', role: 'client' } }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('POST /payments/create-intent', () => {
    it('should resolve customerId from req.user.id and fallback customerEmail to req.user.email', async () => {
      mockPaymentsService.getOrCreateCustomer.mockResolvedValue({ id: 'cus_user_123' });
      mockPaymentsService.createPaymentIntent.mockResolvedValue({
        clientSecret: 'pi_secret_123',
        paymentIntentId: 'pi_123',
        amount: 100,
      });

      const result = await controller.createIntent(
        { amount: 100, orderId: 'order-1' },
        { user: { id: 'user-123', email: 'buyer@example.com', role: 'client' } },
      );

      expect(mockPaymentsService.getOrCreateCustomer).toHaveBeenCalledWith('user-123');
      expect(mockPaymentsService.createPaymentIntent).toHaveBeenCalledWith({
        amount: 100,
        orderId: 'order-1',
        customerId: 'cus_user_123',
        customerEmail: 'buyer@example.com',
      });
      expect(result.paymentIntentId).toBe('pi_123');
    });

    it('should throw UnauthorizedException when req.user is missing (sad path)', async () => {
      await expect(
        controller.createIntent({ amount: 50 }, { user: undefined }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPaymentsService.getOrCreateCustomer).not.toHaveBeenCalled();
      expect(mockPaymentsService.createPaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when non-admin user spoofs another userId (sad path)', async () => {
      await expect(
        controller.createIntent(
          { amount: 50, userId: 'victim-user-2' },
          { user: { id: 'attacker-1', role: 'client' } },
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(mockPaymentsService.getOrCreateCustomer).not.toHaveBeenCalled();
      expect(mockPaymentsService.createPaymentIntent).not.toHaveBeenCalled();
    });
  });
});
