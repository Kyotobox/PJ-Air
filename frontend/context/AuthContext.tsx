'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';

export interface User {
    id: string;
    email?: string;
    app_metadata?: Record<string, any>;
    user_metadata?: {
        full_name?: string;
        role?: string;
        [key: string]: any;
    };
    role?: string;
    [key: string]: any;
}

export interface Session {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
    user?: User;
    [key: string]: any;
}

interface AuthContextType {
    user: User | null;
    session: Session | null;
    profile: any | null;
    isLoading: boolean;
    signOut: () => Promise<void>;
    updateLocalSession: (data: { user: User, session: Session, require_password_change?: boolean, role?: string }) => void;
    requirePasswordChange: boolean;
    setRequirePasswordChange: (val: boolean) => void;
}

export function decodeJwtPayload(token?: string): { role?: string; exp?: number; id?: string; email?: string } | null {
    if (!token) return null;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const json = atob(base64);
        return JSON.parse(json);
    } catch {
        return null;
    }
}

export function setSessionCookies(token?: string, role?: string) {
    if (typeof document === 'undefined') return;
    if (token) {
        document.cookie = `auth_token=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax`;
    }
    if (role) {
        const normalizedRole = String(role).trim().toLowerCase();
        // TASK-102-01: Si el rol es admin, sobreescribir y sanear cualquier cookie residual previa
        if (normalizedRole === 'admin') {
            document.cookie = 'session_role=; path=/; max-age=0; SameSite=Lax';
            document.cookie = 'session_role=admin; path=/; max-age=604800; SameSite=Lax';
        } else {
            document.cookie = `session_role=${encodeURIComponent(normalizedRole)}; path=/; max-age=604800; SameSite=Lax`;
        }
    }
}

export function clearSessionCookies() {
    if (typeof document === 'undefined') return;
    document.cookie = 'auth_token=; path=/; max-age=0; SameSite=Lax';
    document.cookie = 'session_role=; path=/; max-age=0; SameSite=Lax';
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    session: null,
    profile: null,
    isLoading: true,
    signOut: async () => {},
    updateLocalSession: () => {},
    requirePasswordChange: false,
    setRequirePasswordChange: () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<any | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [requirePasswordChange, setRequirePasswordChange] = useState(false);

    // Fetch full user profile including role from the backend
    const fetchUserProfile = async (userId: string, fallbackMeta?: any) => {
        try {
            const data = await api.get(`/users/${userId}`) as any;
            const liveRole = data?.role || fallbackMeta?.role || 'client';
            // Store full user data as 'profile' plus explicit role and offers
            setProfile({
                ...(fallbackMeta || {}),
                ...data?.profile,
                role: liveRole,
                general_discount: data?.general_discount || 0,
                delivery_fee: data?.delivery_fee || 0,
                productDiscounts: data?.productDiscounts || [],
                check_enabled: Boolean(data?.check_enabled),
                account_type: data?.account_type || 'cash',
                credit_limit: Number(data?.credit_limit || 0),
                tax_exempt: Boolean(data?.tax_exempt || data?.profile?.tax_exempt),
                st120_status: data?.st120_status || data?.profile?.st120_status || 'NONE',
                st120_document_url: data?.st120_document_url || data?.profile?.st120_document_url || null,
                tax_id: data?.tax_id || data?.profile?.tax_id || null,
                legal_business_name: data?.legal_business_name || data?.profile?.legal_business_name || null,
                dba: data?.dba || data?.profile?.dba || null,
                terms_version: data?.terms_version || data?.profile?.terms_version || null,
                business_type: data?.business_type || data?.profile?.business_type || null,
                owner_names: data?.owner_names || data?.profile?.owner_names || null,
                personal_guaranty_status: data?.personal_guaranty_status || data?.profile?.personal_guaranty_status || 'NOT_REQUIRED',
            });
            setSessionCookies(undefined, liveRole);
        } catch (err: any) {
            const isOrphanUser = err?.message?.includes('not found') ||
                                 err?.message?.includes('404') ||
                                 err?.status === 404;
            if (isOrphanUser) {
                console.warn('[AuthContext] User ID not found in database (orphan session). Purging stale credentials.');
                localStorage.removeItem('local_session');
                clearSessionCookies();
                setUser(null);
                setSession(null);
                setProfile(null);
                return;
            }
            if (fallbackMeta) {
                setProfile(fallbackMeta);
                if (fallbackMeta.role) {
                    setSessionCookies(undefined, fallbackMeta.role);
                }
            }
        }
    };

    useEffect(() => {
        const savedSession = localStorage.getItem('local_session');
        if (savedSession) {
            try {
                const parsed = JSON.parse(savedSession);
                setUser(parsed.user);
                setSession(parsed.session);
                setRequirePasswordChange(!!parsed.require_password_change);

                // Ensure cookies are synchronized on load
                const token = parsed.session?.access_token;
                const jwtPayload = decodeJwtPayload(token);
                const tokenRole = jwtPayload?.role ? String(jwtPayload.role).trim().toLowerCase() : null;
                const userRole = parsed.user?.role || parsed.user?.user_metadata?.role || parsed.role;
                const normalizedUserRole = userRole ? String(userRole).trim().toLowerCase() : null;

                const isAdmin = tokenRole === 'admin' || normalizedUserRole === 'admin';
                const role = isAdmin ? 'admin' : (tokenRole || normalizedUserRole || 'client');
                setSessionCookies(token, role);

                // Fetch live profile + role from backend
                fetchUserProfile(parsed.user.id, parsed.user?.user_metadata);
            } catch (e) {
                console.error('Error parsing local session:', e);
            }
        }
        setIsLoading(false);
    }, []);

    const updateLocalSession = (data: { user: any, session: any, require_password_change?: boolean, role?: string }) => {
        setUser(data.user);
        setSession(data.session);
        setRequirePasswordChange(!!data.require_password_change);
        localStorage.setItem('local_session', JSON.stringify(data));

        const token = data.session?.access_token;
        const jwtPayload = decodeJwtPayload(token);
        const tokenRole = jwtPayload?.role ? String(jwtPayload.role).trim().toLowerCase() : null;
        const userRole = data.user?.role || data.user?.user_metadata?.role || data.role;
        const normalizedUserRole = userRole ? String(userRole).trim().toLowerCase() : null;

        // TASK-102-01: Al iniciar sesión como admin, asegurar que la cookie session_role se sobreescriba como "admin"
        const isAdmin = tokenRole === 'admin' || normalizedUserRole === 'admin';
        const initialRole = isAdmin ? 'admin' : (tokenRole || normalizedUserRole || 'client');
        setSessionCookies(token, initialRole);

        // Fetch live profile + role from backend immediately after login
        fetchUserProfile(data.user.id, data.user.user_metadata);
    };

    const signOut = async () => {
        setUser(null);
        setSession(null);
        setProfile(null);
        setRequirePasswordChange(false);
        localStorage.removeItem('local_session');
        clearSessionCookies();
    };

    return (
        <AuthContext.Provider value={{ user, session, profile, isLoading, signOut, updateLocalSession, requirePasswordChange, setRequirePasswordChange }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
