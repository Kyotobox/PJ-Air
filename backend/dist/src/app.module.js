"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AppModule_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = exports.RateLimitGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const typeorm_1 = require("@nestjs/typeorm");
const schedule_1 = require("@nestjs/schedule");
const typeorm_2 = require("typeorm");
const config_1 = require("./config");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const users_module_1 = require("./users/users.module");
const products_module_1 = require("./products/products.module");
const orders_module_1 = require("./orders/orders.module");
const addresses_module_1 = require("./addresses/addresses.module");
const devtools_module_1 = require("./devtools/devtools.module");
const auth_module_1 = require("./auth/auth.module");
const system_configs_module_1 = require("./system-configs/system-configs.module");
const admin_actions_module_1 = require("./admin-actions/admin-actions.module");
const payments_module_1 = require("./payments/payments.module");
const mail_module_1 = require("./mail/mail.module");
const zones_module_1 = require("./zones/zones.module");
const credit_module_1 = require("./credit/credit.module");
const sms_module_1 = require("./sms/sms.module");
const collection_cron_module_1 = require("./cron/collection-cron.module");
const tax_module_1 = require("./tax/tax.module");
const logistics_module_1 = require("./logistics/logistics.module");
const feedback_module_1 = require("./feedback/feedback.module");
const banners_module_1 = require("./banners/banners.module");
const xero_module_1 = require("./integrations/xero/xero.module");
const product_entity_1 = require("./products/product.entity");
const category_entity_1 = require("./products/category.entity");
const user_entity_1 = require("./users/user.entity");
const profile_entity_1 = require("./users/profile.entity");
const address_entity_1 = require("./addresses/address.entity");
const order_entity_1 = require("./orders/order.entity");
const order_item_entity_1 = require("./orders/order-item.entity");
const product_discount_entity_1 = require("./users/product-discount.entity");
const system_config_entity_1 = require("./system-configs/system-config.entity");
const delivery_zone_entity_1 = require("./zones/delivery-zone.entity");
const check_payment_entity_1 = require("./payments/check-payment.entity");
const feedback_entity_1 = require("./feedback/feedback.entity");
const banner_entity_1 = require("./banners/banner.entity");
const address_geocache_entity_1 = require("./addresses/address-geocache.entity");
const admin_audit_log_entity_1 = require("./admin-actions/admin-audit-log.entity");
const delivery_incident_entity_1 = require("./orders/entities/delivery-incident.entity");
const legal_agreement_entity_1 = require("./auth/legal-agreement.entity");
let RateLimitGuard = class RateLimitGuard {
    store = new Map();
    ttlMs;
    defaultMax;
    authMax;
    resetMax;
    constructor() {
        this.ttlMs = Math.max(1000, Number(process.env.RATE_LIMIT_TTL_MS) || 60_000);
        this.defaultMax = Math.max(1, Number(process.env.RATE_LIMIT_MAX) || 120);
        this.authMax = Math.max(1, Number(process.env.RATE_LIMIT_AUTH_MAX) || 20);
        this.resetMax = Math.max(1, Number(process.env.RATE_LIMIT_RESET_MAX) || 5);
    }
    canActivate(context) {
        if (context.getType() !== 'http') {
            return true;
        }
        const req = context.switchToHttp().getRequest();
        const res = context.switchToHttp().getResponse();
        const path = req.originalUrl || req.url || '';
        const isResetRoute = path.includes('/auth/recover-password') || path.includes('/auth/reset-password');
        const isAuthRoute = path.includes('/auth/');
        const limit = isResetRoute ? this.resetMax : isAuthRoute ? this.authMax : this.defaultMax;
        const bucket = isResetRoute ? 'reset' : isAuthRoute ? 'auth' : 'general';
        const forwarded = req.headers?.['x-forwarded-for'];
        const clientIp = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined) ||
            req.ip ||
            req.socket?.remoteAddress ||
            'unknown';
        const key = `${clientIp}:${bucket}`;
        const now = Date.now();
        if (this.store.size > 5000) {
            for (const [k, v] of this.store.entries()) {
                if (v.resetAt <= now) {
                    this.store.delete(k);
                }
            }
        }
        let entry = this.store.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + this.ttlMs };
            this.store.set(key, entry);
        }
        entry.count += 1;
        const remaining = Math.max(0, limit - entry.count);
        const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);
        if (typeof res?.setHeader === 'function') {
            res.setHeader('X-RateLimit-Limit', String(limit));
            res.setHeader('X-RateLimit-Remaining', String(remaining));
            res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
        }
        if (entry.count > limit) {
            if (typeof res?.setHeader === 'function') {
                res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
            }
            throw new common_1.HttpException({
                statusCode: common_1.HttpStatus.TOO_MANY_REQUESTS,
                message: 'Too many requests. Please try again later.',
            }, common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
        return true;
    }
};
exports.RateLimitGuard = RateLimitGuard;
exports.RateLimitGuard = RateLimitGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], RateLimitGuard);
let AppModule = AppModule_1 = class AppModule {
    dataSource;
    logger = new common_1.Logger(AppModule_1.name);
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async onModuleInit() {
        this.logger.log('Application initialized. Running schema verification...');
        try {
            const qr = this.dataSource.createQueryRunner();
            try {
                await qr.query(`PRAGMA journal_mode = WAL;`);
                await qr.query(`PRAGMA busy_timeout = 10000;`);
                await qr.query(`PRAGMA synchronous = NORMAL;`);
            }
            catch (e) {
                this.logger.warn(`Could not set SQLite pragmas: ${e.message}`);
            }
            const orderCols = await qr.query(`PRAGMA table_info(orders);`);
            const orderColNames = orderCols.map((c) => c.name);
            if (!orderColNames.includes('stripe_payment_id')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN stripe_payment_id VARCHAR;`);
            }
            if (!orderColNames.includes('refunded_amount')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN refunded_amount DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('refund_reason')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN refund_reason VARCHAR;`);
            }
            if (!orderColNames.includes('credit_note_number')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN credit_note_number VARCHAR(50);`);
            }
            if (!orderColNames.includes('payment_due_date')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN payment_due_date VARCHAR;`);
            }
            if (!orderColNames.includes('zelle_reference')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN zelle_reference TEXT;`);
            }
            if (!orderColNames.includes('zelle_receipt_url')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN zelle_receipt_url TEXT;`);
            }
            if (!orderColNames.includes('pending_balance')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN pending_balance DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('invoice_number')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN invoice_number VARCHAR(50);`);
            }
            const userCols = await qr.query(`PRAGMA table_info(users);`);
            const userColNames = userCols.map((c) => c.name);
            if (!userColNames.includes('stripe_customer_id')) {
                await qr.query(`ALTER TABLE users ADD COLUMN stripe_customer_id VARCHAR;`);
            }
            if (!userColNames.includes('credit_blocked')) {
                await qr.query(`ALTER TABLE users ADD COLUMN credit_blocked BOOLEAN DEFAULT 0;`);
            }
            if (!userColNames.includes('tax_id')) {
                await qr.query(`ALTER TABLE users ADD COLUMN tax_id VARCHAR;`);
            }
            if (!userColNames.includes('st120_status')) {
                await qr.query(`ALTER TABLE users ADD COLUMN st120_status VARCHAR DEFAULT 'NONE';`);
            }
            if (!userColNames.includes('st120_document_url')) {
                await qr.query(`ALTER TABLE users ADD COLUMN st120_document_url VARCHAR;`);
            }
            if (!userColNames.includes('tax_exempt')) {
                await qr.query(`ALTER TABLE users ADD COLUMN tax_exempt BOOLEAN DEFAULT 0;`);
            }
            if (!userColNames.includes('min_order_amount')) {
                await qr.query(`ALTER TABLE users ADD COLUMN min_order_amount DECIMAL(10,2);`);
            }
            if (!userColNames.includes('legal_business_name')) {
                await qr.query(`ALTER TABLE users ADD COLUMN legal_business_name VARCHAR;`);
            }
            if (!userColNames.includes('dba')) {
                await qr.query(`ALTER TABLE users ADD COLUMN dba VARCHAR;`);
            }
            if (!userColNames.includes('ein')) {
                await qr.query(`ALTER TABLE users ADD COLUMN ein VARCHAR;`);
            }
            if (!userColNames.includes('business_address')) {
                await qr.query(`ALTER TABLE users ADD COLUMN business_address TEXT;`);
            }
            if (!userColNames.includes('signer_name')) {
                await qr.query(`ALTER TABLE users ADD COLUMN signer_name VARCHAR;`);
            }
            if (!userColNames.includes('signer_title')) {
                await qr.query(`ALTER TABLE users ADD COLUMN signer_title VARCHAR;`);
            }
            if (!userColNames.includes('signer_phone')) {
                await qr.query(`ALTER TABLE users ADD COLUMN signer_phone VARCHAR;`);
            }
            if (!userColNames.includes('signer_email')) {
                await qr.query(`ALTER TABLE users ADD COLUMN signer_email VARCHAR;`);
            }
            if (!userColNames.includes('terms_version')) {
                await qr.query(`ALTER TABLE users ADD COLUMN terms_version VARCHAR DEFAULT 'v2026.10.29';`);
            }
            if (!userColNames.includes('accepted_at')) {
                await qr.query(`ALTER TABLE users ADD COLUMN accepted_at DATETIME;`);
            }
            if (!userColNames.includes('ip_address')) {
                await qr.query(`ALTER TABLE users ADD COLUMN ip_address VARCHAR;`);
            }
            if (!userColNames.includes('signature_text')) {
                await qr.query(`ALTER TABLE users ADD COLUMN signature_text VARCHAR;`);
            }
            if (!userColNames.includes('card_last4')) {
                await qr.query(`ALTER TABLE users ADD COLUMN card_last4 VARCHAR;`);
            }
            if (!userColNames.includes('stripe_payment_method_id')) {
                await qr.query(`ALTER TABLE users ADD COLUMN stripe_payment_method_id VARCHAR;`);
            }
            if (!userColNames.includes('check_enabled')) {
                await qr.query(`ALTER TABLE users ADD COLUMN check_enabled BOOLEAN DEFAULT 0;`);
            }
            if (!userColNames.includes('ach_enabled')) {
                await qr.query(`ALTER TABLE users ADD COLUMN ach_enabled BOOLEAN DEFAULT 0;`);
            }
            if (!userColNames.includes('zelle_enabled')) {
                await qr.query(`ALTER TABLE users ADD COLUMN zelle_enabled BOOLEAN DEFAULT 0;`);
                await qr.query(`UPDATE users SET zelle_enabled = 1 WHERE role = 'client' AND (check_enabled = 1 OR ach_enabled = 1);`);
            }
            if (!userColNames.includes('free_delivery_enabled')) {
                await qr.query(`ALTER TABLE users ADD COLUMN free_delivery_enabled BOOLEAN DEFAULT 0;`);
            }
            if (!userColNames.includes('is_active')) {
                await qr.query(`ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT 1;`);
            }
            if (!userColNames.includes('credit_balance')) {
                await qr.query(`ALTER TABLE users ADD COLUMN credit_balance DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!userColNames.includes('utm_source')) {
                await qr.query(`ALTER TABLE users ADD COLUMN utm_source VARCHAR(100);`);
            }
            if (!userColNames.includes('utm_medium')) {
                await qr.query(`ALTER TABLE users ADD COLUMN utm_medium VARCHAR(100);`);
            }
            if (!userColNames.includes('utm_campaign')) {
                await qr.query(`ALTER TABLE users ADD COLUMN utm_campaign VARCHAR(100);`);
            }
            if (!userColNames.includes('utm_content')) {
                await qr.query(`ALTER TABLE users ADD COLUMN utm_content VARCHAR(100);`);
            }
            if (!userColNames.includes('business_type')) {
                await qr.query(`ALTER TABLE users ADD COLUMN business_type VARCHAR;`);
            }
            if (!userColNames.includes('owner_names')) {
                await qr.query(`ALTER TABLE users ADD COLUMN owner_names TEXT;`);
            }
            if (!userColNames.includes('personal_guaranty_status')) {
                await qr.query(`ALTER TABLE users ADD COLUMN personal_guaranty_status VARCHAR DEFAULT 'NOT_REQUIRED';`);
            }
            await qr.query(`
        CREATE TABLE IF NOT EXISTS check_payments (
          id VARCHAR PRIMARY KEY NOT NULL,
          order_id VARCHAR NOT NULL,
          user_id VARCHAR NOT NULL,
          amount DECIMAL(10,2) NOT NULL,
          check_number VARCHAR NOT NULL,
          bank_name VARCHAR NOT NULL,
          status VARCHAR NOT NULL DEFAULT 'PENDING_CLEARANCE',
          deposit_date DATETIME NOT NULL,
          estimated_clearance_date DATETIME NOT NULL,
          cleared_at DATETIME,
          bounced_at DATETIME,
          bounce_reason VARCHAR,
          reference_image_url VARCHAR,
          notes VARCHAR,
          created_at DATETIME DEFAULT (datetime('now')),
          updated_at DATETIME DEFAULT (datetime('now'))
        );
      `);
            const profileCols = await qr.query(`PRAGMA table_info(profiles);`);
            const profileColNames = profileCols.map((c) => c.name);
            if (!profileColNames.includes('phone_verified')) {
                await qr.query(`ALTER TABLE profiles ADD COLUMN phone_verified BOOLEAN DEFAULT 0;`);
            }
            if (!profileColNames.includes('tax_id')) {
                await qr.query(`ALTER TABLE profiles ADD COLUMN tax_id VARCHAR;`);
            }
            if (!profileColNames.includes('st120_status')) {
                await qr.query(`ALTER TABLE profiles ADD COLUMN st120_status VARCHAR DEFAULT 'NONE';`);
            }
            if (!profileColNames.includes('st120_document_url')) {
                await qr.query(`ALTER TABLE profiles ADD COLUMN st120_document_url VARCHAR;`);
            }
            if (!profileColNames.includes('tax_exempt')) {
                await qr.query(`ALTER TABLE profiles ADD COLUMN tax_exempt BOOLEAN DEFAULT 0;`);
            }
            if (!orderColNames.includes('tax_amount')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN tax_amount DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('tax_rate')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN tax_rate DECIMAL(5,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('tax_exempt')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN tax_exempt BOOLEAN DEFAULT 0;`);
            }
            if (!orderColNames.includes('tax_legend')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN tax_legend TEXT;`);
            }
            if (!orderColNames.includes('fee_amount')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN fee_amount DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('fee_method')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN fee_method VARCHAR;`);
            }
            if (!orderColNames.includes('is_complementary')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN is_complementary BOOLEAN DEFAULT 0;`);
            }
            if (!orderColNames.includes('store_credit_applied')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN store_credit_applied DECIMAL(10,2) DEFAULT 0;`);
            }
            if (!orderColNames.includes('wire_reference')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN wire_reference VARCHAR;`);
            }
            if (!orderColNames.includes('wire_receipt_url')) {
                await qr.query(`ALTER TABLE orders ADD COLUMN wire_receipt_url TEXT;`);
            }
            await qr.query(`DROP TABLE IF EXISTS scheduled_orders;`);
            await qr.query(`DROP TABLE IF EXISTS delivery_zones;`);
            await qr.query(`
        CREATE TABLE IF NOT EXISTS feedbacks (
          id VARCHAR PRIMARY KEY NOT NULL,
          user_id VARCHAR,
          category VARCHAR NOT NULL,
          message TEXT NOT NULL,
          status VARCHAR DEFAULT 'pending',
          created_at DATETIME DEFAULT (datetime('now'))
        );
      `);
            const addressCols = await qr.query(`PRAGMA table_info(addresses);`);
            const addressColNames = addressCols.map((c) => c.name);
            if (!addressColNames.includes('access_code')) {
                await qr.query(`ALTER TABLE addresses ADD COLUMN access_code TEXT;`);
            }
            if (!addressColNames.includes('has_key')) {
                await qr.query(`ALTER TABLE addresses ADD COLUMN has_key BOOLEAN DEFAULT 0;`);
            }
            if (!addressColNames.includes('key_location')) {
                await qr.query(`ALTER TABLE addresses ADD COLUMN key_location TEXT;`);
            }
            if (!addressColNames.includes('fridge_access_required')) {
                await qr.query(`ALTER TABLE addresses ADD COLUMN fridge_access_required BOOLEAN DEFAULT 0;`);
            }
            if (!addressColNames.includes('delivery_photos_json')) {
                await qr.query(`ALTER TABLE addresses ADD COLUMN delivery_photos_json TEXT;`);
            }
            await qr.query(`
        CREATE TABLE IF NOT EXISTS banners (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title VARCHAR NOT NULL,
          title_en VARCHAR,
          subtitle TEXT,
          subtitle_en TEXT,
          badge VARCHAR,
          badge_en VARCHAR,
          tag VARCHAR,
          tag_en VARCHAR,
          image_url VARCHAR NOT NULL,
          link_url VARCHAR DEFAULT '#catalogo',
          button_text VARCHAR DEFAULT 'Ver Productos',
          button_text_en VARCHAR DEFAULT 'Browse Catalog',
          display_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT (datetime('now')),
          updated_at DATETIME DEFAULT (datetime('now'))
        );
      `);
            await qr.query(`
        CREATE TABLE IF NOT EXISTS admin_audit_logs (
          id VARCHAR PRIMARY KEY,
          admin_id VARCHAR NOT NULL,
          admin_name VARCHAR NOT NULL,
          action VARCHAR NOT NULL,
          target_entity VARCHAR NOT NULL,
          target_id VARCHAR NOT NULL,
          previous_state_json TEXT,
          new_state_json TEXT,
          notes TEXT,
          ip_address VARCHAR,
          actor_role VARCHAR(20) DEFAULT 'admin',
          created_at DATETIME DEFAULT (datetime('now'))
        );
      `);
            const auditCols = await qr.query(`PRAGMA table_info(admin_audit_logs);`);
            const auditColNames = auditCols.map((c) => c.name);
            if (!auditColNames.includes('actor_role')) {
                await qr.query(`ALTER TABLE admin_audit_logs ADD COLUMN actor_role VARCHAR(20) DEFAULT 'admin';`);
            }
            await qr.query(`
        CREATE TABLE IF NOT EXISTS delivery_incidents (
          id VARCHAR PRIMARY KEY NOT NULL,
          order_id VARCHAR NOT NULL,
          user_id VARCHAR NOT NULL,
          product_id INTEGER NOT NULL,
          quantity INTEGER NOT NULL,
          reason_category VARCHAR(50) NOT NULL,
          description TEXT,
          photo_url VARCHAR,
          amount DECIMAL(10,2) NOT NULL,
          voucher_code VARCHAR(50) NOT NULL UNIQUE,
          status VARCHAR(30) NOT NULL DEFAULT 'pending_review',
          reviewed_by VARCHAR,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);
            await qr.query(`CREATE INDEX IF NOT EXISTS idx_delivery_incidents_order_id ON delivery_incidents(order_id);`);
            await qr.query(`CREATE INDEX IF NOT EXISTS idx_delivery_incidents_user_id ON delivery_incidents(user_id);`);
            await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_incidents_voucher_code ON delivery_incidents(voucher_code);`);
            await qr.query(`
        CREATE TABLE IF NOT EXISTS legal_agreements (
          id VARCHAR PRIMARY KEY NOT NULL,
          user_id VARCHAR NOT NULL,
          agreement_type VARCHAR NOT NULL,
          terms_version VARCHAR NOT NULL,
          signer_name VARCHAR NOT NULL,
          signer_title VARCHAR,
          signer_phone VARCHAR,
          signer_email VARCHAR,
          guarantor_home_address TEXT,
          business_type VARCHAR,
          owner_names TEXT,
          signature_text VARCHAR NOT NULL,
          consents_json TEXT,
          full_legal_text TEXT,
          ip_address VARCHAR,
          user_agent TEXT,
          signed_at DATETIME DEFAULT (datetime('now')),
          created_at DATETIME DEFAULT (datetime('now'))
        );
      `);
            await qr.query(`CREATE INDEX IF NOT EXISTS idx_legal_agreements_user_id ON legal_agreements(user_id);`);
            await qr.query(`CREATE INDEX IF NOT EXISTS idx_legal_agreements_type ON legal_agreements(agreement_type);`);
            await qr.release();
            this.logger.log('Schema verification completed successfully.');
        }
        catch (e) {
            this.logger.warn(`Schema verification warning: ${e.message}`);
        }
    }
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = AppModule_1 = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forRoot({
                type: 'sqlite',
                database: config_1.DATABASE_PATH,
                entities: [product_entity_1.Product, category_entity_1.Category, user_entity_1.User, profile_entity_1.Profile, address_entity_1.Address, address_geocache_entity_1.AddressGeocache, order_entity_1.Order, order_item_entity_1.OrderItem, product_discount_entity_1.ProductDiscount, system_config_entity_1.SystemConfig, delivery_zone_entity_1.DeliveryZone, check_payment_entity_1.CheckPayment, feedback_entity_1.Feedback, banner_entity_1.Banner, admin_audit_log_entity_1.AdminAuditLog, delivery_incident_entity_1.DeliveryIncident, legal_agreement_entity_1.LegalAgreement],
                synchronize: config_1.NODE_ENV !== 'production',
                logging: false,
            }),
            users_module_1.UsersModule,
            products_module_1.ProductsModule,
            orders_module_1.OrdersModule,
            addresses_module_1.AddressesModule,
            ...(config_1.NODE_ENV !== 'production' ? [devtools_module_1.DevtoolsModule] : []),
            auth_module_1.AuthModule,
            system_configs_module_1.SystemConfigsModule,
            admin_actions_module_1.AdminActionsModule,
            payments_module_1.PaymentsModule,
            mail_module_1.MailModule,
            zones_module_1.ZonesModule,
            credit_module_1.CreditModule,
            schedule_1.ScheduleModule.forRoot(),
            sms_module_1.SmsModule,
            collection_cron_module_1.CollectionCronModule,
            tax_module_1.TaxModule,
            logistics_module_1.LogisticsModule,
            feedback_module_1.FeedbackModule,
            banners_module_1.BannersModule,
            xero_module_1.XeroModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [
            app_service_1.AppService,
            {
                provide: core_1.APP_GUARD,
                useClass: RateLimitGuard,
            },
        ],
    }),
    __metadata("design:paramtypes", [typeorm_2.DataSource])
], AppModule);
//# sourceMappingURL=app.module.js.map