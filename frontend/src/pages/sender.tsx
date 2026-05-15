import { useState } from "react";
import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import { useNextStreamId, useStreams } from "../hooks/useStreams";
import { useMusdBalance } from "../hooks/useMusdBalance";
import StreamCard from "../components/StreamCard";
import CreateStreamForm from "../components/CreateStreamForm";

export default function SenderPage() {
  const { address, isConnected } = useAccount();
  const [showForm, setShowForm] = useState(false);

  const { data: balance } = useMusdBalance();
  const { data: nextId } = useNextStreamId();
  const totalStreams = nextId ? Number(nextId) : 0;
  const streamIds = Array.from({ length: totalStreams }, (_, i) => BigInt(i));
  const { data: streamResults } = useStreams(streamIds);

  const myStreams = streamResults
    ?.map((r, i) => ({ id: BigInt(i), stream: r.result as any }))
    .filter(({ stream }) => stream?.sender?.toLowerCase() === address?.toLowerCase() && stream?.active);

  const formattedBalance = balance
    ? Number(formatUnits(balance as bigint, 18)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : null;

  if (!isConnected) {
    return (
      <div style={s.page}>
        <div style={s.emptyState}>
          <span style={s.emptyIcon}>▶</span>
          <p style={s.emptyTitle}>Connect your wallet</p>
          <p style={s.emptySub}>Connect to manage your outgoing payment streams.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.pageHeader}>
        <div style={s.headerLeft}>
          <h2 style={s.pageTitle}>Outgoing Streams</h2>
          {formattedBalance !== null && (
            <span style={s.balanceBadge}>
              <span style={s.balanceDot} />
              {formattedBalance} MUSD
            </span>
          )}
        </div>
        <button
          style={{ ...s.newStreamBtn, ...(showForm ? s.newStreamBtnActive : {}) }}
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? "✕ Cancel" : "⊕ New Stream"}
        </button>
      </div>

      {showForm && (
        <div style={s.formWrap} className="fade-up">
          <CreateStreamForm />
        </div>
      )}

      {myStreams && myStreams.length > 0 ? (
        <div style={s.grid}>
          {myStreams.map(({ id, stream }) => (
            <StreamCard key={id.toString()} streamId={id} stream={stream} />
          ))}
        </div>
      ) : (
        !showForm && (
          <div style={s.emptyState}>
            <span style={s.emptyIcon}>▶</span>
            <p style={s.emptyTitle}>No active streams</p>
            <p style={s.emptySub}>Create a stream to start sending recurring MUSD payments. Idle funds earn yield automatically.</p>
            <button style={s.emptyBtn} onClick={() => setShowForm(true)}>
              Create first stream →
            </button>
          </div>
        )
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  page: {
    padding: "1.75rem 1.5rem",
    maxWidth: "1000px",
    margin: "0 auto",
  },
  pageHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1.5rem",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
  },
  pageTitle: {
    margin: 0,
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1.125rem",
    color: "#e8eaf0",
    letterSpacing: "-0.01em",
  },
  balanceBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.375rem",
    padding: "0.25rem 0.625rem",
    background: "#f59e0b08",
    border: "1px solid #f59e0b22",
    borderRadius: "9999px",
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.6875rem",
    color: "#f59e0b",
  },
  balanceDot: {
    width: "5px",
    height: "5px",
    borderRadius: "50%",
    background: "#f59e0b",
    display: "inline-block",
  },
  newStreamBtn: {
    padding: "0.5rem 1rem",
    background: "#f59e0b",
    border: "none",
    borderRadius: "9999px",
    color: "#0a0b0f",
    fontSize: "0.8125rem",
    fontWeight: 700,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "opacity 0.15s",
    letterSpacing: "0.01em",
  },
  newStreamBtnActive: {
    background: "#1a1d28",
    color: "#4a5568",
    border: "1px solid #1e2235",
  },
  formWrap: {
    marginBottom: "1.5rem",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
    gap: "0.875rem",
  },
  emptyState: {
    padding: "3rem 1.5rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "0.5rem",
    border: "1px dashed #1e2235",
    borderRadius: "1rem",
  },
  emptyIcon: {
    fontSize: "1.75rem",
    color: "#f59e0b",
    opacity: 0.3,
    marginBottom: "0.25rem",
  },
  emptyTitle: {
    margin: 0,
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "0.9375rem",
    color: "#8892a4",
  },
  emptySub: {
    margin: 0,
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.8125rem",
    color: "#4a5568",
    maxWidth: "320px",
    lineHeight: 1.5,
  },
  emptyBtn: {
    marginTop: "0.75rem",
    padding: "0.5rem 1.25rem",
    background: "#f59e0b18",
    border: "1px solid #f59e0b44",
    borderRadius: "9999px",
    color: "#f59e0b",
    fontSize: "0.8125rem",
    fontWeight: 600,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
  },
};
