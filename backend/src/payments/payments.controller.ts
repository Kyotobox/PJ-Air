import {
  Controller, Post, Get, Delete, Body, Param, Headers, Req, HttpCode, HttpStatus, UseGuards,
  UnauthorizedException, ForbiddenException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { StripeService } from './stripe.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly stripeService: StripeService,
  ) {}

  private resolveAuthorizedUserId(req: any, requestedUserId?: string): string {
    const authUserId = req?.user?.id;
    if (!authUserId) {
      throw new UnauthorizedException('Authenticated user is required');
    }
    if (requestedUserId && requestedUserId !== authUserId && req.user?.role !== 'admin') {
      throw new ForbiddenException('Cannot perform payment operation for another user');
    }
    return req.user?.role === 'admin' && requestedUserId ? requestedUserId : authUserId;
  }

  @Post('create-setup-intent')
  @UseGuards(AuthGuard)
  async createSetupIntentWholesale(
    @Body() body: { customerId?: string; userId?: string; ein?: string; terms_version?: string; metadata?: Record<string, any> },
    @Req() req: any,
  ) {
    const userId = this.resolveAuthorizedUserId(req, body?.userId);
    let customerId = body?.customerId;
    if (!customerId) {
      const customer = await this.paymentsService.getOrCreateCustomer(userId);
      customerId = customer.id;
    }
    return this.stripeService.createSetupIntent({
      customerId,
      userId,
      ein: body?.ein,
      terms_version: body?.terms_version,
      metadata: body?.metadata,
    });
  }

  @Post('create-intent')
  @UseGuards(AuthGuard)
  async createIntent(
    @Body() body: {
      amount: number;
      currency?: string;
      orderId?: string;
      userId?: string;
      customerEmail?: string;
      description?: string;
      customerId?: string;
      paymentMethodId?: string;
      saveCard?: boolean;
      paymentMethodType?: string;
    },
    @Req() req: any,
  ) {
    const userId = this.resolveAuthorizedUserId(req, body?.userId);
    let customerId = body?.customerId;
    if (!customerId) {
      const customer = await this.paymentsService.getOrCreateCustomer(userId);
      customerId = customer.id;
    }
    const { userId: _ignoredUserId, ...intentPayload } = body;
    return this.paymentsService.createPaymentIntent({
      ...intentPayload,
      customerId,
      customerEmail: body.customerEmail || req.user?.email,
    });
  }

  @Post('setup-intent')
  @UseGuards(AuthGuard)
  async createSetupIntent(@Req() req: any) {
    return this.paymentsService.createSetupIntent(req.user.id);
  }

  @Get('payment-methods')
  @UseGuards(AuthGuard)
  async getPaymentMethods(@Req() req: any) {
    return this.paymentsService.getPaymentMethods(req.user.id);
  }

  @Delete('payment-methods/:id')
  @UseGuards(AuthGuard)
  async deletePaymentMethod(@Param('id') id: string, @Req() req: any) {
    return this.paymentsService.deletePaymentMethod(req.user.id, id);
  }

  @Post('customer-portal')
  @UseGuards(AuthGuard)
  async createCustomerPortal(@Req() req: any) {
    return this.paymentsService.createCustomerPortalSession(req.user.id);
  }

  @Post('create-settlement-link')
  @UseGuards(AuthGuard)
  async createSettlementLink(
    @Body() body: { orderId?: string; clientId?: string; clientEmail?: string; paymentMethod?: string },
    @Req() req: any,
  ) {
    if (req.user?.role !== 'admin' && body.clientId && body.clientId !== req.user.id) {
      body.clientId = req.user.id;
    }
    return this.paymentsService.createSettlementLink(body);
  }

  @Post('refund')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async createRefund(
    @Body() body: { orderId: string; amount?: number; reason?: string },
  ) {
    return this.paymentsService.createRefund(body);
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string,
    @Body() body: any,
  ) {
    const rawPayload = req.rawBody || body;
    return this.paymentsService.handleWebhook(rawPayload, signature);
  }
}
