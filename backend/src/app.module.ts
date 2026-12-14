import { Module, OnModuleInit, Logger, Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { DATABASE_PATH, NODE_ENV } from './config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { AddressesModule } from './addresses/addresses.module';
import { DevtoolsModule } from './devtools/devtools.module';
import { AuthModule } from './auth/auth.module';
import { SystemConfigsModule } from './system-configs/system-configs.module';
import { AdminActionsModule } from './admin-actions/admin-actions.module';
import { PaymentsModule } from './payments/payments.module';
import { MailModule } from './mail/mail.module';
import { ZonesModule } from './zones/zones.module';
import { CreditModule } from './credit/credit.module';
import { SmsModule } from './sms/sms.module';
import { CollectionCronModule } from './cron/collection-cron.module';
import { TaxModule } from './tax/tax.module';
import { LogisticsModule } from './logistics/logistics.module';
import { FeedbackModule } from './feedback/feedback.module';
import { BannersModule } from './banners/banners.module';
import { XeroModule } from './integrations/xero/xero.module';

// Entities
import { Product } from './products/product.entity';
import { Category } from './products/category.entity';
import { User } from './users/user.entity';
import { Profile } from './users/profile.entity';
import { Address } from './addresses/address.entity';
import { Order } from './orders/order.entity';
import { OrderItem } from './orders/order-item.entity';
import { ProductDiscount } from './users/product-discount.entity';
import { SystemConfig } from './system-configs/system-config.entity';
import { DeliveryZone } from './zones/delivery-zone.entity';
import { CheckPayment } from './payments/check-payment.entity';
import { Feedback } from './feedback/feedback.entity';
import { Banner } from './banners/banner.entity';
import { AddressGeocache } from './addresses/address-geocache.entity';
import { AdminAuditLog } from './admin-actions/admin-audit-log.entity';
import { DeliveryIncident } from './orders/entities/delivery-incident.entity';
import { LegalAgreement } from './auth/legal-agreement.entity';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * Global in-memory rate-limiting guard applied via APP_GUARD.
 * Enforces stricter limits on /auth/ endpoints and standard limits elsewhere.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly ttlMs: number;
  private readonly defaultMax: number;
  private readonly authMax: number;
  private readonly resetMax: number;

  constructor() {
    this.ttlMs = Math.max(1000, Number(process.env.RATE_LIMIT_TTL_MS) || 60_000);
    this.defaultMax = Math.max(1, Number(process.env.RATE_LIMIT_MAX) || 120);
    this.authMax = Math.max(1, Number(process.env.RATE_LIMIT_AUTH_MAX) || 20);
    this.resetMax = Math.max(1, Number(process.env.RATE_LIMIT_RESET_MAX) || 5);
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const path: string = req.originalUrl || req.url || '';
    const isResetRoute = path.includes('/auth/recover-password') || path.includes('/auth/reset-password');
    const isAuthRoute = path.includes('/auth/');
    const limit = isResetRoute ? this.resetMax : isAuthRoute ? this.authMax : this.defaultMax;
    const bucket = isResetRoute ? 'reset' : isAuthRoute ? 'auth' : 'general';

    const forwarded = req.headers?.['x-forwarded-for'];
    const clientIp =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined) ||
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
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Too many requests. Please try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: DATABASE_PATH,
      entities: [Product, Category, User, Profile, Address, AddressGeocache, Order, OrderItem, ProductDiscount, SystemConfig, DeliveryZone, CheckPayment, Feedback, Banner, AdminAuditLog, DeliveryIncident, LegalAgreement],
      synchronize: NODE_ENV !== 'production',
      logging: false,
    }),
    UsersModule,
    ProductsModule,
    OrdersModule,
    AddressesModule,
    ...(NODE_ENV !== 'production' ? [DevtoolsModule] : []),
    AuthModule,
    SystemConfigsModule,
    AdminActionsModule,
    PaymentsModule,
    MailModule,
    ZonesModule,
    CreditModule,
    ScheduleModule.forRoot(),
    SmsModule,
    CollectionCronModule,
    TaxModule,
    LogisticsModule,
    FeedbackModule,
    BannersModule,
    XeroModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule implements OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    this.logger.log('Application initialized. Running schema verification...');
    try {
      const qr = this.dataSource.createQueryRunner();
      // Enable WAL mode & busy timeout for high-concurrency SQLite operations
      try {
        await qr.query(`PRAGMA journal_mode = WAL;`);
        await qr.query(`PRAGMA busy_timeout = 10000;`);
        await qr.query(`PRAGMA synchronous = NORMAL;`);
      } catch (e: any) {
        this.logger.warn(`Could not set SQLite pragmas: ${e.message}`);
      }

      const orderCols = await qr.query(`PRAGMA table_info(orders);`);
      const orderColNames = orderCols.map((c: any) => c.name);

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
      const userColNames = userCols.map((c: any) => c.name);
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
      const profileColNames = profileCols.map((c: any) => c.name);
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

      // TASK-43-03: Purgar tabla obsoleta scheduled_orders
      await qr.query(`DROP TABLE IF EXISTS scheduled_orders;`);

      // TASK-48-07: Purgar tabla obsoleta delivery_zones
      await qr.query(`DROP TABLE IF EXISTS delivery_zones;`);

      // TASK-48-06: Crear tabla feedbacks si no existe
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

      // TASK-51-01: Columnas en addresses para instrucciones de acceso en madrugada
      const addressCols = await qr.query(`PRAGMA table_info(addresses);`);
      const addressColNames = addressCols.map((c: any) => c.name);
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

      // TASK-52-01: Crear tabla banners si no existe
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

      // TASK-83-05 & TASK-94-04: Crear tabla admin_audit_logs si no existe y asegurar columna actor_role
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
      const auditColNames = auditCols.map((c: any) => c.name);
      if (!auditColNames.includes('actor_role')) {
        await qr.query(`ALTER TABLE admin_audit_logs ADD COLUMN actor_role VARCHAR(20) DEFAULT 'admin';`);
      }

      // TASK-96-01: Crear tabla delivery_incidents si no existe e índices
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

      // TASK-103-01: Crear tabla legal_agreements si no existe e índices para registro inmutable de auditoría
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
    } catch (e: any) {
      this.logger.warn(`Schema verification warning: ${e.message}`);
    }
  }
}
