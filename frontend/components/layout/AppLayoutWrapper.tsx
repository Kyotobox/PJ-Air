'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import ForcePasswordChangeModal from '../auth/ForcePasswordChangeModal';
import TermsReacceptanceModal from '../auth/TermsReacceptanceModal';
import PersonalGuarantyModal from '../auth/PersonalGuarantyModal';

export function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
    const { user, profile, requirePasswordChange, isLoading } = useAuth();
    const [dismissedGuaranty, setDismissedGuaranty] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setDismissedGuaranty(sessionStorage.getItem('dismissed_guaranty_modal') === 'true');
        }
    }, []);

    // Determinar si el usuario autenticado es cliente
    const isClient = Boolean(user && (user.role === 'client' || profile?.role === 'client'));

    // 1. Debe re-aceptar términos si su versión no es v2026.11.30 o faltan los campos de empresa obligatorios
    const requiresTermsReacceptance = Boolean(
        isClient && !isLoading && (
            profile?.terms_version !== 'v2026.11.30' ||
            !profile?.business_type ||
            !profile?.owner_names
        )
    );

    // 2. Debe firmar garantía personal si tiene crédito o cheque asignado y no la ha firmado todavía
    const hasCreditOrCheck = Boolean(
        profile?.account_type === 'credit' ||
        profile?.check_enabled ||
        user?.account_type === 'credit' ||
        user?.check_enabled
    );
    const requiresPersonalGuaranty = Boolean(
        isClient && !isLoading && !requiresTermsReacceptance &&
        hasCreditOrCheck &&
        profile?.personal_guaranty_status !== 'SIGNED' &&
        !dismissedGuaranty
    );

    return (
        <>
            {children}
            {requirePasswordChange && <ForcePasswordChangeModal />}
            {requiresTermsReacceptance && <TermsReacceptanceModal />}
            {requiresPersonalGuaranty && (
                <PersonalGuarantyModal
                    onDismiss={() => setDismissedGuaranty(true)}
                    onCompleted={() => setDismissedGuaranty(true)}
                />
            )}
        </>
    );
}
