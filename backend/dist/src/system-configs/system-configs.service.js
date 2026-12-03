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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemConfigsService = exports.DEFAULT_TERMS_EN_V2026_11_30 = exports.DEFAULT_TERMS_ES_V2026_11_30 = exports.CURRENT_TERMS_VERSION = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const system_config_entity_1 = require("./system-config.entity");
exports.CURRENT_TERMS_VERSION = 'v2026.11.30';
exports.DEFAULT_TERMS_ES_V2026_11_30 = `TÉRMINOS Y CONDICIONES COMERCIALES — JHOANES WHOLESALE (v2026.11.30)
Fecha de Vigencia: 30 de noviembre de 2026 (Effective: November 30, 2026)

1. ÁMBITO Y OPERACIÓN MAYORISTA
Jhoanes Wholesale opera como centro de producción y distribución mayorista directa de panadería y pastelería artesanal para restaurantes, cafeterías, bodegas y supermercados. Todas las cuentas están sujetas a verificación comercial y autorización crediticia.
1.7 Responsabilidad personal del firmante: Si el Cliente es una persona física, un propietario único o una empresa que no esté legalmente registrada, la persona que acepta estos Términos es el Cliente y es personalmente responsable de todos los montos adeudados bajo los mismos. El firmante también es personalmente responsable de todos los montos adeudados si no estaba autorizado para vincular al Cliente, o si cualquier información proporcionada sobre la existencia legal, propiedad o registro del Cliente fuera falsa.

2. POLÍTICA DE CORTE Y TIEMPOS DE ANTICIPACIÓN
- Todos los pedidos deben colocarse con al menos 1.5 días de anticipación (36 horas).
- La hora límite de recepción es a las 12:00 p. m. (mediodía) hora del Este.
- Todo pedido confirmado antes de las 12:00 p. m. se programa para la fecha de entrega correspondiente (ej. miércoles antes de las 12:00 p. m. se entrega el viernes).
- Los pedidos recibidos después de las 12:00 p. m. se programan para el siguiente ciclo de producción, salvo autorización expresa de excepción por parte de administración.
- Los despachos se ejecutan de miércoles a lunes. No se realizan entregas los martes bajo ninguna circunstancia debido a mantenimiento mayor y sanitización de plantas.

3. TARIFAS DE ENTREGA Y TÉRMINOS DE CRÉDITO COMERCIAL
- Tarifas de Entrega: Cada cliente tiene asignada una tarifa de delivery fija o calculada por zona en su cuenta. El monto del delivery fee se añade automáticamente al total del pedido y se refleja en la factura correspondiente.
3.2 Facturación, Términos de Pago y Recursos por Incumplimiento: Para los clientes aprobados con línea de crédito comercial (Net 7 días o según lo acordado), las facturas son exigibles y pagaderas conforme a los plazos establecidos. En caso de incumplimiento, falta de pago oportuno o instrumentos de pago rechazados, Jhoanes Wholesale se reserva el derecho de suspender el crédito, exigir pago de contado contra entrega, devengar recargos por mora del 1.5% mensual (18% anual) o la tasa máxima legal permitida, y recuperar todos los costos de cobranza, incluyendo honorarios razonables de abogados y costas judiciales. Los términos de crédito se ofrecen únicamente después de que Jhoanes apruebe una solicitud de crédito por escrito. Antes de que Jhoanes otorgue términos de crédito o acepte pagos con cheque, un propietario del Cliente debe firmar la garantía personal de la Sección 4.9.

4. MODALIDADES DE PAGO Y GARANTÍA PERSONAL
- Clientes de Contado: Todo pedido debe liquidarse en su totalidad al momento de la compra a través de la pasarela Stripe (tarjeta de crédito/débito).
- Autorización de Tarjeta en Archivo (Stripe Card-on-File): El cliente autoriza a Jhoanes Wholesale a tokenizar de forma segura una tarjeta de crédito o débito mediante Stripe sin cobro inicial ($0.00 SetupIntent), y autoriza su débito automático para cubrir cualquier balance vencido, facturas impagas o intereses por mora.
- Clientes a Crédito: Operan bajo una línea de crédito comercial autorizada con límite establecido, exigible y liquidable en la fecha de vencimiento pactada.
4.9 Garantía personal para cuentas de crédito y cheques: Antes de que Jhoanes otorgue términos de crédito o acepte pagos con cheque, un propietario del Cliente debe firmar esta garantía personal. En contraprestación de dicho crédito, el propietario que lo acepta (el "Garante") garantiza de manera personal e incondicional el pago oportuno de todos los montos que el Cliente adeude o llegue a adeudar a Jhoanes, incluidos recargos por mora, cargos y costos de cobranza bajo esta Sección 4. Jhoanes podrá exigir el cumplimiento de esta garantía contra el Garante sin necesidad de proceder primero contra el Cliente ni contra ningún método de pago. La garantía continuará vigente hasta que se hayan pagado todos los montos y se cierre la cuenta, y no se verá afectada por ningún cambio en los términos de crédito, prórroga de plazo o cambio en la propiedad del Cliente. El Garante la acepta marcando la casilla de garantía personal y escribiendo su nombre completo. Si firma más de un propietario, cada uno es responsable por el monto total.

5. CANCELACIONES, RECLAMOS Y FIRMA ELECTRÓNICA
- Cualquier modificación o cancelación debe solicitarse antes de la hora de corte de producción (12:00 p. m.). Reclamos por calidad o faltantes deben notificarse dentro de las 6 horas posteriores a la recepción del pedido.
- Firma Electrónica Vinculante (NY ESRA / E-SIGN Act): Ambas partes acuerdan que la adopción del nombre escrito y la marcación de casillas electrónicas constituye una firma digital vinculante con plena validez legal y admisibilidad probatoria de conformidad con la New York Electronic Signatures and Records Act (State Technology Law §§ 301-309) y el Federal E-SIGN Act (15 U.S.C. § 7001).`;
exports.DEFAULT_TERMS_EN_V2026_11_30 = `COMMERCIAL TERMS AND CONDITIONS — JHOANES WHOLESALE (v2026.11.30)
Effective: November 30, 2026

1. SCOPE AND WHOLESALE OPERATIONS
Jhoanes Wholesale operates as an artisanal bakery production and direct B2B distribution center supplying restaurants, coffee shops, bodegas, and supermarkets. All accounts are subject to commercial verification and credit authorization.
1.7 Personal responsibility of the signer. If the Customer is an individual, a sole proprietor or a business that is not legally registered, the person who accepts these Terms is the Customer and is personally responsible for all amounts owed under them. The signer is also personally responsible for all amounts owed if he or she was not authorized to bind the Customer, or if any information given about the Customer's legal existence, ownership or registration was false.

2. CUTOFF POLICY AND LEAD TIME
- Orders require approximately 1.5 days advance notice (36 hours).
- Strict daily cutoff time is 12:00 PM (Noon) Eastern Time.
- Orders submitted before 12:00 PM are baked fresh for the scheduled delivery day (e.g., Wednesday before 12:00 PM is delivered Friday).
- Orders submitted after 12:00 PM will roll over to the subsequent delivery cycle unless an exception is approved by management.
- Deliveries are conducted Wednesday through Monday. No deliveries are scheduled on Tuesdays under any circumstances due to facility maintenance and sanitization.

3. INVOICING, DELIVERY FEES & COMMERCIAL CREDIT TERMS
- Delivery Fees: Each customer account has a designated delivery fee based on location and route assignment. The delivery fee is automatically added to the order total and reflected on the official invoice.
3.2 Invoicing, Payment Terms & Default Remedies: For customers approved for commercial credit terms (Net 7 days or as agreed), invoices are due and payable upon the terms stated. In the event of default, failure to pay when due, or dishonored payment instruments, Jhoanes Wholesale reserves the right to suspend credit, require immediate payment on delivery, charge late fees of 1.5% per month (18% per annum) or the maximum lawful rate, and recover all collection costs, including reasonable attorneys' fees and court costs. Credit terms are offered only after Jhoanes approves a written credit application. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign the personal guaranty in Section 4.9.

4. PAYMENT METHODS & PERSONAL GUARANTY
- Cash/Card Customers: Full payment required upon ordering via Stripe checkout or card-on-file tokenization.
- Stripe Card-on-File Authorization: Customer authorizes Jhoanes Wholesale to securely tokenize a debit or credit card via Stripe without initial charge ($0.00 SetupIntent), and grants automatic recurring debit authorization to cover any past-due balance, unpaid invoices, or applicable late fees.
- Credit Customers: Purchases charged against an authorized B2B credit line, payable according to the agreed due date.
4.9 Personal guaranty for credit and check accounts. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign this personal guaranty. In consideration of that credit, the owner who accepts it (the "Guarantor") personally and unconditionally guarantees prompt payment of all amounts the Customer owes or will owe to Jhoanes, including late charges, fees and collection costs under this Section 4. Jhoanes may enforce this guaranty against the Guarantor without first proceeding against the Customer or any payment method. The guaranty continues until all amounts are paid and the account is closed, and is not affected by any change to credit terms, extension of time or change in the Customer's ownership. The Guarantor accepts it by checking the personal guaranty box and typing his or her full name. If more than one owner signs, each is responsible for the full amount.

5. CANCELLATIONS, CLAIMS & ELECTRONIC SIGNATURE
- Order adjustments or cancellations must be requested prior to the 12:00 PM production cutoff. Any delivery claims or discrepancies must be reported within 6 hours of receipt.
- Binding Electronic Signature (NY ESRA / Federal E-SIGN Act): Both parties agree that adopting the typed legal name and checking electronic boxes constitutes a legally binding digital signature with full evidentiary admissibility pursuant to the New York Electronic Signatures and Records Act (State Technology Law §§ 301-309) and the Federal E-SIGN Act (15 U.S.C. § 7001).`;
let SystemConfigsService = class SystemConfigsService {
    repo;
    cachedSchedule = null;
    constructor(repo) {
        this.repo = repo;
    }
    async onModuleInit() {
        await this.repo.query(`CREATE TABLE IF NOT EXISTS system_configs (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
        const minOrder = await this.repo.findOne({ where: { key: 'min_order_amount' } });
        if (!minOrder) {
            await this.repo.save({ key: 'min_order_amount', value: '500' });
            console.log('[CONFIG] Seeded default min_order_amount = 500');
        }
        const cutoff = await this.repo.findOne({ where: { key: 'cutoff_hour' } });
        if (!cutoff) {
            await this.repo.save({ key: 'cutoff_hour', value: '12' });
            console.log('[CONFIG] Seeded default cutoff_hour = 12');
        }
        const termsEs = await this.repo.findOne({ where: { key: 'terms_and_conditions_es' } });
        if (!termsEs || !termsEs.value.includes('1.7 Responsabilidad personal del firmante')) {
            await this.repo.save({ key: 'terms_and_conditions_es', value: exports.DEFAULT_TERMS_ES_V2026_11_30 });
            console.log('[CONFIG] Seeded/Updated terms_and_conditions_es v2026.11.30');
        }
        const termsEn = await this.repo.findOne({ where: { key: 'terms_and_conditions_en' } });
        if (!termsEn || !termsEn.value.includes('1.7 Personal responsibility of the signer')) {
            await this.repo.save({ key: 'terms_and_conditions_en', value: exports.DEFAULT_TERMS_EN_V2026_11_30 });
            console.log('[CONFIG] Seeded/Updated terms_and_conditions_en v2026.11.30');
        }
        const accountingEmails = await this.repo.findOne({ where: { key: 'accounting_report_emails' } });
        if (!accountingEmails) {
            await this.repo.save({ key: 'accounting_report_emails', value: 'accounting@jhoanes.com' });
            console.log('[CONFIG] Seeded default accounting_report_emails = accounting@jhoanes.com');
        }
        const workingDaysConfig = await this.repo.findOne({ where: { key: 'delivery_working_days' } });
        if (!workingDaysConfig) {
            await this.repo.save({ key: 'delivery_working_days', value: '[0,1,3,4,5,6]' });
            console.log('[CONFIG] Seeded default delivery_working_days = [0,1,3,4,5,6]');
        }
        const holidaysConfig = await this.repo.findOne({ where: { key: 'delivery_holidays' } });
        if (!holidaysConfig) {
            const defaultHolidays = JSON.stringify([
                { date: '2026-11-26', name: 'Thanksgiving Day' },
                { date: '2026-12-25', name: 'Christmas Day' },
                { date: '2027-01-01', name: "New Year's Day" },
            ]);
            await this.repo.save({ key: 'delivery_holidays', value: defaultHolidays });
            console.log('[CONFIG] Seeded default delivery_holidays');
        }
        const exceptionalDaysConfig = await this.repo.findOne({ where: { key: 'delivery_exceptional_days' } });
        if (!exceptionalDaysConfig) {
            await this.repo.save({ key: 'delivery_exceptional_days', value: '[]' });
            console.log('[CONFIG] Seeded default delivery_exceptional_days = []');
        }
        const storeDiscountConfig = await this.repo.findOne({ where: { key: 'store_general_discount' } });
        if (!storeDiscountConfig) {
            await this.repo.save({
                key: 'store_general_discount',
                value: '{"reason":"","percentage":0,"valid_until":"","is_active":false}',
            });
            console.log('[CONFIG] Seeded default store_general_discount (0%, inactive)');
        }
        else {
            try {
                const parsed = JSON.parse(storeDiscountConfig.value);
                if (parsed && parsed.percentage === 3.5 && !parsed.is_active) {
                    parsed.percentage = 0;
                    await this.repo.save({
                        key: 'store_general_discount',
                        value: JSON.stringify(parsed),
                    });
                }
            }
            catch (_) { }
        }
        await this.getDeliverySchedule();
    }
    getCachedDeliverySchedule() {
        return this.cachedSchedule;
    }
    async getDeliverySchedule() {
        const [workingDaysRaw, holidaysRaw, exceptionalDaysRaw, cutoffHourRaw] = await Promise.all([
            this.get('delivery_working_days', '[0,1,3,4,5,6]'),
            this.get('delivery_holidays', '[]'),
            this.get('delivery_exceptional_days', '[]'),
            this.get('cutoff_hour', '12'),
        ]);
        let workingDays = [0, 1, 3, 4, 5, 6];
        try {
            const parsed = JSON.parse(workingDaysRaw);
            if (Array.isArray(parsed)) {
                workingDays = parsed
                    .map((n) => Number(n))
                    .filter((n) => !isNaN(n) && Number.isInteger(n) && n >= 0 && n <= 6);
            }
        }
        catch {
            workingDays = [0, 1, 3, 4, 5, 6];
        }
        let holidays = [];
        try {
            const parsed = JSON.parse(holidaysRaw);
            if (Array.isArray(parsed)) {
                holidays = parsed.filter((item) => item && typeof item.date === 'string' && typeof item.name === 'string');
            }
        }
        catch {
            holidays = [];
        }
        let exceptionalDays = [];
        try {
            const parsed = JSON.parse(exceptionalDaysRaw);
            if (Array.isArray(parsed)) {
                exceptionalDays = parsed.filter((item) => item && typeof item.date === 'string' && typeof item.name === 'string');
            }
        }
        catch {
            exceptionalDays = [];
        }
        let cutoffHour = 12;
        const parsedCutoff = parseInt(cutoffHourRaw, 10);
        if (!isNaN(parsedCutoff) && parsedCutoff >= 0 && parsedCutoff <= 23) {
            cutoffHour = parsedCutoff;
        }
        const schedule = {
            workingDays,
            holidays,
            exceptionalDays,
            cutoffHour,
        };
        this.cachedSchedule = schedule;
        return schedule;
    }
    async updateDeliverySchedule(data) {
        if (data.workingDays !== undefined) {
            if (!Array.isArray(data.workingDays)) {
                throw new common_1.BadRequestException('workingDays must be an array of numbers (0..6)');
            }
            for (const d of data.workingDays) {
                if (typeof d !== 'number' || !Number.isInteger(d) || d < 0 || d > 6) {
                    throw new common_1.BadRequestException('Each item in workingDays must be an integer between 0 and 6');
                }
            }
        }
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (data.holidays !== undefined) {
            if (!Array.isArray(data.holidays)) {
                throw new common_1.BadRequestException('holidays must be an array of { date: YYYY-MM-DD, name: string }');
            }
            for (const h of data.holidays) {
                if (!h ||
                    typeof h.date !== 'string' ||
                    !dateRegex.test(h.date) ||
                    typeof h.name !== 'string' ||
                    !h.name.trim()) {
                    throw new common_1.BadRequestException('Each holiday must have a valid date (YYYY-MM-DD) and a non-empty name');
                }
            }
        }
        if (data.exceptionalDays !== undefined) {
            if (!Array.isArray(data.exceptionalDays)) {
                throw new common_1.BadRequestException('exceptionalDays must be an array of { date: YYYY-MM-DD, name: string }');
            }
            for (const e of data.exceptionalDays) {
                if (!e ||
                    typeof e.date !== 'string' ||
                    !dateRegex.test(e.date) ||
                    typeof e.name !== 'string' ||
                    !e.name.trim()) {
                    throw new common_1.BadRequestException('Each exceptional day must have a valid date (YYYY-MM-DD) and a non-empty name');
                }
            }
        }
        if (data.workingDays !== undefined) {
            await this.update('delivery_working_days', JSON.stringify(data.workingDays));
        }
        if (data.holidays !== undefined) {
            await this.update('delivery_holidays', JSON.stringify(data.holidays));
        }
        if (data.exceptionalDays !== undefined) {
            await this.update('delivery_exceptional_days', JSON.stringify(data.exceptionalDays));
        }
        return this.getDeliverySchedule();
    }
    async getStoreDiscount() {
        const raw = await this.get('store_general_discount', '');
        if (!raw) {
            return { reason: '', percentage: 0, valid_until: '', is_active: false };
        }
        try {
            const parsed = JSON.parse(raw);
            return {
                reason: typeof parsed.reason === 'string' ? parsed.reason : '',
                percentage: typeof parsed.percentage === 'number' && !isNaN(parsed.percentage) ? parsed.percentage : 0,
                valid_until: typeof parsed.valid_until === 'string' ? parsed.valid_until : '',
                is_active: Boolean(parsed.is_active),
            };
        }
        catch {
            return { reason: '', percentage: 0, valid_until: '', is_active: false };
        }
    }
    async updateStoreDiscount(data) {
        if (data.percentage === undefined ||
            typeof data.percentage !== 'number' ||
            isNaN(data.percentage) ||
            data.percentage < 0 ||
            data.percentage > 50) {
            throw new common_1.BadRequestException('El porcentaje de descuento no puede exceder el 50%');
        }
        if (data.is_active === undefined || typeof data.is_active !== 'boolean') {
            throw new common_1.BadRequestException('is_active must be a boolean');
        }
        if (data.valid_until === undefined || typeof data.valid_until !== 'string') {
            throw new common_1.BadRequestException('valid_until must be a valid ISO date string');
        }
        if (data.valid_until.trim() !== '') {
            const parsedDate = Date.parse(data.valid_until);
            if (isNaN(parsedDate)) {
                throw new common_1.BadRequestException('valid_until must be a valid ISO date string');
            }
        }
        else if (data.is_active) {
            throw new common_1.BadRequestException('valid_until is required when discount is active');
        }
        const discountConfig = {
            reason: typeof data.reason === 'string' ? data.reason.trim() : '',
            percentage: Number(data.percentage),
            valid_until: data.valid_until,
            is_active: data.is_active,
        };
        await this.update('store_general_discount', JSON.stringify(discountConfig));
        return discountConfig;
    }
    async get(key, defaultValue = '') {
        const config = await this.repo.findOne({ where: { key } });
        return config ? config.value : defaultValue;
    }
    async update(key, value) {
        let config = await this.repo.findOne({ where: { key } });
        if (config) {
            config.value = value;
        }
        else {
            config = this.repo.create({ key, value });
        }
        return this.repo.save(config);
    }
    async getTermsAndConditions(locale = 'en') {
        const key = locale === 'es' ? 'terms_and_conditions_es' : 'terms_and_conditions_en';
        const fallback = locale === 'es' ? exports.DEFAULT_TERMS_ES_V2026_11_30 : exports.DEFAULT_TERMS_EN_V2026_11_30;
        return this.get(key, fallback);
    }
    getPersonalGuarantyClause(locale = 'en') {
        if (locale === 'es') {
            return `4.9 Garantía Personal de Obligaciones Comerciales: A fin de inducir a Jhoanes Wholesale a otorgar crédito comercial y aceptar modalidades de pago diferido (incluyendo términos de crédito comercial y pago con cheque), el garante individual abajo firmante garantiza de manera incondicional, irrevocable y personal a Jhoanes Wholesale el pago puntual e íntegro de todas las obligaciones, deudas y pasivos presentes y futuros del Cliente derivados de o relacionados con estos Términos Comerciales. El Garante renuncia a la notificación de aceptación, requerimiento, protesto o avisos de mora, y reconoce que esta garantía constituye una fianza de pago directa, ilimitada y continua, y no una mera garantía de cobro.`;
        }
        return `4.9 Personal Guaranty of Business Obligations: To induce Jhoanes Wholesale to extend commercial credit and accept deferred payment methods (including commercial credit terms and payment by check), the undersigned individual guarantor hereby unconditionally, irrevocably, and personally guarantees to Jhoanes Wholesale the full and punctual payment and performance of all present and future debts, liabilities, and obligations of the Customer arising under or in connection with these Commercial Terms. The Guarantor waives notice of acceptance, presentment, demand, protest, and notices of non-payment or default, and agrees that this guaranty constitutes an absolute and continuing guaranty of payment and not merely of collection.`;
    }
};
exports.SystemConfigsService = SystemConfigsService;
exports.SystemConfigsService = SystemConfigsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(system_config_entity_1.SystemConfig)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], SystemConfigsService);
//# sourceMappingURL=system-configs.service.js.map