import { useState } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { STREAM_ROUTER_ABI } from "../abis/StreamRouter";

const STREAM_ROUTER_ADDRESS = (import.meta.env.VITE_STREAM_ROUTER_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;

function useStreamWrite(functionName: "pull" | "cancelStream" | "pauseStream" | "resumeStream") {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const execute = (streamId: bigint) => {
    writeContract({
      address: STREAM_ROUTER_ADDRESS,
      abi: STREAM_ROUTER_ABI,
      functionName,
      args: [streamId],
    });
  };

  return { execute, hash, isPending, isConfirming, isSuccess, error };
}

export function usePull() {
  const { execute: pull, ...rest } = useStreamWrite("pull");
  return { pull, ...rest };
}

export function useCancelStream() {
  const { execute: cancelStream, ...rest } = useStreamWrite("cancelStream");
  return { cancelStream, ...rest };
}

export function usePauseStream() {
  const { execute: pauseStream, ...rest } = useStreamWrite("pauseStream");
  return { pauseStream, ...rest };
}

export function useResumeStream() {
  const { execute: resumeStream, ...rest } = useStreamWrite("resumeStream");
  return { resumeStream, ...rest };
}

export function usePullAll() {
  const { writeContractAsync } = useWriteContract();
  const [isPulling, setIsPulling] = useState(false);
  const [pulled, setPulled] = useState(0);
  const [total, setTotal] = useState(0);

  const pullAll = async (streamIds: bigint[]) => {
    if (streamIds.length === 0) return;
    setIsPulling(true);
    setTotal(streamIds.length);
    setPulled(0);

    for (const id of streamIds) {
      try {
        await writeContractAsync({
          address: STREAM_ROUTER_ADDRESS,
          abi: STREAM_ROUTER_ABI,
          functionName: "pull",
          args: [id],
        });
        setPulled((p) => p + 1);
      } catch {
        // continue on error — individual card will show the error
      }
    }

    setIsPulling(false);
  };

  return { pullAll, isPulling, pulled, total };
}
