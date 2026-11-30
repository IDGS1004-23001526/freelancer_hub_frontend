import { apiClient } from './client.js';

/**
 * Módulos nuevos solicitados por el cliente:
 *  - HU-09 Priorización de hitos con RICE (Módulo de Toma de Decisiones).
 *  - HU-12 Disputas contractuales y panel de mediación (ADMIN).
 */

export interface RiceMetricsInput {
  milestoneId: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
}

export interface PrioritizedMilestone {
  id: string;
  title: string;
  amount: number;
  order: number;
  riceScore: number;
}

export type DisputeResolution = 'RESUME' | 'REFUND' | 'RELEASE';

/** Misma fórmula que el backend: (Reach × Impact × Confidence) / Effort. Sirve para la vista previa. */
export function computeRiceScore({ reach, impact, confidence, effort }: Omit<RiceMetricsInput, 'milestoneId'>): number | null {
  if (!(effort > 0) || !(reach > 0)) return null;
  return Math.round(((reach * impact * confidence) / effort) * 10000) / 10000;
}

export const governanceApi = {
  prioritizeMilestones: async (contractId: string, milestones: RiceMetricsInput[]) => {
    const res = await apiClient.post(`/v1/contracts/${contractId}/milestones/prioritize`, { milestones });
    return res.data.data as { contractId: string; strategy: string; milestones: PrioritizedMilestone[] };
  },

  openDispute: async (contractId: string, reason: string) => {
    const res = await apiClient.post(`/v1/contracts/${contractId}/dispute`, { reason });
    return res.data.data;
  },

  listDisputes: async () => {
    const res = await apiClient.get('/v1/contracts/disputes');
    return (Array.isArray(res.data?.data) ? res.data.data : []) as any[];
  },

  resolveDispute: async (contractId: string, resolution: DisputeResolution) => {
    const res = await apiClient.post(`/v1/contracts/${contractId}/dispute/resolve`, { resolution });
    return res.data.data;
  },
};
