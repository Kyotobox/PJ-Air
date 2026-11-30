'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { ShieldCheck, Scale, CheckCircle2, AlertCircle, Loader2, ChevronDown, ChevronUp, Building2, User } from 'lucide-react';

export default function TermsReacceptanceModal({ onCompleted }: { onCompleted?: () => void }) {
    const { profile, updateLocalSession, user, session } = useAuth();
    const { locale } = useLanguage();

    const [businessType, setBusinessType] = useState<string>(profile?.business_type || '');
    const [ownerNames, setOwnerNames] = useState<string>(profile?.owner_names || '');
    const [signatureText, setSignatureText] = useState<string>('');
    const [isTermsAccordionOpen, setIsTermsAccordionOpen] = useState<boolean>(false);

    // 4 casillas obligatorias sin marcar de entrada
    const [consent1, setConsent1] = useState<boolean>(false);
    const [consent2, setConsent2] = useState<boolean>(false);
    const [consent3, setConsent3] = useState<boolean>(false);
    const [consent4, setConsent4] = useState<boolean>(false);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const isAllChecked = consent1 && consent2 && consent3 && consent4;
    const isFormValid = Boolean(
        businessType.trim() &&
        ownerNames.trim() &&
        isAllChecked &&
        signatureText.trim().length >= 3
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isFormValid || isLoading) return;

        setError('');
        setIsLoading(true);

        try {
            const payload = {
                business_type: businessType,
                owner_names: ownerNames.trim(),
                signature_text: signatureText.trim(),
                terms_consent_1: consent1,
                terms_consent_2: consent2,
                terms_consent_3: consent3,
                terms_consent_4: consent4,
                terms_version: 'v2026.11.30',
                consents: {
                    terms_consent_1: consent1,
                    terms_consent_2: consent2,
                    terms_consent_3: consent3,
                    terms_consent_4: consent4,
                },
            };

            await api.post('/auth/accept-updated-terms', payload);

            // Actualizar sesión local y perfil con los nuevos términos
            const updatedUser = {
                ...user,
                terms_version: 'v2026.11.30',
                business_type: businessType,
                owner_names: ownerNames.trim(),
            };
            const updatedProfile = {
                ...profile,
                terms_version: 'v2026.11.30',
                business_type: businessType,
                owner_names: ownerNames.trim(),
            };

            updateLocalSession({
                user: updatedUser as any,
                session: session as any,
                role: profile?.role || user?.role || 'client',
            });

            if (onCompleted) {
                onCompleted();
            }
        } catch (err: any) {
            console.error('Error al actualizar términos:', err);
            setError(err?.message || (locale === 'en' ? 'Failed to submit acceptance. Please check your data.' : 'Error al registrar la aceptación. Verifique sus datos.'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-amber-500/30 rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto animate-fade-in">
                {/* Header */}
                <div className="flex items-center gap-3.5 pb-4 border-b border-border/80">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                        <Scale size={24} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full border border-amber-300">
                                {locale === 'en' ? 'Mandatory Policy Update' : 'Actualización Obligatoria de Políticas'}
                            </span>
                            <span className="text-[10px] font-mono text-muted-foreground">v2026.11.30</span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-black text-foreground mt-0.5 font-serif">
                            {locale === 'en' ? 'Wholesale Commercial Terms & Agreement' : 'Términos Comerciales y Acuerdo Mayorista'}
                        </h2>
                    </div>
                </div>

                <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                    {locale === 'en'
                        ? 'To continue ordering from Jhoanes Wholesale, please complete your business classification, review the updated terms (Effective November 30, 2026), and submit your authorized electronic signature.'
                        : 'Para continuar realizando pedidos en Jhoanes Wholesale, complete la clasificación comercial de su empresa, revise los términos actualizados (Vigencia 30 de Noviembre de 2026) y emita su firma electrónica autorizada.'}
                </p>

                {error && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-red-700 dark:text-red-300 text-xs font-semibold my-4">
                        <AlertCircle size={16} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                    {/* Campos Nuevos Obligatorios */}
                    <div className="grid sm:grid-cols-2 gap-4 p-4 bg-muted/40 rounded-2xl border border-border/70">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <Building2 size={12} className="text-primary" />
                                {locale === 'en' ? 'Business Type *' : 'Tipo de Empresa / Entidad *'}
                            </label>
                            <select
                                required
                                value={businessType}
                                onChange={(e) => setBusinessType(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            >
                                <option value="">{locale === 'en' ? '-- Select Business Type --' : '-- Seleccione Tipo de Empresa --'}</option>
                                <option value="Corporation">Corporation (Inc., Corp.)</option>
                                <option value="LLC">LLC (Limited Liability Company)</option>
                                <option value="Sole proprietor">Sole proprietor</option>
                                <option value="Not a registered business">Not a registered business</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <User size={12} className="text-primary" />
                                {locale === 'en' ? 'Owner Name(s) *' : 'Nombre(s) del Propietario(s) *'}
                            </label>
                            <input
                                required
                                type="text"
                                placeholder={locale === 'en' ? 'e.g. John Doe, Jane Smith' : 'Ej: Juan Pérez, María Gómez'}
                                value={ownerNames}
                                onChange={(e) => setOwnerNames(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            />
                        </div>
                    </div>

                    {/* Acordeón de Términos */}
                    <div className="border border-border/80 rounded-2xl overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setIsTermsAccordionOpen(!isTermsAccordionOpen)}
                            className="w-full p-3.5 bg-muted/30 hover:bg-muted/50 flex items-center justify-between text-left transition-colors cursor-pointer"
                        >
                            <div className="flex items-center gap-2">
                                <Scale size={15} className="text-primary" />
                                <span className="text-xs font-bold text-foreground">
                                    {locale === 'en' ? 'View Official Terms (v2026.11.30) - Sections 1.7, 3.2 & 4.9' : 'Ver Términos Oficiales (v2026.11.30) - Cláusulas 1.7, 3.2 y 4.9'}
                                </span>
                            </div>
                            {isTermsAccordionOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                        {isTermsAccordionOpen && (
                            <div className="p-4 bg-background text-[11px] text-muted-foreground space-y-2.5 max-h-48 overflow-y-auto leading-relaxed border-t border-border/80">
                                <p className="font-bold text-foreground">
                                    {locale === 'en' ? 'Effective Date: November 30, 2026 | Version: v2026.11.30' : 'Fecha de Vigencia: 30 de Noviembre de 2026 | Versión: v2026.11.30'}
                                </p>
                                <p>
                                    <b>1.7 Personal responsibility of the signer:</b> If the Customer is an individual, a sole proprietor or a business that is not legally registered, the person who accepts these Terms is the Customer and is personally responsible for all amounts owed under them. The signer is also personally responsible for all amounts owed if he or she was not authorized to bind the Customer, or if any information given about the Customer&apos;s legal existence, ownership or registration was false.
                                </p>
                                <p>
                                    <b>3.2 Payment terms (Credit terms & Personal Guaranty):</b> Credit terms are offered only after Jhoanes approves a written credit application. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign the personal guaranty in Section 4.9.
                                </p>
                                <p>
                                    <b>4.9 Personal guaranty for credit and check accounts:</b> Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign this personal guaranty. In consideration of that credit, the owner who accepts it (the &quot;Guarantor&quot;) personally and unconditionally guarantees prompt payment of all amounts the Customer owes or will owe to Jhoanes, including late charges, fees and collection costs under this Section 4.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Las 4 Casillas Obligatorias */}
                    <div className="space-y-2.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block ml-1">
                            {locale === 'en' ? 'Mandatory Legal Acknowledgements (Check all 4) *' : 'Consentimiento Legal Mandatorio (Marcar las 4) *'}
                        </label>

                        {/* Casilla 1 */}
                        <label className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${consent1 ? 'bg-primary/5 border-primary/50 text-foreground' : 'bg-muted/20 border-border text-muted-foreground'}`}>
                            <input
                                type="checkbox"
                                checked={consent1}
                                onChange={(e) => setConsent1(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                            />
                            <span>
                                {locale === 'en' ? (
                                    <><b>1.</b> I have read and agree to the <b>Official Commercial Terms and Conditions (v2026.11.30)</b> on behalf of the Customer.</>
                                ) : (
                                    <><b>1.</b> He leído y acepto los <b>Términos y Condiciones Comerciales Oficiales (v2026.11.30)</b> en nombre del Cliente.</>
                                )}
                            </span>
                        </label>

                        {/* Casilla 2: NUEVA */}
                        <label className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${consent2 ? 'bg-primary/5 border-primary/50 text-foreground' : 'bg-muted/20 border-border text-muted-foreground'}`}>
                            <input
                                type="checkbox"
                                checked={consent2}
                                onChange={(e) => setConsent2(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                            />
                            <span>
                                {locale === 'en' ? (
                                    <><b>2.</b> I confirm the business named above is legally registered. If it is not, or if I am not authorized to bind it, I am personally responsible for all amounts owed under these Terms.</>
                                ) : (
                                    <><b>2.</b> Confirmo que el negocio nombrado anteriormente está legalmente registrado. Si no lo está, o si no estoy autorizado para vincularlo, soy personalmente responsable de todos los montos adeudados bajo estos Términos.</>
                                )}
                            </span>
                        </label>

                        {/* Casilla 3 */}
                        <label className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${consent3 ? 'bg-primary/5 border-primary/50 text-foreground' : 'bg-muted/20 border-border text-muted-foreground'}`}>
                            <input
                                type="checkbox"
                                checked={consent3}
                                onChange={(e) => setConsent3(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                            />
                            <span>
                                {locale === 'en' ? (
                                    <><b>3.</b> I authorize Jhoanes Bakery to charge the card on file via Stripe for any outstanding balances, overdue invoices, or late fees (<b>1.5% monthly</b>).</>
                                ) : (
                                    <><b>3.</b> Autorizo a Jhoanes Bakery a cobrar la tarjeta en archivo por Stripe por montos adeudados, facturas vencidas o moras (<b>1.5% mensual</b>).</>
                                )}
                            </span>
                        </label>

                        {/* Casilla 4 */}
                        <label className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${consent4 ? 'bg-primary/5 border-primary/50 text-foreground' : 'bg-muted/20 border-border text-muted-foreground'}`}>
                            <input
                                type="checkbox"
                                checked={consent4}
                                onChange={(e) => setConsent4(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                            />
                            <span>
                                {locale === 'en' ? (
                                    <><b>4.</b> I accept electronic notifications and adopt my typed name below as my binding electronic signature under the <b>NY ESRA / Federal E-SIGN Act</b>.</>
                                ) : (
                                    <><b>4.</b> Acepto notificaciones electrónicas y adopto mi nombre escrito como firma electrónica vinculante bajo la <b>NY ESRA / E-SIGN Act</b>.</>
                                )}
                            </span>
                        </label>
                    </div>

                    {/* Firma Electrónica */}
                    <div className="space-y-1.5 p-4 bg-muted/30 rounded-2xl border border-border/80">
                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block">
                            {locale === 'en' ? 'Authorized Electronic Signature (Type Full Legal Name) *' : 'Firma Electrónica Autorizada (Escriba Nombre y Apellido) *'}
                        </label>
                        <input
                            required
                            type="text"
                            placeholder={locale === 'en' ? 'e.g. John Doe' : 'Ej: Juan Pérez'}
                            value={signatureText}
                            onChange={(e) => setSignatureText(e.target.value)}
                            className="w-full h-11 px-4 text-xs font-serif italic bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary tracking-wide text-foreground font-bold"
                        />
                        <p className="text-[10px] text-muted-foreground">
                            {locale === 'en' ? 'Typing your legal name constitutes a legally enforceable electronic signature.' : 'Escribir su nombre legal constituye una firma electrónica legalmente exigible.'}
                        </p>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={!isFormValid || isLoading}
                        className="w-full py-3.5 bg-primary hover:bg-primary/95 text-primary-foreground rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>{locale === 'en' ? 'Recording acceptance...' : 'Registrando aceptación...'}</span>
                            </>
                        ) : (
                            <>
                                <ShieldCheck size={16} />
                                <span>{locale === 'en' ? 'Accept Terms & Continue' : 'Aceptar Términos y Continuar'}</span>
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
