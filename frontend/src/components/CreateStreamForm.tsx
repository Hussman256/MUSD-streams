import { useState } from "react";
import { useAccount } from "wagmi";
import { parseUnits } from "viem";
import { useApproveMusd, useCreateStream } from "../hooks/useCreateStream";

const PERIODS = [
  { label: "Weekly", seconds: BigInt(7 * 24 * 3600) },
  { label: "Monthly (30d)", seconds: BigInt(30 * 24 * 3600) },
  { label: "Quarterly (90d)", seconds: BigInt(90 * 24 * 3600) },
];

const EXPLORER = "https://explorer.test.mezo.org";

export default function CreateStreamForm() {
  const { isConnected } = useAccount();
  const [recipient, setRecipient] = useState("");
  const [amountPerPeriod, setAmountPerPeriod] = useState("");
  const [periodIdx, setPeriodIdx] = useState(1);
  const [totalPeriods, setTotalPeriods] = useState("12");
  const [error, setError] = useState("");

  const { approve, isPending: isApproving, isSuccess: approveSuccess } = useApproveMusd();
  const { createStream, isPending: isCreating, isSuccess: createSuccess, hash: createHash } = useCreateStream();

  const totalDeposit = amountPerPeriod && totalPeriods
    ? parseUnits(amountPerPeriod, 18) * BigInt(totalPeriods)
    : 0n;

  const handleApprove = () => {
    setError("");
    try {
      approve(totalDeposit);
    } catch (e: any) {
      setError(e.message ?? "Approval failed");
    }
  };

  const handleCreate = () => {
    setError("");
    if (!recipient.startsWith("0x") || recipient.length !== 42) {
      setError("Invalid recipient address");
      return;
    }
    try {
      createStream({
        recipient: recipient as `0x${string}`,
        amountPerPeriodFormatted: amountPerPeriod,
        periodSeconds: PERIODS[periodIdx].seconds,
        totalPeriods: BigInt(totalPeriods),
      });
    } catch (e: any) {
      setError(e.message ?? "Create failed");
    }
  };

  if (!isConnected) {
    return (
      <div style={s.card}>
        <div style={s.emptyState}>
          <span style={s.emptyIcon}>◈</span>
          <p style={s.emptyText}>Connect your wallet to create a stream.</p>
        </div>
      </div>
    );
  }

  if (createSuccess) {
    return (
      <div style={s.card}>
        <div style={s.successState}>
          <span style={s.successIcon}>✓</span>
          <p style={s.successTitle}>Stream created</p>
          <p style={s.successSub}>Payments will flow automatically each period. Idle MUSD is already earning yield in the sMUSD vault.</p>
          {createHash && (
            <a
              href={`${EXPLORER}/tx/${createHash}`}
              target="_blank"
              rel="noreferrer"
              style={s.txLink}
            >
              View transaction ↗
            </a>
          )}
          <button
            style={s.btnPrimary}
            onClick={() => { setRecipient(""); setAmountPerPeriod(""); }}
          >
            Create another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={s.card}>
      <div style={s.cardHeader}>
        <span style={s.cardTitle}>New Payment Stream</span>
        <div style={s.stepRow}>
          <span style={{ ...s.step, ...(approveSuccess ? s.stepDone : s.stepActive) }}>1</span>
          <span style={s.stepLine} />
          <span style={{ ...s.step, ...(approveSuccess ? s.stepActive : s.stepInactive) }}>2</span>
        </div>
      </div>

      <div style={s.fields}>
        <div style={s.fieldGroup}>
          <label style={s.label}>Recipient address</label>
          <input
            style={s.input}
            placeholder="0x..."
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          />
        </div>

        <div style={s.fieldRow}>
          <div style={{ ...s.fieldGroup, flex: 1 }}>
            <label style={s.label}>Amount per period</label>
            <div style={s.inputWrap}>
              <input
                style={{ ...s.input, paddingRight: "3.5rem" }}
                type="number"
                min="0"
                step="0.01"
                placeholder="100"
                value={amountPerPeriod}
                onChange={(e) => setAmountPerPeriod(e.target.value)}
              />
              <span style={s.inputSuffix}>MUSD</span>
            </div>
          </div>

          <div style={{ ...s.fieldGroup, flex: 1 }}>
            <label style={s.label}>Interval</label>
            <select
              style={s.input}
              value={periodIdx}
              onChange={(e) => setPeriodIdx(Number(e.target.value))}
            >
              {PERIODS.map((p, i) => (
                <option key={i} value={i}>{p.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={s.fieldGroup}>
          <label style={s.label}>Number of periods</label>
          <input
            style={s.input}
            type="number"
            min="1"
            value={totalPeriods}
            onChange={(e) => setTotalPeriods(e.target.value)}
          />
        </div>

        {totalDeposit > 0n && (
          <div style={s.summary}>
            <span style={s.summaryLabel}>Total deposit</span>
            <span style={s.summaryValue}>
              {Number(totalDeposit / BigInt(1e15)) / 1000} MUSD
            </span>
            <span style={s.summarySub}>
              {totalPeriods} × {PERIODS[periodIdx].label.split(" ")[0].toLowerCase()} · earns yield while idle
            </span>
          </div>
        )}
      </div>

      {error && <div style={s.errorBanner}>{error}</div>}

      <div style={s.actions}>
        <button
          style={{
            ...s.btnStep,
            ...(approveSuccess ? s.btnStepDone : {}),
            opacity: isApproving || !amountPerPeriod || !totalPeriods ? 0.5 : 1,
          }}
          onClick={handleApprove}
          disabled={isApproving || !amountPerPeriod || !totalPeriods}
        >
          {isApproving ? "Approving…" : approveSuccess ? "✓ Approved" : "1. Approve MUSD"}
        </button>

        <button
          style={{
            ...s.btnPrimary,
            opacity: isCreating || !approveSuccess ? 0.4 : 1,
          }}
          onClick={handleCreate}
          disabled={isCreating || !approveSuccess}
        >
          {isCreating ? "Creating…" : "2. Create Stream →"}
        </button>
      </div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  card: {
    background: "#12141c",
    border: "1px solid #1e2235",
    borderRadius: "1rem",
    padding: "1.5rem",
    maxWidth: "560px",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1.25rem",
  },
  cardTitle: {
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "0.9375rem",
    color: "#e8eaf0",
    letterSpacing: "-0.01em",
  },
  stepRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.25rem",
  },
  step: {
    width: "20px",
    height: "20px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "0.6875rem",
    fontWeight: 700,
    fontFamily: "'IBM Plex Mono', monospace",
  },
  stepActive: { background: "#f59e0b22", color: "#f59e0b", border: "1px solid #f59e0b66" },
  stepInactive: { background: "#1a1d28", color: "#4a5568", border: "1px solid #1e2235" },
  stepDone: { background: "#10b98122", color: "#10b981", border: "1px solid #10b98166" },
  stepLine: {
    width: "16px",
    height: "1px",
    background: "#1e2235",
  },
  fields: {
    display: "flex",
    flexDirection: "column",
    gap: "0.875rem",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "0.3125rem",
  },
  fieldRow: {
    display: "flex",
    gap: "0.75rem",
  },
  label: {
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
  },
  inputWrap: { position: "relative" },
  input: {
    width: "100%",
    padding: "0.5625rem 0.75rem",
    background: "#0a0b0f",
    border: "1px solid #1e2235",
    borderRadius: "0.5rem",
    color: "#e8eaf0",
    fontSize: "0.875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    outline: "none",
    boxSizing: "border-box" as const,
    transition: "border-color 0.15s",
  },
  inputSuffix: {
    position: "absolute",
    right: "0.75rem",
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    pointerEvents: "none",
  },
  summary: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.625rem 0.875rem",
    background: "#f59e0b08",
    border: "1px solid #f59e0b22",
    borderRadius: "0.5rem",
    marginTop: "0.25rem",
    flexWrap: "wrap" as const,
  },
  summaryLabel: {
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.04em",
    flex: 1,
    minWidth: "70px",
  },
  summaryValue: {
    fontSize: "0.875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    fontWeight: 500,
    color: "#f59e0b",
  },
  summarySub: {
    fontSize: "0.6875rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    width: "100%",
    marginTop: "-0.25rem",
  },
  errorBanner: {
    marginTop: "0.875rem",
    padding: "0.5rem 0.75rem",
    background: "#ef444412",
    border: "1px solid #ef444430",
    borderRadius: "0.5rem",
    fontSize: "0.8125rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#ef4444",
  },
  actions: {
    display: "flex",
    gap: "0.625rem",
    marginTop: "1.25rem",
  },
  btnStep: {
    flex: 1,
    padding: "0.625rem 1rem",
    background: "#f59e0b18",
    border: "1px solid #f59e0b44",
    borderRadius: "0.5rem",
    color: "#f59e0b",
    fontSize: "0.8125rem",
    fontWeight: 600,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  btnStepDone: {
    background: "#10b98118",
    border: "1px solid #10b98144",
    color: "#10b981",
  },
  btnPrimary: {
    flex: 1,
    padding: "0.625rem 1rem",
    background: "#3b82f6",
    border: "none",
    borderRadius: "0.5rem",
    color: "#fff",
    fontSize: "0.8125rem",
    fontWeight: 700,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  txLink: {
    fontSize: "0.75rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    textDecoration: "none",
    marginBottom: "0.5rem",
  },
  emptyState: {
    padding: "2rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "0.75rem",
  },
  emptyIcon: {
    fontSize: "2rem",
    color: "#f59e0b",
    opacity: 0.3,
  },
  emptyText: {
    fontSize: "0.875rem",
    color: "#4a5568",
    margin: 0,
    fontFamily: "'IBM Plex Mono', monospace",
  },
  successState: {
    padding: "2rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "0.5rem",
    textAlign: "center",
  },
  successIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    background: "#10b98118",
    border: "1px solid #10b98144",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "1.25rem",
    color: "#10b981",
    lineHeight: "48px",
    textAlign: "center",
  },
  successTitle: {
    margin: "0.5rem 0 0",
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1rem",
    color: "#10b981",
  },
  successSub: {
    margin: "0 0 0.5rem",
    fontSize: "0.8125rem",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#4a5568",
    maxWidth: "300px",
    lineHeight: 1.5,
  },
};
