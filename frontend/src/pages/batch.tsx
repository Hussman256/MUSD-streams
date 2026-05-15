import { useState } from "react";
import { useAccount } from "wagmi";
import { parseUnits } from "viem";
import {
  useApproveForBatch,
  useDisburseBatch,
  useCreateStreamBatch,
  type DisburseRow,
  type StreamRow,
} from "../hooks/useBatchPayroll";

type Mode = "disburse" | "streams";

const PERIODS = [
  { label: "Weekly",        seconds: BigInt(7  * 24 * 3600) },
  { label: "Monthly (30d)", seconds: BigInt(30 * 24 * 3600) },
  { label: "Quarterly",     seconds: BigInt(90 * 24 * 3600) },
];

const emptyD = (): DisburseRow => ({ recipient: "", amount: "" });
const emptyS = (): StreamRow  => ({ recipient: "", amountPerPeriod: "", periodSeconds: PERIODS[1].seconds, totalPeriods: "12" });

export default function BatchPage() {
  const { isConnected } = useAccount();
  const [mode, setMode] = useState<Mode>("disburse");
  const [dRows, setDRows] = useState<DisburseRow[]>([emptyD()]);
  const [sRows, setSRows] = useState<StreamRow[]>([emptyS()]);
  const [periodIdx, setPeriodIdx] = useState(1);
  const [error, setError] = useState("");

  const { approve, isPending: isApproving, isSuccess: approveOk } = useApproveForBatch();
  const { disburse, isPending: isDisburse, isSuccess: disburseOk } = useDisburseBatch();
  const { createBatch, isPending: isBatch, isSuccess: batchOk } = useCreateStreamBatch();

  const totalD = dRows.reduce((acc, r) => {
    try { return acc + parseUnits(r.amount || "0", 18); } catch { return acc; }
  }, 0n);

  const totalS = sRows.reduce((acc, r) => {
    try {
      return acc + parseUnits(r.amountPerPeriod || "0", 18) * BigInt(r.totalPeriods || "0");
    } catch { return acc; }
  }, 0n);

  const totalForApproval = mode === "disburse" ? totalD : totalS;

  function validate(): boolean {
    setError("");
    const rows = mode === "disburse" ? dRows : sRows;
    for (const r of rows) {
      if (!r.recipient.startsWith("0x") || r.recipient.length !== 42) {
        setError("One or more recipient addresses are invalid.");
        return false;
      }
    }
    if (mode === "disburse") {
      if (dRows.some((r) => !r.amount || Number(r.amount) <= 0)) {
        setError("All amounts must be greater than 0.");
        return false;
      }
    } else {
      if (sRows.some((r) => !r.amountPerPeriod || Number(r.amountPerPeriod) <= 0)) {
        setError("All amounts per period must be greater than 0.");
        return false;
      }
      if (sRows.some((r) => !r.totalPeriods || Number(r.totalPeriods) < 1)) {
        setError("Total periods must be at least 1.");
        return false;
      }
    }
    return true;
  }

  if (!isConnected) {
    return (
      <div style={s.page}>
        <div style={s.emptyState}>
          <span style={s.emptyIcon}>⊕</span>
          <p style={s.emptyTitle}>Connect your wallet</p>
          <p style={s.emptySub}>Connect to send batch payments or create multiple streams at once.</p>
        </div>
      </div>
    );
  }

  if (disburseOk || batchOk) {
    return (
      <div style={s.page}>
        <div style={{ ...s.card, maxWidth: "440px", margin: "40px auto" }}>
          <div style={s.successWrap}>
            <span style={s.successIcon}>✓</span>
            <p style={s.successTitle}>{mode === "disburse" ? "Batch disbursed" : "Streams created"}</p>
            <p style={s.successSub}>All payments have been submitted on-chain.</p>
            <button
              style={s.newBatchBtn}
              onClick={() => { setDRows([emptyD()]); setSRows([emptyS()]); }}
            >
              New batch
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.pageHeader} className="fade-up">
        <div>
          <h2 style={s.pageTitle}>Batch Payroll</h2>
          <p style={s.pageSubtitle}>Multiple recipients · one transaction</p>
        </div>
      </div>

      {/* Mode selector */}
      <div style={s.segControl} className="fade-up">
        <button
          style={{ ...s.segBtn, ...(mode === "disburse" ? s.segBtnActive : {}) }}
          onClick={() => setMode("disburse")}
        >
          One-shot disburse
        </button>
        <button
          style={{ ...s.segBtn, ...(mode === "streams" ? s.segBtnActive : {}) }}
          onClick={() => setMode("streams")}
        >
          Recurring streams
        </button>
      </div>

      <div style={s.card} className="fade-up">
        {mode === "disburse" ? (
          <>
            <div style={s.batchHeader}>
              <span style={{ ...s.batchCol, flex: 3 }}>Recipient</span>
              <span style={{ ...s.batchCol, flex: 1.5 }}>Amount (MUSD)</span>
              <span style={{ width: "30px" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" }}>
              {dRows.map((row, i) => (
                <div key={i} style={s.batchRow}>
                  <input
                    style={{ ...s.input, flex: 3 }}
                    placeholder="0x…"
                    value={row.recipient}
                    onChange={(e) => {
                      const next = [...dRows]; next[i] = { ...row, recipient: e.target.value }; setDRows(next);
                    }}
                  />
                  <input
                    style={{ ...s.input, flex: 1.5 }}
                    type="number" min="0" step="0.01" placeholder="100"
                    value={row.amount}
                    onChange={(e) => {
                      const next = [...dRows]; next[i] = { ...row, amount: e.target.value }; setDRows(next);
                    }}
                  />
                  <button
                    style={{ ...s.btnRemove, opacity: dRows.length === 1 ? 0.3 : 1 }}
                    onClick={() => setDRows(dRows.filter((_, j) => j !== i))}
                    disabled={dRows.length === 1}
                  >✕</button>
                </div>
              ))}
            </div>
            <button
              style={{ ...s.btnAddRow, opacity: dRows.length >= 200 ? 0.4 : 1 }}
              disabled={dRows.length >= 200}
              onClick={() => setDRows([...dRows, emptyD()])}
            >
              + Add recipient
            </button>
          </>
        ) : (
          <>
            <div style={s.fieldGroup}>
              <label style={s.fieldLabel}>Payment interval (all streams)</label>
              <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
                {PERIODS.map((p, i) => (
                  <button
                    key={i}
                    style={{ ...s.periodBtn, ...(periodIdx === i ? s.periodBtnActive : {}) }}
                    onClick={() => {
                      setPeriodIdx(i);
                      setSRows(sRows.map((r) => ({ ...r, periodSeconds: p.seconds })));
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={s.batchHeader}>
              <span style={{ ...s.batchCol, flex: 3 }}>Recipient</span>
              <span style={{ ...s.batchCol, flex: 1.5 }}>Per period (MUSD)</span>
              <span style={{ ...s.batchCol, flex: 1 }}>Periods</span>
              <span style={{ width: "30px" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" }}>
              {sRows.map((row, i) => (
                <div key={i} style={s.batchRow}>
                  <input
                    style={{ ...s.input, flex: 3 }}
                    placeholder="0x…"
                    value={row.recipient}
                    onChange={(e) => { const n = [...sRows]; n[i] = { ...row, recipient: e.target.value }; setSRows(n); }}
                  />
                  <input
                    style={{ ...s.input, flex: 1.5 }}
                    type="number" min="0" step="0.01" placeholder="100"
                    value={row.amountPerPeriod}
                    onChange={(e) => { const n = [...sRows]; n[i] = { ...row, amountPerPeriod: e.target.value }; setSRows(n); }}
                  />
                  <input
                    style={{ ...s.input, flex: 1 }}
                    type="number" min="1" placeholder="12"
                    value={row.totalPeriods}
                    onChange={(e) => { const n = [...sRows]; n[i] = { ...row, totalPeriods: e.target.value }; setSRows(n); }}
                  />
                  <button
                    style={{ ...s.btnRemove, opacity: sRows.length === 1 ? 0.3 : 1 }}
                    onClick={() => setSRows(sRows.filter((_, j) => j !== i))}
                    disabled={sRows.length === 1}
                  >✕</button>
                </div>
              ))}
            </div>
            <button
              style={{ ...s.btnAddRow, opacity: sRows.length >= 200 ? 0.4 : 1 }}
              disabled={sRows.length >= 200}
              onClick={() => setSRows([...sRows, { ...emptyS(), periodSeconds: PERIODS[periodIdx].seconds }])}
            >
              + Add recipient
            </button>
          </>
        )}

        {totalForApproval > 0n && (
          <div style={s.summaryBox}>
            <span style={s.summaryLabel}>Total MUSD required</span>
            <span style={s.summaryValue}>
              {Number(totalForApproval / BigInt(1e15)) / 1000} MUSD
            </span>
            <span style={s.summarySub}>
              {mode === "disburse"
                ? `${dRows.length} recipient${dRows.length !== 1 ? "s" : ""}`
                : `${sRows.length} stream${sRows.length !== 1 ? "s" : ""}`}
            </span>
          </div>
        )}

        {error && <div style={s.errorBanner}>{error}</div>}

        <div style={s.formActions}>
          <button
            style={{
              ...s.btnStep,
              ...(approveOk ? s.btnStepDone : {}),
              opacity: isApproving || totalForApproval === 0n ? 0.5 : 1,
            }}
            disabled={isApproving || totalForApproval === 0n}
            onClick={() => { if (!validate()) return; approve(totalForApproval); }}
          >
            {isApproving ? "Approving…" : approveOk ? "✓ Approved" : "1. Approve MUSD"}
          </button>

          <button
            style={{
              ...s.btnPrimary,
              opacity: isDisburse || isBatch || !approveOk ? 0.4 : 1,
            }}
            disabled={isDisburse || isBatch || !approveOk}
            onClick={() => {
              if (!validate()) return;
              if (mode === "disburse") disburse(dRows);
              else createBatch(sRows.map((r) => ({ ...r, periodSeconds: PERIODS[periodIdx].seconds })));
            }}
          >
            {isDisburse || isBatch
              ? "Submitting…"
              : mode === "disburse" ? "2. Disburse →" : "2. Create streams →"}
          </button>
        </div>
      </div>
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
    marginBottom: "1.25rem",
  },
  pageTitle: {
    margin: "0 0 0.125rem",
    fontFamily: "'Syne', sans-serif",
    fontWeight: 700,
    fontSize: "1.125rem",
    color: "#e8eaf0",
    letterSpacing: "-0.01em",
  },
  pageSubtitle: {
    margin: 0,
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.75rem",
    color: "#4a5568",
  },
  segControl: {
    display: "inline-flex",
    background: "#0a0b0f",
    border: "1px solid #1e2235",
    borderRadius: "0.625rem",
    padding: "3px",
    gap: "3px",
    marginBottom: "1.25rem",
  },
  segBtn: {
    padding: "0.375rem 0.875rem",
    background: "transparent",
    border: "none",
    borderRadius: "0.4375rem",
    color: "#4a5568",
    fontSize: "0.8125rem",
    fontWeight: 600,
    fontFamily: "'Syne', sans-serif",
    cursor: "pointer",
    transition: "background 0.15s, color 0.15s",
  },
  segBtnActive: {
    background: "#12141c",
    color: "#f59e0b",
    border: "1px solid #f59e0b22",
  },
  card: {
    background: "#12141c",
    border: "1px solid #1e2235",
    borderRadius: "1rem",
    padding: "1.25rem",
    display: "flex",
    flexDirection: "column",
    gap: "0",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    marginBottom: "1rem",
  },
  fieldLabel: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.6875rem",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.04em",
  },
  periodBtn: {
    padding: "0.3rem 0.75rem",
    background: "transparent",
    border: "1px solid #1e2235",
    borderRadius: "0.375rem",
    color: "#4a5568",
    fontSize: "0.75rem",
    fontWeight: 500,
    fontFamily: "'IBM Plex Mono', monospace",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  periodBtnActive: {
    background: "#f59e0b18",
    border: "1px solid #f59e0b44",
    color: "#f59e0b",
  },
  batchHeader: {
    display: "flex",
    gap: "6px",
    marginBottom: "6px",
    paddingBottom: "6px",
    borderBottom: "1px solid #1e2235",
  },
  batchCol: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.625rem",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  batchRow: {
    display: "flex",
    gap: "6px",
    alignItems: "center",
  },
  input: {
    padding: "0.4375rem 0.625rem",
    background: "#0a0b0f",
    border: "1px solid #1e2235",
    borderRadius: "0.4375rem",
    color: "#e8eaf0",
    fontSize: "0.8125rem",
    fontFamily: "'IBM Plex Mono', monospace",
    outline: "none",
    boxSizing: "border-box" as const,
    minWidth: 0,
  },
  btnRemove: {
    width: "30px",
    height: "32px",
    flexShrink: 0,
    background: "transparent",
    border: "1px solid #1e2235",
    borderRadius: "0.375rem",
    color: "#4a5568",
    fontSize: "0.75rem",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "opacity 0.15s",
  },
  btnAddRow: {
    alignSelf: "flex-start",
    padding: "0.3125rem 0.75rem",
    background: "transparent",
    border: "1px dashed #252840",
    borderRadius: "0.375rem",
    color: "#4a5568",
    fontSize: "0.75rem",
    fontFamily: "'IBM Plex Mono', monospace",
    cursor: "pointer",
    transition: "opacity 0.15s",
  },
  summaryBox: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.625rem 0.875rem",
    background: "#f59e0b08",
    border: "1px solid #f59e0b22",
    borderRadius: "0.5rem",
    marginTop: "1rem",
    flexWrap: "wrap" as const,
  },
  summaryLabel: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.6875rem",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.04em",
    flex: 1,
    minWidth: "70px",
  },
  summaryValue: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.875rem",
    fontWeight: 500,
    color: "#f59e0b",
  },
  summarySub: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.6875rem",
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
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.8125rem",
    color: "#ef4444",
  },
  formActions: {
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
  successWrap: {
    padding: "1.5rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "0.5rem",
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
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: "0.8125rem",
    color: "#4a5568",
    maxWidth: "280px",
    lineHeight: 1.5,
  },
  newBatchBtn: {
    marginTop: "0.25rem",
    padding: "0.5rem 1.25rem",
    background: "#1a1d28",
    border: "1px solid #1e2235",
    borderRadius: "9999px",
    color: "#8892a4",
    fontSize: "0.8125rem",
    fontFamily: "'Syne', sans-serif",
    fontWeight: 600,
    cursor: "pointer",
  },
};
