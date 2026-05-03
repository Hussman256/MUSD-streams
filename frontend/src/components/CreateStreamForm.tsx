import { useState } from "react";
import { useAccount } from "wagmi";
import { parseUnits } from "viem";
import { useApproveMusd, useCreateStream } from "../hooks/useCreateStream";

const PERIODS = [
  { label: "Weekly", seconds: BigInt(7 * 24 * 3600) },
  { label: "Monthly (30d)", seconds: BigInt(30 * 24 * 3600) },
  { label: "Quarterly (90d)", seconds: BigInt(90 * 24 * 3600) },
];

export default function CreateStreamForm() {
  const { isConnected } = useAccount();
  const [recipient, setRecipient] = useState("");
  const [amountPerPeriod, setAmountPerPeriod] = useState("");
  const [periodIdx, setPeriodIdx] = useState(1);
  const [totalPeriods, setTotalPeriods] = useState("12");
  const [error, setError] = useState("");

  const { approve, isPending: isApproving, isSuccess: approveSuccess } = useApproveMusd();
  const { createStream, isPending: isCreating, isSuccess: createSuccess } = useCreateStream();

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
      <div style={styles.card}>
        <p style={{ color: "#6b7280" }}>Connect your wallet to create a stream.</p>
      </div>
    );
  }

  if (createSuccess) {
    return (
      <div style={styles.card}>
        <p style={{ color: "#16a34a", fontWeight: 600 }}>Stream created successfully!</p>
        <button style={styles.button} onClick={() => { setRecipient(""); setAmountPerPeriod(""); }}>
          Create another
        </button>
      </div>
    );
  }

  return (
    <div style={styles.card}>
      <h2 style={styles.heading}>Create a Stream</h2>

      <label style={styles.label}>Recipient address</label>
      <input
        style={styles.input}
        placeholder="0x..."
        value={recipient}
        onChange={(e) => setRecipient(e.target.value)}
      />

      <label style={styles.label}>Amount per period (MUSD)</label>
      <input
        style={styles.input}
        type="number"
        min="0"
        step="0.01"
        placeholder="100"
        value={amountPerPeriod}
        onChange={(e) => setAmountPerPeriod(e.target.value)}
      />

      <label style={styles.label}>Payment interval</label>
      <select
        style={styles.input}
        value={periodIdx}
        onChange={(e) => setPeriodIdx(Number(e.target.value))}
      >
        {PERIODS.map((p, i) => (
          <option key={i} value={i}>{p.label}</option>
        ))}
      </select>

      <label style={styles.label}>Number of periods</label>
      <input
        style={styles.input}
        type="number"
        min="1"
        value={totalPeriods}
        onChange={(e) => setTotalPeriods(e.target.value)}
      />

      {totalDeposit > 0n && (
        <p style={styles.summary}>
          Total deposit: {Number(totalDeposit / BigInt(1e15)) / 1000} MUSD over{" "}
          {totalPeriods} {PERIODS[periodIdx].label.toLowerCase()} periods
        </p>
      )}

      {error && <p style={styles.error}>{error}</p>}

      <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
        <button
          style={{ ...styles.button, background: approveSuccess ? "#d1fae5" : "#f59e0b", color: approveSuccess ? "#065f46" : "#fff" }}
          onClick={handleApprove}
          disabled={isApproving || !amountPerPeriod || !totalPeriods}
        >
          {isApproving ? "Approving…" : approveSuccess ? "✓ Approved" : "1. Approve MUSD"}
        </button>

        <button
          style={styles.button}
          onClick={handleCreate}
          disabled={isCreating || !approveSuccess}
        >
          {isCreating ? "Creating…" : "2. Create Stream"}
        </button>
      </div>
    </div>
  );
}

const styles = {
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "0.75rem",
    padding: "1.5rem",
    maxWidth: "480px",
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: "0.5rem",
  },
  heading: { margin: "0 0 0.5rem", fontSize: "1.125rem", fontWeight: 600 },
  label: { fontSize: "0.875rem", fontWeight: 500, color: "#374151" },
  input: {
    padding: "0.5rem 0.75rem",
    border: "1px solid #d1d5db",
    borderRadius: "0.375rem",
    fontSize: "0.875rem",
    outline: "none",
    width: "100%",
    boxSizing: "border-box" as const,
  },
  summary: { fontSize: "0.875rem", color: "#6b7280", margin: "0.25rem 0" },
  error: { fontSize: "0.875rem", color: "#dc2626", margin: 0 },
  button: {
    padding: "0.5rem 1rem",
    background: "#1d4ed8",
    color: "#fff",
    border: "none",
    borderRadius: "0.375rem",
    fontSize: "0.875rem",
    fontWeight: 500,
    cursor: "pointer",
    flex: 1,
  },
};
