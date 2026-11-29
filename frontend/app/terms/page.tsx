'use client';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { FileText, Loader2, ArrowLeft, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export const TERMS_FALLBACK_ES_V2026_11_30 = `TÉRMINOS Y CONDICIONES COMERCIALES — JHOANES WHOLESALE (v2026.11.30)
Fecha de Vigencia: 30 de noviembre de 2026 (Effective: November 30, 2026)

1. ÁMBITO Y OPERACIÓN MAYORISTA
Jhoanes Wholesale opera como centro de producción y distribución mayorista directa de panadería y pastelería artesanal para restaurantes, cafeterías, bodegas y supermercados. Todas las cuentas están sujetas a verificación comercial y autorización crediticia.
1.7 Representación de Entidad Comercial y Propósito Legítimo: El Cliente declara y garantiza que es una entidad comercial debidamente constituida y vigente (Corporación, LLC, Empresa Unipersonal o negocio comercial) registrada y en cumplimiento bajo las leyes de su jurisdicción, y que todas las adquisiciones se realizan exclusivamente con fines comerciales, de distribución mayorista o consumo institucional, y no para uso personal, familiar o doméstico.

2. POLÍTICA DE CORTE Y TIEMPOS DE ANTICIPACIÓN
- Todos los pedidos deben colocarse con al menos 1.5 días de anticipación (36 horas).
- La hora límite de recepción es a las 12:00 p. m. (mediodía) hora del Este.
- Todo pedido confirmado antes de las 12:00 p. m. se programa para la fecha de entrega correspondiente (ej. miércoles antes de las 12:00 p. m. se entrega el viernes).
- Los pedidos recibidos después de las 12:00 p. m. se programan para el siguiente ciclo de producción, salvo autorización expresa de excepción por parte de administración.
- Los despachos se ejecutan de miércoles a lunes. No se realizan entregas los martes bajo ninguna circunstancia debido a mantenimiento mayor y sanitización de plantas.

3. TARIFAS DE ENTREGA Y TÉRMINOS DE CRÉDITO COMERCIAL
- Tarifas de Entrega: Cada cliente tiene asignada una tarifa de delivery fija o calculada por zona en su cuenta. El monto del delivery fee se añade automáticamente al total del pedido y se refleja en la factura correspondiente.
3.2 Facturación, Términos de Pago y Recursos por Incumplimiento: Para los clientes aprobados con línea de crédito comercial (Net 7 días o según lo acordado), las facturas son exigibles y pagaderas conforme a los plazos establecidos. En caso de incumplimiento, falta de pago oportuno o instrumentos de pago rechazados, Jhoanes Wholesale se reserva el derecho de suspender el crédito, exigir pago de contado contra entrega, devengar recargos por mora del 1.5% mensual (18% anual) o la tasa máxima legal permitida, y recuperar todos los costos de cobranza, incluyendo honorarios razonables de abogados y costas judiciales.

4. MODALIDADES DE PAGO Y GARANTÍA PERSONAL
- Clientes de Contado: Todo pedido debe liquidarse en su totalidad al momento de la compra a través de la pasarela Stripe (tarjeta de crédito/débito).
- Autorización de Tarjeta en Archivo (Stripe Card-on-File): El cliente autoriza a Jhoanes Wholesale a tokenizar de forma segura una tarjeta de crédito o débito mediante Stripe sin cobro inicial ($0.00 SetupIntent), y autoriza su débito automático para cubrir cualquier balance vencido, facturas impagas o intereses por mora.
- Clientes a Crédito: Operan bajo una línea de crédito comercial autorizada con límite establecido, exigible y liquidable en la fecha de vencimiento pactada.
4.9 Garantía Personal de Obligaciones Comerciales: A fin de inducir a Jhoanes Wholesale a otorgar crédito comercial y aceptar modalidades de pago diferido (incluyendo términos de crédito comercial y pago con cheque), el garante individual abajo firmante garantiza de manera incondicional, irrevocable y personal a Jhoanes Wholesale el pago puntual e íntegro de todas las obligaciones, deudas y pasivos presentes y futuros del Cliente derivados de o relacionados con estos Términos Comerciales. El Garante renuncia a la notificación de aceptación, requerimiento, protesto o avisos de mora, y reconoce que esta garantía constituye una fianza de pago directa, ilimitada y continua, y no una mera garantía de cobro.

5. CANCELACIONES, RECLAMOS Y FIRMA ELECTRÓNICA
- Cualquier modificación o cancelación debe solicitarse antes de la hora de corte de producción (12:00 p. m.). Reclamos por calidad o faltantes deben notificarse dentro de las 6 horas posteriores a la recepción del pedido.
- Firma Electrónica Vinculante (NY ESRA / E-SIGN Act): Ambas partes acuerdan que la adopción del nombre escrito y la marcación de casillas electrónicas constituye una firma digital vinculante con plena validez legal y admisibilidad probatoria de conformidad con la New York Electronic Signatures and Records Act (State Technology Law §§ 301-309) y el Federal E-SIGN Act (15 U.S.C. § 7001).`;

export const TERMS_FALLBACK_EN_V2026_11_30 = `COMMERCIAL TERMS AND CONDITIONS — JHOANES WHOLESALE (v2026.11.30)
Effective: November 30, 2026

1. SCOPE AND WHOLESALE OPERATIONS
Jhoanes Wholesale operates as an artisanal bakery production and direct B2B distribution center supplying restaurants, coffee shops, bodegas, and supermarkets. All accounts are subject to commercial verification and credit authorization.
1.7 Business Entity Representation & Legitimate Commercial Purpose: Customer warrants and represents that it is a duly organized and validly existing business entity (Corporation, LLC, Sole Proprietorship, or commercial enterprise) registered and in good standing under the laws of its jurisdiction of organization, and that all purchases made are exclusively for commercial, wholesale, or institutional resale and business purposes, and not for personal, family, or household consumption.

2. CUTOFF POLICY AND LEAD TIME
- Orders require approximately 1.5 days advance notice (36 hours).
- Strict daily cutoff time is 12:00 PM (Noon) Eastern Time.
- Orders submitted before 12:00 PM are baked fresh for the scheduled delivery day (e.g., Wednesday before 12:00 PM is delivered Friday).
- Orders submitted after 12:00 PM will roll over to the subsequent delivery cycle unless an exception is approved by management.
- Deliveries are conducted Wednesday through Monday. No deliveries are scheduled on Tuesdays under any circumstances due to facility maintenance and sanitization.

3. INVOICING, DELIVERY FEES & COMMERCIAL CREDIT TERMS
- Delivery Fees: Each customer account has a designated delivery fee based on location and route assignment. The delivery fee is automatically added to the order total and reflected on the official invoice.
3.2 Invoicing, Payment Terms & Default Remedies: For customers approved for commercial credit terms (Net 7 days or as agreed), invoices are due and payable upon the terms stated. In the event of default, failure to pay when due, or dishonored payment instruments, Jhoanes Wholesale reserves the right to suspend credit, require immediate payment on delivery, charge late fees of 1.5% per month (18% per annum) or the maximum lawful rate, and recover all collection costs, including reasonable attorneys' fees and court costs.

4. PAYMENT METHODS & PERSONAL GUARANTY
- Cash/Card Customers: Full payment required upon ordering via Stripe checkout or card-on-file tokenization.
- Stripe Card-on-File Authorization: Customer authorizes Jhoanes Wholesale to securely tokenize a debit or credit card via Stripe without initial charge ($0.00 SetupIntent), and grants automatic recurring debit authorization to cover any past-due balance, unpaid invoices, or applicable late fees.
- Credit Customers: Purchases charged against an authorized B2B credit line, payable according to the agreed due date.
4.9 Personal Guaranty of Business Obligations: To induce Jhoanes Wholesale to extend commercial credit and accept deferred payment methods (including commercial credit terms and payment by check), the undersigned individual guarantor hereby unconditionally, irrevocably, and personally guarantees to Jhoanes Wholesale the full and punctual payment and performance of all present and future debts, liabilities, and obligations of the Customer arising under or in connection with these Commercial Terms. The Guarantor waives notice of acceptance, presentment, demand, protest, and notices of non-payment or default, and agrees that this guaranty constitutes an absolute and continuing guaranty of payment and not merely of collection.

5. CANCELLATIONS, CLAIMS & ELECTRONIC SIGNATURE
- Order adjustments or cancellations must be requested prior to the 12:00 PM production cutoff. Any delivery claims or discrepancies must be reported within 6 hours of receipt.
- Binding Electronic Signature (NY ESRA / Federal E-SIGN Act): Both parties agree that adopting the typed legal name and checking electronic boxes constitutes a legally binding digital signature with full evidentiary admissibility pursuant to the New York Electronic Signatures and Records Act (State Technology Law §§ 301-309) and the Federal E-SIGN Act (15 U.S.C. § 7001).`;

export default function TermsPage() {
    const { locale } = useLanguage();
    const [terms, setTerms] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
        let isMounted = true;
        const fetchTerms = async () => {
            setIsLoading(true);
            try {
                const configKey = locale === 'en' ? 'terms_and_conditions_en' : 'terms_and_conditions_es';
                const data = await api.get(`/configs/${configKey}`) as any;
                if (isMounted && data && data.value) {
                    setTerms(data.value);
                } else if (isMounted) {
                    setTerms(locale === 'en' ? TERMS_FALLBACK_EN_V2026_11_30 : TERMS_FALLBACK_ES_V2026_11_30);
                }
            } catch (err) {
                console.error('Error fetching terms:', err);
                if (isMounted) {
                    setTerms(locale === 'en' ? TERMS_FALLBACK_EN_V2026_11_30 : TERMS_FALLBACK_ES_V2026_11_30);
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        fetchTerms();
        return () => { isMounted = false; };
    }, [locale]);

    return (
        <div className="min-h-screen bg-[#faf8f5]">
            <Navbar />

            <main className="max-w-4xl mx-auto px-6 py-12">
                <div className="flex items-center justify-between mb-8">
                    <Link 
                        href="/" 
                        className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
                    >
                        <ArrowLeft size={16} /> {locale === 'en' ? 'Back to Catalog' : 'Volver al Catálogo'}
                    </Link>
                    <Link
                        href="/privacy"
                        className="text-xs font-bold text-muted-foreground hover:text-primary underline underline-offset-4 transition-colors"
                    >
                        {locale === 'en' ? 'View Privacy Policy →' : 'Ver Política de Privacidad →'}
                    </Link>
                </div>

                <div className="bg-white rounded-[2.5rem] border border-border/60 shadow-xl p-8 sm:p-14 relative overflow-hidden">
                    <div className="h-2.5 w-full absolute top-0 left-0 bg-gradient-to-r from-primary to-[#b45309]" />

                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <ShieldCheck size={32} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-primary">Jhoanes Wholesale</span>
                                <span className="text-[9px] font-mono font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                                    v2026.11.30
                                </span>
                            </div>
                            <h1 className="text-2xl sm:text-4xl font-black font-serif text-foreground">
                                {locale === 'en' ? 'Commercial Terms & Conditions' : 'Términos y Condiciones Comerciales'}
                            </h1>
                            <p className="text-[11px] text-muted-foreground font-medium">
                                {locale === 'en' ? 'Effective Date: November 30, 2026' : 'Fecha de Vigencia: 30 de noviembre de 2026'}
                            </p>
                        </div>
                    </div>

                    <hr className="border-border/60 my-6" />

                    {isLoading ? (
                        <div className="py-20 flex flex-col items-center justify-center animate-pulse">
                            <Loader2 size={36} className="animate-spin text-primary/30 mb-3" />
                            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                                {locale === 'en' ? 'Loading policies...' : 'Cargando políticas...'}
                            </p>
                        </div>
                    ) : (
                        <div className="prose prose-sm max-w-none text-foreground/80 leading-relaxed font-sans whitespace-pre-line text-sm sm:text-base">
                            {terms}
                        </div>
                    )}
                </div>
            </main>

            <Footer />
        </div>
    );
}
