import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/**
 * Blocks all Xero integration endpoints unless ENABLE_XERO_INTEGRATION === 'true'.
 * Ensures production remains completely isolated even on shared branches.
 */
@Injectable()
export class XeroTestingOnlyGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    if (process.env.ENABLE_XERO_INTEGRATION !== 'true') {
      throw new ForbiddenException('Xero integration is disabled in this environment (testing-only).');
    }
    return true;
  }
}
