import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import { useNextStreamId, useStreams } from "../hooks/useStreams";
import { usePullAll } from "../hooks/usePull";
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

  const now = BigInt(Math.floor(Date.now() / 1000));

  const claimableStreams = myStreams?.filter(({ stream }) =>
    !stream.paused && now >= stream.lastPulledAt + stream.periodSeconds
  ) ?? [];

  const pendingTotal = claimableStreams.reduce((acc, { stream }) => acc + stream.amountPerPeriod, 0n);

  const { pullAll, isPulling, pulled, total } = usePullAll();

  if (!isConnected) {
    return (
      <div style={s.page}>
        <div style={s.emptyState}>
          <span style={s.emptyIcon}>◀</span>
          <p style={s.emptyTitle}>Connect your wallet</p>
          <p style={s.emptySub}>Connect to view and claim your incoming payment streams.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.pageHeader}>
        <div>
          <h2 style={s.pageTitle}>Incoming Streams</h2>
        </div>
        {claimableStreams.length > 0 && (
          <button
            style={{ ...s.pullAllBtn, opacity: isPulling ? 0.5 : 1 }}
            disabled={isPulling}
            onClick={() => pullAll(claimableStreams.map((x) => x.id))}
          >
            {isPulling
              ? `Pulling ${pulled}/${total}…`
              : `Pull all (${claimableStreams.length})`}
          </button>
        )}
      </div>

      {pendingTotal > 0n && (
        <div style={s.claimBanner}>
          <div style={s.claimLeft}>
            <span style={s.claimDot} />
            <span style={s.claimLabel}>Ready to claim</span>
          </div>
          <span style={s.claimAmount}>
            {Number(formatUnits(pendingTotal, 18)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} MUSD
          </span>
        </div>
      )}

      {myStreams && myStreams.length > 0 ? (
        <div style={s.grid}>
          {myStreams.map(({ id, stream }) => (
            <StreamCard key={id.toString()} streamId={id} stream={stream} />
          ))}
        </div>
      ) : (
        <div style={s.emptyState}>
          <span style={s.emptyIcon}>◀</span>
          <p style={s.emptyTitle}>No incoming streams</p>
          <p style={s.emptySub}>Share your address with a sender to start receiving recurring MUSD payments.</p>
        </div>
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
    marginBottom: "1.25rem",
  },
  pageTitle: {
    margin: 0,
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1.125rem",
    color: "#e8eaf0",
    letterSpacing: "-0.01em",
  },
  pullAllBtn: {
    padding: "0.5rem 1rem",
    background: "#10b98118",
    border: "1px solid #10b98144",
    borderRadius: "9999px",
    color: "#10b981",
    fontSize: "0.8125rem",
    fontWeight: 700,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  claimBanner: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0.75rem 1rem",
    background: "#10b98108",
    border: "1px solid #10b98122",
    borderRadius: "0.625rem",
    marginBottom: "1.25rem",
  },
  claimLeft: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  },
  claimDot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    background: "#10b981",
    display: "inline-block",
    animation: "pulse-amber 2s infinite",
  },
  claimLabel: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.75rem",
    color: "#10b981",
    letterSpacing: "0.02em",
  },
  claimAmount: {
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "0.9375rem",
    color: "#10b981",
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
    color: "#10b981",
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
};
