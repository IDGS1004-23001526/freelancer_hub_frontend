import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { governanceApi } from '../../../api/governance.api.js';

/**
 * HU-12: formulario para abrir una disputa formal. Al confirmarse, el contrato pasa a DISPUTED
 * y los fondos en custodia quedan congelados hasta que un mediador dictamine.
 */
export default function OpenDisputeModal({ contract, onClose, onOpened }) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const tooShort = reason.trim().length < 10;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (tooShort) return;
    setSubmitting(true);
    setError(null);
    try {
      await governanceApi.openDispute(contract.id, reason.trim());
      onOpened();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'No se pudo abrir la disputa.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="dispute-title">
      <form onSubmit={handleSubmit} className="w-full max-w-lg bg-white rounded-3xl p-6 space-y-4" data-testid="open-dispute-modal">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-700" />
            <h2 id="dispute-title" className="text-lg font-extrabold text-[#5A0F24]">Abrir disputa</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-[#F3EFE6] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#5A0F24]/75">
          <strong>{contract.projectTitle}</strong>. Al abrir la disputa se congelan los fondos en custodia: no se podrán
          aprobar hitos ni liberar pagos hasta que un mediador revise el caso.
        </p>

        <label className="block text-xs font-bold text-[#5A0F24]">
          Motivo y evidencia
          <textarea
            rows={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={2000}
            placeholder="Describe qué pasó, qué se acordó y enlaces a evidencia (mínimo 10 caracteres)."
            className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#C9B8A6] text-sm focus:outline-none focus:border-[#8C2C45]"
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-bold text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="py-2.5 px-4 rounded-2xl text-xs font-extrabold bg-[#F3EFE6] text-[#5A0F24] cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={tooShort || submitting}
            className="py-2.5 px-4 rounded-2xl text-xs font-extrabold bg-red-700 hover:bg-red-800 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting ? 'Enviando…' : 'Abrir disputa'}
          </button>
        </div>
      </form>
    </div>
  );
}
