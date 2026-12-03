import { Controller, ForbiddenException, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { DevtoolsService } from './devtools.service';

@Controller('devtools')
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
export class DevtoolsController {
  constructor(private devtoolsService: DevtoolsService) {}

  private assertNotProduction(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Devtools endpoints are disabled in production');
    }
  }

  @Post('seed')
  async seed() {
    this.assertNotProduction();
    return this.devtoolsService.seedProducts();
  }

  @Post('seed-admin')
  async seedAdmin() {
    this.assertNotProduction();
    return this.devtoolsService.seedAdmin();
  }

  @Post('seed-reports')
  async seedReports() {
    this.assertNotProduction();
    return this.devtoolsService.seedReports();
  }
}
