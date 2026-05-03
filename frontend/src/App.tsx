import { useState } from "react";
import { ConnectButton } from "./components/ConnectButton";
import SenderPage from "./pages/sender";
import ReceiverPage from "./pages/receiver";

type Tab = "sender" | "receiver";

export default function App() {
  const [tab, setTab] = useState<Tab>("sender");

  return (
    <div style={{ minHeight: "100vh", background: "#f9fafb", fontFamily: "system-ui, sans-serif" }}>
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.brand}>
            <span style={styles.logo}>◈</span>
            <span style={styles.brandName}>MUSD Streams</span>
            <span style={styles.tagline}>on Mezo</span>
          </div>
          <ConnectButton />
        </div>
      </header>

      <nav style={styles.nav}>
        <div style={styles.navInner}>
          {(["sender", "receiver"] as Tab[]).map((t) => (
            <button
              key={t}
              style={{ ...styles.tab, ...(tab === t ? styles.tabActive : {}) }}
              onClick={() => setTab(t)}
            >
              {t === "sender" ? "Sender" : "Receiver"}
            </button>
          ))}
        </div>
      </nav>

      <main>
        {tab === "sender" ? <SenderPage /> : <ReceiverPage />}
      </main>
    </div>
  );
}

const styles = {
  header: { background: "#fff", borderBottom: "1px solid #e5e7eb", position: "sticky" as const, top: 0, zIndex: 10 },
  headerInner: { maxWidth: "900px", margin: "0 auto", padding: "0.875rem 1.5rem", display: "flex" as const, justifyContent: "space-between" as const, alignItems: "center" as const },
  brand: { display: "flex" as const, alignItems: "center" as const, gap: "0.5rem" },
  logo: { fontSize: "1.25rem", color: "#f59e0b" },
  brandName: { fontWeight: 700, fontSize: "1rem", color: "#111" },
  tagline: { fontSize: "0.75rem", color: "#9ca3af", paddingLeft: "0.25rem" },
  nav: { background: "#fff", borderBottom: "1px solid #e5e7eb" },
  navInner: { maxWidth: "900px", margin: "0 auto", padding: "0 1.5rem", display: "flex" as const, gap: "0" },
  tab: { padding: "0.75rem 1.25rem", border: "none", background: "transparent", fontSize: "0.875rem", fontWeight: 500, color: "#6b7280", cursor: "pointer", borderBottom: "2px solid transparent" },
  tabActive: { color: "#1d4ed8", borderBottom: "2px solid #1d4ed8" },
};
