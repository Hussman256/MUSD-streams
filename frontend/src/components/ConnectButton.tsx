import { ConnectButton as RainbowConnectButton } from "@rainbow-me/rainbowkit";
import { useChainId } from "wagmi";

export function ConnectButton() {
  const chainId = useChainId();
  const isCorrectNetwork = chainId === 31611;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
      {!isCorrectNetwork && chainId !== 0 && (
        <span style={{
          fontSize: "0.75rem",
          color: "#ef4444",
          background: "#fef2f2",
          padding: "0.25rem 0.5rem",
          borderRadius: "0.375rem",
          border: "1px solid #fecaca"
        }}>
          Switch to Mezo Testnet
        </span>
      )}
      <RainbowConnectButton
        chainStatus="icon"
        accountStatus="address"
        showBalance={false}
      />
    </div>
  );
}

export default ConnectButton;
