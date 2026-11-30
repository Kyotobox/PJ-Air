'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminSidebar from '@/components/layout/AdminSidebar';
import {
    Users, Search, Loader2, AlertCircle, User, Mail, Phone,
    CheckCircle2, X, MapPin, ShoppingBag, ChevronRight, Clock, Edit, Trash2,
    ChevronLeft, ListFilter, Percent, Tag, DollarSign, CreditCard, ShieldCheck, ShieldAlert,
    ExternalLink, FileText, Activity, TrendingUp, Sparkles, AlertTriangle, Key, Truck, Heart, Calendar,
    Camera, Building2, Navigation, Snowflake, History, Plus
} from 'lucide-react';
import { api } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { ST120AuditModal } from '@/components/admin/ST120AuditModal';
import StoreCreditModal from '@/components/modals/StoreCreditModal';
import { useAuth } from '@/context/AuthContext';

interface Address { 
    id: string; 
    address: string; 
    city: string; 
    state?: string; 
    zip_code?: string; 
    country?: string; 
    is_default?: boolean; 
    access_code?: string;
    has_key?: boolean;
    key_location?: string;
    fridge_access_required?: boolean;
    notes?: string;
    lat?: number;
    lng?: number;
    refined_lat?: number;
    refined_lng?: number;
    delivery_photos_json?: string;
}
interface OrderItem { 
    id: string; 
    quantity: number; 
    price_at_time: number; 
    product?: { name: string; description?: string; };
}
interface Order { 
    id: string; 
    total: number; 
    status: string; 
    created_at: string; 
    delivery_date?: string; 
    payment_due_date?: string;
    payment_status?: string;
    refunded_amount?: number;
    delivery_fee_charged?: number;
    items?: OrderItem[]; 
}
interface UserRecord {
    id: string; email: string; role: string; general_discount?: number; delivery_fee?: number;
    min_order_amount?: number | null;
    account_type?: 'cash' | 'credit';
    credit_limit?: number;
    credit_override?: boolean;
    check_enabled?: boolean;
    ach_enabled?: boolean;
    zelle_enabled?: boolean;
    free_delivery_enabled?: boolean;
    is_active?: boolean;
    credit_balance?: number;
    tax_id?: string;
    st120_status?: string;
    st120_document_url?: string;
    tax_exempt?: boolean;
    legal_business_name?: string;
    dba?: string;
    ein?: string;
    business_address?: string;
    facade_image_url?: string;
    facade_audit_status?: string;
    facade_rejection_reason?: string;
    company_name?: string;
    business_type?: string;
    owner_names?: string;
    signer_name?: string;
    signer_title?: string;
    personal_guaranty_status?: string;
    terms_version?: string;
    accepted_at?: string;
    profile?: {
        full_name?: string;
        username?: string;
        phone?: string;
        avatar_url?: string;
        nickname?: string;
        company_name?: string;
        tax_id?: string;
        st120_status?: string;
        st120_document_url?: string;
        tax_exempt?: boolean;
    };
    addresses?: Address[];
    orders?: Order[];
}

function extractClientFacade(user: UserRecord | null): string | null {
    if (!user) return null;
    if (user.addresses && Array.isArray(user.addresses)) {
        for (const addr of user.addresses) {
            if (addr.delivery_photos_json) {
                try {
                    const photos = JSON.parse(addr.delivery_photos_json);
                    if (Array.isArray(photos) && photos.length > 0 && typeof photos[0] === 'string' && photos[0].trim()) {
                        return photos[0].trim();
                    }
                } catch {
                    const cleaned = addr.delivery_photos_json.replace(/[\[\]"]/g, '').trim();
                    if (cleaned.startsWith('http') || cleaned.startsWith('/uploads')) {
                        return cleaned;
                    }
                }
            }
        }
    }
    if (user.facade_image_url && typeof user.facade_image_url === 'string' && user.facade_image_url.trim()) {
        return user.facade_image_url.trim();
    }
    return null;
}

function extractAddressPhoto(addr: Address | null): string | null {
    if (!addr?.delivery_photos_json) return null;
    try {
        const photos = JSON.parse(addr.delivery_photos_json);
        if (Array.isArray(photos) && photos.length > 0 && typeof photos[0] === 'string' && photos[0].trim()) {
            return photos[0].trim();
        }
    } catch {
        const cleaned = addr.delivery_photos_json.replace(/[\[\]"]/g, '').trim();
        if (cleaned.startsWith('http') || cleaned.startsWith('/uploads')) {
            return cleaned;
        }
    }
    return null;
}

function resolveImageUrl(url: string | null): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
        return url;
    }
    const cleanUrl = url.startsWith('/') ? url : `/${url}`;
    return `${API_URL || ''}${cleanUrl}`;
}

function getGoogleMapsSearchUrl(addr?: Address | null, fallbackAddress?: string | null): string {
    if (addr && typeof addr.lat === 'number' && typeof addr.lng === 'number' && !isNaN(addr.lat) && !isNaN(addr.lng)) {
        return `https://www.google.com/maps/search/?api=1&query=${addr.lat},${addr.lng}`;
    }
    const query = addr?.address || fallbackAddress || '';
    if (query) {
        const fullQuery = addr?.city ? `${query}, ${addr.city}` : query;
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullQuery)}`;
    }
    return 'https://www.google.com/maps';
}

const ITEMS_PER_PAGE = 10;

const STATUS_COLORS: Record<string, string> = {
    pending:   'bg-amber-100 text-amber-700',
    confirmed: 'bg-blue-100 text-blue-700',
    delivered: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
};

export default function AdminClientsPage() {
    const { user, profile } = useAuth();
    const rawRole = (user as any)?.role || profile?.role || (user as any)?.user_metadata?.role;
    let userRole = rawRole ? String(rawRole).trim().toLowerCase() : '';
    if (!userRole && typeof document !== 'undefined') {
        const match = document.cookie.match(/(?:^|;\s*)session_role=([^;]+)/);
        if (match) {
            userRole = decodeURIComponent(match[1]).trim().toLowerCase();
        }
    }
    const isAuditor = userRole === 'admin' ? false : (userRole === 'auditor');

    const [users, setUsers] = useState<UserRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [commercialFilter, setCommercialFilter] = useState<'all' | 'credit' | 'cash' | 'overdraft'>('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [toast, setToast] = useState<string | null>(null);
    const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [editingAddress, setEditingAddress] = useState<Address | null>(null);
    const [addrFormData, setAddrFormData] = useState<Partial<Address>>({});
    const [savingAddr, setSavingAddr] = useState(false);
    
    // Discount states
    const [generalDiscount, setGeneralDiscount] = useState<number>(0);
    const [productDiscounts, setProductDiscounts] = useState<any[]>([]);
    const [availableProducts, setAvailableProducts] = useState<any[]>([]);
    const [pdSearch, setPdSearch] = useState('');
    const [selectedPdProduct, setSelectedPdProduct] = useState<any>(null);
    const [pdPercent, setPdPercent] = useState<string>('');
    const [pdPrice, setPdPrice] = useState<string>('');
    const [isSavingDiscount, setIsSavingDiscount] = useState(false);
    const [deliveryFee, setDeliveryFee] = useState<number>(0);
    const [isSavingFee, setIsSavingFee] = useState(false);
    const [clientMinOrder, setClientMinOrder] = useState<number | string>('');
    const [isSavingMinOrder, setIsSavingMinOrder] = useState(false);

    // Credit states
    const [accountType, setAccountType] = useState<'cash' | 'credit'>('cash');
    const [creditLimit, setCreditLimit] = useState<number>(0);
    const [creditOverride, setCreditOverride] = useState<boolean>(false);
    const [checkEnabled, setCheckEnabled] = useState<boolean>(false);
    const [achEnabled, setAchEnabled] = useState<boolean>(false);
    const [zelleEnabled, setZelleEnabled] = useState<boolean>(false);
    const [freeDeliveryEnabled, setFreeDeliveryEnabled] = useState<boolean>(false);
    const [isSavingCredit, setIsSavingCredit] = useState(false);
    const [creditSummary, setCreditSummary] = useState<any>(null);
    const [isGeneratingDigitalST120, setIsGeneratingDigitalST120] = useState(false);
    const [generatingUserId, setGeneratingUserId] = useState<string | null>(null);

    // Nickname states
    const [nickname, setNickname] = useState<string>('');
    const [isSavingNickname, setIsSavingNickname] = useState(false);

    // Password reset states
    const [resetPasswordModal, setResetPasswordModal] = useState<UserRecord | null>(null);
    const [newPassword, setNewPassword] = useState('');
    const [isResettingPwd, setIsResettingPwd] = useState(false);

    // ST-120 Tax Exemption Audit Modal state
    const [auditModalUser, setAuditModalUser] = useState<UserRecord | null>(null);

    // Client Audit Trail states
    const [clientAuditLogs, setClientAuditLogs] = useState<any[]>([]);
    const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

    // Store Credit & Incidents State (TASK-96-03)
    const [storeCreditModalOpen, setStoreCreditModalOpen] = useState(false);
    const [clientIncidents, setClientIncidents] = useState<any[]>([]);
    const [loadingClientIncidents, setLoadingClientIncidents] = useState(false);
    const [selectedIncidentForReview, setSelectedIncidentForReview] = useState<any | null>(null);
    const [isDownloadingDossier, setIsDownloadingDossier] = useState(false);

    const handleDownloadLegalDossier = async (userToDownload: UserRecord) => {
        setIsDownloadingDossier(true);
        try {
            const token = localStorage.getItem('token');
            const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
            let response = await fetch(`${API_URL}/api/users/${userToDownload.id}/legal-dossier`, { headers });
            if (!response.ok) {
                response = await fetch(`${API_URL}/users/${userToDownload.id}/legal-dossier`, { headers });
            }
            if (!response.ok) {
                throw new Error('No se pudo generar el expediente legal probatorio');
            }
            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = `legal-dossier-${userToDownload.id.slice(0, 8)}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(downloadUrl);
            showToast('✅ Expediente legal PDF descargado exitosamente');
        } catch (err: any) {
            showToast(`❌ ${err.message || 'Error al descargar expediente'}`);
        } finally {
            setIsDownloadingDossier(false);
        }
    };

    const fetchClientIncidents = async (clientId: string) => {
        try {
            setLoadingClientIncidents(true);
            const data = await api.get(`/orders/incidents/user/${clientId}`) as any[];
            setClientIncidents(Array.isArray(data) ? data : []);
        } catch (err) {
            console.warn('Could not fetch client incidents directly:', err);
            setClientIncidents([]);
        } finally {
            setLoadingClientIncidents(false);
        }
    };

    // TASK-65-05: Selected Client Primary Address, Facade Photo & Google Maps URL
    const selectedUserPrimaryAddress = useMemo(() => {
        if (!selectedUser) return null;
        return selectedUser.addresses?.find(a => a.is_default) || selectedUser.addresses?.[0] || null;
    }, [selectedUser]);

    const selectedUserFacadePhoto = useMemo(() => {
        return extractClientFacade(selectedUser);
    }, [selectedUser]);

    const selectedUserGoogleMapsUrl = useMemo(() => {
        return getGoogleMapsSearchUrl(selectedUserPrimaryAddress, selectedUser?.business_address);
    }, [selectedUserPrimaryAddress, selectedUser?.business_address]);

    // TASK-66-04: Facade AI Audit Status (VERIFIED, REJECTED, PENDING)
    const selectedUserFacadeStatus = useMemo(() => {
        if (!selectedUserFacadePhoto) return null;
        const raw = (selectedUser?.facade_audit_status || (selectedUser as any)?.profile?.facade_audit_status || (selectedUserPrimaryAddress as any)?.facade_audit_status || '').toUpperCase();
        if (raw === 'REJECTED' || raw.includes('REJECT') || raw === 'INVALID') {
            return 'REJECTED';
        }
        if (raw === 'PENDING' || raw === 'PENDING_INSPECTION' || raw === 'PENDING_AUDIT' || raw === 'UNVERIFIED') {
            return 'PENDING';
        }
        return 'VERIFIED';
    }, [selectedUser, selectedUserFacadePhoto, selectedUserPrimaryAddress]);

    const handleUpdateFacadeAuditStatus = (status: 'VERIFIED' | 'REJECTED' | 'PENDING') => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setSelectedUser(prev => prev ? { ...prev, facade_audit_status: status } : null);
        setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, facade_audit_status: status } : u));
        showToast(`Auditoría de fachada actualizada: ${status}`);
    };

    // TASK-63-01: Toggle Client Active/Inactive State
    const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);

    const handleToggleActiveStatus = async (userRecord: UserRecord, e?: React.MouseEvent) => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (e) e.stopPropagation();
        const currentActive = userRecord.is_active !== false;
        const nextActive = !currentActive;
        const actionLabel = nextActive ? 'activar' : 'inhabilitar';
        if (!confirm(`¿Estás seguro de que deseas ${actionLabel} la cuenta de ${userRecord.profile?.full_name || userRecord.email}?`)) {
            return;
        }

        try {
            setTogglingStatusId(userRecord.id);
            await api.patch(`/users/${userRecord.id}`, { is_active: nextActive });
            setUsers(prev => prev.map(u => u.id === userRecord.id ? { ...u, is_active: nextActive } : u));
            if (selectedUser?.id === userRecord.id) {
                setSelectedUser(prev => prev ? { ...prev, is_active: nextActive } : null);
            }
            showToast(`Cuenta ${nextActive ? 'activada' : 'inhabilitada'} exitosamente`);
        } catch (err: any) {
            console.error('Error updating user active status:', err);
            showToast(`Error al cambiar estado: ${err.message || 'Error en servidor'}`);
        } finally {
            setTogglingStatusId(null);
        }
    };

    const handleResetPasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!resetPasswordModal) return;
        if (newPassword.length < 8) {
            alert('La contraseña debe tener al menos 8 caracteres');
            return;
        }
        setIsResettingPwd(true);
        try {
            await api.patch(`/admin-actions/users/${resetPasswordModal.id}/reset-password`, { newPassword });
            showToast('✅ Contraseña restablecida');
            setResetPasswordModal(null);
            setNewPassword('');
        } catch (err: any) {
            alert(err.message || 'Error al restablecer la contraseña');
        } finally {
            setIsResettingPwd(false);
        }
    };

    useEffect(() => { 
        fetchUsers(); 
        fetchProducts();
    }, []);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

    const fetchUsers = async () => {
        try {
            setLoading(true); setError(null);
            const data = await api.get('/users');
            // Filter only clients
            const clients = (Array.isArray(data) ? data : []).filter(u => u.role === 'client');
            setUsers(clients);
        } catch (err: any) {
            setError(err.message || 'No se pudieron cargar los clientes');
        } finally { setLoading(false); }
    };

    const fetchProducts = async () => {
        try {
            const data = await api.get('/products');
            setAvailableProducts(Array.isArray(data) ? data : []);
        } catch (err) { console.error('Error fetching products', err); }
    };

    const openUserDetail = async (user: UserRecord) => {
        setSelectedUser(user);
        setGeneralDiscount(Number(user.general_discount) || 0);
        setDeliveryFee(Number(user.delivery_fee) || 0);
        setClientMinOrder(user.min_order_amount !== null && user.min_order_amount !== undefined ? user.min_order_amount : '');
        setNickname(user.profile?.nickname || '');
        setAccountType(user.account_type || 'cash');
        setCreditLimit(Number(user.credit_limit) || 0);
        setCreditOverride(Boolean(user.credit_override));
        setCheckEnabled(Boolean(user.check_enabled));
        setAchEnabled(Boolean(user.ach_enabled));
        setZelleEnabled(Boolean(user.zelle_enabled));
        setFreeDeliveryEnabled(Boolean(user.free_delivery_enabled));
        
        try {
            setLoadingDetail(true);
            const detail = await api.get(`/users/${user.id}`) as any;
            setSelectedUser(detail);
            setGeneralDiscount(Number(detail.general_discount) || 0);
            setDeliveryFee(Number(detail.delivery_fee) || 0);
            setClientMinOrder(detail.min_order_amount !== null && detail.min_order_amount !== undefined ? detail.min_order_amount : '');
            setNickname(detail.profile?.nickname || '');
            setAccountType(detail.account_type || 'cash');
            setCreditLimit(Number(detail.credit_limit) || 0);
            setCreditOverride(Boolean(detail.credit_override));
            setCheckEnabled(Boolean(detail.check_enabled));
            setAchEnabled(Boolean(detail.ach_enabled));
            setZelleEnabled(Boolean(detail.zelle_enabled));
            setFreeDeliveryEnabled(Boolean(detail.free_delivery_enabled));
            
            // Get product discounts
            const discounts = await api.get(`/users/${detail.id}/product-discounts`) as any[];
            setProductDiscounts(discounts || []);

            // Get live credit summary
            try {
                const summary = await api.get(`/users/${detail.id}/credit-summary`);
                setCreditSummary(summary);
            } catch {
                setCreditSummary(null);
            }

            // Get client audit logs
            try {
                setLoadingAuditLogs(true);
                const auditRes = await api.get(`/api/admin-actions/audit-logs?target_id=${detail.id}&limit=10`) as any;
                setClientAuditLogs(auditRes?.logs || []);
            } catch {
                setClientAuditLogs([]);
            } finally {
                setLoadingAuditLogs(false);
            }

            // Get store credit incidents for client (TASK-96-03)
            fetchClientIncidents(detail.id);
        } catch (err) {
            console.error("Error loading user details", err);
        } finally {
            setLoadingDetail(false);
        }
    };

    const handleUpdateCredit = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setIsSavingCredit(true);
        try {
            await api.patch(`/users/${selectedUser.id}/credit`, {
                account_type: accountType,
                credit_limit: creditLimit,
                credit_override: creditOverride,
                check_enabled: checkEnabled,
                ach_enabled: achEnabled,
                zelle_enabled: zelleEnabled,
                free_delivery_enabled: freeDeliveryEnabled,
            });
            showToast('✅ Configuración comercial, de pagos y flete actualizada');
            setUsers(prev => prev.map(u => u.id === selectedUser.id ? {
                ...u,
                account_type: accountType,
                credit_limit: creditLimit,
                credit_override: creditOverride,
                check_enabled: checkEnabled,
                ach_enabled: achEnabled,
                zelle_enabled: zelleEnabled,
                free_delivery_enabled: freeDeliveryEnabled,
            } : u));
            setSelectedUser(prev => prev ? {
                ...prev,
                account_type: accountType,
                credit_limit: creditLimit,
                credit_override: creditOverride,
                check_enabled: checkEnabled,
                ach_enabled: achEnabled,
                zelle_enabled: zelleEnabled,
                free_delivery_enabled: freeDeliveryEnabled,
            } : null);

            // Refresh credit summary
            const summary = await api.get(`/users/${selectedUser.id}/credit-summary`);
            setCreditSummary(summary);
        } catch (err: any) {
            showToast(`❌ ${err.message}`);
        } finally {
            setIsSavingCredit(false);
        }
    };

    const handleMarkOrderPaid = async (orderId: string) => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        try {
            await api.patch(`/orders/${orderId}/payment-status`, { payment_status: 'paid' });
            showToast('✅ Orden marcada como pagada');
            // Refresh user and credit summary
            const detail = await api.get(`/users/${selectedUser.id}`) as any;
            setSelectedUser(detail);
            const summary = await api.get(`/users/${selectedUser.id}/credit-summary`);
            setCreditSummary(summary);
        } catch (err: any) {
            showToast(`❌ ${err.message}`);
        }
    };

    const [isGeneratingLink, setIsGeneratingLink] = useState(false);

    const handleGenerateSettlementLink = async (userId: string, email?: string, orderId?: string) => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        setIsGeneratingLink(true);
        try {
            const payload = orderId ? { orderId } : { clientId: userId, clientEmail: email };
            const res = await api.post('/payments/create-settlement-link', payload) as any;
            const link = res.url || `https://testing.jhoanes.com/orders?pay_debt=${userId}`;
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(link);
            }
            const amt = res.totalDebt !== undefined ? `$${Number(res.totalDebt).toFixed(2)}` : (res.amount !== undefined ? `$${Number(res.amount).toFixed(2)}` : '');
            showToast(`✅ Enlace de cobro ${amt ? `por ${amt} ` : ''}copiado al portapapeles.`);
        } catch (err: any) {
            showToast(`❌ Error al generar enlace: ${err.message}`);
        } finally {
            setIsGeneratingLink(false);
        }
    };

    const handleUpdateNickname = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setIsSavingNickname(true);
        try {
            await api.patch(`/users/${selectedUser.id}/profile`, { nickname });
            showToast('✅ Nickname actualizado');
            setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, profile: { ...u.profile, nickname } } : u));
            setSelectedUser(prev => prev ? { ...prev, profile: { ...prev.profile, nickname } } : null);
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setIsSavingNickname(false); }
    };

    // Executive Metrics Calculation (Visión Gerencial 360°)
    const executiveMetrics = useMemo(() => {
        if (!selectedUser) return null;

        const allOrders = selectedUser.orders || [];
        const validOrders = allOrders.filter(o => o.status !== 'cancelled' && o.status !== 'Cancelado');
        
        // 1. Total Volumen Facturado (LTV)
        const totalLtv = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
        const orderCount = validOrders.length;
        const avgTicket = orderCount > 0 ? totalLtv / orderCount : 0;

        // 2. Última Compra y Días transcurridos
        const sortedOrders = [...validOrders].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        const lastOrder = sortedOrders[0] || null;
        let daysSinceLastOrder: number | null = null;
        if (lastOrder) {
            const diffMs = Date.now() - new Date(lastOrder.created_at).getTime();
            daysSinceLastOrder = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        }

        // 3. Semáforo de Pagos y Puntualidad (Health Score)
        const unpaidCreditOrders = allOrders.filter(
            o => o.payment_status !== 'paid' && o.status !== 'cancelled' && o.status !== 'Cancelado'
        );
        const todayStr = new Date().toISOString().slice(0, 10);
        const overdueOrders = unpaidCreditOrders.filter(
            o => o.payment_due_date && o.payment_due_date < todayStr
        );
        const totalPendingDebt = unpaidCreditOrders.reduce(
            (sum, o) => sum + Math.max(0, (Number(o.total) || 0) - (Number(o.refunded_amount) || 0)), 0
        );

        let paymentPunctuality: {
            status: 'ontime' | 'warning' | 'overdue';
            label: string;
            badgeBg: string;
            description: string;
        } = {
            status: 'ontime',
            label: 'Al Día / Puntual',
            badgeBg: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
            description: 'Sin deudas vencidas'
        };

        if (overdueOrders.length > 0) {
            paymentPunctuality = {
                status: 'overdue',
                label: 'Facturas Vencidas',
                badgeBg: 'bg-rose-50 text-rose-700 border border-rose-200',
                description: `${overdueOrders.length} factura(s) con mora`
            };
        } else if (totalPendingDebt > 0) {
            paymentPunctuality = {
                status: 'warning',
                label: 'Crédito en Plazo',
                badgeBg: 'bg-amber-50 text-amber-800 border border-amber-200',
                description: `$${totalPendingDebt.toFixed(2)} pendiente (vigente)`
            };
        } else if (orderCount === 0) {
            paymentPunctuality = {
                status: 'ontime',
                label: 'Sin Operaciones',
                badgeBg: 'bg-slate-100 text-slate-600 border border-slate-200',
                description: 'Aún no registra compras'
            };
        }

        // 4. Productos Favoritos (Top 3)
        const productCounts: Record<string, { name: string; qty: number }> = {};
        allOrders.forEach(o => {
            (o.items || []).forEach((it: any) => {
                const name = it.product?.name || 'Producto';
                if (!productCounts[name]) productCounts[name] = { name, qty: 0 };
                productCounts[name].qty += Number(it.quantity) || 0;
            });
        });
        const topProducts = Object.values(productCounts)
            .sort((a, b) => b.qty - a.qty)
            .slice(0, 3);

        // 5. Alertas de Servicio y Logística Clave
        const defaultAddress = selectedUser.addresses?.find((a: any) => a.is_default) || selectedUser.addresses?.[0];
        const accessInstruction = defaultAddress?.access_code 
            ? `Clave: ${defaultAddress.access_code}`
            : defaultAddress?.key_location 
            ? `Lockbox: ${defaultAddress.key_location}`
            : null;
        const isTaxExempt = Boolean(selectedUser.profile?.tax_exempt || selectedUser.tax_exempt);
        const isWholesaleCredit = selectedUser.account_type === 'credit';

        return {
            totalLtv,
            orderCount,
            avgTicket,
            lastOrderDate: lastOrder?.created_at ? new Date(lastOrder.created_at).toLocaleDateString() : null,
            daysSinceLastOrder,
            paymentPunctuality,
            totalPendingDebt,
            topProducts,
            accessInstruction,
            isTaxExempt,
            isWholesaleCredit,
            creditLimit: Number(selectedUser.credit_limit) || 0,
            availableCredit: creditSummary ? creditSummary.available_credit : Math.max(0, (Number(selectedUser.credit_limit) || 0) - totalPendingDebt),
        };
    }, [selectedUser, creditSummary]);

    const handleUpdateGeneralDiscount = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setIsSavingDiscount(true);
        try {
            await api.patch(`/users/${selectedUser.id}/general-discount`, { discount: generalDiscount });
            showToast('✅ Descuento general actualizado');
            // Update local users list
            setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, general_discount: generalDiscount } : u));
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setIsSavingDiscount(false); }
    };

    const handleUpdateDeliveryFee = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setIsSavingFee(true);
        try {
            await api.patch(`/users/${selectedUser.id}/delivery-fee`, { fee: deliveryFee });
            showToast('✅ Tarifa de envío actualizada');
            // Update local users list
            setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, delivery_fee: deliveryFee } : u));
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setIsSavingFee(false); }
    };

    const handleUpdateMinOrderAmount = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser) return;
        setIsSavingMinOrder(true);
        try {
            const val = clientMinOrder === '' ? null : Number(clientMinOrder);
            await api.patch(`/users/${selectedUser.id}/min-order-amount`, { min_order_amount: val });
            showToast('✅ Monto mínimo del cliente actualizado');
            setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, min_order_amount: val } : u));
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setIsSavingMinOrder(false); }
    };

    const handleUpdateAddress = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!editingAddress) return;
        setSavingAddr(true);
        try {
            await api.patch(`/addresses/${editingAddress.id}`, addrFormData);
            showToast('✅ Dirección actualizada');
            
            // Refresh selected user data
            if (selectedUser) {
                const refreshed = await api.get(`/users/${selectedUser.id}`) as any;
                setSelectedUser(refreshed);
            }
            setEditingAddress(null);
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setSavingAddr(false); }
    };

    const handleGenerateDigitalST120 = async (targetUser?: UserRecord | null) => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        const uToGen = targetUser || selectedUser;
        if (!uToGen) return;
        setGeneratingUserId(uToGen.id);
        setIsGeneratingDigitalST120(true);
        try {
            let res: any;
            try {
                res = await api.post('/tax/generate-digital-st120', { userId: uToGen.id });
            } catch {
                try {
                    res = await api.post('/api/tax/generate-digital-st120', { userId: uToGen.id });
                } catch {
                    res = await api.post(`/tax/generate-digital-st120/${uToGen.id}`, {});
                }
            }
            const docUrl = res?.st120_document_url || res?.document_url || res?.url || uToGen.st120_document_url || uToGen.profile?.st120_document_url;
            const newStatus = 'APPROVED';
            const isExempt = true;

            setUsers(prev => prev.map(u => {
                if (u.id === uToGen.id) {
                    return {
                        ...u,
                        st120_status: newStatus,
                        tax_exempt: isExempt,
                        ...(docUrl ? { st120_document_url: docUrl } : {}),
                        profile: {
                            ...(u.profile || {}),
                            st120_status: newStatus,
                            tax_exempt: isExempt,
                            ...(docUrl ? { st120_document_url: docUrl } : {}),
                        }
                    };
                }
                return u;
            }));

            if (selectedUser && selectedUser.id === uToGen.id) {
                setSelectedUser(prev => prev ? {
                    ...prev,
                    st120_status: newStatus,
                    tax_exempt: isExempt,
                    ...(docUrl ? { st120_document_url: docUrl } : {}),
                    profile: {
                        ...(prev.profile || {}),
                        st120_status: newStatus,
                        tax_exempt: isExempt,
                        ...(docUrl ? { st120_document_url: docUrl } : {}),
                    }
                } : null);
            }

            showToast('✅ Certificado ST-120 Digital Oficial generado y aprobado (0% Exento)');
        } catch (err: any) {
            showToast(`❌ Error al generar ST-120: ${err.message}`);
        } finally {
            setGeneratingUserId(null);
            setIsGeneratingDigitalST120(false);
        }
    };

    const handleAddProductDiscount = async () => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!selectedUser || !selectedPdProduct) return;
        setIsSavingDiscount(true);
        try {
            const data: any = { productId: selectedPdProduct.id };
            if (pdPercent) data.discount_percentage = Number(pdPercent);
            if (pdPrice) data.special_price = Number(pdPrice);

            await api.post(`/users/${selectedUser.id}/product-discounts`, data);
            showToast('✅ Descuento por producto guardado');
            
            // Refresh discounts
            const discounts = await api.get(`/users/${selectedUser.id}/product-discounts`) as any[];
            setProductDiscounts(discounts || []);
            
            setSelectedPdProduct(null);
            setPdPercent('');
            setPdPrice('');
            setPdSearch('');
        } catch (err: any) { showToast(`❌ ${err.message}`); }
        finally { setIsSavingDiscount(true); setTimeout(() => setIsSavingDiscount(false), 500); }
    };

    const handleDeleteProductDiscount = async (id: string) => {
        if (isAuditor) {
            showToast('⚠️ Operación no permitida: Perfil de Auditor (Read-Only SoD)');
            return;
        }
        if (!confirm('¿Eliminar este descuento?')) return;
        try {
            await api.delete(`/users/product-discounts/${id}`);
            setProductDiscounts(prev => prev.filter(d => d.id !== id));
            showToast('✅ Descuento eliminado');
        } catch (err: any) { showToast(`❌ ${err.message}`); }
    };

    const isUserOverdraft = (u: UserRecord) => {
        if (u.account_type !== 'credit') return false;
        const unpaid = (u.orders || []).filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled' && o.status !== 'Cancelado');
        const used = unpaid.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
        const limit = Number(u.credit_limit || 0);
        return used > limit;
    };

    const countAll = users.length;
    const countCredit = users.filter(u => u.account_type === 'credit').length;
    const countCash = users.filter(u => u.account_type === 'cash' || !u.account_type).length;
    const countOverdraft = users.filter(isUserOverdraft).length;

    const filtered = users.filter(u => {
        // Commercial tab filter
        if (commercialFilter === 'credit' && u.account_type !== 'credit') return false;
        if (commercialFilter === 'cash' && u.account_type === 'credit') return false;
        if (commercialFilter === 'overdraft' && !isUserOverdraft(u)) return false;

        // Search text filter
        if (!search) return true;
        const s = search.toLowerCase();
        return (
            u.email?.toLowerCase().includes(s) ||
            u.profile?.full_name?.toLowerCase().includes(s) ||
            u.company_name?.toLowerCase().includes(s) ||
            u.legal_business_name?.toLowerCase().includes(s) ||
            u.profile?.nickname?.toLowerCase().includes(s) ||
            u.id?.toLowerCase().includes(s)
        );
    }).sort((a, b) => {
        const nameA = a.profile?.full_name || a.email || '';
        const nameB = b.profile?.full_name || b.email || '';
        return nameA.localeCompare(nameB);
    });

    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    const paginatedUsers = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    return (
        <div className="flex min-h-screen bg-[#F8FAFC]">
            <AdminSidebar />
            <main className="flex-1 p-8 overflow-auto">
                {/* Header */}
                <div className="flex justify-between items-end mb-8">
                    <div>
                        <h1 className="text-4xl font-black tracking-tight text-slate-900 mb-2">Clientes</h1>
                        <p className="text-slate-500 font-medium flex items-center gap-2">
                           <Users size={16} /> {filtered.length} Clientes registrados
                        </p>
                    </div>
                </div>

                {/* Banner de Modo Auditoría (Read-Only SoD) */}
                {isAuditor && (
                    <div className="bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-400 px-4 py-3 rounded-2xl flex items-center gap-3 mb-6 text-xs font-bold shadow-xs">
                        <ShieldCheck size={18} className="text-amber-600 shrink-0" />
                        <span>🛡️ <strong>Modo Auditoría (Read-Only SoD):</strong> Vista de inspección habilitada. Las operaciones mutativas (edición de clientes, inhabilitación, generación de ST-120, ajuste de descuentos y alteración de crédito) están deshabilitadas por política de segregación de funciones.</span>
                    </div>
                )}

                {/* Commercial Filters Bar */}
                <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1" data-testid="commercial-filter-bar">
                    <button
                        type="button"
                        onClick={() => { setCommercialFilter('all'); setCurrentPage(1); }}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                            commercialFilter === 'all'
                                ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <span>Todos</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            commercialFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                            ({countAll})
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => { setCommercialFilter('credit'); setCurrentPage(1); }}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                            commercialFilter === 'credit'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <span>Solo Crédito</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            commercialFilter === 'credit' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
                        }`}>
                            ({countCredit})
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => { setCommercialFilter('cash'); setCurrentPage(1); }}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                            commercialFilter === 'cash'
                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <span>Solo Contado</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            commercialFilter === 'cash' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                            ({countCash})
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => { setCommercialFilter('overdraft'); setCurrentPage(1); }}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                            commercialFilter === 'overdraft'
                                ? 'bg-red-600 text-white shadow-md shadow-red-600/20'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <span className="flex items-center gap-1.5">
                            <ShieldAlert size={14} className={commercialFilter === 'overdraft' ? 'text-white' : 'text-red-500'} />
                            Con Sobregiro
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            commercialFilter === 'overdraft' ? 'bg-white/20 text-white' : 'bg-red-50 text-red-700'
                        }`}>
                            ({countOverdraft})
                        </span>
                    </button>
                </div>

                {/* Filter Bar */}
                <div className="bg-white p-5 rounded-[2rem] border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 items-center">
                    <div className="relative flex-1 w-full">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input 
                            type="text" 
                            placeholder="Buscar por nombre, email o ID..." 
                            value={search}
                            onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary/20 transition-all font-semibold text-slate-700" 
                        />
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-2xl text-slate-500 text-sm font-bold border border-slate-100">
                        <ListFilter size={16} />
                        Filtro: {commercialFilter === 'all' ? 'Todos los Clientes' : commercialFilter === 'credit' ? 'Solo Crédito' : commercialFilter === 'cash' ? 'Solo Contado' : 'Con Sobregiro'}
                    </div>
                </div>

                {/* Table Container */}
                <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
                                <th className="px-8 py-5">Nombre / Usuario</th>
                                <th className="px-8 py-5">Contacto</th>
                                <th className="px-6 py-5">Cuenta / Crédito</th>
                                <th className="px-6 py-5">ST-120 Fiscal</th>
                                <th className="px-6 py-5 text-center">Estado</th>
                                <th className="px-8 py-5 text-center">Info</th>
                                <th className="px-8 py-5 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={7} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></td></tr>
                            ) : paginatedUsers.length === 0 ? (
                                <tr><td colSpan={7} className="py-20 text-center text-slate-500 font-medium italic">No se encontraron clientes</td></tr>
                            ) : paginatedUsers.map(u => (
                                <tr key={u.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg shadow-inner">
                                                {u.profile?.avatar_url ? <img src={u.profile.avatar_url?.startsWith('http') || u.profile.avatar_url?.startsWith('data:') ? u.profile.avatar_url : `${API_URL}${u.profile.avatar_url}`} className="w-full h-full rounded-2xl object-cover" /> : (u.profile?.full_name || u.email || '?')[0].toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="font-bold text-slate-900">{u.profile?.nickname ? `${u.profile.nickname} (${u.profile.full_name})` : (u.profile?.full_name || 'Sin Nombre')}</p>
                                                <p className="text-xs text-slate-400 font-medium italic">{u.company_name || u.profile?.company_name || u.legal_business_name || u.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600"><Mail size={14} className="text-slate-300" />{u.email}</div>
                                            {u.profile?.phone && <div className="flex items-center gap-2 text-xs font-medium text-slate-400"><Phone size={14} className="text-slate-300" />{u.profile.phone}</div>}
                                        </div>
                                    </td>
                                    <td className="px-6 py-6">
                                        <div className="flex flex-col gap-1 items-start">
                                            {u.account_type === 'credit' ? (
                                                <>
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-700">
                                                            Crédito
                                                        </span>
                                                        {isUserOverdraft(u) && (
                                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-red-100 text-red-700 border border-red-200 flex items-center gap-0.5" title="Excede límite de crédito">
                                                                <ShieldAlert size={10} /> Sobregiro
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700">
                                                        ${Number(u.credit_limit || 0).toLocaleString()}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600">
                                                    Contado
                                                </span>
                                            )}
                                            {u.check_enabled && (
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200" title="Pago con cheque habilitado">
                                                    Cheque ON
                                                </span>
                                            )}
                                            {(u.account_type === 'credit' || u.check_enabled) && (
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                                                    u.personal_guaranty_status === 'SIGNED'
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`} title={u.personal_guaranty_status === 'SIGNED' ? 'Garantía Personal Firmada' : 'Garantía Personal Pendiente'}>
                                                    {u.personal_guaranty_status === 'SIGNED' ? 'Garantía ✓' : 'Garantía Pend.'}
                                                </span>
                                            )}
                                            {u.ach_enabled && (
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200" title="Transferencia ACH habilitada">
                                                    ACH ON
                                                </span>
                                            )}
                                            {u.zelle_enabled && (
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-violet-100 text-violet-800 border border-violet-200" title="Transferencia Zelle habilitada">
                                                    Zelle ON
                                                </span>
                                            )}
                                            {u.free_delivery_enabled && (
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-teal-100 text-teal-800 border border-teal-200" title="Flete Gratis Permanente">
                                                    Flete Gratis
                                                </span>
                                            )}
                                            {Number(u.credit_balance || 0) > 0 && (
                                                <span
                                                    data-testid={`client-store-credit-badge-${u.id}`}
                                                    className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1"
                                                    title="Saldo a Favor (Store Credit) disponible"
                                                >
                                                    <span>SC:</span>
                                                    <span>${Number(u.credit_balance).toFixed(2)}</span>
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-6">
                                        <div className="flex flex-col gap-1 items-start">
                                            {u.profile?.tax_exempt || u.tax_exempt ? (
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                        0% Exento ST-120
                                                    </span>
                                                    {(u.profile?.st120_document_url || u.st120_document_url) && (
                                                        <a
                                                            href={resolveImageUrl(u.profile?.st120_document_url || u.st120_document_url || '')}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[9px] font-bold transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                                                            title="Ver ST-120 Oficial generado"
                                                        >
                                                            <FileText size={11} className="text-blue-600" />
                                                            <span>Ver ST-120</span>
                                                            <ExternalLink size={10} />
                                                        </a>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-1.5 items-start">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        {u.profile?.st120_status === 'PENDING' || u.st120_status === 'PENDING' ? (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                                                                ST-120 Pendiente
                                                            </span>
                                                        ) : u.profile?.st120_status === 'REJECTED' || u.st120_status === 'REJECTED' ? (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                                                ST-120 Rechazado
                                                            </span>
                                                        ) : (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-500">
                                                                No Exento
                                                            </span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); setAuditModalUser(u); }}
                                                            className="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                                                            title="Auditar con Visión AI"
                                                        >
                                                            <Clock size={10} className="text-amber-700" />
                                                            <span>Auditar</span>
                                                        </button>
                                                    </div>

                                                    {/* Botón [📄 Generar ST-120 Oficial] para regularización */}
                                                    {(u.profile?.st120_status === 'PENDING' || u.st120_status === 'PENDING' || (!u.tax_exempt && !u.profile?.tax_exempt && (u.profile?.tax_id || u.tax_id || u.company_name || u.profile?.company_name || u.legal_business_name))) && (
                                                        <button
                                                            type="button"
                                                            disabled={isAuditor || generatingUserId === u.id}
                                                            onClick={(e) => { e.stopPropagation(); handleGenerateDigitalST120(u); }}
                                                            className={`px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 shadow-2xs disabled:opacity-50 ${isAuditor ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}
                                                            title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Generar y aprobar ST-120 Oficial Digital'}
                                                        >
                                                            {generatingUserId === u.id ? <Loader2 size={11} className="animate-spin" /> : <FileText size={11} />}
                                                            <span>📄 Generar ST-120 Oficial</span>
                                                        </button>
                                                    )}

                                                    {(u.profile?.st120_document_url || u.st120_document_url) && (
                                                        <a
                                                            href={resolveImageUrl(u.profile?.st120_document_url || u.st120_document_url || '')}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[9px] font-bold transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                                                            title="Ver ST-120 Oficial generado"
                                                        >
                                                            <FileText size={11} className="text-blue-600" />
                                                            <span>Ver ST-120</span>
                                                            <ExternalLink size={10} />
                                                        </a>
                                                    )}
                                                </div>
                                            )}
                                            {(u.profile?.tax_id || u.tax_id) && (
                                                <span className="text-[10px] font-mono text-slate-500">
                                                    {u.profile?.tax_id || u.tax_id}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-6 text-center">
                                        <div className="flex flex-col items-center gap-1.5">
                                            {u.is_active !== false ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                    ACTIVO
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                                    INHABILITADO
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={(e) => handleToggleActiveStatus(u, e)}
                                                disabled={isAuditor || togglingStatusId === u.id}
                                                className={`text-[10px] font-bold px-2 py-0.5 rounded transition-all ${
                                                    isAuditor
                                                        ? 'text-slate-400 opacity-50 cursor-not-allowed pointer-events-none'
                                                        : u.is_active !== false
                                                        ? 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                                                        : 'text-emerald-600 hover:bg-emerald-50 cursor-pointer'
                                                }`}
                                                title={isAuditor ? 'Acción deshabilitada en modo auditor' : u.is_active !== false ? 'Inhabilitar cuenta del cliente' : 'Activar cuenta del cliente'}
                                            >
                                                {togglingStatusId === u.id ? (
                                                    <Loader2 size={12} className="animate-spin inline" />
                                                ) : u.is_active !== false ? (
                                                    'Inhabilitar'
                                                ) : (
                                                    'Activar'
                                                )}
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 text-center">
                                        <div className="inline-flex items-center gap-2 flex-wrap justify-center">
                                            <div className="inline-flex gap-3 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100">
                                                <div className="flex items-center gap-1 text-[10px] font-black text-slate-500" title="Direcciones registradas">
                                                    <MapPin size={13} className="text-blue-500" /> {u.addresses?.length || 0}
                                                </div>
                                                <div className="flex items-center gap-1 text-[10px] font-black text-slate-500" title="Pedidos">
                                                    <ShoppingBag size={13} className="text-amber-500" /> {u.orders?.length || 0}
                                                </div>
                                            </div>
                                            {extractClientFacade(u) && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200" title="Foto de fachada registrada">
                                                    <Camera size={11} /> Fachada
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 text-right">
                                        <button 
                                            onClick={() => openUserDetail(u)}
                                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-primary transition-all shadow-lg shadow-slate-200 hover:shadow-primary/30"
                                        >
                                            Editar <ChevronRight size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="px-8 py-6 bg-slate-50/50 flex items-center justify-between border-t border-slate-100">
                            <p className="text-xs font-bold text-slate-400">
                                Mostrando <span className="text-slate-900">{(currentPage-1)*ITEMS_PER_PAGE + 1}</span> a <span className="text-slate-900">{Math.min(currentPage*ITEMS_PER_PAGE, filtered.length)}</span> de <span className="text-slate-900">{filtered.length}</span> resultados
                            </p>
                            <div className="flex gap-2">
                                <button 
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage(c => c - 1)}
                                    className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 disabled:opacity-30 hover:bg-slate-100 transition-colors"
                                ><ChevronLeft size={18} /></button>
                                {[...Array(totalPages)].map((_, i) => (
                                    <button 
                                        key={i}
                                        onClick={() => setCurrentPage(i + 1)}
                                        className={`w-10 h-10 rounded-lg text-xs font-black transition-all ${currentPage === i + 1 ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                                <button 
                                    disabled={currentPage === totalPages}
                                    onClick={() => setCurrentPage(c => c + 1)}
                                    className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 disabled:opacity-30 hover:bg-slate-100 transition-colors"
                                ><ChevronRight size={18} /></button>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* Detail Modal Overlay */}
            {selectedUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-end">
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setSelectedUser(null)} />
                    <aside className="relative w-full max-w-2xl h-full bg-white shadow-[-20px_0_50px_rgba(0,0,0,0.1)] flex flex-col overflow-hidden animate-slide-in-right">
                        {/* Detail Header */}
                        <div className="px-10 py-8 border-b border-slate-100 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-5">
                                <div className="w-16 h-16 rounded-[2rem] bg-slate-900 text-white flex items-center justify-center font-bold text-2xl shadow-xl">
                                    {(selectedUser.profile?.full_name || selectedUser.email)?.[0]?.toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h2 className="text-2xl font-black text-slate-900 leading-tight">{selectedUser.profile?.full_name || 'Sin Nombre'}</h2>
                                        {selectedUser.is_active !== false ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                ACTIVO
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                                INHABILITADO
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-slate-400 font-bold text-sm tracking-wide">{selectedUser.email}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedUser(null)} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all"><X size={20} /></button>
                        </div>

                        {/* Scrollable Content */}
                        <div className="flex-1 overflow-y-auto p-10 space-y-12 pb-32">
                            {loadingDetail && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-primary" /></div>}

                            {/* Executive Summary Block: Gerencia 360° */}
                            {executiveMetrics && (
                                <section className="bg-gradient-to-br from-amber-50/40 via-white to-slate-50/80 rounded-[2rem] p-7 text-slate-900 shadow-sm border border-amber-900/10 space-y-6">
                                    <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-amber-900/10">
                                        <div className="flex items-center gap-2.5">
                                            <div className="p-2 bg-amber-500/10 text-amber-700 rounded-xl border border-amber-500/20">
                                                <Sparkles size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-xs font-black uppercase tracking-[.25em] text-amber-900">
                                                    Resumen Gerencial 360°
                                                </h3>
                                                <p className="text-[11px] text-slate-500 font-medium">
                                                    Salud comercial y operativa para atención prioritaria
                                                </p>
                                            </div>
                                        </div>

                                        {/* Semáforo de Puntualidad */}
                                        <div className={`px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 ${executiveMetrics.paymentPunctuality.badgeBg}`}>
                                            <span className={`w-2 h-2 rounded-full ${
                                                executiveMetrics.paymentPunctuality.status === 'overdue' ? 'bg-rose-500 animate-pulse' : executiveMetrics.paymentPunctuality.status === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                                            }`} />
                                            <span>{executiveMetrics.paymentPunctuality.label}</span>
                                        </div>
                                    </div>

                                    {/* 3 Metric Cards */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        {/* 1. Volumen Facturado (LTV) */}
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                                Volumen Facturado (LTV)
                                            </p>
                                            <p className="text-2xl font-black text-slate-900">
                                                ${executiveMetrics.totalLtv.toFixed(2)}
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                                {executiveMetrics.orderCount} pedido(s) · Prom: ${executiveMetrics.avgTicket.toFixed(2)}
                                            </p>
                                        </div>

                                        {/* 2. Crédito y Saldo */}
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                                Línea de Crédito & Saldo
                                            </p>
                                            {executiveMetrics.isWholesaleCredit ? (
                                                <>
                                                    <p className="text-2xl font-black text-emerald-600">
                                                        ${executiveMetrics.availableCredit.toFixed(2)}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                                        Disp. de ${executiveMetrics.creditLimit.toFixed(2)} (Deuda: ${executiveMetrics.totalPendingDebt.toFixed(2)})
                                                    </p>
                                                </>
                                            ) : (
                                                <>
                                                    <p className="text-lg font-black text-slate-800 mt-1">
                                                        Contado (Cash)
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                                        Pago en checkout / Sin deuda
                                                    </p>
                                                </>
                                            )}
                                        </div>

                                        {/* 3. Recencia y Frecuencia */}
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                                Último Pedido
                                            </p>
                                            <p className="text-xl font-black text-slate-900">
                                                {executiveMetrics.daysSinceLastOrder !== null ? `Hace ${executiveMetrics.daysSinceLastOrder} día(s)` : 'Sin compras'}
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                                {executiveMetrics.daysSinceLastOrder !== null && executiveMetrics.daysSinceLastOrder > 14 ? (
                                                    <span className="text-amber-600 font-bold">⚠️ Cliente inactivo (+14d)</span>
                                                ) : executiveMetrics.lastOrderDate ? (
                                                    `Fecha: ${executiveMetrics.lastOrderDate}`
                                                ) : (
                                                    'Nuevo cliente'
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Productos Favoritos & Alertas de Servicio */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        {/* Productos Favoritos */}
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                                            <div className="flex items-center gap-2 mb-2 text-amber-700">
                                                <Heart size={14} />
                                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                                    Productos Más Pedidos
                                                </p>
                                            </div>
                                            {executiveMetrics.topProducts.length > 0 ? (
                                                <div className="space-y-1.5">
                                                    {executiveMetrics.topProducts.map((p, idx) => (
                                                        <div key={idx} className="flex justify-between items-center text-xs">
                                                            <span className="font-bold text-slate-800 truncate pr-2">{idx + 1}. {p.name}</span>
                                                            <span className="font-mono text-amber-800 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-full font-bold text-[11px] shrink-0">{p.qty} uds</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-xs text-slate-400 italic">Sin datos de productos frecuentes</p>
                                            )}
                                        </div>

                                        {/* Alertas Operativas de Servicio */}
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                                            <div className="flex items-center gap-2 mb-2 text-blue-700">
                                                <Truck size={14} />
                                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                                    Alertas Clave de Servicio
                                                </p>
                                            </div>
                                            <div className="space-y-2 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <Key size={13} className="text-amber-600 shrink-0" />
                                                    <span className="text-slate-600 truncate">
                                                        {executiveMetrics.accessInstruction ? (
                                                            <strong className="text-slate-900 font-bold">{executiveMetrics.accessInstruction}</strong>
                                                        ) : (
                                                            'Sin instrucciones de acceso nocturno'
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                                                    <span className="text-slate-600">
                                                        {executiveMetrics.isTaxExempt ? (
                                                            <span className="text-emerald-700 font-bold">ST-120 Aprobado (0% Sales Tax)</span>
                                                        ) : (
                                                            <span className="text-amber-700 font-bold">Impuesto Regular NYC (8.875%)</span>
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Tag size={13} className="text-purple-600 shrink-0" />
                                                    <span className="text-slate-600">
                                                        {productDiscounts.length > 0 || generalDiscount > 0 ? (
                                                            <span className="text-purple-700 font-bold">{productDiscounts.length} tarifa(s) especial(es) activa(s)</span>
                                                        ) : (
                                                            <span className="text-slate-700 font-medium">Tarifa de catálogo estándar</span>
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </section>
                            )}

                            {/* Section: General Info */}
                            <section>
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-1.5 h-6 bg-primary rounded-full" />
                                    <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">Datos del Cliente</h3>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Teléfono</label>
                                        <p className="font-bold text-slate-700">{selectedUser.profile?.phone || 'No registrado'}</p>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Empresa / Negocio</label>
                                        <p className="font-bold text-slate-700">{selectedUser.company_name || selectedUser.profile?.company_name || selectedUser.legal_business_name || '—'}</p>
                                    </div>
                                </div>
                                <div className="mt-4 flex flex-wrap justify-between items-center gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Estado de Cuenta:</span>
                                        {selectedUser.is_active !== false ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                ACTIVO
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                                INHABILITADO
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleActiveStatus(selectedUser)}
                                            disabled={isAuditor || togglingStatusId === selectedUser.id}
                                            title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                                                isAuditor
                                                    ? 'text-slate-400 bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed pointer-events-none'
                                                    : selectedUser.is_active !== false
                                                    ? 'text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100 cursor-pointer'
                                                    : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 cursor-pointer'
                                            }`}
                                        >
                                            {togglingStatusId === selectedUser.id ? (
                                                <Loader2 size={12} className="animate-spin inline mr-1" />
                                            ) : null}
                                            {selectedUser.is_active !== false ? 'Inhabilitar Cuenta' : 'Activar Cuenta'}
                                        </button>
                                        <button
                                            onClick={() => setResetPasswordModal(selectedUser)}
                                            disabled={isAuditor}
                                            title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                            className={`px-4 py-1.5 text-xs font-bold text-primary bg-primary/10 border border-primary/20 rounded-xl hover:bg-primary/20 transition-all ${isAuditor ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}
                                        >
                                            Restablecer Contraseña
                                        </button>
                                    </div>
                                </div>
                                <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100 mt-4 flex items-end gap-4">
                                    <div className="flex-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Nickname (Uso Interno)</label>
                                        <input
                                            type="text"
                                            value={nickname}
                                            onChange={e => setNickname(e.target.value)}
                                            disabled={isAuditor}
                                            placeholder="Nombre alternativo o ID interno..."
                                            className={`w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/20 transition-all text-slate-700 ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                        />
                                    </div>
                                    <button
                                        onClick={handleUpdateNickname}
                                        disabled={isAuditor || isSavingNickname}
                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                        className="px-5 py-2.5 bg-slate-900 hover:bg-primary text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all disabled:opacity-50 h-[38px] flex items-center justify-center"
                                    >
                                        {isSavingNickname ? 'Guardando...' : 'Guardar'}
                                    </button>
                                </div>
                            </section>

                            {/* Section: ST-120 Tax Exemption */}
                            <section>
                                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-emerald-500 rounded-full" />
                                        <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">Cumplimiento Fiscal NY ST-120</h3>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {(selectedUser.profile?.st120_document_url || selectedUser.st120_document_url) && (
                                            <a
                                                href={resolveImageUrl(selectedUser.profile?.st120_document_url || selectedUser.st120_document_url || '')}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                                                title="Ver / Descargar Certificado ST-120"
                                            >
                                                <FileText size={14} className="text-blue-600" />
                                                <span>Ver ST-120</span>
                                                <ExternalLink size={12} />
                                            </a>
                                        )}
                                        {(!selectedUser.tax_exempt && !selectedUser.profile?.tax_exempt) && (
                                            <button
                                                type="button"
                                                disabled={isAuditor || isGeneratingDigitalST120}
                                                onClick={() => handleGenerateDigitalST120(selectedUser)}
                                                title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Generar y firmar certificado digital oficial en 1 clic'}
                                                className={`px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50 ${isAuditor ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}
                                            >
                                                {isGeneratingDigitalST120 ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                                <span>📄 Generar ST-120 Oficial</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setAuditModalUser(selectedUser)}
                                            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                                        >
                                            <ShieldCheck size={14} className="text-emerald-400" />
                                            <span>Auditar ST-120</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Tax ID / TIN</label>
                                        <p className="font-mono font-bold text-slate-800">{selectedUser.profile?.tax_id || selectedUser.tax_id || 'No registrado'}</p>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Estado Fiscal ST-120</label>
                                        <div className="mt-0.5 flex items-center justify-between">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                                                selectedUser.profile?.tax_exempt || selectedUser.tax_exempt
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : selectedUser.profile?.st120_status === 'PENDING' || selectedUser.st120_status === 'PENDING'
                                                    ? 'bg-amber-100 text-amber-900'
                                                    : 'bg-slate-200 text-slate-700'
                                            }`}>
                                                {selectedUser.profile?.tax_exempt || selectedUser.tax_exempt ? '0% Exento' : (selectedUser.profile?.st120_status || selectedUser.st120_status || 'NONE')}
                                            </span>
                                            {(selectedUser.profile?.st120_document_url || selectedUser.st120_document_url) && (
                                                <span className="text-[10px] text-slate-400 font-medium">
                                                    Certificado archivado ✓
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Section: B2B Legal Terms & Personal Guaranty (TASK-103-05/06) */}
                            <section>
                                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-indigo-600 rounded-full" />
                                        <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">
                                            Términos Comerciales B2B y Garantía Personal
                                        </h3>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadLegalDossier(selectedUser)}
                                        disabled={isDownloadingDossier}
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                                        title="Descargar expediente probatorio con auditoría de firmas, IP y cláusulas"
                                    >
                                        {isDownloadingDossier ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                                        <span>Descargar Expediente Legal (PDF)</span>
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Tipo de Empresa / Negocio</label>
                                        <p className="font-bold text-slate-800 text-sm">
                                            {selectedUser.business_type || 'No especificado'}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Propietario(s) / Dueño(s)</label>
                                        <p className="font-bold text-slate-800 text-sm">
                                            {selectedUser.owner_names || 'No especificado'}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Garantía Personal (Cláusula 4.9)</label>
                                        <div className="mt-1">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                                selectedUser.personal_guaranty_status === 'SIGNED'
                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                                    : selectedUser.personal_guaranty_status === 'PENDING'
                                                    ? 'bg-amber-100 text-amber-900 border-amber-200'
                                                    : 'bg-slate-200 text-slate-700 border-slate-300'
                                            }`}>
                                                {selectedUser.personal_guaranty_status === 'SIGNED'
                                                    ? 'FIRMADA ✓'
                                                    : selectedUser.personal_guaranty_status === 'PENDING'
                                                    ? 'PENDIENTE DE FIRMA'
                                                    : 'NO REQUERIDA (CONTADO)'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Section: Validated Commercial Address & Store Facade (TASK-65-05) */}
                            <section>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-blue-600 rounded-full" />
                                        <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">
                                            Dirección Comercial y Fachada de Local
                                        </h3>
                                    </div>
                                    {selectedUserPrimaryAddress && (
                                        <a
                                            href={selectedUserGoogleMapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/80 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                        >
                                            <Navigation size={13} className="text-blue-600" />
                                            <span>Ver en Google Maps</span>
                                            <ExternalLink size={12} />
                                        </a>
                                    )}
                                </div>

                                {/* Facade Viewer Card */}
                                <div className="bg-slate-50/80 rounded-[2.5rem] p-6 border border-slate-200 space-y-6">
                                    {selectedUserFacadePhoto ? (
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between flex-wrap gap-2">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                                    <Camera size={14} className="text-blue-600" />
                                                    Foto de Fachada del Establecimiento
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    {selectedUserFacadeStatus === 'VERIFIED' && (
                                                        <span
                                                            data-testid="admin-facade-ai-badge"
                                                            className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1 shadow-sm"
                                                        >
                                                            <span>🟢</span>
                                                            <span>Fachada Verificada por IA</span>
                                                        </span>
                                                    )}
                                                    {selectedUserFacadeStatus === 'REJECTED' && (
                                                        <span
                                                            data-testid="admin-facade-ai-badge"
                                                            className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 shadow-sm"
                                                        >
                                                            <span>🔴</span>
                                                            <span>Foto Rechazada / Requiere Cambio</span>
                                                        </span>
                                                    )}
                                                    {selectedUserFacadeStatus === 'PENDING' && (
                                                        <span
                                                            data-testid="admin-facade-ai-badge"
                                                            className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1 shadow-sm"
                                                        >
                                                            <span>🟡</span>
                                                            <span>Pendiente de Inspección</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-900 group shadow-sm max-h-80">
                                                <img
                                                    src={resolveImageUrl(selectedUserFacadePhoto)}
                                                    alt="Fachada del comercio"
                                                    className="w-full h-72 object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-5">
                                                    <div className="flex items-center justify-between w-full">
                                                        <div>
                                                            <p className="text-white font-bold text-sm">
                                                                {selectedUser.company_name || selectedUser.profile?.company_name || selectedUser.legal_business_name || 'Comercio Mayorista'}
                                                            </p>
                                                            <p className="text-slate-300 text-xs">
                                                                {selectedUserPrimaryAddress?.address || selectedUser.business_address || 'Dirección registrada'}
                                                            </p>
                                                        </div>
                                                        <a
                                                            href={selectedUserGoogleMapsUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/95 hover:bg-white text-slate-900 text-xs font-black uppercase tracking-wider rounded-xl shadow-lg transition-all"
                                                        >
                                                            <ExternalLink size={13} className="text-blue-600" />
                                                            <span>Abrir Maps</span>
                                                        </a>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs shadow-sm">
                                                <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                                                    <span>Auditoría de Fachada IA:</span>
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpdateFacadeAuditStatus('VERIFIED')}
                                                        disabled={isAuditor}
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                                            isAuditor
                                                                ? 'opacity-50 cursor-not-allowed'
                                                                : selectedUserFacadeStatus === 'VERIFIED'
                                                                ? 'bg-emerald-600 text-white shadow-sm cursor-pointer'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer'
                                                        }`}
                                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Marcar como Verificada por IA'}
                                                    >
                                                        🟢 Verificada
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpdateFacadeAuditStatus('REJECTED')}
                                                        disabled={isAuditor}
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                                            isAuditor
                                                                ? 'opacity-50 cursor-not-allowed'
                                                                : selectedUserFacadeStatus === 'REJECTED'
                                                                ? 'bg-rose-600 text-white shadow-sm cursor-pointer'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer'
                                                        }`}
                                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Rechazar foto de fachada'}
                                                    >
                                                        🔴 Rechazar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpdateFacadeAuditStatus('PENDING')}
                                                        disabled={isAuditor}
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                                            isAuditor
                                                                ? 'opacity-50 cursor-not-allowed'
                                                                : selectedUserFacadeStatus === 'PENDING'
                                                                ? 'bg-amber-500 text-white shadow-sm cursor-pointer'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer'
                                                        }`}
                                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Marcar como Pendiente de Inspección'}
                                                    >
                                                        🟡 Pendiente
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-6 bg-white border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-center space-y-2">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                                <Camera size={22} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-slate-700">Sin foto de fachada registrada</p>
                                                <p className="text-[11px] text-slate-400">El cliente aún no ha subido una fotografía frontal de su bodega o local comercial.</p>
                                            </div>
                                            {selectedUserPrimaryAddress && (
                                                <a
                                                    href={selectedUserGoogleMapsUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                                                >
                                                    <ExternalLink size={12} />
                                                    <span>Ver ubicación en Google Maps</span>
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    {/* Validated Address Details & GPS Coordinates */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                                            <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">
                                                Dirección Comercial
                                            </label>
                                            <p className="font-bold text-slate-800 text-sm">
                                                {selectedUserPrimaryAddress?.address || selectedUser.business_address || 'Sin dirección registrada'}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                {selectedUserPrimaryAddress?.city || 'New York'}, {selectedUserPrimaryAddress?.state || 'NY'} {selectedUserPrimaryAddress?.zip_code || ''}
                                            </p>
                                        </div>

                                        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                                            <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">
                                                Coordenadas GPS / Geocodificación
                                            </label>
                                            {selectedUserPrimaryAddress?.lat && selectedUserPrimaryAddress?.lng ? (
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                                        <p className="font-mono font-bold text-slate-800 text-xs">
                                                            Lat: {Number(selectedUserPrimaryAddress.lat).toFixed(6)} | Lng: {Number(selectedUserPrimaryAddress.lng).toFixed(6)}
                                                        </p>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                                        <CheckCircle2 size={11} /> Coordenadas Validadas (Google Places)
                                                    </span>
                                                </div>
                                            ) : (
                                                <div>
                                                    <p className="text-xs text-slate-400 italic">Coordenadas GPS no capturadas</p>
                                                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                                        Pendiente de geocodificación
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Section: Addresses List */}
                            <section>
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                                    <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">Todas las Direcciones Registradas</h3>
                                </div>
                                <div className="grid gap-3">
                                    {selectedUser.addresses?.map(addr => {
                                        const addrPhoto = extractAddressPhoto(addr);
                                        const addrMapsUrl = getGoogleMapsSearchUrl(addr);
                                        return (
                                            <div key={addr.id} className="p-5 bg-white border border-slate-200 rounded-[2rem] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 group hover:border-blue-400 transition-all">
                                                <div className="flex items-center gap-4">
                                                    {addrPhoto ? (
                                                        <img
                                                            src={resolveImageUrl(addrPhoto)}
                                                            alt="Miniatura fachada"
                                                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shadow-xs"
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center shrink-0">
                                                            <MapPin size={18} />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <p className="font-bold text-slate-700 text-sm">{addr.address}</p>
                                                            {addr.is_default && (
                                                                <span className="bg-blue-500 text-white px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider">
                                                                    Principal
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-400 font-medium">
                                                            {addr.city}, {addr.state || 'NY'} {addr.zip_code || ''}
                                                            {addr.lat && addr.lng ? ` · GPS: ${Number(addr.lat).toFixed(4)}, ${Number(addr.lng).toFixed(4)}` : ''}
                                                        </p>
                                                        {/* Badges de Seguridad Nocturna (TASK-79-04) */}
                                                        <div className="flex items-center gap-2 flex-wrap mt-2">
                                                            {addr.access_code && (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                                                                    <ShieldCheck size={12} className="text-amber-600" />
                                                                    <span>🛡️ Alarma: {addr.access_code}</span>
                                                                </span>
                                                            )}
                                                            {(addr.has_key || addr.key_location) && (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-900 border border-indigo-200">
                                                                    <Key size={12} className="text-indigo-600" />
                                                                    <span>🔑 Llave: {addr.key_location || 'Lockbox / Llave disponible'}</span>
                                                                </span>
                                                            )}
                                                            {addr.fridge_access_required && (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">
                                                                    <Snowflake size={12} className="text-emerald-600" />
                                                                    <span>❄️ Acceso a Neveras Requerido</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                        {addr.notes && (
                                                            <p className="text-xs text-slate-500 font-medium italic mt-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                                                                📝 {addr.notes}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 self-end md:self-auto">
                                                    <a
                                                        href={addrMapsUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border border-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                                        title="Ver en Google Maps"
                                                    >
                                                        <ExternalLink size={12} />
                                                        <span>Maps</span>
                                                    </a>
                                                    <button 
                                                        disabled={isAuditor}
                                                        onClick={isAuditor ? undefined : () => { 
                                                            setEditingAddress(addr); 
                                                            setAddrFormData({
                                                                ...addr,
                                                                access_code: addr.access_code || '',
                                                                has_key: Boolean(addr.has_key),
                                                                key_location: addr.key_location || '',
                                                                fridge_access_required: Boolean(addr.fridge_access_required),
                                                                notes: addr.notes || '',
                                                            }); 
                                                        }}
                                                        className={`w-8 h-8 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 hover:bg-blue-50 hover:text-blue-500 transition-all ${isAuditor ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}
                                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Editar dirección'}
                                                    >
                                                        <Edit size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    }) || <p className="text-sm font-medium text-slate-400 italic">No hay direcciones guardadas</p>}
                                </div>
                            </section>

                            {/* Section: B2B Credit & Financial Governance */}
                            <section className="pt-8 border-t border-slate-100">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-blue-600 rounded-full" />
                                        <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">
                                            Crédito B2B y Condiciones Financieras
                                        </h3>
                                    </div>
                                    {accountType === 'credit' && creditSummary && (
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                            creditSummary.is_overdraft && !creditSummary.credit_override
                                                ? 'bg-red-100 text-red-700'
                                                : creditSummary.is_overdraft && creditSummary.credit_override
                                                ? 'bg-amber-100 text-amber-700'
                                                : 'bg-green-100 text-green-700'
                                        }`}>
                                            {creditSummary.is_overdraft && !creditSummary.credit_override
                                                ? '🚫 Límite Excedido (Bloqueado)'
                                                : creditSummary.is_overdraft && creditSummary.credit_override
                                                ? '⚠️ Sobregiro Autorizado'
                                                : '✅ Crédito al Día'}
                                        </span>
                                    )}
                                </div>

                                <div className="bg-slate-50/80 rounded-[2.5rem] p-8 border border-slate-200 space-y-6">
                                    {/* Saldo a Favor (Store Credit SC) - TASK-96-03 */}
                                    <div
                                        data-testid="client-store-credit-card"
                                        className="bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 rounded-3xl p-6 border-2 border-emerald-200/90 shadow-sm space-y-4"
                                    >
                                        <div className="flex items-center justify-between flex-wrap gap-4">
                                            <div className="flex items-center gap-3.5">
                                                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-lg shadow-md shadow-emerald-600/30">
                                                    <CreditCard size={22} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                                                            Billetera No Fiscal
                                                        </span>
                                                    </div>
                                                    <h4 className="text-sm font-black text-slate-900 tracking-tight mt-0.5">
                                                        Saldo a Favor (Store Credit)
                                                    </h4>
                                                    <p className="text-[11px] text-slate-500 font-medium">
                                                        Saldo compensatorio acreditado aplicable en pedidos futuros
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-4">
                                                <div className="text-right">
                                                    <span
                                                        data-testid="client-store-credit-balance-display"
                                                        className="text-2xl font-black text-emerald-700 tracking-tight font-mono"
                                                    >
                                                        ${Number(selectedUser.credit_balance ?? creditSummary?.credit_balance ?? 0).toFixed(2)}
                                                    </span>
                                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                                                        Saldo a Favor Disponible
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    data-testid="emit-client-store-credit-btn"
                                                    onClick={() => {
                                                        setSelectedIncidentForReview(null);
                                                        setStoreCreditModalOpen(true);
                                                    }}
                                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                                >
                                                    <Plus size={14} /> Emitir Saldo
                                                </button>
                                            </div>
                                        </div>

                                        {/* Historial de saldos emitidos y consumidos */}
                                        <div className="pt-4 border-t border-emerald-100/80 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                                                    <History size={13} className="text-emerald-600" />
                                                    Historial de Saldos Emitidos y Consumidos
                                                </p>
                                                {loadingClientIncidents && <Loader2 size={12} className="animate-spin text-emerald-600" />}
                                            </div>

                                            {(() => {
                                                const issuedTransactions = clientIncidents.map(inc => ({
                                                    id: `inc-${inc.id}`,
                                                    type: 'credit' as const,
                                                    date: inc.created_at,
                                                    code: inc.voucher_code || 'SC-EMITIDO',
                                                    amount: Number(inc.amount) || 0,
                                                    status: inc.status,
                                                    description: `${inc.quantity}x ${inc.reason_category}${inc.description ? ` (${inc.description})` : ''}`,
                                                    raw: inc,
                                                }));

                                                const consumedTransactions = (selectedUser.orders || [])
                                                    .filter(o => Number((o as any).store_credit_applied || 0) > 0)
                                                    .map(o => ({
                                                        id: `ord-${o.id}`,
                                                        type: 'debit' as const,
                                                        date: o.created_at,
                                                        code: `ORD-${o.id.slice(0, 8)}`,
                                                        amount: Number((o as any).store_credit_applied) || 0,
                                                        status: 'applied',
                                                        description: `Redimido en checkout orden #${o.id.slice(0, 8)}`,
                                                        raw: null,
                                                    }));

                                                const allTransactions = [...issuedTransactions, ...consumedTransactions].sort(
                                                    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
                                                );

                                                if (allTransactions.length === 0) {
                                                    return (
                                                        <div className="p-4 bg-white/70 rounded-2xl border border-dashed border-emerald-200 text-center text-xs text-slate-400 font-medium italic">
                                                            No hay registros de saldos a favor emitidos ni consumidos para este cliente.
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                                        {allTransactions.map(tx => (
                                                            <div
                                                                key={tx.id}
                                                                data-testid={`client-store-credit-tx-${tx.id}`}
                                                                className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs hover:border-emerald-300 transition-colors"
                                                            >
                                                                <div className="flex items-center gap-3">
                                                                    <span className={`font-mono text-[11px] font-black px-2 py-0.5 rounded-md border ${
                                                                        tx.type === 'credit'
                                                                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                                                                            : 'bg-slate-100 text-slate-700 border-slate-200'
                                                                    }`}>
                                                                        {tx.code}
                                                                    </span>
                                                                    <div>
                                                                        <p className="font-bold text-slate-800">
                                                                            {tx.description}
                                                                        </p>
                                                                        <p className="text-[10px] text-slate-400 font-medium">
                                                                            {new Date(tx.date).toLocaleDateString()} {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                <div className="flex items-center gap-3">
                                                                    <span className={`font-mono font-black text-sm ${
                                                                        tx.type === 'credit' ? 'text-emerald-700' : 'text-slate-700'
                                                                    }`}>
                                                                        {tx.type === 'credit' ? `+$${tx.amount.toFixed(2)}` : `-$${tx.amount.toFixed(2)}`}
                                                                    </span>
                                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                                        tx.type === 'debit'
                                                                            ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                                                            : tx.status === 'approved'
                                                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                                                                    }`}>
                                                                        {tx.type === 'debit' ? 'Consumido' : tx.status === 'approved' ? 'Acreditado' : 'Pendiente'}
                                                                    </span>
                                                                    {tx.raw && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setSelectedIncidentForReview(tx.raw);
                                                                                setStoreCreditModalOpen(true);
                                                                            }}
                                                                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer"
                                                                        >
                                                                            Ver
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>

                                    {/* Account Type Selector */}
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase mb-3 block">
                                            Modalidad de Pago Comercial
                                        </label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setAccountType('cash')}
                                                disabled={isAuditor}
                                                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : ''
                                                } ${
                                                    accountType === 'cash'
                                                        ? 'bg-white border-slate-900 shadow-md text-slate-900'
                                                        : 'bg-transparent border-slate-200 text-slate-400 hover:border-slate-300'
                                                }`}
                                            >
                                                <DollarSign size={20} className={accountType === 'cash' ? 'text-primary' : ''} />
                                                <div className="text-left">
                                                    <p className="font-black text-xs uppercase">Contado / Cash</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Pago con Stripe</p>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setAccountType('credit')}
                                                disabled={isAuditor}
                                                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : ''
                                                } ${
                                                    accountType === 'credit'
                                                        ? 'bg-white border-blue-600 shadow-md text-blue-900'
                                                        : 'bg-transparent border-slate-200 text-slate-400 hover:border-slate-300'
                                                }`}
                                            >
                                                <CreditCard size={20} className={accountType === 'credit' ? 'text-blue-600' : ''} />
                                                <div className="text-left">
                                                    <p className="font-black text-xs uppercase">Línea de Crédito</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Facturación periódica</p>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Credit Fields (only if account_type === 'credit') */}
                                    {accountType === 'credit' && (
                                        <div className="space-y-6 pt-4 border-t border-slate-200">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">
                                                        Límite de Crédito Autorizado ($)
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="50"
                                                        value={creditLimit}
                                                        disabled={isAuditor}
                                                        onChange={e => setCreditLimit(Number(e.target.value) || 0)}
                                                        className={`w-full bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-base font-black text-slate-800 outline-none focus:ring-2 focus:ring-blue-300 transition-all shadow-inner ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                                    />
                                                </div>

                                                <div className="flex flex-col justify-center">
                                                    <label className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-slate-200 cursor-pointer hover:border-blue-400 transition-all">
                                                        <input
                                                            type="checkbox"
                                                            checked={creditOverride}
                                                            disabled={isAuditor}
                                                            onChange={e => setCreditOverride(e.target.checked)}
                                                            className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                                        />
                                                        <div>
                                                            <p className="text-xs font-black text-slate-800">Sobregiro Excepcional</p>
                                                            <p className="text-[10px] text-slate-400 font-medium">Permite ordenar aunque supere el límite</p>
                                                        </div>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Live Credit Health Balance */}
                                            {creditSummary && (
                                                <div className="grid grid-cols-3 gap-3 p-5 bg-white rounded-2xl border border-slate-200 text-center">
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase tracking-wider text-slate-400 mb-0.5">Límite</p>
                                                        <p className="text-base font-black text-slate-800">${Number(creditSummary.credit_limit || 0).toFixed(2)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase tracking-wider text-amber-600 mb-0.5">Utilizado</p>
                                                        <p className="text-base font-black text-amber-600">${Number(creditSummary.used_credit || 0).toFixed(2)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase tracking-wider text-green-600 mb-0.5">Disponible</p>
                                                        <p className="text-base font-black text-green-600">${Number(creditSummary.available_credit || 0).toFixed(2)}</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Check Payment Enablement Switch (TASK-60-04) */}
                                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-black text-xs shrink-0">
                                                    CHK
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black text-slate-800 uppercase">Habilitar Pago con Cheque</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">
                                                        Coexistencia con crédito a 7 días y compensación bancaria de 3 días hábiles
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                data-testid="toggle-check-enabled"
                                                disabled={isAuditor}
                                                onClick={() => setCheckEnabled(!checkEnabled)}
                                                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                                } ${
                                                    checkEnabled ? 'bg-purple-600' : 'bg-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                        checkEnabled ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                checkEnabled ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-slate-100 text-slate-500'
                                            }`}>
                                                {checkEnabled ? 'Cheques Habilitados [ON]' : 'Cheques Deshabilitados [OFF]'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                {checkEnabled
                                                    ? 'Permite al cliente pagar con foto de cheque y OCR en el checkout.'
                                                    : 'El cliente no verá la opción de cheque en el checkout.'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Toggle ACH / Bank Direct Debit (TASK-73-01) */}
                                    <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/80 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs shrink-0">
                                                    ACH
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black text-slate-800 uppercase">Habilitar Transferencia Bancaria (ACH)</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">
                                                        Débito directo en cuenta bancaria comercial vía Stripe (0.8%, máx $5.00)
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                data-testid="toggle-ach-enabled"
                                                disabled={isAuditor}
                                                onClick={() => setAchEnabled(!achEnabled)}
                                                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                                } ${
                                                    achEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                        achEnabled ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2 pt-1 border-t border-emerald-100">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                achEnabled ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                                            }`}>
                                                {achEnabled ? 'ACH Habilitado [ON]' : 'ACH Deshabilitado [OFF]'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                {achEnabled
                                                    ? 'Permite al cliente pagar con débito bancario ACH en el checkout.'
                                                    : 'Opción de banco oculta en el checkout para este cliente.'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Toggle Zelle B2B (TASK-94-01) */}
                                    <div className="p-4 bg-violet-50/50 rounded-2xl border border-violet-200/80 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-800 flex items-center justify-center font-black text-xs shrink-0">
                                                    ZEL
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black text-slate-800 uppercase">Habilitar Transferencia Zelle B2B</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">
                                                        Permite al cliente registrar pagos vía Zelle ($0.00 Fee). Por defecto desactivado.
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                data-testid="toggle-zelle-enabled"
                                                disabled={isAuditor}
                                                onClick={() => setZelleEnabled(!zelleEnabled)}
                                                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                                } ${
                                                    zelleEnabled ? 'bg-violet-600' : 'bg-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                        zelleEnabled ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2 pt-1 border-t border-violet-100">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                zelleEnabled ? 'bg-violet-100 text-violet-800 border border-violet-200' : 'bg-slate-100 text-slate-500'
                                            }`}>
                                                {zelleEnabled ? 'Zelle Habilitado [ON]' : 'Zelle Deshabilitado [OFF]'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                {zelleEnabled
                                                    ? 'El cliente puede seleccionar Zelle en el checkout.'
                                                    : 'Opción Zelle oculta y bloqueada en checkout para este cliente.'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Toggle Free Delivery / Flete Gratis Permanente (TASK-94-02) */}
                                    <div className="p-4 bg-teal-50/50 rounded-2xl border border-teal-200/80 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-black text-xs shrink-0">
                                                    $0
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black text-slate-800 uppercase">Flete Gratis Permanente para el Cliente</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">
                                                        Exonera el costo de entrega en todos sus pedidos ($0.00 Delivery Fee automático).
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                data-testid="toggle-free-delivery-enabled"
                                                disabled={isAuditor}
                                                onClick={() => setFreeDeliveryEnabled(!freeDeliveryEnabled)}
                                                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                                    isAuditor ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                                } ${
                                                    freeDeliveryEnabled ? 'bg-teal-600' : 'bg-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                        freeDeliveryEnabled ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2 pt-1 border-t border-teal-100">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                freeDeliveryEnabled ? 'bg-teal-100 text-teal-800 border border-teal-200' : 'bg-slate-100 text-slate-500'
                                            }`}>
                                                {freeDeliveryEnabled ? 'Flete Gratis Activo [ON]' : 'Tarifa Normal de Flete [OFF]'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                {freeDeliveryEnabled
                                                    ? 'Todos los pedidos de este cliente tendrán $0.00 de flete en checkout.'
                                                    : 'Se aplicará tarifa asignada o cálculo de millaje.'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-2">
                                        <button
                                            type="button"
                                            onClick={handleUpdateCredit}
                                            disabled={isAuditor || isSavingCredit}
                                            title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black uppercase text-xs tracking-wider shadow-lg shadow-blue-200 transition-all disabled:opacity-50 flex items-center gap-2"
                                        >
                                            {isSavingCredit ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                                            {isSavingCredit ? 'Guardando...' : 'Guardar Parámetros de Crédito'}
                                        </button>
                                    </div>

                                    {/* Unpaid orders reconciliation */}
                                    {selectedUser.orders && selectedUser.orders.filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled').length > 0 && (
                                        <div className="pt-4 border-t border-slate-200 space-y-3">
                                            <div className="flex items-center justify-between flex-wrap gap-2">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                    Órdenes con Saldo Pendiente ({selectedUser.orders.filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled').length})
                                                </p>
                                                <button
                                                    type="button"
                                                    data-testid="generate-settlement-link-btn"
                                                    onClick={() => handleGenerateSettlementLink(selectedUser.id, selectedUser.email)}
                                                    disabled={isAuditor || isGeneratingLink}
                                                    title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black uppercase text-[10px] tracking-wider shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50 active:scale-95"
                                                >
                                                    {isGeneratingLink ? <Loader2 size={12} className="animate-spin" /> : <CreditCard size={12} />}
                                                    Generar Enlace de Cobro
                                                </button>
                                            </div>
                                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                                {selectedUser.orders
                                                    .filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled')
                                                    .map(order => (
                                                        <div key={order.id} className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                                                            <div>
                                                                <p className="font-black text-slate-800">#{order.id.slice(0, 8)} • ${Number(order.total).toFixed(2)}</p>
                                                                <p className="text-[10px] text-slate-400">{order.delivery_date ? `Entrega: ${order.delivery_date}` : new Date(order.created_at).toLocaleDateString()}</p>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleGenerateSettlementLink(selectedUser.id, selectedUser.email, order.id)}
                                                                    disabled={isAuditor || isGeneratingLink}
                                                                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold uppercase text-[9px] tracking-wider transition-all disabled:opacity-50"
                                                                    title={isAuditor ? 'Acción deshabilitada en modo auditor' : 'Copiar enlace de pago para esta orden'}
                                                                >
                                                                    Enlace
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleMarkOrderPaid(order.id)}
                                                                    disabled={isAuditor}
                                                                    title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                                    className="px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-600 hover:text-white rounded-xl font-black uppercase text-[10px] tracking-wider transition-all border border-green-200 disabled:opacity-50 disabled:pointer-events-none"
                                                                >
                                                                    Marcar Pagado ✓
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Section: Personalized Offers */}
                            <section className="pt-10 border-t border-slate-100">
                                <div className="flex items-center gap-3 mb-8">
                                    <div className="w-1.5 h-6 bg-green-500 rounded-full" />
                                    <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">Ofertas y Tarifas Especiales</h3>
                                </div>

                                <div className="grid md:grid-cols-3 gap-6 mb-10">
                                    {/* General Discount */}
                                    <div className="bg-green-50/50 border border-green-200 rounded-3xl p-6 flex flex-col justify-between shadow-xs">
                                        <div>
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="p-2 bg-green-100 text-green-600 rounded-xl"><Percent size={18} /></div>
                                                <span className="text-xs font-black uppercase text-green-700">Descuento Global</span>
                                            </div>
                                            <p className="text-[11px] font-bold text-green-700/70 mb-3 italic">Se aplica a toda la factura final.</p>
                                        </div>
                                        <div className="space-y-2.5 mt-2">
                                            <div className="relative">
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-sm text-green-700">%</span>
                                                <input 
                                                    type="number" 
                                                    min="0"
                                                    max="100"
                                                    step="1"
                                                    value={generalDiscount}
                                                    disabled={isAuditor}
                                                    onChange={e => setGeneralDiscount(Number(e.target.value))}
                                                    onFocus={e => (e.target.value === '0' || e.target.value === '1') && e.target.select()}
                                                    className={`w-full pl-9 pr-4 py-3 rounded-2xl border border-green-200 outline-none focus:ring-2 focus:ring-green-400 font-black text-lg text-green-900 bg-white shadow-inner ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                                />
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={handleUpdateGeneralDiscount}
                                                disabled={isAuditor || isSavingDiscount}
                                                title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                className="w-full py-2.5 bg-green-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-green-700 transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-98 disabled:opacity-50"
                                            >
                                                <span>Guardar Descuento</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Delivery Fee */}
                                    <div className="bg-amber-50/50 border border-amber-200 rounded-3xl p-6 flex flex-col justify-between shadow-xs">
                                        <div>
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="p-2 bg-amber-100 text-amber-600 rounded-xl"><DollarSign size={18} /></div>
                                                <span className="text-xs font-black uppercase text-amber-700">Costo Envío</span>
                                            </div>
                                            <p className="text-[11px] font-bold text-amber-700/70 mb-3 italic">Tarifa fija pactada (0 = calcular por millaje automáticamente).</p>
                                        </div>
                                        <div className="space-y-2.5 mt-2">
                                            <div className="relative">
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-sm text-amber-700">$</span>
                                                <input 
                                                    type="number" 
                                                    min="0"
                                                    step="0.5"
                                                    value={deliveryFee}
                                                    disabled={isAuditor}
                                                    onChange={e => setDeliveryFee(Number(e.target.value))}
                                                    onFocus={e => (e.target.value === '0' || e.target.value === '1') && e.target.select()}
                                                    className={`w-full pl-9 pr-4 py-3 rounded-2xl border border-amber-200 outline-none focus:ring-2 focus:ring-amber-400 font-black text-lg text-amber-900 bg-white shadow-inner ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                                />
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={handleUpdateDeliveryFee}
                                                disabled={isAuditor || isSavingFee}
                                                title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                className="w-full py-2.5 bg-amber-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-amber-700 transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-98 disabled:opacity-50"
                                            >
                                                <span>Guardar Costo Envío</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Custom Minimum Order Amount */}
                                    <div className="bg-blue-50/50 border border-blue-200 rounded-3xl p-6 flex flex-col justify-between shadow-xs">
                                        <div>
                                            <div className="flex items-center gap-2 mb-3">
                                                <div className="p-2 bg-blue-100 text-blue-600 rounded-xl"><DollarSign size={18} /></div>
                                                <span className="text-xs font-black uppercase text-blue-700">Mínimo Pedido</span>
                                            </div>
                                            <p className="text-[11px] font-bold text-blue-700/70 mb-3 italic">Personalizado para este cliente (vacío = global).</p>
                                        </div>
                                        <div className="space-y-2.5 mt-2">
                                            <div className="relative">
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-sm text-blue-700">$</span>
                                                <input 
                                                    type="number" 
                                                    min="0"
                                                    step="10"
                                                    placeholder="Global"
                                                    value={clientMinOrder}
                                                    disabled={isAuditor}
                                                    onChange={e => setClientMinOrder(e.target.value)}
                                                    className={`w-full pl-9 pr-4 py-3 rounded-2xl border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400 font-black text-lg text-blue-900 bg-white shadow-inner ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                                />
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={handleUpdateMinOrderAmount}
                                                disabled={isAuditor || isSavingMinOrder}
                                                title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-98 disabled:opacity-50"
                                            >
                                                {isSavingMinOrder ? <Loader2 size={12} className="animate-spin" /> : null}
                                                <span>Guardar Mínimo</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Custom Products List */}
                                <div className="space-y-6">
                                    <div className="flex justify-between items-center">
                                        <h4 className="font-black text-slate-800 text-sm">Precios por Producto</h4>
                                        <span className="bg-slate-100 text-slate-400 px-3 py-1 rounded-full text-[10px] font-black">{productDiscounts.length}</span>
                                    </div>

                                    <div className="grid gap-3">
                                        {productDiscounts.map(pd => (
                                            <div key={pd.id} className="flex justify-between items-center p-5 bg-white border border-slate-200 rounded-3xl hover:border-primary/40 transition-all shadow-sm">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300"><Tag size={20} /></div>
                                                    <div>
                                                        <p className="font-black text-slate-800 text-xs uppercase">{pd.product?.name || 'Producto'}</p>
                                                        {pd.discount_percentage ? (
                                                            <span className="text-[10px] font-black text-green-600">OFERTA: -{pd.discount_percentage}%</span>
                                                        ) : (
                                                            <span className="text-[10px] font-black text-primary">PRECIO FIJO: ${pd.special_price}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteProductDiscount(pd.id)}
                                                    disabled={isAuditor}
                                                    title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                    className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${isAuditor ? 'text-slate-300 opacity-50 cursor-not-allowed' : 'text-slate-300 hover:text-red-500 hover:bg-red-50 cursor-pointer'}`}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        ))}
                                        
                                        {/* Add NEW Discount Form */}
                                        <div className="mt-4 p-8 bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200 space-y-5">
                                            <p className="text-center text-[10px] font-black uppercase tracking-[.2em] text-slate-400 mb-2">Asignar Nueva Oferta</p>
                                            
                                            <div className="relative">
                                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                                <input 
                                                    type="text" 
                                                    placeholder="Buscar producto para oferta..." 
                                                    value={pdSearch}
                                                    disabled={isAuditor}
                                                    onChange={e => setPdSearch(e.target.value)}
                                                    className={`w-full pl-12 pr-4 py-3.5 bg-white border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary/20 font-bold text-slate-700 shadow-sm ${isAuditor ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                                                />
                                                {pdSearch && (
                                                    <div className="absolute top-full left-0 right-0 mt-3 bg-white border border-slate-200 shadow-2xl rounded-3xl z-20 max-h-56 overflow-y-auto p-2">
                                                        {availableProducts
                                                            .filter(p => p.name.toLowerCase().includes(pdSearch.toLowerCase()))
                                                            .map(p => (
                                                                <button key={p.id} onClick={() => { setSelectedPdProduct(p); setPdSearch(''); }} className="w-full text-left p-4 hover:bg-slate-50 border-b border-slate-100 last:border-0 rounded-2xl flex justify-between font-black text-xs uppercase tracking-tight">
                                                                    {p.name} <span className="text-primary">${p.price}</span>
                                                                </button>
                                                            ))}
                                                    </div>
                                                )}
                                            </div>

                                            {selectedPdProduct && (
                                                <div className="bg-white p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-100 animate-fade-in">
                                                    <div className="flex justify-between items-center mb-6">
                                                        <p className="font-black text-primary text-xs uppercase tracking-widest">{selectedPdProduct.name}</p>
                                                        <button onClick={() => setSelectedPdProduct(null)} className="text-slate-300 hover:text-slate-900"><X size={18} /></button>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4 mb-6">
                                                        <div>
                                                            <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block px-2">Descuento %</label>
                                                            <input type="number" value={pdPercent} disabled={isAuditor} onChange={e => { setPdPercent(e.target.value); if(e.target.value) setPdPrice(''); }} onFocus={e => (e.target.value === '0' || e.target.value === '1') && e.target.select()} className="w-full px-5 py-3 rounded-2xl bg-slate-50 border-none outline-none font-bold text-slate-700" placeholder="%" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block px-2">ó Precio $</label>
                                                            <input type="number" value={pdPrice} disabled={isAuditor} onChange={e => { setPdPrice(e.target.value); if(e.target.value) setPdPercent(''); }} onFocus={e => (e.target.value === '0' || e.target.value === '1') && e.target.select()} className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl outline-none font-bold text-slate-700" placeholder="$" />
                                                        </div>
                                                    </div>
                                                    <button 
                                                        onClick={handleAddProductDiscount}
                                                        disabled={isAuditor || isSavingDiscount}
                                                        title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                                        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-[.2em] shadow-xl shadow-slate-200 hover:bg-primary transition-all disabled:opacity-50"
                                                    >
                                                        {isSavingDiscount ? <Loader2 className="animate-spin mx-auto" /> : 'Confirmar Oferta'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Section: Complete Order History */}
                            <section className="pt-10 border-t border-slate-100">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-6 bg-slate-900 rounded-full" />
                                        <h3 className="text-xs font-black uppercase tracking-[.2em] text-slate-400">Historial Completo de Pedidos</h3>
                                    </div>
                                    <span className="px-3 py-1 bg-slate-100 text-slate-700 text-xs font-bold rounded-full">
                                        {selectedUser.orders?.length || 0} {selectedUser.orders?.length === 1 ? 'pedido' : 'pedidos'}
                                    </span>
                                </div>

                                {selectedUser.orders && selectedUser.orders.length > 0 ? (
                                    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                                        {[...selectedUser.orders]
                                            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                                            .map((order) => {
                                                const isPaid = order.payment_status === 'paid';
                                                const isCancelled = order.status === 'cancelled' || order.status === 'Cancelado';
                                                return (
                                                    <div 
                                                        key={order.id} 
                                                        className="p-5 bg-slate-50 hover:bg-slate-100/80 rounded-3xl border border-slate-200/80 transition-all space-y-3"
                                                    >
                                                        <div className="flex items-center justify-between gap-3 flex-wrap">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="font-mono font-black text-sm text-slate-900">
                                                                    #{order.id.slice(0, 8)}
                                                                </span>
                                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                                    STATUS_COLORS[order.status?.toLowerCase()] || 'bg-slate-200 text-slate-700'
                                                                }`}>
                                                                    {order.status}
                                                                </span>
                                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                                                    isPaid 
                                                                        ? 'bg-emerald-100 text-emerald-800' 
                                                                        : isCancelled
                                                                        ? 'bg-slate-200 text-slate-600'
                                                                        : 'bg-amber-100 text-amber-800'
                                                                }`}>
                                                                    {isPaid ? 'Pagado' : isCancelled ? 'Cancelado' : 'Pago Pendiente'}
                                                                </span>
                                                            </div>
                                                            <p className="text-base font-black text-slate-900">
                                                                ${(Number(order.total) || 0).toFixed(2)}
                                                            </p>
                                                        </div>

                                                        {/* Items Preview */}
                                                        {order.items && order.items.length > 0 && (
                                                            <div className="text-xs text-slate-600 bg-white/80 rounded-xl p-2.5 border border-slate-200/50">
                                                                <p className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-wider">Productos:</p>
                                                                <p className="line-clamp-2 font-medium">
                                                                    {order.items.map((it: any) => `${it.quantity}x ${it.product?.name || 'Ítem'}`).join(', ')}
                                                                </p>
                                                            </div>
                                                        )}

                                                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium pt-1 border-t border-slate-200/50">
                                                            <span>Fecha: {new Date(order.created_at).toLocaleDateString()}{order.delivery_date ? ` · Entrega: ${order.delivery_date}` : ''}</span>
                                                            <Link
                                                                href={`/admin/orders/${order.id}`}
                                                                target="_blank"
                                                                className="inline-flex items-center gap-1 text-primary hover:underline font-bold"
                                                            >
                                                                <span>Ver Pedido</span>
                                                                <ExternalLink size={12} />
                                                            </Link>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                                        <ShoppingBag size={32} className="mx-auto text-slate-300 mb-2" />
                                        <p className="text-xs font-bold text-slate-500">Este cliente aún no registra pedidos.</p>
                                    </div>
                                )}
                            </section>

                            {/* Client Audit Trail Section */}
                            <section className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck size={18} className="text-primary" />
                                        <h3 className="text-xs font-black uppercase tracking-[.25em] text-slate-400">
                                            Bitácora de Auditoría y Eventos
                                        </h3>
                                    </div>
                                    <Link
                                        href="/admin/audit-logs"
                                        target="_blank"
                                        className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                                    >
                                        <span>Ver Bitácora Global</span>
                                        <ExternalLink size={11} />
                                    </Link>
                                </div>

                                {loadingAuditLogs ? (
                                    <div className="flex justify-center py-6 bg-slate-50 rounded-2xl border border-slate-100">
                                        <Loader2 className="animate-spin text-primary w-5 h-5" />
                                    </div>
                                ) : clientAuditLogs.length > 0 ? (
                                    <div className="space-y-2">
                                        {clientAuditLogs.map((log: any) => {
                                            const isClient = log.actor_role === 'client';
                                            const formattedDate = new Date(log.created_at).toLocaleString('es-ES', {
                                                month: 'short',
                                                day: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            });

                                            return (
                                                <div
                                                    key={log.id}
                                                    className="bg-slate-50 hover:bg-slate-100/80 transition-all rounded-2xl p-3.5 border border-slate-100 flex flex-col gap-1.5 text-xs"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                                                isClient ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                                            }`}>
                                                                {isClient ? 'CLIENTE' : 'ADMIN'}
                                                            </span>
                                                            <span className="font-bold text-slate-800">{log.action}</span>
                                                        </div>
                                                        <span className="text-[11px] text-slate-400 font-medium">{formattedDate}</span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-600 flex items-center justify-between">
                                                        <span>Actor: <strong className="text-slate-800">{log.admin_name || 'Sistema'}</strong></span>
                                                        {log.notes && <span className="text-slate-500 italic truncate max-w-[200px]" title={log.notes}>{log.notes}</span>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                                        <ShieldCheck size={24} className="mx-auto text-slate-300 mb-1" />
                                        <p className="text-xs font-medium text-slate-500">Sin eventos de auditoría registrados para este cliente.</p>
                                    </div>
                                )}
                            </section>
                        </div>
                    </aside>
                </div>
            )}

            {/* Address Edit Modal */}
            {editingAddress && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setEditingAddress(null)} />
                    <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-[3rem] p-8 md:p-10 shadow-2xl animate-in zoom-in-95">
                        <h3 className="text-xl font-black mb-6">Editar Dirección y Acceso</h3>
                        <form onSubmit={handleUpdateAddress} className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block">Calle y Altura</label>
                                <input 
                                    type="text" 
                                    value={addrFormData.address || ''} 
                                    onChange={e => setAddrFormData({ ...addrFormData, address: e.target.value })}
                                    className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                                    required 
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block">Ciudad</label>
                                    <input 
                                        type="text" 
                                        value={addrFormData.city || ''} 
                                        onChange={e => setAddrFormData({ ...addrFormData, city: e.target.value })}
                                        className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                                        required 
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block">Provincia / Estado</label>
                                    <input 
                                        type="text" 
                                        value={addrFormData.state || ''} 
                                        onChange={e => setAddrFormData({ ...addrFormData, state: e.target.value })}
                                        className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                                    />
                                </div>
                            </div>

                            {/* TASK-79-04: Campos de Seguridad Nocturna (3 AM - 6 AM) */}
                            <div className="pt-2 border-t border-slate-100 space-y-4">
                                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                    <ShieldCheck size={14} className="text-primary" />
                                    <span>Seguridad y Acceso Nocturno (3 AM - 6 AM)</span>
                                </h4>

                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block">
                                        Código de Acceso / Alarma (Keypad)
                                    </label>
                                    <input 
                                        type="text" 
                                        value={addrFormData.access_code || ''} 
                                        onChange={e => setAddrFormData({ ...addrFormData, access_code: e.target.value })}
                                        placeholder="ej. #3421 o Keypad: 9021"
                                        className="w-full px-6 py-3.5 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                                    />
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-2xl">
                                        <input 
                                            id="edit_has_key"
                                            type="checkbox" 
                                            checked={Boolean(addrFormData.has_key)} 
                                            onChange={e => setAddrFormData({ 
                                                ...addrFormData, 
                                                has_key: e.target.checked,
                                                key_location: e.target.checked ? (addrFormData.key_location || '') : '' 
                                            })}
                                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer shrink-0"
                                        />
                                        <label htmlFor="edit_has_key" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                                            ¿Cuentas con llave física o caja de seguridad (Lockbox)?
                                        </label>
                                    </div>
                                    {addrFormData.has_key && (
                                        <div className="animate-fade-in">
                                            <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block flex items-center gap-1.5">
                                                <Key size={12} className="text-amber-600" />
                                                <span>Ubicación de la llave / Lockbox y clave</span>
                                            </label>
                                            <input 
                                                type="text" 
                                                value={addrFormData.key_location || ''} 
                                                onChange={e => setAddrFormData({ ...addrFormData, key_location: e.target.value })}
                                                placeholder="ej. Caja fuerte al lado de la puerta de servicio, código 4455"
                                                className="w-full px-6 py-3.5 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 px-4 py-3 bg-emerald-50/60 border border-emerald-100 rounded-2xl">
                                    <input 
                                        id="edit_fridge_access"
                                        type="checkbox" 
                                        checked={Boolean(addrFormData.fridge_access_required)} 
                                        onChange={e => setAddrFormData({ ...addrFormData, fridge_access_required: e.target.checked })}
                                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500/20 accent-emerald-600 cursor-pointer shrink-0"
                                    />
                                    <label htmlFor="edit_fridge_access" className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 cursor-pointer select-none">
                                        <Snowflake size={14} className="text-emerald-600" />
                                        <span>¿El repartidor debe ingresar los productos a la nevera / cámara fría?</span>
                                    </label>
                                </div>

                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-400 px-4 mb-2 block">
                                        Notas o Instrucciones para Entrega de Madrugada
                                    </label>
                                    <textarea 
                                        rows={2}
                                        value={addrFormData.notes || ''} 
                                        onChange={e => setAddrFormData({ ...addrFormData, notes: e.target.value })}
                                        placeholder="Instrucciones especiales para el repartidor (3 AM - 6 AM)..."
                                        className="w-full px-6 py-3.5 bg-slate-50 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20 text-xs resize-none"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 pt-4 border-t border-slate-100">
                                <button type="button" onClick={() => setEditingAddress(null)} className="flex-1 py-4 font-black uppercase text-xs tracking-widest text-slate-400 hover:text-slate-900 transition-colors cursor-pointer">Cancelar</button>
                                <button type="submit" disabled={isAuditor || savingAddr} title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined} className="flex-[2] py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-primary transition-all flex items-center justify-center cursor-pointer disabled:opacity-50">
                                    {savingAddr ? <Loader2 className="animate-spin" size={18} /> : 'Guardar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Notification Toast */}
            {toast && (
                <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-4 px-8 py-5 rounded-[2.5rem] shadow-2xl bg-slate-900 text-white border border-white/10 animate-fade-in-up">
                    <CheckCircle2 size={24} className="text-green-400" />
                    <span className="font-black uppercase text-[10px] tracking-widest">{toast}</span>
                </div>
            )}
            {/* Reset Password Modal */}
            {resetPasswordModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setResetPasswordModal(null)} />
                    <div className="bg-background w-full max-w-md rounded-[2.5rem] shadow-2xl relative overflow-hidden animate-zoom-in">
                        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
                            <h2 className="text-xl font-black">Restablecer Contraseña</h2>
                            <button onClick={() => setResetPasswordModal(null)} className="p-2 hover:bg-muted rounded-full transition-colors"><X size={20} /></button>
                        </div>
                        <form onSubmit={handleResetPasswordSubmit} className="p-8 space-y-4">
                            <p className="text-xs text-slate-500 font-medium">
                                Restableciendo contraseña para <strong>{resetPasswordModal.profile?.full_name || resetPasswordModal.email}</strong>. El usuario tendrá que cambiarla obligatoriamente al ingresar.
                            </p>
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400 px-1 mb-1 block">Nueva Contraseña (mín. 8 caracteres)</label>
                                <input 
                                    type="password" 
                                    value={newPassword} 
                                    onChange={e => setNewPassword(e.target.value)}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                    required
                                    minLength={8}
                                />
                            </div>
                            <div className="flex gap-4 pt-4 border-t border-slate-100">
                                <button 
                                    type="button" 
                                    onClick={() => setResetPasswordModal(null)}
                                    className="flex-1 py-4 text-xs font-black uppercase tracking-widest border border-slate-200 rounded-2xl hover:bg-slate-50 transition-all"
                                >
                                    Cancelar
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={isAuditor || isResettingPwd}
                                    title={isAuditor ? 'Acción deshabilitada en modo auditor' : undefined}
                                    className="flex-1 py-4 bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded-2xl shadow-xl hover:bg-primary transition-all disabled:opacity-50"
                                >
                                    {isResettingPwd ? <Loader2 size={18} className="animate-spin mx-auto" /> : 'Confirmar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ST-120 Tax Exemption & Vision AI Audit Modal */}
            {auditModalUser && (
                <ST120AuditModal
                    isOpen={Boolean(auditModalUser)}
                    user={auditModalUser}
                    onClose={() => setAuditModalUser(null)}
                    onStatusUpdated={(userId, newStatus, taxExempt, newDocUrl) => {
                        setUsers(prev => prev.map(u => {
                            if (u.id === userId) {
                                return {
                                    ...u,
                                    st120_status: newStatus,
                                    tax_exempt: taxExempt,
                                    ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                    profile: {
                                        ...(u.profile || {}),
                                        st120_status: newStatus,
                                        tax_exempt: taxExempt,
                                        ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                    }
                                };
                            }
                            return u;
                        }));
                        if (selectedUser && selectedUser.id === userId) {
                            setSelectedUser(prev => prev ? {
                                ...prev,
                                st120_status: newStatus,
                                tax_exempt: taxExempt,
                                ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                profile: {
                                    ...(prev.profile || {}),
                                    st120_status: newStatus,
                                    tax_exempt: taxExempt,
                                    ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                }
                            } : null);
                        }
                        if (auditModalUser && auditModalUser.id === userId) {
                            setAuditModalUser(prev => prev ? {
                                ...prev,
                                st120_status: newStatus,
                                tax_exempt: taxExempt,
                                ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                profile: {
                                    ...(prev.profile || {}),
                                    st120_status: newStatus,
                                    tax_exempt: taxExempt,
                                    ...(newDocUrl ? { st120_document_url: newDocUrl } : {}),
                                }
                            } : null);
                        }
                        showToast(`ST-120 ${newStatus === 'APPROVED' ? 'Aprobado (0% Exento)' : newStatus === 'PENDING' ? 'Documento Actualizado (Pendiente)' : 'Rechazado'}`);
                    }}
                />
            )}

            {/* Store Credit Modal (TASK-96-03) */}
            {storeCreditModalOpen && selectedUser && (
                <StoreCreditModal
                    isOpen={storeCreditModalOpen}
                    onClose={() => {
                        setStoreCreditModalOpen(false);
                        setSelectedIncidentForReview(null);
                    }}
                    incident={selectedIncidentForReview}
                    userId={selectedUser.id}
                    userName={selectedUser.profile?.nickname || selectedUser.profile?.full_name || selectedUser.email}
                    currentClientBalance={Number(selectedUser.credit_balance || 0)}
                    onSuccess={({ amountCredited, message, newBalance }) => {
                        showToast(message || `Saldo a favor acreditado ($${amountCredited.toFixed(2)})`);
                        const updatedBal = newBalance !== undefined ? newBalance : ((Number(selectedUser.credit_balance) || 0) + amountCredited);
                        setSelectedUser(prev => prev ? { ...prev, credit_balance: updatedBal } : null);
                        setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, credit_balance: updatedBal } : u));
                        fetchClientIncidents(selectedUser.id);
                    }}
                />
            )}
        </div>
    );
}
