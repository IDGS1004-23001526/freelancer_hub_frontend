import React, { useEffect, useState } from 'react';
import { Wallet, Lock, ArrowDownToLine, Receipt } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import Toast from '../features/ui/Toast.jsx';
import { walletApi } from '../api/wallet.api.js';

/**
 * HU-14 en web (módulo nuevo solicitado por el cliente): billetera virtual.
 * Muestra saldo disponible, fondos en custodia, historial y permite retirar a una cuenta CLABE.
 * Los fondos en custodia (Escrow) no son retirables hasta que el cliente apruebe el hito.
 */
const TYPE_LABELS = {
  DEPOSIT: 'Depósito',
  ESCROW_HOLD: 'Retención Escrow',
  ESCROW_CREDIT: 'Pago liberado',
  WITHDRAWAL: 'Retiro CLABE',
  REFUND: 'Reembolso',
};

const formatMoney = (n, currency = 'MXN') =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency }).format(Number(n || 0));

export default function WalletPage() {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [clabe, setClabe] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      setWallet(await walletApi.getWallet());
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo cargar la billetera', message: err?.response?.data?.message || err?.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const currency = wallet?.currency || 'MXN';
  const numericAmount = Number(amount);
  const clabeValid = /^\d{18}$/.test(clabe);
  const exceeds = wallet && numericAmount > wallet.availableBalance;
  const canSubmit = numericAmount > 0 && clabeValid && !exceeds && !submitting;

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (!window.confirm(`¿Confirmas el retiro de ${formatMoney(numericAmount, currency)} a la CLABE ••••${clabe.slice(-4)}?`)) return;
    setSubmitting(true);
    try {
      const updated = await walletApi.withdraw(numericAmount, clabe);
      setWallet(updated);
      setAmount('');
      setToast({
        type: 'success',
        title: 'Retiro en proceso',
        message: `Se enviaron ${formatMoney(numericAmount, currency)} a la cuenta ••••${clabe.slice(-4)}.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Retiro rechazado', message: err?.response?.data?.message || err?.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6" data-testid="wallet-page">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        <div className="flex items-center gap-2">
          <Wallet className="w-5 h-5 text-[#8C2C45]" />
          <h1 className="text-xl md:text-2xl font-extrabold text-[#5A0F24]">Billetera</h1>
        </div>

        {loading && !wallet ? (
          <p className="text-sm text-[#5A0F24]/70">Cargando billetera…</p>
        ) : (
          <>
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#5A0F24] text-white rounded-3xl p-6">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">Saldo disponible</div>
                <div className="text-3xl font-extrabold mt-1" data-testid="wallet-available">
                  {formatMoney(wallet?.availableBalance, currency)}
                </div>
                <div className="text-[11px] text-white/70 mt-2">
                  Comisión de plataforma aplicada al liberar pagos: {Math.round((wallet?.serviceFeeRate || 0.1) * 100)}%
                </div>
              </div>
              <div className="bg-white rounded-3xl p-6 border border-[#C9B8A6]/60">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5A0F24]/70">
                  <Lock className="w-3.5 h-3.5" /> En custodia (Escrow)
                </div>
                <div className="text-3xl font-extrabold mt-1 text-[#5A0F24]">{formatMoney(wallet?.escrowLocked, currency)}</div>
                <div className="text-[11px] text-[#5A0F24]/60 mt-2">
                  No retirable hasta que el cliente apruebe el hito correspondiente.
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <form
                onSubmit={handleWithdraw}
                className="lg:col-span-2 bg-white rounded-3xl p-6 border border-[#C9B8A6]/60 space-y-4"
                data-testid="withdraw-form"
              >
                <div className="flex items-center gap-2 font-extrabold text-[#5A0F24]">
                  <ArrowDownToLine className="w-4 h-4 text-[#8C2C45]" /> Retirar a cuenta bancaria
                </div>
                <label className="block text-xs font-bold text-[#5A0F24]">
                  Monto
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#C9B8A6] text-sm focus:outline-none focus:border-[#8C2C45]"
                    placeholder="0.00"
                  />
                </label>
                {exceeds && (
                  <p role="alert" className="text-[11px] font-bold text-red-700">
                    El monto excede tu saldo disponible. Los fondos en custodia no son retirables hasta ser aprobados.
                  </p>
                )}
                <label className="block text-xs font-bold text-[#5A0F24]">
                  CLABE interbancaria (18 dígitos)
                  <input
                    inputMode="numeric"
                    maxLength={18}
                    value={clabe}
                    onChange={(e) => setClabe(e.target.value.replace(/\D/g, ''))}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#C9B8A6] text-sm tracking-widest focus:outline-none focus:border-[#8C2C45]"
                    placeholder="012180001234567891"
                  />
                </label>
                {clabe && !clabeValid && (
                  <p className="text-[11px] font-bold text-red-700">La CLABE debe tener exactamente 18 dígitos.</p>
                )}
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="w-full py-3 rounded-2xl text-xs font-extrabold bg-[#8C2C45] hover:bg-[#5A0F24] text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? 'Procesando…' : 'Confirmar retiro'}
                </button>
              </form>

              <div className="lg:col-span-3 bg-white rounded-3xl p-6 border border-[#C9B8A6]/60">
                <div className="flex items-center gap-2 font-extrabold text-[#5A0F24] mb-3">
                  <Receipt className="w-4 h-4 text-[#8C2C45]" /> Movimientos recientes
                </div>
                {!wallet?.transactions?.length ? (
                  <p className="text-xs text-[#5A0F24]/60">Aún no hay movimientos.</p>
                ) : (
                  <ul className="divide-y divide-[#C9B8A6]/40" data-testid="wallet-transactions">
                    {wallet.transactions.map((t) => (
                      <li key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-[#5A0F24]">{TYPE_LABELS[t.type] || t.type}</div>
                          <div className="text-[11px] text-[#5A0F24]/60 truncate">
                            {t.description || '—'} · {new Date(t.createdAt).toLocaleString('es-MX')}
                          </div>
                        </div>
                        <div className={`font-extrabold whitespace-nowrap ${t.netAmount < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {t.netAmount < 0 ? '−' : '+'}
                          {formatMoney(Math.abs(t.netAmount), currency)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
