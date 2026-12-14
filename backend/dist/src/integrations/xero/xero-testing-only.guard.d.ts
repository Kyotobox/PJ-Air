import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class XeroTestingOnlyGuard implements CanActivate {
    canActivate(_context: ExecutionContext): boolean;
}
