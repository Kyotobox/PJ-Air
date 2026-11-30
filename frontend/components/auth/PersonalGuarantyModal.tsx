'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { ShieldAlert, CheckCircle2, AlertCircle, Loader2, Home, User, Phone, Mail, FileText } from 'lucide-react';

interface PersonalGuarantyModalProps {
    onCompleted?: () => void;
    onDismiss?: () => void;
}

export default function PersonalGuarantyModal({ onCompleted, onDismiss }: PersonalGuarantyModalProps) {
    const { profile, updateLocalSession, user, session } = useAuth();
    const { locale } = useLanguage();

    const [guarantorName, setGuarantorName] = useState<string>(profile?.full_name || '');
    const [homeAddress, setHomeAddress] = useState<string>('');
    const [phone, setPhone] = useState<string>(profile?.phone || '');
    const [email, setEmail] = useState<string>(profile?.email || user?.email || '');
    const [guarantyConsent, setGuarantyConsent] = useState<boolean>(false);
    const [signatureText, setSignatureText] = useState<string>('');

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const isFormValid = Boolean(
        guarantorName.trim() &&
        homeAddress.trim() &&
        phone.trim() &&
        email.trim() &&
        guarantyConsent &&
        signatureText.trim().length >= 3
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isFormValid || isLoading) return;

        setError('');
        setIsLoading(true);

        try {
            const payload = {
                guarantor_name: guarantorName.trim(),
                guarantor_home_address: homeAddress.trim(),
                guarantor_phone: phone.trim(),
                guarantor_email: email.trim(),
                clause_4_9_consent: guarantyConsent,
                personal_guaranty_clause_4_9: guarantyConsent,
                signature_text: signatureText.trim(),
                terms_version: 'v2026.11.30',
            };

            await api.post('/auth/sign-personal-guaranty', payload);

            // Actualizar el perfil en memoria para reflejar que la garantía ha sido firmada
            const updatedProfile = {
                ...profile,
                personal_guaranty_status: 'SIGNED',
            };

            updateLocalSession({
                user: user as any,
                session: session as any,
                role: profile?.role || user?.role || 'client',
            });

            if (onCompleted) {
                onCompleted();
            }
        } catch (err: any) {
            console.error('Error al firmar garantía personal:', err);
            setError(err?.message || (locale === 'en' ? 'Failed to record personal guaranty. Please try again.' : 'Error al registrar la garantía personal. Intente nuevamente.'));
        } finally {
            setIsLoading(false);
        }
    };

    const handleSkip = () => {
        // El cliente decide no firmar ahora; crédito y cheque quedan desactivados (Punto 4.e)
        if (typeof window !== 'undefined') {
            sessionStorage.setItem('dismissed_guaranty_modal', 'true');
        }
        if (onDismiss) {
            onDismiss();
        }
    };

    return (
        <div className="fixed inset-0 z-[125] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-emerald-500/30 rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto animate-fade-in">
                {/* Header */}
                <div className="flex items-center gap-3.5 pb-4 border-b border-border/80">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                        <ShieldAlert size={26} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-300">
                                {locale === 'en' ? 'Credit & Check Approval Condition' : 'Condición de Crédito y Pago con Cheque'}
                            </span>
                            <span className="text-[10px] font-mono text-muted-foreground">Section 4.9</span>
                        </div>
                        <h2 className="text-lg sm:text-2xl font-black text-foreground mt-0.5 font-serif uppercase tracking-tight">
                            PERSONAL GUARANTY
                        </h2>
                    </div>
                </div>

                {/* Resumen explicativo */}
                <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                    {locale === 'en'
                        ? 'Jhoanes Wholesale has approved commercial credit terms or payment by check for your company. Under Section 4.9 of our Commercial Terms, an authorized business owner must execute this Personal Guaranty before these payment methods become active.'
                        : 'Jhoanes Wholesale ha aprobado términos de crédito comercial o modalidad de cheque para su empresa. Conforme a la Sección 4.9 de nuestros Términos Comerciales, un propietario autorizado debe suscribir esta Garantía Personal antes de que dichos métodos queden activos.'}
                </p>

                {error && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-red-700 dark:text-red-300 text-xs font-semibold my-4">
                        <AlertCircle size={16} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Texto íntegro de la cláusula 4.9 */}
                <div className="mt-4 p-4 bg-muted/40 rounded-2xl border border-border/80 text-[11px] text-muted-foreground space-y-2 leading-relaxed">
                    <p className="font-bold text-foreground uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                        <FileText size={12} className="text-primary" />
                        {locale === 'en' ? 'Full Legal Text of Clause 4.9' : 'Texto Íntegro de la Cláusula 4.9'}
                    </p>
                    <p className="italic bg-background p-3 rounded-xl border border-border/60">
                        &quot;4.9 Personal guaranty for credit and check accounts. Before Jhoanes extends credit terms or accepts payment by check, an owner of the Customer must sign this personal guaranty. In consideration of that credit, the owner who accepts it (the &quot;Guarantor&quot;) personally and unconditionally guarantees prompt payment of all amounts the Customer owes or will owe to Jhoanes, including late charges, fees and collection costs under this Section 4. Jhoanes may enforce this guaranty against the Guarantor without first proceeding against the Customer or any payment method. The guaranty continues until all amounts are paid and the account is closed, and is not affected by any change to credit terms, extension of time or change in the Customer&apos;s ownership. The Guarantor accepts it by checking the personal guaranty box and typing his or her full name. If more than one owner signs, each is responsible for the full amount.&quot;
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                    {/* Campos del Garante */}
                    <div className="grid sm:grid-cols-2 gap-3.5 p-4 bg-muted/30 rounded-2xl border border-border/80">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <User size={12} className="text-primary" />
                                {locale === 'en' ? 'Guarantor Full Name *' : 'Nombre Completo del Garante *'}
                            </label>
                            <input
                                required
                                type="text"
                                placeholder={locale === 'en' ? 'Full legal name' : 'Nombre legal completo'}
                                value={guarantorName}
                                onChange={(e) => setGuarantorName(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <Home size={12} className="text-primary" />
                                {locale === 'en' ? 'Home Address (Residential) *' : 'Dirección Residencial del Garante *'}
                            </label>
                            <input
                                required
                                type="text"
                                placeholder={locale === 'en' ? 'Street, Apt, City, State, ZIP' : 'Calle, Apto, Ciudad, Estado, ZIP'}
                                value={homeAddress}
                                onChange={(e) => setHomeAddress(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <Phone size={12} className="text-primary" />
                                {locale === 'en' ? 'Personal Phone *' : 'Teléfono Personal *'}
                            </label>
                            <input
                                required
                                type="tel"
                                placeholder="+1 (555) 000-0000"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1.5">
                                <Mail size={12} className="text-primary" />
                                {locale === 'en' ? 'Personal Email *' : 'Correo Electrónico Personal *'}
                            </label>
                            <input
                                required
                                type="email"
                                placeholder="guarantor@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full h-10 px-3 text-xs bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                            />
                        </div>
                    </div>

                    {/* Casilla Propia de Garantía Personal */}
                    <label className={`flex items-start gap-3 p-4 rounded-2xl border text-xs cursor-pointer transition-all ${guarantyConsent ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-500/60 text-foreground' : 'bg-muted/30 border-border text-muted-foreground'}`}>
                        <input
                            type="checkbox"
                            checked={guarantyConsent}
                            onChange={(e) => setGuarantyConsent(e.target.checked)}
                            className="mt-0.5 w-4 h-4 rounded border-border text-emerald-600 accent-emerald-600 cursor-pointer shrink-0"
                        />
                        <span className="leading-relaxed font-semibold">
                            {locale === 'en' ? (
                                <><b>PERSONAL GUARANTY:</b> I am an owner of the business named above. I personally guarantee payment of all amounts the business owes Jhoanes, including late charges and collection costs. If the business does not pay, I will pay with my own money.</>
                            ) : (
                                <><b>GARANTÍA PERSONAL:</b> Soy propietario del negocio nombrado anteriormente. Garantizo personalmente el pago de todos los montos que el negocio adeude a Jhoanes, incluidos los cargos por mora y costos de cobranza. Si el negocio no paga, pagaré con mi propio dinero.</>
                            )}
                        </span>
                    </label>

                    {/* Firma Separada de la Garantía */}
                    <div className="space-y-1.5 p-4 bg-muted/30 rounded-2xl border border-border/80">
                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block">
                            {locale === 'en' ? 'Guarantor Signature (Type Full Legal Name) *' : 'Firma del Garante (Escriba Nombre y Apellido) *'}
                        </label>
                        <input
                            required
                            type="text"
                            placeholder={locale === 'en' ? 'Type guarantor legal name' : 'Escriba el nombre legal del garante'}
                            value={signatureText}
                            onChange={(e) => setSignatureText(e.target.value)}
                            className="w-full h-11 px-4 text-xs font-serif italic bg-background border border-border/80 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 tracking-wide text-foreground font-bold"
                        />
                        <p className="text-[10px] text-muted-foreground">
                            {locale === 'en' ? 'Separate legal signature binding the individual guarantor under Section 4.9.' : 'Firma legal independiente que vincula a la persona natural del garante bajo la Sección 4.9.'}
                        </p>
                    </div>

                    {/* Botones de Acción */}
                    <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                        <button
                            type="button"
                            onClick={handleSkip}
                            className="w-full sm:w-auto px-5 py-3 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer text-center"
                        >
                            {locale === 'en' ? 'Skip for now (Card / Zelle only)' : 'Omitir por ahora (Solo Tarjeta o Zelle)'}
                        </button>
                        <button
                            type="submit"
                            disabled={!isFormValid || isLoading}
                            className="w-full sm:flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    <span>{locale === 'en' ? 'Signing Guaranty...' : 'Registrando Garantía...'}</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={16} />
                                    <span>{locale === 'en' ? 'Sign Guaranty & Enable Credit / Check' : 'Firmar Garantía y Habilitar Crédito / Cheque'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
