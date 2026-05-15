export const BATCH_PAYROLL_ABI = [
  {
    name: "disburseBatch",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "recipients", type: "address[]" },
      { name: "amounts", type: "uint256[]" },
    ],
    outputs: [],
  },
  {
    name: "createStreamBatch",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple[]",
        components: [
          { name: "recipient", type: "address" },
          { name: "amountPerPeriod", type: "uint256" },
          { name: "periodSeconds", type: "uint256" },
          { name: "totalDeposit", type: "uint256" },
          { name: "gracePeriodSeconds", type: "uint256" },
        ],
      },
    ],
    outputs: [],
  },
  {
    name: "MAX_BATCH",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "PaymentFailed",
    type: "event",
    inputs: [
      { name: "recipient", type: "address", indexed: true },
      { name: "reason", type: "bytes", indexed: false },
    ],
  },
  {
    name: "BatchDisbursed",
    type: "event",
    inputs: [
      { name: "successCount", type: "uint256", indexed: false },
      { name: "failCount", type: "uint256", indexed: false },
    ],
  },
  {
    name: "BatchStreamsCreated",
    type: "event",
    inputs: [
      { name: "successCount", type: "uint256", indexed: false },
      { name: "failCount", type: "uint256", indexed: false },
    ],
  },
] as const;
