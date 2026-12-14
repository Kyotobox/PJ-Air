import {
  Module,
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard } from '../../auth/auth.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { XeroTestingOnlyGuard } from './xero-testing-only.guard';
import { XeroService } from './xero.service';

@Controller(['integrations/xero', 'api/integrations/xero'])
@UseGuards(XeroTestingOnlyGuard)
export class XeroController {
  constructor(private readonly xeroService: XeroService) {}

  @Get('authorize')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  authorize(
    @Query('environment') env?: 'demo' | 'production',
    @Query('redirect') shouldRedirect?: string,
    @Res() res?: any,
  ) {
    const url = this.xeroService.getAuthorizationUrl(env);
    if (shouldRedirect === 'true' && res && typeof res.redirect === 'function') {
      return res.redirect(url);
    }
    if (res && typeof res.json === 'function') {
      return res.json({ url });
    }
    return { url };
  }

  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('state') state?: string,
    @Query('error') oauthError?: string,
    @Res() res?: any,
  ) {
    const frontendBase = (process.env.FRONTEND_URL || 'https://testing.jhoanes.com').replace(/\/$/, '');

    if (oauthError) {
      if (res && typeof res.redirect === 'function') {
        return res.redirect(
          `${frontendBase}/admin/settings?xero=error&reason=${encodeURIComponent(oauthError)}`,
        );
      }
      throw new BadRequestException(`Xero authorization error: ${oauthError}`);
    }

    if (!code || !code.trim()) {
      throw new BadRequestException('Authorization code is required');
    }

    const { env } = this.xeroService.verifySignedState(state);
    const tokenRecord = await this.xeroService.exchangeCodeForTokens(code, env);

    if (res && typeof res.redirect === 'function') {
      return res.redirect(`${frontendBase}/admin/settings?xero=connected`);
    }

    return {
      success: true,
      message: 'Xero integration authenticated successfully',
      data: {
        environment: tokenRecord.environment,
        tenantId: tokenRecord.tenant_id,
        tenantName: tokenRecord.tenant_name,
        expiresAt: tokenRecord.expires_at,
      },
    };
  }

  @Get('status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async status(@Query('environment') env?: 'demo' | 'production') {
    return this.xeroService.getConnectionStatus(env);
  }

  @Post('refresh')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async refresh(@Body('environment') env?: 'demo' | 'production') {
    const refreshed = await this.xeroService.refreshAccessToken(env);
    return {
      success: true,
      message: 'Xero token refreshed successfully',
      data: {
        environment: refreshed.environment,
        tenantId: refreshed.tenant_id,
        expiresAt: refreshed.expires_at,
      },
    };
  }

  @Post('disconnect')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async disconnect(@Body('environment') env?: 'demo' | 'production') {
    await this.xeroService.disconnect(env);
    return {
      success: true,
      message: 'Xero integration disconnected successfully',
    };
  }

  @Get('accounts')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async accounts(@Query('environment') env?: 'demo' | 'production') {
    const items = await this.xeroService.getAccounts(env);
    return { accounts: items };
  }

  @Post('sync')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async sync(
    @Body()
    body: {
      environment?: 'demo' | 'production';
      limit?: number;
      startDate?: string;
      endDate?: string;
      accountCode?: string;
      taxType?: string;
    },
  ) {
    return this.xeroService.syncData(body || {});
  }

  @Get('logs')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async logs(@Query('limit') limit?: string) {
    const items = await this.xeroService.getSyncLogs(limit ? parseInt(limit, 10) : 50);
    return { logs: items };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([])],
  controllers: [XeroController],
  providers: [XeroService, XeroTestingOnlyGuard],
  exports: [XeroService],
})
export class XeroModule {}
