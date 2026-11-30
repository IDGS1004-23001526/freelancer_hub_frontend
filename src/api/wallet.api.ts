import { apiClient } from './client.js';

export interface WalletTransaction {
  id: string;
  type: 'DEPOSIT' | 'ESCROW_HOLD' | 'ESCROW_CREDIT' | 'WITHDRAWAL' | 'REFUND' | string;
  amount: number;
  feeAmount: number;
  netAmount: number;
  clabeAccount?: string | null;
  description?: string | null;
  createdAt: string;
}

export interface WalletSummary {
  id: string;
  availableBalance: number;
  escrowLocked: number;
  currency: string;
  serviceFeeRate: number;
  transactions: WalletTransaction[];
}

/** HU-14 en web: saldo, historial y retiro a cuenta CLABE. */
export const walletApi = {
  getWallet: async (): Promise<WalletSummary> => {
    const res = await apiClient.get('/v1/wallet');
    return res.data.data;
  },

  withdraw: async (amount: number, clabeAccount: string): Promise<WalletSummary> => {
    const res = await apiClient.post('/v1/wallet/withdraw', { amount, clabeAccount });
    return res.data.data;
  },
};
