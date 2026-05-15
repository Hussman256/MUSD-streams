import { useState } from "react";
import { ConnectButton } from "./components/ConnectButton";
import SenderPage from "./pages/sender";
import ReceiverPage from "./pages/receiver";
import BatchPage from "./pages/batch";

type Tab = "sender" | "receiver" | "batch";

export default function App() {
  const [tab, setTab] = useState<Tab>("sender");

  return (
    <div style={s.shell}>
      {/* Ambient background glow */}
      <div style={s.glow} />

      <header style={s.header}>
        <div style={s.headerInner}>
          <div style={s.brand}>
            <span style={s.logo}>◈</span>
            <div>
              <span style={s.brandName}>MUSD Streams</span>
              <span style={s.brandTag}>on Mezo</span>
            </div>
          </div>
          <ConnectButton />
        </div>
      </header>

      <nav style={s.nav}>
        <div style={s.navInner}>
          {(["sender", "receiver", "batch"] as Tab[]).map((t) => (
            <button
              key={t}
              style={{ ...s.tab, ...(tab === t ? s.tabActive : s.tabInactive) }}
              onClick={() => setTab(t)}
            >
              {t === "sender" ? "▶ Outgoing" : t === "receiver" ? "◀ Incoming" : "⊕ Batch"}
            </button>
          ))}
          <div style={s.navRule} />
        </div>
      </nav>

      <main style={s.main} className="fade-up">
        {tab === "sender" ? <SenderPage /> : tab === "receiver" ? <ReceiverPage /> : <BatchPage />}
      </main>

      <footer style={s.footer}>
        <span>MUSD Streams · Mezo Testnet · Chain 31611</span>
        <a
          href="https://explorer.test.mezo.org/address/0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e"
          target="_blank"
          rel="noreferrer"
          style={s.footerLink}
        >
          StreamRouter ↗
        </a>
      </footer>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  shell: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    overflow: "hidden",
  },
  glow: {
    position: "fixed",
    top: "-200px",
    left: "50%",
    transform: "translateX(-50%)",
    width: "700px",
    height: "400px",
    background: "radial-gradient(ellipse, #f59e0b0a 0%, transparent 70%)",
    pointerEvents: "none",
    zIndex: 0,
  },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 100,
    background: "#0a0b0fdd",
    backdropFilter: "blur(16px)",
    borderBottom: "1px solid #1e2235",
  },
  headerInner: {
    maxWidth: "1000px",
    margin: "0 auto",
    padding: "0.875rem 1.5rem",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: { display: "flex", alignItems: "center", gap: "0.625rem" },
  logo: {
    fontSize: "1.5rem",
    color: "#f59e0b",
    lineHeight: 1,
    filter: "drop-shadow(0 0 8px #f59e0b66)",
  },
  brandName: {
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1rem",
    color: "#e8eaf0",
    letterSpacing: "-0.01em",
    display: "block",
    lineHeight: 1.2,
  },
  brandTag: {
    fontSize: "0.6875rem",
    color: "#4a5568",
    fontFamily: "'IBM Plex Mono', monospace",
    display: "block",
    lineHeight: 1,
  },
  nav: {
    background: "transparent",
    position: "relative",
    zIndex: 10,
  },
  navInner: {
    maxWidth: "1000px",
    margin: "0 auto",
    padding: "0 1.5rem",
    display: "flex",
    alignItems: "flex-end",
    gap: "0",
    position: "relative",
  },
  navRule: {
    flex: 1,
    borderBottom: "1px solid #1e2235",
    marginBottom: 0,
    height: "100%",
    alignSelf: "stretch",
  },
  tab: {
    padding: "0.875rem 1.25rem",
    border: "none",
    borderBottom: "2px solid transparent",
    background: "transparent",
    fontSize: "0.8125rem",
    fontWeight: 600,
    fontFamily: "'Syne', sans-serif",
    letterSpacing: "0.02em",
    cursor: "pointer",
    transition: "color 0.15s, border-color 0.15s",
  },
  tabActive: {
    color: "#f59e0b",
    borderBottomColor: "#f59e0b",
  },
  tabInactive: {
    color: "#4a5568",
  },
  main: {
    flex: 1,
    position: "relative",
    zIndex: 1,
  },
  footer: {
    padding: "1rem 1.5rem",
    borderTop: "1px solid #1e2235",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    zIndex: 1,
    position: "relative",
  },
  footerLink: {
    color: "#4a5568",
    textDecoration: "none",
    transition: "color 0.15s",
  },
};
