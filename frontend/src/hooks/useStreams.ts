import { useReadContract, useReadContracts } from "wagmi";
import { STREAM_ROUTER_ABI } from "../abis/StreamRouter";

const STREAM_ROUTER_ADDRESS = (import.meta.env.VITE_STREAM_ROUTER_ADDRESS || "0x0000000000000000000000000000000000000000") as `0x${string}`;

export interface Stream {
  sender: `0x${string}`;
  recipient: `0x${string}`;
  amountPerPeriod: bigint;
  periodSeconds: bigint;
  startTime: bigint;
  endTime: bigint;
  lastPulledAt: bigint;
  gracePeriodSeconds: bigint;
  smusdShares: bigint;
  missedPulls: bigint;
  active: boolean;
  paused: boolean;
}

export function useStream(streamId: bigint) {
  return useReadContract({
    address: STREAM_ROUTER_ADDRESS,
    abi: STREAM_ROUTER_ABI,
    functionName: "getStream",
    args: [streamId],
  });
}

export function useNextStreamId() {
  return useReadContract({
    address: STREAM_ROUTER_ADDRESS,
    abi: STREAM_ROUTER_ABI,
    functionName: "nextStreamId",
  });
}

export function useStreams(streamIds: bigint[]) {
  return useReadContracts({
    contracts: streamIds.map((id) => ({
      address: STREAM_ROUTER_ADDRESS,
      abi: STREAM_ROUTER_ABI,
      functionName: "getStream" as const,
      args: [id] as const,
    })),
  });
}
