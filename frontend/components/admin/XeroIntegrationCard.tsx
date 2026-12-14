'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Link2,
  RefreshCw,
  Unlink,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Database,
} from 'lucide-react';
import { api } from '@/lib/api';

interface XeroStatus {
  connected: boolean;
  environment: 'demo' | 'production';
  tenantId: string | null;
  tenantName: string | null;
  expiresAt: string | null;
  isExpired: boolean;
}

interface XeroAccount {
  accountId: string;
  code: string;
  name: string;
  type: string;
  taxType: string;
}

interface XeroSyncLog {
  id: number;
  entity_type: 'contact' | 'invoice';
  local_id: string;
  xero_id: string | null;
  status: 'SUCCESS' | 'FAILED';
  error_message: string | null;
  synced_at: string;
}

interface XeroSyncSummary {
  processedOrders: number;
  contactsSynced: number;
  invoicesSynced: number;
  failedCount: number;
}

export default function XeroIntegrationCard() {
  const isEnabled = process.env.NEXT_PUBLIC_ENABLE_XERO === 'true';

  const [status, setStatus] = useState<XeroStatus | null>(null);
  const [accounts, setAccounts] = useState<XeroAccount[]>([]);
  const [logs, setLogs] = useState<XeroSyncLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [accountCode, setAccountCode] = useState('200');
  const [limit, setLimit] = useState(20);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [lastSummary, setLastSummary] = useState<XeroSyncSummary | null>(null);

  const loadData = useCallback(async () => {
    if (!isEnabled) return;
    setLoading(true);
    try {
      const st = (await api.get('/integrations/xero/status')) as XeroStatus;
      setStatus(st);

      const logsRes = (await api.get('/integrations/xero/logs?limit=15')) as {
        logs?: XeroSyncLog[];
      };
      setLogs(Array.isArray(logsRes?.logs) ? logsRes.logs : []);

      if (st?.connected) {
        try {
          const accRes = (await api.get('/integrations/xero/accounts')) as {
            accounts?: XeroAccount[];
          };
          const list = Array.isArray(accRes?.accounts) ? accRes.accounts : [];
          setAccounts(list);
          if (list.length > 0 && !list.some((a) => a.code === accountCode)) {
            setAccountCode(list[0].code);
          }
        } catch {
          // Non-blocking if accounts fetch fails before refresh
        }
      } else {
        setAccounts([]);
      }
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.message || 'No se pudo consultar el estado de Xero en testing.',
      });
    } finally {
      setLoading(false);
    }
  }, [isEnabled, accountCode]);

  useEffect(() => {
    if (!isEnabled) return;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const xeroState = params.get('xero');
      const reason = params.get('reason');
      if (xeroState === 'connected') {
        setBanner({ type: 'success', text: 'Organización de Xero conectada correctamente en Testing.' });
      } else if (xeroState === 'error') {
        setBanner({
          type: 'error',
          text: `Error al autorizar Xero: ${reason || 'autorización cancelada'}`,
        });
      }
    }
    loadData();
  }, [isEnabled, loadData]);

  if (!isEnabled) {
    return null;
  }

  const handleConnect = async () => {
    setLoading(true);
    setBanner(null);
    try {
      const res = (await api.get('/integrations/xero/authorize')) as { url?: string };
      if (res?.url) {
        window.location.href = res.url;
      } else {
        throw new Error('No se recibió URL de autorización de Xero.');
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error iniciando conexión OAuth2 con Xero.' });
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    setBanner(null);
    try {
      await api.post('/integrations/xero/refresh', { environment: 'demo' });
      setBanner({ type: 'success', text: 'Token de Xero renovado correctamente.' });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error renovando el token de Xero.' });
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setBanner(null);
    try {
      await api.post('/integrations/xero/disconnect', { environment: 'demo' });
      setBanner({ type: 'success', text: 'Conexión con Xero desconectada en Testing.' });
      setLastSummary(null);
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error desconectando Xero.' });
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setBanner(null);
    try {
      const res = (await api.post('/integrations/xero/sync', {
        environment: 'demo',
        limit,
        accountCode,
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      })) as XeroSyncSummary;
      setLastSummary(res);
      setBanner({
        type: res.failedCount > 0 ? 'error' : 'success',
        text: `Sincronización completada: ${res.invoicesSynced} factura(s), ${res.contactsSynced} contacto(s), ${res.failedCount} error(es).`,
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Error sincronizando data con Xero.' });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="bg-white rounded-[2.5rem] border-2 border-indigo-200 shadow-sm overflow-hidden">
      <div className="p-8 border-b border-indigo-100 bg-indigo-50/50 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <Link2 size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-slate-900">
                Integración Contable Xero
              </h2>
              <span className="px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-800 border border-amber-300">
                Solo Testing / Demo
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 mt-1">
              Conexión OAuth2 y sincronización manual de clientes y órdenes hacia Xero Sandbox.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status?.connected ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800">
              <CheckCircle2 size={14} /> Conectado: {status.tenantName || 'Xero Demo'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black bg-slate-100 text-slate-600">
              <AlertCircle size={14} /> Desconectado
            </span>
          )}
        </div>
      </div>

      <div className="p-8 space-y-6">
        {banner && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {banner.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{banner.text}</span>
          </div>
        )}

        {/* OAuth2 Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="text-xs text-slate-600 space-y-1">
            <div>
              <span className="font-bold text-slate-800">Entorno:</span>{' '}
              {status?.environment || 'demo'}
            </div>
            <div>
              <span className="font-bold text-slate-800">Tenant ID:</span>{' '}
              {status?.tenantId || '—'}
            </div>
            <div>
              <span className="font-bold text-slate-800">Expira:</span>{' '}
              {status?.expiresAt ? new Date(status.expiresAt).toLocaleString() : '—'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!status?.connected ? (
              <button
                onClick={handleConnect}
                disabled={loading}
                className="px-6 py-3 bg-indigo-600 text-white font-black uppercase tracking-wider text-xs rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
                Conectar con Xero
              </button>
            ) : (
              <>
                <button
                  onClick={handleRefresh}
                  disabled={loading}
                  className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-100 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                  Refrescar Token
                </button>
                <button
                  onClick={handleDisconnect}
                  disabled={loading}
                  className="px-4 py-2.5 bg-red-50 border border-red-200 text-red-700 font-bold text-xs rounded-xl hover:bg-red-100 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Unlink size={14} />
                  Desconectar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Data Sync Panel */}
        {status?.connected && (
          <div className="p-6 rounded-2xl border border-indigo-100 bg-indigo-50/20 space-y-4">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              <Database size={16} className="text-indigo-600" />
              Sincronizar Data (Contactos + Facturas)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Cuenta Contable (Xero)
                </label>
                {accounts.length > 0 ? (
                  <select
                    value={accountCode}
                    onChange={(e) => setAccountCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.accountId} value={acc.code}>
                        {acc.code} — {acc.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={accountCode}
                    onChange={(e) => setAccountCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    placeholder="200"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Lote Máximo (1–20)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={limit}
                  onChange={(e) => setLimit(Math.min(20, Math.max(1, Number(e.target.value) || 20)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Desde (Opcional)
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Hasta (Opcional)
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-500">
                {lastSummary
                  ? `Último lote: ${lastSummary.processedOrders} órdenes | ${lastSummary.contactsSynced} contactos | ${lastSummary.invoicesSynced} facturas | ${lastSummary.failedCount} errores`
                  : 'Sincroniza órdenes confirmadas/entregadas en lotes de hasta 20.'}
              </div>

              <button
                onClick={handleSync}
                disabled={syncing}
                className="px-6 py-3 bg-emerald-600 text-white font-black uppercase tracking-wider text-xs rounded-xl hover:bg-emerald-700 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {syncing ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <UploadCloud size={16} />
                )}
                {syncing ? 'Sincronizando...' : 'Sincronizar Data con Xero'}
              </button>
            </div>
          </div>
        )}

        {/* Sync Logs Table */}
        {logs.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Bitácora Reciente (xero_sync_logs)
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Tipo</th>
                    <th className="px-4 py-2.5">ID Local</th>
                    <th className="px-4 py-2.5">ID Xero</th>
                    <th className="px-4 py-2.5">Estado</th>
                    <th className="px-4 py-2.5">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2 font-bold uppercase">{log.entity_type}</td>
                      <td className="px-4 py-2 font-mono text-[11px]">{log.local_id.slice(0, 12)}</td>
                      <td className="px-4 py-2 font-mono text-[11px]">
                        {log.xero_id ? log.xero_id.slice(0, 14) : '—'}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            log.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-slate-500 truncate max-w-xs">
                        {log.error_message || log.synced_at}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
