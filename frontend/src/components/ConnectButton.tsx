import { ConnectButton as RKConnectButton } from "@rainbow-me/rainbowkit";

export function ConnectButton() {
  return (
    <RKConnectButton.Custom>
      {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
        const connected = mounted && account && chain;

        return (
          <div style={s.row} aria-hidden={!mounted}>
            {!connected ? (
              <button onClick={openConnectModal} style={s.connectBtn}>
                Connect Wallet
              </button>
            ) : chain.unsupported ? (
              <button onClick={openChainModal} style={{ ...s.networkBadge, ...s.networkWrong }}>
                <span style={{ ...s.dot, background: "#ef4444" }} />
                Wrong network
              </button>
            ) : (
              <div style={s.row}>
                <div style={s.networkBadge}>
                  <span style={s.dot} />
                  {chain.name ?? "Mezo Testnet"}
                </div>
                <button onClick={openAccountModal} style={s.addressPill}>
                  <span style={s.addrText}>
                    {account.address.slice(0, 6)}…{account.address.slice(-4)}
                  </span>
                </button>
              </div>
            )}
          </div>
        );
      }}
    </RKConnectButton.Custom>
  );
}

export default ConnectButton;

const s: Record<string, React.CSSProperties> = {
  row: { display: "flex", alignItems: "center", gap: "0.625rem" },
  networkBadge: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#10b981",
    background: "#10b98112",
    border: "1px solid #10b98130",
    borderRadius: "9999px",
    padding: "0.25rem 0.625rem",
    cursor: "pointer",
  },
  networkWrong: {
    color: "#ef4444",
    background: "#ef444412",
    border: "1px solid #ef444430",
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#10b981",
    display: "inline-block",
    animation: "pulse-amber 2s infinite",
  },
  addressPill: {
    display: "flex",
    alignItems: "center",
    gap: "0",
    background: "#12141c",
    border: "1px solid #1e2235",
    borderRadius: "9999px",
    overflow: "hidden",
    cursor: "pointer",
  },
  addrText: {
    padding: "0.3rem 0.75rem",
    fontSize: "0.75rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#e8eaf0",
    letterSpacing: "0.02em",
  },
  connectBtn: {
    padding: "0.5rem 1.125rem",
    background: "#f59e0b",
    color: "#0a0b0f",
    border: "none",
    borderRadius: "9999px",
    fontSize: "0.8125rem",
    fontWeight: 700,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    letterSpacing: "0.01em",
    transition: "opacity 0.15s",
  },
};
