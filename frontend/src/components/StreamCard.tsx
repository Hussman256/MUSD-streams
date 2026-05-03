import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import type { Stream } from "../hooks/useStreams";
import { usePull, useCancelStream } from "../hooks/usePull";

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
  return new Date(next).toLocaleDateString();
}

export default function StreamCard({ streamId, stream }: StreamCardProps) {
  const { address } = useAccount();
  const { pull, isPending: isPulling } = usePull();
  const { cancelStream, isPending: isCancelling } = useCancelStream();

  const isSender = address?.toLowerCase() === stream.sender.toLowerCase();
  const isRecipient = address?.toLowerCase() === stream.recipient.toLowerCase();
  const canPull = stream.active && !stream.paused && Date.now() / 1000 >= Number(stream.lastPulledAt + stream.periodSeconds);

  const statusColor = !stream.active ? "#6b7280" : stream.paused ? "#d97706" : "#16a34a";
  const statusLabel = !stream.active ? "Cancelled" : stream.paused ? "Paused" : "Active";

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "#111" }}>
          Stream #{streamId.toString()}
        </span>
        <span style={{ ...styles.badge, background: statusColor + "22", color: statusColor }}>
          {statusLabel}
        </span>
      </div>

      <div style={styles.row}>
        <span style={styles.label}>Amount</span>
        <span style={styles.value}>{formatMUSD(stream.amountPerPeriod)} MUSD / {formatPeriod(stream.periodSeconds)}</span>
      </div>

      <div style={styles.row}>
        <span style={styles.label}>{isSender ? "To" : "From"}</span>
        <span style={{ ...styles.value, fontFamily: "monospace", fontSize: "0.75rem" }}>
          {isSender ? stream.recipient : stream.sender}
        </span>
      </div>

      <div style={styles.row}>
        <span style={styles.label}>Next pull</span>
        <span style={styles.value}>{stream.active ? nextPullAt(stream) : "—"}</span>
      </div>

      {stream.active && (
        <div style={styles.actions}>
          {(isRecipient || true) && (
            <button
              style={{ ...styles.btn, opacity: canPull ? 1 : 0.4 }}
              disabled={!canPull || isPulling}
              onClick={() => pull(streamId)}
            >
              {isPulling ? "Pulling…" : "Pull payment"}
            </button>
          )}
          {isSender && (
            <button
              style={{ ...styles.btn, background: "#fee2e2", color: "#dc2626" }}
              disabled={isCancelling}
              onClick={() => cancelStream(streamId)}
            >
              {isCancelling ? "Cancelling…" : "Cancel"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "0.75rem",
    padding: "1.25rem",
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: "0.625rem",
  },
  header: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
  },
  badge: {
    fontSize: "0.75rem",
    fontWeight: 500,
    padding: "0.15rem 0.5rem",
    borderRadius: "9999px",
  },
  row: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
  },
  label: { fontSize: "0.75rem", color: "#6b7280" },
  value: { fontSize: "0.875rem", color: "#111", fontWeight: 500 },
  actions: { display: "flex" as const, gap: "0.5rem", marginTop: "0.25rem" },
  btn: {
    flex: 1,
    padding: "0.4rem 0.75rem",
    border: "none",
    borderRadius: "0.375rem",
    fontSize: "0.8125rem",
    fontWeight: 500,
    cursor: "pointer",
    background: "#eff6ff",
    color: "#1d4ed8",
  },
};
