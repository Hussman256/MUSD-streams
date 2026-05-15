// Tenderly Web3 Action — Auto-pull keeper for MUSD Streams
// Deploy: `npx tenderly actions deploy` from the repo root (after filling tenderly.yaml)
// Trigger: Periodic, every 1 hour
// Secret required: KEEPER_PRIVATE_KEY (set in Tenderly dashboard → Secrets)

const { ethers } = require("ethers");

const STREAM_ROUTER = "0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e";
const RPC           = "https://rpc.test.mezo.org";
const MAX_BATCH     = 50; // cap iterations to avoid gas-limit issues

const ABI = [
  "function nextStreamId() view returns (uint256)",
  "function getStream(uint256) view returns (tuple(address sender, address recipient, uint256 amountPerPeriod, uint256 periodSeconds, uint256 startTime, uint256 endTime, uint256 lastPulledAt, uint256 gracePeriodSeconds, uint256 smusdShares, uint256 missedPulls, bool active, bool paused))",
  "function pull(uint256 streamId)",
];

const actionFn = async (context, _event) => {
  const provider  = new ethers.JsonRpcProvider(RPC);
  const privateKey = await context.secrets.get("KEEPER_PRIVATE_KEY");
  const wallet    = new ethers.Wallet(privateKey, provider);
  const router    = new ethers.Contract(STREAM_ROUTER, ABI, wallet);

  const nextId = await router.nextStreamId();
  if (nextId === 0n) {
    console.log("No streams yet.");
    return;
  }

  const now     = BigInt(Math.floor(Date.now() / 1000));
  const limit   = nextId > BigInt(MAX_BATCH) ? BigInt(MAX_BATCH) : nextId;
  const start   = nextId > limit ? nextId - limit : 0n; // walk most-recent MAX_BATCH
  let pulled    = 0;
  let skipped   = 0;
  let errors    = 0;

  for (let id = start; id < nextId; id++) {
    let stream;
    try {
      stream = await router.getStream(id);
    } catch {
      continue;
    }

    if (!stream.active || stream.paused) { skipped++; continue; }

    const due = stream.lastPulledAt + stream.periodSeconds;
    if (now < due) { skipped++; continue; }

    try {
      const tx = await router.pull(id);
      const receipt = await tx.wait();
      console.log(`[OK] stream ${id} → tx ${receipt.hash} (block ${receipt.blockNumber})`);
      pulled++;
    } catch (err) {
      console.error(`[ERR] stream ${id}: ${err.message?.slice(0, 120)}`);
      errors++;
    }
  }

  console.log(`Keeper done. pulled=${pulled} skipped=${skipped} errors=${errors} (scanned ${nextId - start} streams)`);
};

module.exports = { actionFn };
