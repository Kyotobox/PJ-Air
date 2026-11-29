'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
    Mail, Lock, User, Phone, Building2, Loader2, ArrowRight, 
    Clock, CalendarX, PhoneCall, ShieldCheck, FileCheck, CheckCircle2 
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { 
    RegisterForm, 
    parseAddressDetails, 
    validateWholesaleBusinessType, 
    validateWholesaleOwnerNames, 
    validateWholesaleRegistrationConsents 
} from '@/components/auth/RegisterForm';
import { useLanguage } from '@/context/LanguageContext';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import { trackMetaEvent } from '@/components/analytics/MetaPixel';
import { getStoredUtm, captureAndStoreUtm } from '@/lib/utm';

export default function RegisterPage() {
    const router = useRouter();

    useEffect(() => {
        captureAndStoreUtm();
    }, []);
    const { updateLocalSession } = useAuth();
    const { t, locale } = useLanguage();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        full_name: '',
        email: '',
        phone: '',
        company_name: '',
        password: '',
        confirm_password: '',
        tax_id: '',
        st120_declared: true,
        st120_auto_generate: true,
        st120_mode: 'digital',
        st120_document_url: null as string | null,
        st120_filename: '',
        access_code: '',
        has_key: false,
        key_location: '',
        fridge_access_required: false,
        delivery_notes: '',
        legal_business_name: '',
        dba: '',
        business_type: '',
        owner_names: '',
        ein: '',
        business_address: '',
        address_lat: null as number | null,
        address_lng: null as number | null,
        address_city: '',
        address_zip: '',
        facade_image_url: null as string | null,
        signer_name: '',
        signer_title: '',
        signer_phone: '',
        signer_email: '',
        terms_consent_1: false,
        terms_consent_2: false,
        terms_consent_3: false,
        terms_consent_4: false,
        signature_text: '',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (formData.password !== formData.confirm_password) {
            setError(t.register.passwordMismatch);
            return;
        }

        if (!formData.company_name || !formData.company_name.trim()) {
            setError(locale === 'en' ? 'Company or store name is required' : 'El nombre de la compañía o tienda es obligatorio');
            return;
        }

        if (!formData.legal_business_name || !formData.legal_business_name.trim()) {
            setError(locale === 'en' ? 'Legal Business Name is required' : 'La Razón Social (Legal Name) es obligatoria');
            return;
        }

        try {
            validateWholesaleBusinessType(formData.business_type);
        } catch {
            setError(locale === 'en' ? 'Business entity type is required' : 'El tipo de entidad comercial es obligatorio');
            return;
        }

        try {
            validateWholesaleOwnerNames(formData.owner_names);
        } catch {
            setError(locale === 'en' ? 'Owner(s) full name(s) are required' : 'Los nombres de los propietarios son obligatorios');
            return;
        }

        if (!formData.business_address || !formData.business_address.trim()) {
            setError(locale === 'en' ? 'Commercial address is required' : 'La dirección comercial es obligatoria');
            return;
        }

        if (!formData.tax_id || !formData.tax_id.trim()) {
            setError(locale === 'en' ? 'Tax ID / EIN is required for wholesale accounts' : 'El Tax ID / EIN es obligatorio para cuentas mayoristas');
            return;
        }

        if (!formData.signer_name || !formData.signer_name.trim()) {
            setError(locale === 'en' ? 'Authorized signer name is required' : 'El nombre del firmante autorizado es obligatorio');
            return;
        }

        try {
            validateWholesaleRegistrationConsents({
                terms_consent_1: formData.terms_consent_1,
                terms_consent_2: formData.terms_consent_2,
                terms_consent_3: formData.terms_consent_3,
                terms_consent_4: formData.terms_consent_4,
            });
        } catch {
            setError(locale === 'en' ? 'You must accept all 4 mandatory consent checkboxes' : 'Debes marcar las 4 casillas de consentimiento obligatorio');
            return;
        }

        if (!formData.signature_text || formData.signature_text.trim().length < 3) {
            setError(locale === 'en' ? 'Please provide your full typed name as an electronic signature' : 'Por favor escribe tu nombre completo como firma electrónica vinculante');
            return;
        }

        const phoneDigits = formData.phone ? formData.phone.replace(/\D/g, '') : '';
        const phoneFormatRegex = /^[+]?[\d\s\-()]{10,25}$/;
        if (!formData.phone || !phoneFormatRegex.test(formData.phone.trim()) || phoneDigits.length < 10 || phoneDigits.length > 15) {
            setError(locale === 'en' ? 'Please enter a valid phone number (10 to 15 digits)' : 'Ingresa un número de teléfono válido (10 a 15 dígitos)');
            return;
        }

        setIsLoading(true);

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const sanitizedEmail = formData.email.trim();
        
        if (!emailRegex.test(sanitizedEmail)) {
            setError(t.register.invalidEmail);
            setIsLoading(false);
            return;
        }

        try {
            const normalizedTaxId = formData.tax_id ? formData.tax_id.trim() : '';

            // TASK-99-01: Passive fallback extraction for city and zip if not explicitly set
            let resolvedCity = formData.address_city ? formData.address_city.trim() : '';
            let resolvedZip = formData.address_zip ? formData.address_zip.trim() : '';

            if ((!resolvedCity || !resolvedZip) && formData.business_address) {
                try {
                    const parsed = parseAddressDetails(formData.business_address);
                    if (!resolvedCity && parsed.city) resolvedCity = parsed.city;
                    if (!resolvedZip && parsed.zip) resolvedZip = parsed.zip;
                } catch {
                    // Passive resolution: never block registration
                }
            }

            // Sign up user via local API with wholesale terms and electronic signature
            const data = await api.post('/auth/signup', {
                email: sanitizedEmail,
                password: formData.password,
                full_name: formData.full_name,
                phone: formData.phone,
                phone_verified: false,
                company_name: formData.company_name,
                tax_id: normalizedTaxId || undefined,
                st120_declared: Boolean(formData.st120_declared),
                legal_business_name: formData.legal_business_name.trim(),
                business_type: formData.business_type.trim(),
                owner_names: formData.owner_names.trim(),
                dba: formData.dba ? formData.dba.trim() : undefined,
                ein: normalizedTaxId,
                business_address: formData.business_address.trim(),
                address_lat: typeof formData.address_lat === 'number' ? formData.address_lat : undefined,
                address_lng: typeof formData.address_lng === 'number' ? formData.address_lng : undefined,
                address_city: resolvedCity || undefined,
                address_zip: resolvedZip || undefined,
                access_code: formData.access_code ? formData.access_code.trim() : undefined,
                has_key: Boolean(formData.has_key),
                key_location: formData.has_key && formData.key_location ? formData.key_location.trim() : undefined,
                fridge_access_required: Boolean(formData.fridge_access_required),
                delivery_notes: formData.delivery_notes ? formData.delivery_notes.trim() : undefined,
                notes: formData.delivery_notes ? formData.delivery_notes.trim() : undefined,
                st120_auto_generate: Boolean(formData.st120_auto_generate),
                st120_document_url: formData.st120_document_url || undefined,
                facade_image_url: formData.facade_image_url || undefined,
                signer_name: formData.signer_name.trim(),
                signer_title: formData.signer_title.trim(),
                signer_phone: formData.signer_phone.trim(),
                signer_email: formData.signer_email.trim(),
                signature_text: formData.signature_text.trim(),
                terms_consent_1: Boolean(formData.terms_consent_1),
                terms_consent_2: Boolean(formData.terms_consent_2),
                terms_consent_3: Boolean(formData.terms_consent_3),
                terms_consent_4: Boolean(formData.terms_consent_4),
                consents: {
                    terms_consent_1: Boolean(formData.terms_consent_1),
                    terms_consent_2: Boolean(formData.terms_consent_2),
                    terms_consent_3: Boolean(formData.terms_consent_3),
                    terms_consent_4: Boolean(formData.terms_consent_4),
                },
                terms_version: 'v2026.11.30',
                accepted_at: new Date().toISOString(),
                check_enabled: false,
                ...(getStoredUtm()?.utm_source ? { utm_source: getStoredUtm()?.utm_source } : {}),
                ...(getStoredUtm()?.utm_medium ? { utm_medium: getStoredUtm()?.utm_medium } : {}),
                ...(getStoredUtm()?.utm_campaign ? { utm_campaign: getStoredUtm()?.utm_campaign } : {}),
                ...(getStoredUtm()?.utm_content ? { utm_content: getStoredUtm()?.utm_content } : {}),
            }) as any;

            trackMetaEvent('CompleteRegistration', { status: 'success', content_name: 'Wholesale Registration' });

            if (data.account_status === 'PENDING_APPROVAL' || data.user?.account_status === 'PENDING_APPROVAL') {
                router.push('/auth/login?pending_approval=true');
            } else if (data.session) {
                updateLocalSession(data);
                router.push('/profile/addresses/new');
            } else {
                router.push('/auth/login?registered=true');
            }
        } catch (err: any) {
            setError(err.message || (locale === 'en' ? 'Error creating wholesale account' : 'Error al crear la cuenta mayorista'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-secondary/20 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]">
            <div className="w-full max-w-6xl jhoanes-card bg-white/90 backdrop-blur-xl shadow-2xl p-6 sm:p-10 relative">
                <div className="flex justify-end mb-2">
                    <LanguageSwitcher variant="pill" />
                </div>
                {/* Header */}
                <div className="text-center mb-10 pb-6 border-b border-border/40">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-[24px] mb-4 text-primary">
                        <Building2 size={32} />
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black font-serif mb-2 tracking-tighter">
                        {locale === 'en' ? 'Wholesale B2B Account Registration' : 'Registro de Cuenta Mayorista B2B'}
                    </h1>
                    <p className="text-sm text-muted-foreground font-medium max-w-2xl mx-auto">
                        {locale === 'en'
                            ? 'Complete your company application, accept commercial terms, and submit your authorized electronic signature.'
                            : 'Completa el expediente de tu empresa, acepta los términos comerciales y suscribe tu firma electrónica autorizada.'}
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Columna Principal: Formulario estructurado */}
                    <div className="lg:col-span-8">
                        <RegisterForm 
                            formData={formData}
                            setFormData={setFormData}
                            onSubmit={handleSubmit}
                            isLoading={isLoading}
                            error={error}
                        />
                    </div>

                    {/* Columna Lateral: Key Points B2B */}
                    <aside className="lg:col-span-4 space-y-6">
                        <div className="p-6 bg-slate-900 text-white rounded-3xl shadow-xl space-y-6 sticky top-6">
                            <div className="flex items-center gap-2 pb-4 border-b border-slate-800">
                                <ShieldCheck size={20} className="text-amber-400" />
                                <h3 className="text-xs font-black uppercase tracking-widest text-slate-200">
                                    {locale === 'en' ? 'Wholesale Key Points' : 'Puntos Clave Mayoristas'}
                                </h3>
                            </div>

                            <ul className="space-y-4 text-xs">
                                <li className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-amber-400/10 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                                        <Clock size={16} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-100">
                                            {locale === 'en' ? '36-Hour Order Cutoff' : 'Corte de Pedidos de 36h'}
                                        </p>
                                        <p className="text-slate-400 text-[11px] leading-relaxed">
                                            {locale === 'en'
                                                ? 'Orders must be placed 36 hours before delivery for scheduled baking.'
                                                : 'Todo pedido debe confirmarse 36 horas antes del despacho para programación de hornos.'}
                                        </p>
                                    </div>
                                </li>

                                <li className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                                        <CalendarX size={16} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-100">
                                            {locale === 'en' ? 'No Tuesday Deliveries' : 'Sin Entregas los Martes'}
                                        </p>
                                        <p className="text-slate-400 text-[11px] leading-relaxed">
                                            {locale === 'en'
                                                ? 'Deliveries run Wednesday through Monday. No deliveries on Tuesdays (plant sanitation).'
                                                : 'Despachos de miércoles a lunes. No hay reparto los martes por sanitización profunda.'}
                                        </p>
                                    </div>
                                </li>

                                <li className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                        <PhoneCall size={16} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-100">
                                            {locale === 'en' ? 'Direct Wholesale Line' : 'Línea Directa Wholesale'}
                                        </p>
                                        <p className="text-emerald-300 font-mono font-bold text-xs">
                                            (347) 761-2687
                                        </p>
                                        <p className="text-slate-400 text-[10px]">
                                            {locale === 'en' ? 'Mon-Sat 7am - 6pm EST' : 'Lun-Sáb 7am - 6pm EST'}
                                        </p>
                                    </div>
                                </li>

                                <li className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                                        <FileCheck size={16} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-100">
                                            {locale === 'en' ? 'NY ESRA / E-SIGN Compliance' : 'Cumplimiento Legal NY ESRA'}
                                        </p>
                                        <p className="text-slate-400 text-[11px] leading-relaxed">
                                            {locale === 'en'
                                                ? 'Electronic consent and signature have full legal binding force in NY.'
                                                : 'Firma y consentimientos electrónicos con plena validez vinculante en el Estado de NY.'}
                                        </p>
                                    </div>
                                </li>
                            </ul>

                            <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700/60 text-[11px] text-slate-300 space-y-1">
                                <p className="font-bold text-amber-300 flex items-center gap-1.5">
                                    <CheckCircle2 size={13} />
                                    <span>{locale === 'en' ? 'Stripe Card-on-File' : 'Tarjeta de Respaldo Stripe'}</span>
                                </p>
                                <p className="text-slate-400 text-[10px] leading-tight">
                                    {locale === 'en'
                                        ? 'Tokenized card on file secures credit and covers overdue invoices or 1.5% monthly late charges.'
                                        : 'Tarjeta tokenizada para respaldar crédito comercial y cobro de balances morosos al 1.5% mensual.'}
                                </p>
                            </div>
                        </div>
                    </aside>
                </div>

                <div className="mt-12 pt-8 border-t border-border/40 text-center space-y-4">
                    <p className="text-sm text-muted-foreground font-medium">
                        {t.register.alreadyMember} <Link href="/auth/login" className="text-primary font-bold hover:underline ml-1">{t.register.loginHere}</Link>
                    </p>
                    <div className="pt-2">
                        <Link 
                            href="/auth/forgot-password"
                            className="text-[10px] font-black text-muted-foreground hover:text-primary hover:underline uppercase tracking-widest"
                        >
                            {t.register.forgotPassword}
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
