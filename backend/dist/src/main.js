"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const platform_express_1 = require("@nestjs/platform-express");
const path_1 = require("path");
const config_1 = require("./config");
const common_1 = require("@nestjs/common");
const express_1 = require("express");
try {
    (0, config_1.initialize)();
}
catch (error) {
    console.error(error.message);
    process.exit(1);
}
const DEFAULT_ALLOWED_ORIGINS = [
    'https://app.jhoanes.com',
    'https://jhoanes.com',
    'https://www.jhoanes.com',
    'https://testing.jhoanes.com',
];
const DEV_ALLOWED_ORIGINS = [
    'http://localhost:3000',
    'http://localhost:3200',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3200',
];
function getAllowedOrigins() {
    const origins = new Set(DEFAULT_ALLOWED_ORIGINS);
    if (config_1.NODE_ENV !== 'production') {
        for (const devOrigin of DEV_ALLOWED_ORIGINS) {
            origins.add(devOrigin);
        }
    }
    const envOrigins = [
        process.env.ALLOWED_ORIGINS || '',
        process.env.FRONTEND_URL || '',
        config_1.SITE_URL || '',
    ]
        .join(',')
        .split(',')
        .map((o) => o.trim().replace(/\/$/, ''))
        .filter(Boolean);
    for (const origin of envOrigins) {
        origins.add(origin);
    }
    return origins;
}
function securityHeadersMiddleware(req, res, next) {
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
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; frame-ancestors 'self'; object-src 'none'");
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    if (config_1.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    }
    next();
}
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, new platform_express_1.ExpressAdapter());
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.use(securityHeadersMiddleware);
    const allowedOrigins = getAllowedOrigins();
    app.enableCors({
        origin: (origin, callback) => {
            if (!origin) {
                return callback(null, true);
            }
            const normalized = origin.replace(/\/$/, '');
            if (allowedOrigins.has(normalized)) {
                return callback(null, true);
            }
            return callback(new common_1.ForbiddenException(`CORS policy: origin '${origin}' is not allowed`), false);
        },
        credentials: true,
        methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
    });
    app.use((0, express_1.json)({ limit: '10mb' }));
    app.use((0, express_1.urlencoded)({ extended: true, limit: '10mb' }));
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
        forbidUnknownValues: false,
    }));
    const uploadsPath = (0, path_1.resolve)(config_1.UPLOAD_PATH);
    console.log('UPLOADS PATH RESOLVED TO:', uploadsPath);
    app.useStaticAssets(uploadsPath, {
        prefix: '/uploads',
    });
    await app.listen(config_1.PORT);
}
bootstrap();
//# sourceMappingURL=main.js.map