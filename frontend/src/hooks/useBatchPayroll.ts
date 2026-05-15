import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseUnits } from "viem";
import { BATCH_PAYROLL_ABI } from "../abis/BatchPayroll";
import { MUSD_ABI } from "../abis/MUSD";

const BATCH_PAYROLL_ADDRESS = (import.meta.env.VITE_BATCH_PAYROLL_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const MUSD_ADDRESS = (import.meta.env.VITE_MUSD_ADDRESS || "0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503") as `0x${string}`;

export interface DisburseRow {
  recipient: string;
  amount: string; // human-readable MUSD
}

export interface StreamRow {
  recipient: string;
  amountPerPeriod: string;
  periodSeconds: bigint;
  totalPeriods: string;
}

export function useApproveForBatch() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (amount: bigint) => {
    writeContract({
      address: MUSD_ADDRESS,
      abi: MUSD_ABI,
      functionName: "approve",
      args: [BATCH_PAYROLL_ADDRESS, amount],
    });
  };

  return { approve, hash, isPending, isConfirming, isSuccess, error };
}

export function useDisburseBatch() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const disburse = (rows: DisburseRow[]) => {
    const recipients = rows.map((r) => r.recipient as `0x${string}`);
    const amounts = rows.map((r) => parseUnits(r.amount, 18));
    writeContract({
      address: BATCH_PAYROLL_ADDRESS,
      abi: BATCH_PAYROLL_ABI,
      functionName: "disburseBatch",
      args: [recipients, amounts],
    });
  };

  return { disburse, hash, isPending, isConfirming, isSuccess, error };
}

export function useCreateStreamBatch() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const createBatch = (rows: StreamRow[]) => {
    const params = rows.map((r) => {
      const amountPerPeriod = parseUnits(r.amountPerPeriod, 18);
      const totalDeposit = amountPerPeriod * BigInt(r.totalPeriods);
      return {
        recipient: r.recipient as `0x${string}`,
        amountPerPeriod,
        periodSeconds: r.periodSeconds,
        totalDeposit,
        gracePeriodSeconds: BigInt(604800),
      };
    });
    writeContract({
      address: BATCH_PAYROLL_ADDRESS,
      abi: BATCH_PAYROLL_ABI,
      functionName: "createStreamBatch",
      args: [params],
    });
  };

  return { createBatch, hash, isPending, isConfirming, isSuccess, error };
}
