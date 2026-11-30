import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ListOrdered, Info, Lock } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import Toast from '../features/ui/Toast.jsx';
import { contractApi } from '../api/contract.api.js';
import { governanceApi, computeRiceScore } from '../api/governance.api.js';

/**
 * HU-09 (módulo nuevo solicitado por el cliente): Priorización de hitos con el modelo RICE.
 * RICE Score = (Reach × Impact × Confidence) / Effort. El backend recalcula el puntaje
 * (patrón Strategy) y reordena el cronograma del contrato en borrador.
 */
const IMPACT_OPTIONS = [
  { value: 3, label: '3 — Masivo' },
  { value: 2, label: '2 — Alto' },
  { value: 1, label: '1 — Medio' },
  { value: 0.5, label: '0.5 — Bajo' },
  { value: 0.25, label: '0.25 — Mínimo' },
];

const CONFIDENCE_OPTIONS = [
  { value: 1, label: '100% — Alta' },
  { value: 0.8, label: '80% — Media' },
  { value: 0.5, label: '50% — Baja' },
];

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-white border border-[#C9B8A6] text-xs font-bold text-[#5A0F24] focus:outline-none focus:border-[#8C2C45]';

const formatMoney = (n, currency = 'MXN') =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency }).format(Number(n || 0));

export default function RicePrioritizationPage() {
  const { id } = useParams();
  const [contract, setContract] = useState(null);
  const [metrics, setMetrics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await contractApi.getContractById(id);
      setContract(data);
      setMetrics((prev) => {
        const next = { ...prev };
        for (const m of data.milestones) {
          next[m.id] ??= { reach: 10, impact: 1, confidence: 0.8, effort: m.deliveryDays || 1 };
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const milestones = useMemo(
    () => [...(contract?.milestones || [])].sort((a, b) => a.order - b.order),
    [contract]
  );

  const rows = milestones.map((m) => {
    const values = metrics[m.id] || {};
    return { milestone: m, values, score: computeRiceScore(values) };
  });

  const invalidEffort = rows.some((r) => !(Number(r.values.effort) > 0));
  const invalidReach = rows.some((r) => !(Number(r.values.reach) > 0) || !Number.isInteger(Number(r.values.reach)));
  const isDraft = contract?.status === 'DRAFT';
  const canSubmit = isDraft && rows.length >= 2 && !invalidEffort && !invalidReach && !saving;

  const preview = [...rows].filter((r) => r.score !== null).sort((a, b) => b.score - a.score);

  const update = (milestoneId, field, value) =>
    setMetrics((prev) => ({ ...prev, [milestoneId]: { ...prev[milestoneId], [field]: value } }));

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const result = await governanceApi.prioritizeMilestones(
        contract.id,
        rows.map(({ milestone, values }) => ({
          milestoneId: milestone.id,
          reach: Number(values.reach),
          impact: Number(values.impact),
          confidence: Number(values.confidence),
          effort: Number(values.effort),
        }))
      );
      setToast({
        type: 'success',
        title: 'Hitos priorizados',
        message: `Nuevo orden: ${result.milestones.map((m) => `${m.order}. ${m.title}`).join('  ·  ')}`,
      });
      await load();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'No se pudo priorizar',
        message: err?.response?.data?.message || err?.message || 'Inténtalo de nuevo.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6" data-testid="rice-page">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        <Link
          to={`/contracts/${id}`}
          className="inline-flex items-center gap-2 text-xs font-bold text-[#8C2C45] hover:text-[#5A0F24]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al contrato</span>
        </Link>

        <section className="bg-white rounded-3xl p-6 md:p-7 border border-[#C9B8A6]/60 space-y-3">
          <div className="flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-[#8C2C45]" />
            <h1 className="text-xl md:text-2xl font-extrabold text-[#5A0F24]">Priorización de hitos (RICE)</h1>
          </div>
          <p className="text-xs md:text-sm text-[#5A0F24]/75">
            {contract?.projectTitle || 'Contrato'} · Califica cada entrega. El sistema calcula{' '}
            <strong>RICE = (Alcance × Impacto × Confianza) / Esfuerzo</strong> y ordena el cronograma de mayor a menor
            valor.
          </p>
          <div className="flex items-start gap-2 text-[11px] text-[#5A0F24]/70 bg-[#F3EFE6] rounded-2xl p-3">
            <Info className="w-4 h-4 shrink-0 text-[#8C2C45]" />
            <span>
              <strong>Alcance:</strong> usuarios o procesos beneficiados · <strong>Impacto:</strong> 0.25 a 3 ·{' '}
              <strong>Confianza:</strong> qué tan segura es la estimación · <strong>Esfuerzo:</strong> días-persona
              (mayor a 0).
            </span>
          </div>
        </section>

        {loading ? (
          <p className="text-sm text-[#5A0F24]/70">Cargando hitos…</p>
        ) : (
          <>
            {!isDraft && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-bold text-amber-900">
                <Lock className="w-4 h-4" />
                La priorización solo está disponible mientras el contrato está en borrador (antes del fondeo Escrow).
              </div>
            )}

            <section className="bg-white rounded-3xl border border-[#C9B8A6]/60 overflow-x-auto">
              <table className="w-full min-w-[720px] text-xs text-[#5A0F24]">
                <thead className="bg-[#F3EFE6] text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">#</th>
                    <th className="text-left p-3">Hito</th>
                    <th className="text-left p-3 w-24">Alcance</th>
                    <th className="text-left p-3 w-36">Impacto</th>
                    <th className="text-left p-3 w-32">Confianza</th>
                    <th className="text-left p-3 w-24">Esfuerzo</th>
                    <th className="text-right p-3 w-28">RICE</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ milestone, values, score }) => (
                    <tr key={milestone.id} className="border-t border-[#C9B8A6]/40" data-testid="rice-row">
                      <td className="p-3 font-extrabold">{milestone.order}</td>
                      <td className="p-3">
                        <div className="font-bold">{milestone.title}</div>
                        <div className="text-[11px] text-[#5A0F24]/60">{formatMoney(milestone.amount, contract.currency)}</div>
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          aria-label={`Alcance de ${milestone.title}`}
                          className={inputClass}
                          disabled={!isDraft}
                          value={values.reach ?? ''}
                          onChange={(e) => update(milestone.id, 'reach', e.target.value)}
                        />
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Impacto de ${milestone.title}`}
                          className={inputClass}
                          disabled={!isDraft}
                          value={values.impact}
                          onChange={(e) => update(milestone.id, 'impact', e.target.value)}
                        >
                          {IMPACT_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Confianza de ${milestone.title}`}
                          className={inputClass}
                          disabled={!isDraft}
                          value={values.confidence}
                          onChange={(e) => update(milestone.id, 'confidence', e.target.value)}
                        >
                          {CONFIDENCE_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          min="0.1"
                          step="0.5"
                          aria-label={`Esfuerzo de ${milestone.title}`}
                          className={`${inputClass} ${Number(values.effort) > 0 ? '' : 'border-red-500 bg-red-50'}`}
                          disabled={!isDraft}
                          value={values.effort ?? ''}
                          onChange={(e) => update(milestone.id, 'effort', e.target.value)}
                        />
                      </td>
                      <td className="p-3 text-right font-extrabold text-[#8C2C45]">
                        {score === null ? '—' : score.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
                        {milestone.riceScore != null && (
                          <div className="text-[10px] font-bold text-[#5A0F24]/50">guardado: {milestone.riceScore}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {invalidEffort && (
              <p role="alert" className="text-xs font-bold text-red-700">
                El esfuerzo (Effort) debe ser un número estrictamente positivo en todos los hitos.
              </p>
            )}
            {invalidReach && (
              <p role="alert" className="text-xs font-bold text-red-700">
                El alcance (Reach) debe ser un número entero mayor a 0.
              </p>
            )}

            <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-3xl p-5 border border-[#C9B8A6]/60">
              <div className="text-xs text-[#5A0F24]">
                <div className="font-extrabold mb-1">Vista previa del nuevo orden</div>
                <ol className="list-decimal list-inside space-y-0.5 text-[#5A0F24]/80">
                  {preview.map((r) => (
                    <li key={r.milestone.id}>
                      {r.milestone.title} <span className="font-bold text-[#8C2C45]">({r.score})</span>
                    </li>
                  ))}
                </ol>
              </div>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                data-testid="btn-prioritize-rice"
                className="py-3 px-5 rounded-2xl text-xs font-extrabold bg-[#8C2C45] hover:bg-[#5A0F24] text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {saving ? 'Priorizando…' : 'Priorizar hitos'}
              </button>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
