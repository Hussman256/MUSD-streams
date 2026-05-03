import { useState } from "react";
import { useAccount } from "wagmi";
import { useNextStreamId, useStreams } from "../hooks/useStreams";
import StreamCard from "../components/StreamCard";
import CreateStreamForm from "../components/CreateStreamForm";

export default function SenderPage() {
  const { address, isConnected } = useAccount();
  const [showForm, setShowForm] = useState(false);

  const { data: nextId } = useNextStreamId();
  const totalStreams = nextId ? Number(nextId) : 0;
  const streamIds = Array.from({ length: totalStreams }, (_, i) => BigInt(i));
  const { data: streamResults } = useStreams(streamIds);

  const myStreams = streamResults
    ?.map((r, i) => ({ id: BigInt(i), stream: r.result as any }))
    .filter(({ stream }) => stream?.sender?.toLowerCase() === address?.toLowerCase() && stream?.active);

  if (!isConnected) {
    return (
      <div style={styles.page}>
        <h2 style={styles.heading}>Sender Dashboard</h2>
        <p style={{ color: "#6b7280" }}>Connect your wallet to manage your streams.</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <h2 style={styles.heading}>My Streams</h2>
        <button style={styles.btn} onClick={() => setShowForm((v) => !v)}>
          {showForm ? "✕ Cancel" : "+ New Stream"}
        </button>
      </div>

      {showForm && (
        <div style={{ marginBottom: "1.5rem" }}>
          <CreateStreamForm />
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
          <p>No active streams yet.</p>
          <p style={{ fontSize: "0.875rem", color: "#9ca3af" }}>
            Create a stream to start sending recurring MUSD payments.
          </p>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { padding: "1.5rem", maxWidth: "900px", margin: "0 auto" },
  topBar: { display: "flex" as const, justifyContent: "space-between" as const, alignItems: "center" as const, marginBottom: "1.5rem" },
  heading: { margin: 0, fontSize: "1.25rem", fontWeight: 700 },
  grid: { display: "grid" as const, gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1rem" },
  empty: { padding: "2rem", textAlign: "center" as const, color: "#6b7280", border: "1px dashed #e5e7eb", borderRadius: "0.75rem" },
  btn: { padding: "0.5rem 1rem", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "0.375rem", fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" },
};
