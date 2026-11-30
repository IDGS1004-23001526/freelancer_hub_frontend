import React, { useEffect, useState } from 'react';
import { Gavel, Play, Undo2, Send } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import Toast from '../features/ui/Toast.jsx';
import { governanceApi } from '../api/governance.api.js';

/**
 * HU-12 (módulo nuevo solicitado por el cliente): panel de mediación para ADMIN.
 * El mediador revisa cada contrato en disputa y dictamina:
 *  - RESUME: el contrato vuelve a ejecución.
 *  - REFUND: los fondos en custodia regresan al cliente.
 *  - RELEASE: los fondos en custodia se pagan al freelancer (con comisión).
 */
const ACTIONS = [
  { resolution: 'RESUME', label: 'Reanudar contrato', icon: Play, confirm: 'El contrato volverá a ejecución con los fondos aún en custodia.' },
  { resolution: 'REFUND', label: 'Reembolsar al cliente', icon: Undo2, confirm: 'Los fondos en custodia regresarán al cliente y el contrato se cerrará.' },
  { resolution: 'RELEASE', label: 'Liberar al freelancer', icon: Send, confirm: 'Los fondos en custodia se pagarán al freelancer y el contrato se cerrará.' },
];

const formatMoney = (n) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n || 0));

export default function AdminDisputesPage() {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      setDisputes(await governanceApi.listDisputes());
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudieron cargar las disputas', message: err?.response?.data?.message || err?.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolve = async (contract, action) => {
    if (!window.confirm(`${action.label}: ${action.confirm}\n\n¿Confirmas el dictamen?`)) return;
    setBusyId(contract.id);
    try {
      await governanceApi.resolveDispute(contract.id, action.resolution);
      setToast({ type: 'success', title: 'Dictamen aplicado', message: `${contract.projectTitle}: ${action.label}.` });
      await load();
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo resolver', message: err?.response?.data?.message || err?.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6" data-testid="admin-disputes-page">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        <div className="flex items-center gap-2">
          <Gavel className="w-5 h-5 text-[#8C2C45]" />
          <h1 className="text-xl md:text-2xl font-extrabold text-[#5A0F24]">Mediación de disputas</h1>
        </div>

        {loading ? (
          <p className="text-sm text-[#5A0F24]/70">Cargando disputas…</p>
        ) : disputes.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 border border-[#C9B8A6]/60 text-center text-sm text-[#5A0F24]/70">
            No hay disputas abiertas.
          </div>
        ) : (
          <ul className="space-y-4">
            {disputes.map((c) => {
              const openedByClient = c.disputeOpenedById === c.clientId;
              return (
                <li key={c.id} className="bg-white rounded-3xl p-6 border border-[#C9B8A6]/60 space-y-4" data-testid="dispute-card">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div>
                      <h2 className="font-extrabold text-[#5A0F24]">{c.projectTitle}</h2>
                      <p className="text-xs text-[#5A0F24]/70">
                        Cliente: <strong>{c.clientName}</strong> · Freelancer: <strong>{c.freelancerName}</strong>
                      </p>
                      <p className="text-[11px] text-[#5A0F24]/60">
                        Abierta por {openedByClient ? 'el cliente' : 'el freelancer'}
                        {c.disputeOpenedAt ? ` el ${new Date(c.disputeOpenedAt).toLocaleString('es-MX')}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-bold uppercase text-[#5A0F24]/60">En custodia</div>
                      <div className="text-xl font-extrabold text-[#8C2C45]">{formatMoney(c.escrowBalance)}</div>
                    </div>
                  </div>

                  <blockquote className="text-xs text-[#5A0F24] bg-[#F3EFE6] rounded-2xl p-4 whitespace-pre-wrap">
                    {c.disputeReason || 'Sin motivo registrado.'}
                  </blockquote>

                  <div className="flex flex-wrap gap-2">
                    {ACTIONS.map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.resolution}
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => resolve(c, a)}
                          className="py-2.5 px-4 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 bg-[#F3EFE6] hover:bg-[#e8dfd1] text-[#5A0F24] border border-[#C9B8A6] disabled:opacity-40 cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-[#8C2C45]" />
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DashboardLayout>
  );
}
