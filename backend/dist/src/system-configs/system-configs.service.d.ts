import { OnModuleInit } from '@nestjs/common';
import { Repository } from 'typeorm';
import { SystemConfig } from './system-config.entity';
export declare const CURRENT_TERMS_VERSION = "v2026.11.30";
export declare const DEFAULT_TERMS_ES_V2026_11_30 = "T\u00C9RMINOS Y CONDICIONES COMERCIALES \u2014 JHOANES WHOLESALE (v2026.11.30)\nFecha de Vigencia: 30 de noviembre de 2026 (Effective: November 30, 2026)\n\n1. \u00C1MBITO Y OPERACI\u00D3N MAYORISTA\nJhoanes Wholesale opera como centro de producci\u00F3n y distribuci\u00F3n mayorista directa de panader\u00EDa y pasteler\u00EDa artesanal para restaurantes, cafeter\u00EDas, bodegas y supermercados. Todas las cuentas est\u00E1n sujetas a verificaci\u00F3n comercial y autorizaci\u00F3n crediticia.\n1.7 Responsabilidad personal del firmante: Si el Cliente es una persona f\u00EDsica, un propietario \u00FAnico o una empresa que no est\u00E9 legalmente registrada, la persona que acepta estos T\u00E9rminos es el Cliente y es personalmente responsable de todos los montos adeudados bajo los mismos. El firmante tambi\u00E9n es personalmente responsable de todos los montos adeudados si no estaba autorizado para vincular al Cliente, o si cualquier informaci\u00F3n proporcionada sobre la existencia legal, propiedad o registro del Cliente fuera falsa.\n\n2. POL\u00CDTICA DE CORTE Y TIEMPOS DE ANTICIPACI\u00D3N\n- Todos los pedidos deben colocarse con al menos 1.5 d\u00EDas de anticipaci\u00F3n (36 horas).\n- La hora l\u00EDmite de recepci\u00F3n es a las 12:00 p. m. (mediod\u00EDa) hora del Este.\n- Todo pedido confirmado antes de las 12:00 p. m. se programa para la fecha de entrega correspondiente (ej. mi\u00E9rcoles antes de las 12:00 p. m. se entrega el viernes).\n- Los pedidos recibidos despu\u00E9s de las 12:00 p. m. se programan para el siguiente ciclo de producci\u00F3n, salvo autorizaci\u00F3n expresa de excepci\u00F3n por parte de administraci\u00F3n.\n- Los despachos se ejecutan de mi\u00E9rcoles a lunes. No se realizan entregas los martes bajo ninguna circunstancia debido a mantenimiento mayor y sanitizaci\u00F3n de plantas.\n\n3. TARIFAS DE ENTREGA Y T\u00C9RMINOS DE CR\u00C9DITO COMERCIAL\n- Tarifas de Entrega: Cada cliente tiene asignada una tarifa de delivery fija o calculada por zona en su cuenta. El monto del delivery fee se a\u00F1ade autom\u00E1ticamente al total del pedido y se refleja en la factura correspondiente.\n3.2 Facturaci\u00F3n, T\u00E9rminos de Pago y Recursos por Incumplimiento: Para los clientes aprobados con l\u00EDnea de cr\u00E9dito comercial (Net 7 d\u00EDas o seg\u00FAn lo acordado), las facturas son exigibles y pagaderas conforme a los plazos establecidos. En caso de incumplimiento, falta de pago oportuno o instrumentos de pago rechazados, Jhoanes Wholesale se reserva el derecho de suspender el cr\u00E9dito, exigir pago de contado contra entrega, devengar recargos por mora del 1.5% mensual (18% anual) o la tasa m\u00E1xima legal permitida, y recuperar todos los costos de cobranza, incluyendo honorarios razonables de abogados y costas judiciales. Los t\u00E9rminos de cr\u00E9dito se ofrecen \u00FAnicamente despu\u00E9s de que Jhoanes apruebe una solicitud de cr\u00E9dito por escrito. Antes de que Jhoanes otorgue t\u00E9rminos de cr\u00E9dito o acepte pagos con cheque, un propietario del Cliente debe firmar la garant\u00EDa personal de la Secci\u00F3n 4.9.\n\n4. MODALIDADES DE PAGO Y GARANT\u00CDA PERSONAL\n- Clientes de Contado: Todo pedido debe liquidarse en su totalidad al momento de la compra a trav\u00E9s de la pasarela Stripe (tarjeta de cr\u00E9dito/d\u00E9bito).\n- Autorizaci\u00F3n de Tarjeta en Archivo (Stripe Card-on-File): El cliente autoriza a Jhoanes Wholesale a tokenizar de forma segura una tarjeta de cr\u00E9dito o d\u00E9bito mediante Stripe sin cobro inicial ($0.00 SetupIntent), y autoriza su d\u00E9bito autom\u00E1tico para cubrir cualquier balance vencido, facturas impagas o intereses por mora.\n- Clientes a Cr\u00E9dito: Operan bajo una l\u00EDnea de cr\u00E9dito comercial autorizada con l\u00EDmite establecido, exigible y liquidable en la fecha de vencimiento pactada.\n4.9 Garant\u00EDa personal para cuentas de cr\u00E9dito y cheques: Antes de que Jhoanes otorgue t\u00E9rminos de cr\u00E9dito o acepte pagos con cheque, un propietario del Cliente debe firmar esta garant\u00EDa personal. En contraprestaci\u00F3n de dicho cr\u00E9dito, el propietario que lo acepta (el \"Garante\") garantiza de manera personal e incondicional el pago oportuno de todos los montos que el Cliente adeude o llegue a adeudar a Jhoanes, incluidos recargos por mora, cargos y costos de cobranza bajo esta Secci\u00F3n 4. Jhoanes podr\u00E1 exigir el cumplimiento de esta garant\u00EDa contra el Garante sin necesidad de proceder primero contra el Cliente ni contra ning\u00FAn m\u00E9todo de pago. La garant\u00EDa continuar\u00E1 vigente hasta que se hayan pagado todos los montos y se cierre la cuenta, y no se ver\u00E1 afectada por ning\u00FAn cambio en los t\u00E9rminos de cr\u00E9dito, pr\u00F3rroga de plazo o cambio en la propiedad del Cliente. El Garante la acepta marcando la casilla de garant\u00EDa personal y escribiendo su nombre completo. Si firma m\u00E1s de un propietario, cada uno es responsable por el monto total.\n\n5. CANCELACIONES, RECLAMOS Y FIRMA ELECTR\u00D3NICA\n- Cualquier modificaci\u00F3n o cancelaci\u00F3n debe solicitarse antes de la hora de corte de producci\u00F3n (12:00 p. m.). Reclamos por calidad o faltantes deben notificarse dentro de las 6 horas posteriores a la recepci\u00F3n del pedido.\n- Firma Electr\u00F3nica Vinculante (NY ESRA / E-SIGN Act): Ambas partes acuerdan que la adopci\u00F3n del nombre escrito y la marcaci\u00F3n de casillas electr\u00F3nicas constituye una firma digital vinculante con plena validez legal y admisibilidad probatoria de conformidad con la New York Electronic Signatures and Records Act (State Technology Law \u00A7\u00A7 301-309) y el Federal E-SIGN Act (15 U.S.C. \u00A7 7001).";
export declare const DEFAULT_TERMS_EN_V2026_11_30 = "COMMERCIAL TERMS AND CONDITIONS \u2014 JHOANES WHOLESALE (v2026.11.30)\nEffective: November 30, 2026\n\n1. SCOPE AND WHOLESALE OPERATIONS\nJhoanes Wholesale operates as an artisanal bakery production and direct B2B distribution center supplying restaurants, coffee shops, bodegas, and supermarkets. All accounts are subject to commercial verification and credit authorization.\n1.7 Personal responsibility of the signer. If the Customer is an individual, a sole proprietor or a business that is not legally registered, the person who accepts these Terms is the Customer and is personally responsible for all amounts owed under them. The signer is also personally responsible for all amounts owed if he or she was not authorized to bind the Customer, or if any information given about the Customer's legal existence, ownership or registration was false.\n\n2. CUTOFF POLICY AND LEAD TIME\n- Orders require approximately 1.5 days advance notice (36 hours).\n- Strict daily cutoff time is 12:00 PM (Noon) Eastern Time.\n- Orders submitted before 12:00 PM are baked fresh for the scheduled delivery day (e.g., Wednesday before 12:00 PM is delivered Friday).\n- Orders submitted after 12:00 PM will roll over to the subsequent delivery cycle unless an exception is approved by management.\n- Deliveries are conducted Wednesday through Monday. No deliveries are scheduled on Tuesdays under any circumstances due to facility maintenance and sanitization.\n\n3. INVOICING, DELIVERY FEES & COMMERCIAL CREDIT TERMS\n- Delivery Fees: Each customer account has a designated delivery fee based on location and route assignment. The delivery fee is automatically added to the order total and reflected on the official invoice.\n3.2 Invoicing, Payment Terms & Default Remedies: For customers approved for commercial credit terms (Net 7 days or as agreed), invoices are due and payable upon the terms stated. In the event of default, failure to pay when due, or dishonored payment instruments, Jhoanes Wholesale reserves the right to suspend credit, require immediate payment on delivery, charge late fees of 1.5% per month (18% per annum) or the maximum lawful rate, and recover all collection costs, including reasonable attorneys' fees and court costs. Credit terms are offered only after Jhoanes approves a written credit application. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign the personal guaranty in Section 4.9.\n\n4. PAYMENT METHODS & PERSONAL GUARANTY\n- Cash/Card Customers: Full payment required upon ordering via Stripe checkout or card-on-file tokenization.\n- Stripe Card-on-File Authorization: Customer authorizes Jhoanes Wholesale to securely tokenize a debit or credit card via Stripe without initial charge ($0.00 SetupIntent), and grants automatic recurring debit authorization to cover any past-due balance, unpaid invoices, or applicable late fees.\n- Credit Customers: Purchases charged against an authorized B2B credit line, payable according to the agreed due date.\n4.9 Personal guaranty for credit and check accounts. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign this personal guaranty. In consideration of that credit, the owner who accepts it (the \"Guarantor\") personally and unconditionally guarantees prompt payment of all amounts the Customer owes or will owe to Jhoanes, including late charges, fees and collection costs under this Section 4. Jhoanes may enforce this guaranty against the Guarantor without first proceeding against the Customer or any payment method. The guaranty continues until all amounts are paid and the account is closed, and is not affected by any change to credit terms, extension of time or change in the Customer's ownership. The Guarantor accepts it by checking the personal guaranty box and typing his or her full name. If more than one owner signs, each is responsible for the full amount.\n\n5. CANCELLATIONS, CLAIMS & ELECTRONIC SIGNATURE\n- Order adjustments or cancellations must be requested prior to the 12:00 PM production cutoff. Any delivery claims or discrepancies must be reported within 6 hours of receipt.\n- Binding Electronic Signature (NY ESRA / Federal E-SIGN Act): Both parties agree that adopting the typed legal name and checking electronic boxes constitutes a legally binding digital signature with full evidentiary admissibility pursuant to the New York Electronic Signatures and Records Act (State Technology Law \u00A7\u00A7 301-309) and the Federal E-SIGN Act (15 U.S.C. \u00A7 7001).";
export declare class SystemConfigsService implements OnModuleInit {
    private readonly repo;
    private cachedSchedule;
    constructor(repo: Repository<SystemConfig>);
    onModuleInit(): Promise<void>;
    getCachedDeliverySchedule(): {
        workingDays: number[];
        holidays: Array<{
            date: string;
            name: string;
        }>;
        exceptionalDays: Array<{
            date: string;
            name: string;
        }>;
        cutoffHour: number;
    } | null;
    getDeliverySchedule(): Promise<{
        workingDays: number[];
        holidays: Array<{
            date: string;
            name: string;
        }>;
        exceptionalDays: Array<{
            date: string;
            name: string;
        }>;
        cutoffHour: number;
    }>;
    updateDeliverySchedule(data: {
        workingDays?: number[];
        holidays?: Array<{
            date: string;
            name: string;
        }>;
        exceptionalDays?: Array<{
            date: string;
            name: string;
        }>;
    }): Promise<{
        workingDays: number[];
        holidays: Array<{
            date: string;
            name: string;
        }>;
        exceptionalDays: Array<{
            date: string;
            name: string;
        }>;
        cutoffHour: number;
    }>;
    getStoreDiscount(): Promise<{
        reason: string;
        percentage: number;
        valid_until: string;
        is_active: boolean;
    }>;
    updateStoreDiscount(data: {
        reason?: string;
        percentage: number;
        valid_until: string;
        is_active: boolean;
    }): Promise<{
        reason: string;
        percentage: number;
        valid_until: string;
        is_active: boolean;
    }>;
    get(key: string, defaultValue?: string): Promise<string>;
    update(key: string, value: string): Promise<SystemConfig>;
    getTermsAndConditions(locale?: string): Promise<string>;
    getPersonalGuarantyClause(locale?: string): string;
}
