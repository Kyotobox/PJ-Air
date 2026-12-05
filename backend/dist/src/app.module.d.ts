import { OnModuleInit, CanActivate, ExecutionContext } from '@nestjs/common';
import { DataSource } from 'typeorm';
export declare class RateLimitGuard implements CanActivate {
    private readonly store;
    private readonly ttlMs;
    private readonly defaultMax;
    private readonly authMax;
    private readonly resetMax;
    constructor();
    canActivate(context: ExecutionContext): boolean;
}
export declare class AppModule implements OnModuleInit {
    private readonly dataSource;
    private readonly logger;
    constructor(dataSource: DataSource);
    onModuleInit(): Promise<void>;
}
