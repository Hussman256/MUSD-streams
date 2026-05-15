import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import type { Stream } from "../hooks/useStreams";
import { usePull, useCancelStream, usePauseStream, useResumeStream } from "../hooks/usePull";

const EXPLORER = "https://explorer.test.mezo.org";

interface StreamCardProps {
  streamId: bigint;
  stream: Stream;
}

function formatPeriod(seconds: bigint): string {
  const s = Number(seconds);
  if (s >= 86400 * 30) return `${Math.round(s / (86400 * 30))}mo`;
  if (s >= 86400 * 7) return `${Math.round(s / (86400 * 7))}wk`;
  if (s >= 86400) return `${Math.round(s / 86400)}d`;
  return `${s}s`;
}

function formatMUSD(amount: bigint): string {
  return Number(formatUnits(amount, 18)).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

function nextPullAt(stream: Stream): string {
  const next = Number(stream.lastPulledAt + stream.periodSeconds) * 1000;
  const d = new Date(next);
  const now = Date.now();
  if (next < now) return "Now";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a
      href={`${EXPLORER}/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
      style={s.txLink}
    >
      View tx ↗
    </a>
  );
}

export default function StreamCard({ streamId, stream }: StreamCardProps) {
  const { address } = useAccount();
  const { pull, isPending: isPulling, isSuccess: pullOk, hash: pullHash } = usePull();
  const { cancelStream, isPending: isCancelling } = useCancelStream();
  const { pauseStream, isPending: isPausing } = usePauseStream();
  const { resumeStream, isPending: isResuming } = useResumeStream();

  const isSender = address?.toLowerCase() === stream.sender.toLowerCase();
  const isRecipient = address?.toLowerCase() === stream.recipient.toLowerCase();
  const now = BigInt(Math.floor(Date.now() / 1000));
  const canPull = stream.active && !stream.paused && now >= stream.lastPulledAt + stream.periodSeconds;
  const isReady = canPull;

  const statusColor = !stream.active
    ? "#4a5568"
    : stream.paused
    ? "#d97706"
    : "#10b981";
  const statusLabel = !stream.active ? "Cancelled" : stream.paused ? "Paused" : "Active";

  const counterpart = isSender ? stream.recipient : stream.sender;
  const counterpartLabel = isSender ? "To" : "From";

  return (
    <div style={s.card}>
      <div style={s.cardTop}>
        <div style={s.streamIdRow}>
          <span style={s.streamId}>Stream #{streamId.toString()}</span>
          {stream.active && !stream.paused && (
            <span style={s.yieldDot} title="Earning yield in sMUSD vault" />
          )}
        </div>
        <span style={{ ...s.badge, background: statusColor + "22", color: statusColor, border: `1px solid ${statusColor}44` }}>
          {statusLabel}
        </span>
      </div>

      <div style={s.amountRow}>
        <span style={s.amount}>{formatMUSD(stream.amountPerPeriod)}</span>
        <span style={s.amountUnit}>MUSD / {formatPeriod(stream.periodSeconds)}</span>
      </div>

      <div style={s.metaGrid}>
        <div style={s.metaItem}>
          <span style={s.metaLabel}>{counterpartLabel}</span>
          <span style={s.metaAddr}>{counterpart.slice(0, 6)}…{counterpart.slice(-4)}</span>
        </div>
        <div style={s.metaItem}>
          <span style={s.metaLabel}>Next pull</span>
          <span style={{ ...s.metaValue, color: isReady ? "#10b981" : "#e8eaf0" }}>
            {stream.active && !stream.paused ? nextPullAt(stream) : "—"}
          </span>
        </div>
      </div>

      {stream.active && (
        <div style={s.actions}>
          <button
            style={{
              ...s.btnPull,
              opacity: canPull && !isPulling ? 1 : 0.35,
            }}
            disabled={!canPull || isPulling}
            onClick={() => pull(streamId)}
          >
            {isPulling ? "Pulling…" : isReady ? "Pull →" : "Pull"}
          </button>

          {isSender && !stream.paused && (
            <button
              style={{ ...s.btnGhost, opacity: isPausing ? 0.5 : 1 }}
              disabled={isPausing}
              onClick={() => pauseStream(streamId)}
            >
              {isPausing ? "…" : "Pause"}
            </button>
          )}

          {isSender && stream.paused && (
            <button
              style={{ ...s.btnResume, opacity: isResuming ? 0.5 : 1 }}
              disabled={isResuming}
              onClick={() => resumeStream(streamId)}
            >
              {isResuming ? "…" : "Resume"}
            </button>
          )}

          {isSender && (
            <button
              style={{ ...s.btnCancel, opacity: isCancelling ? 0.5 : 1 }}
              disabled={isCancelling}
              onClick={() => cancelStream(streamId)}
            >
              {isCancelling ? "…" : "✕"}
            </button>
          )}

          {!isSender && !isRecipient && (
            <button
              style={{ ...s.btnPull, opacity: canPull && !isPulling ? 1 : 0.35 }}
              disabled={!canPull || isPulling}
              onClick={() => pull(streamId)}
            >
              {isPulling ? "…" : "Keeper pull"}
            </button>
          )}
        </div>
      )}

      {pullOk && pullHash && (
        <div style={s.txRow}>
          <TxLink hash={pullHash} />
        </div>
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  card: {
    background: "#12141c",
    border: "1px solid #1e2235",
    borderRadius: "0.875rem",
    padding: "1.125rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    transition: "border-color 0.15s",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  streamIdRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
  },
  streamId: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.75rem",
    color: "#4a5568",
    fontWeight: 500,
  },
  yieldDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#10b981",
    display: "inline-block",
    animation: "pulse-amber 2s infinite",
  },
  badge: {
    fontSize: "0.6875rem",
    fontWeight: 600,
    fontFamily: "'IBM Plex Mono', monospace",
    padding: "0.15rem 0.5rem",
    borderRadius: "9999px",
    letterSpacing: "0.02em",
  },
  amountRow: {
    display: "flex",
    alignItems: "baseline",
    gap: "0.375rem",
  },
  amount: {
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1.25rem",
    color: "#f59e0b",
    letterSpacing: "-0.02em",
  },
  amountUnit: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.75rem",
    color: "#4a5568",
  },
  metaGrid: {
    display: "flex",
    gap: "1rem",
  },
  metaItem: {
    display: "flex",
    flexDirection: "column",
    gap: "0.1875rem",
    flex: 1,
  },
  metaLabel: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.625rem",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.06em",
  },
  metaValue: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.8125rem",
    color: "#e8eaf0",
    fontWeight: 500,
  },
  metaAddr: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.8125rem",
    color: "#8892a4",
    fontWeight: 500,
  },
  actions: {
    display: "flex",
    gap: "0.375rem",
    marginTop: "0.125rem",
  },
  btnPull: {
    flex: 1,
    padding: "0.4375rem 0.75rem",
    background: "#3b82f618",
    border: "1px solid #3b82f640",
    borderRadius: "0.4375rem",
    color: "#3b82f6",
    fontSize: "0.75rem",
    fontWeight: 700,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  btnGhost: {
    padding: "0.4375rem 0.625rem",
    background: "transparent",
    border: "1px solid #1e2235",
    borderRadius: "0.4375rem",
    color: "#4a5568",
    fontSize: "0.75rem",
    fontWeight: 500,
    fontFamily: "'IBM Plex Mono', monospace",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  btnResume: {
    padding: "0.4375rem 0.625rem",
    background: "#10b98112",
    border: "1px solid #10b98130",
    borderRadius: "0.4375rem",
    color: "#10b981",
    fontSize: "0.75rem",
    fontWeight: 600,
    fontFamily: "'IBM Plex Mono', monospace",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  btnCancel: {
    padding: "0.4375rem 0.5625rem",
    background: "#ef444412",
    border: "1px solid #ef444430",
    borderRadius: "0.4375rem",
    color: "#ef4444",
    fontSize: "0.75rem",
    fontWeight: 700,
    fontFamily: "'IBM Plex Mono', monospace",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  txRow: {
    display: "flex",
    justifyContent: "flex-end",
  },
  txLink: {
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    textDecoration: "none",
  },
};
