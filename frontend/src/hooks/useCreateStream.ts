import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseUnits } from "viem";
import { STREAM_ROUTER_ABI } from "../abis/StreamRouter";
import { MUSD_ABI } from "../abis/MUSD";

const STREAM_ROUTER_ADDRESS = (import.meta.env.VITE_STREAM_ROUTER_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;
const MUSD_ADDRESS = (import.meta.env.VITE_MUSD_ADDRESS || "0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503") as `0x${string}`;

export interface CreateStreamParams {
  recipient: `0x${string}`;
  amountPerPeriodFormatted: string;
  periodSeconds: bigint;
  totalPeriods: bigint;
  gracePeriodSeconds?: bigint;
}

export function useApproveMusd() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (amount: bigint) => {
    writeContract({
      address: MUSD_ADDRESS,
      abi: MUSD_ABI,
      functionName: "approve",
      args: [STREAM_ROUTER_ADDRESS, amount],
    });
  };

  return { approve, hash, isPending, isConfirming, isSuccess, error };
}

export function useCreateStream() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const createStream = (params: CreateStreamParams) => {
    const amountPerPeriod = parseUnits(params.amountPerPeriodFormatted, 18);
    const totalDeposit = amountPerPeriod * params.totalPeriods;
    const gracePeriod = params.gracePeriodSeconds ?? BigInt(604800);

    writeContract({
      address: STREAM_ROUTER_ADDRESS,
      abi: STREAM_ROUTER_ABI,
      functionName: "createStream",
      args: [params.recipient, amountPerPeriod, params.periodSeconds, totalDeposit, gracePeriod],
    });
  };

  return { createStream, hash, isPending, isConfirming, isSuccess, error };
}
