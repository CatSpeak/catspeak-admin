import { axiosClient, getResponseData } from "../../../lib/axios";
import type {
  CommissionTierItem,
  BatchUpdateCommissionTiersRequest,
  TuitionFeeConfig,
  UpdateTuitionFeeConfigRequest,
} from "../types";
import { toBackendCommissionPercent } from "../utils/commissionPercent";

export const getCommissionTiers = async (): Promise<CommissionTierItem[]> => {
  return getResponseData(
    axiosClient.get<CommissionTierItem[]>("/admin/commission-tiers")
  );
};

export const updateCommissionTiers = async (
  tiers: CommissionTierItem[]
): Promise<CommissionTierItem[]> => {
  const payload: BatchUpdateCommissionTiersRequest = {
    tiers: tiers.map((t) => ({
      id: t.id,
      minSlot: Number(t.minSlot),
      maxSlot: t.maxSlot !== null && t.maxSlot !== undefined ? Number(t.maxSlot) : null,
      openingFee: Number(t.openingFee),
      // The UI always edits human percentages (0.5, 1, 10, 100). Convert every
      // value to the backend decimal fraction (0.005, 0.01, 0.1, 1).
      commissionPercent: toBackendCommissionPercent(Number(t.commissionPercent)),
    })),
  };

  return getResponseData(
    axiosClient.put<CommissionTierItem[]>("/admin/commission-tiers", payload)
  );
};

export const getTuitionFeeConfig = async (): Promise<TuitionFeeConfig> => {
  return getResponseData(
    axiosClient.get<TuitionFeeConfig>("/admin/tuition-fee-config")
  );
};

export const updateTuitionFeeConfig = async (
  payload: UpdateTuitionFeeConfigRequest
): Promise<TuitionFeeConfig> => {
  return getResponseData(
    axiosClient.put<TuitionFeeConfig>("/admin/tuition-fee-config", payload)
  );
};
