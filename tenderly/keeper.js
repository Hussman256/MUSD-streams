// Tenderly Web3 Action — Auto-pull keeper
// Deploy at: https://dashboard.tenderly.co → Web3 Actions → New Action
// Trigger: Periodic (every 1 hour)
// Network: Mezo Testnet (Chain ID 31611)

const { ethers } = require("ethers");

const STREAM_ROUTER = "0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e";
const RPC = "https://rpc.test.mezo.org";

const ABI = [
  "function nextStreamId() view returns (uint256)",
  "function getStream(uint256) view returns (tuple(address sender, address recipient, uint256 amountPerPeriod, uint256 periodSeconds, uint256 startTime, uint256 endTime, uint256 lastPulledAt, uint256 gracePeriodSeconds, uint256 smusdShares, uint256 missedPulls, bool active, bool paused))",
  "function pull(uint256 streamId)",
];

const actionFn = async (context, event) => {
  const provider = new ethers.JsonRpcProvider(RPC);
  const privateKey = await context.secrets.get("KEEPER_PRIVATE_KEY");
  const wallet = new ethers.Wallet(privateKey, provider);
  const router = new ethers.Contract(STREAM_ROUTER, ABI, wallet);

  const nextId = await router.nextStreamId();
  const now = Math.floor(Date.now() / 1000);
  let pulled = 0;

  for (let id = 0n; id < nextId; id++) {
    const stream = await router.getStream(id);
    if (!stream.active || stream.paused) continue;

    const nextPull = Number(stream.lastPulledAt) + Number(stream.periodSeconds);
    if (now < nextPull) continue;

    try {
      const tx = await router.pull(id);
      await tx.wait();
      console.log(`Pulled stream ${id}: tx ${tx.hash}`);
      pulled++;
    } catch (err) {
      console.error(`Failed to pull stream ${id}:`, err.message);
    }
  }

  console.log(`Keeper run complete. Pulled ${pulled} streams.`);
};

module.exports = { actionFn };
