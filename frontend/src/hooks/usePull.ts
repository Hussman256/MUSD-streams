import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { STREAM_ROUTER_ABI } from "../abis/StreamRouter";

const STREAM_ROUTER_ADDRESS = (import.meta.env.VITE_STREAM_ROUTER_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;

export function usePull() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const pull = (streamId: bigint) => {
    writeContract({
      address: STREAM_ROUTER_ADDRESS,
      abi: STREAM_ROUTER_ABI,
      functionName: "pull",
      args: [streamId],
    });
  };

  return { pull, hash, isPending, isConfirming, isSuccess, error };
}

export function useCancelStream() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const cancelStream = (streamId: bigint) => {
    writeContract({
      address: STREAM_ROUTER_ADDRESS,
      abi: STREAM_ROUTER_ABI,
      functionName: "cancelStream",
      args: [streamId],
    });
  };

  return { cancelStream, hash, isPending, isConfirming, isSuccess, error };
}
