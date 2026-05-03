import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import { useNextStreamId, useStreams } from "../hooks/useStreams";
import StreamCard from "../components/StreamCard";

export default function ReceiverPage() {
  const { address, isConnected } = useAccount();

  const { data: nextId } = useNextStreamId();
  const totalStreams = nextId ? Number(nextId) : 0;
  const streamIds = Array.from({ length: totalStreams }, (_, i) => BigInt(i));
  const { data: streamResults } = useStreams(streamIds);

  const myStreams = streamResults
    ?.map((r, i) => ({ id: BigInt(i), stream: r.result as any }))
    .filter(({ stream }) => stream?.recipient?.toLowerCase() === address?.toLowerCase() && stream?.active);

  const pendingTotal = myStreams?.reduce((acc, { stream }) => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    if (now >= stream.lastPulledAt + stream.periodSeconds) {
      return acc + stream.amountPerPeriod;
    }
    return acc;
  }, 0n) ?? 0n;

  if (!isConnected) {
    return (
      <div style={styles.page}>
        <h2 style={styles.heading}>Receiver Dashboard</h2>
        <p style={{ color: "#6b7280" }}>Connect your wallet to view incoming streams.</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <h2 style={styles.heading}>Incoming Streams</h2>

      {pendingTotal > 0n && (
        <div style={styles.banner}>
          <span style={{ fontWeight: 600 }}>
            {Number(formatUnits(pendingTotal, 18)).toFixed(2)} MUSD
          </span>{" "}
          ready to pull
        </div>
      )}

      {myStreams && myStreams.length > 0 ? (
        <div style={styles.grid}>
          {myStreams.map(({ id, stream }) => (
            <StreamCard key={id.toString()} streamId={id} stream={stream} />
          ))}
        </div>
      ) : (
        <div style={styles.empty}>
          <p>No incoming streams.</p>
          <p style={{ fontSize: "0.875rem", color: "#9ca3af" }}>
            Share your address with a sender to receive recurring MUSD payments.
          </p>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { padding: "1.5rem", maxWidth: "900px", margin: "0 auto" },
  heading: { margin: "0 0 1.25rem", fontSize: "1.25rem", fontWeight: 700 },
  banner: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: "0.5rem",
    padding: "0.75rem 1rem",
    marginBottom: "1.25rem",
    color: "#15803d",
    fontSize: "0.875rem",
  },
  grid: { display: "grid" as const, gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1rem" },
  empty: { padding: "2rem", textAlign: "center" as const, color: "#6b7280", border: "1px dashed #e5e7eb", borderRadius: "0.75rem" },
};
