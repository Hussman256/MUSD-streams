import { useReadContract } from "wagmi";
import { useAccount } from "wagmi";
import { MUSD_ABI } from "../abis/MUSD";

const MUSD_ADDRESS = (import.meta.env.VITE_MUSD_ADDRESS || "0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503") as `0x${string}`;

export function useMusdBalance() {
  const { address } = useAccount();
  return useReadContract({
    address: MUSD_ADDRESS,
    abi: MUSD_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 10_000 },
  });
}
