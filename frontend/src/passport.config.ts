import {
  getConfig,
  getDefaultWallets,
} from "@mezo-org/passport";

// Use testnet wallets for development. Switch to getDefaultWallets("mainnet") for production.
const wallets = getDefaultWallets("testnet");

export const wagmiConfig = getConfig({
  appName: "MUSD Streams",
  // WalletConnect project ID — replace with a real project ID from https://cloud.walletconnect.com
  walletConnectProjectId: "00000000000000000000000000000000",
  mezoNetwork: "testnet",
  wallets,
});
