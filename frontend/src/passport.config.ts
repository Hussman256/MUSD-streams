import { createConfig, http } from "wagmi";
import { mezoTestnet } from "@mezo-org/orangekit";
import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import {
  xverseWalletMezoTestnet,
  unisatWalletMezoTestnet,
  okxWalletMezoTestnet,
} from "@mezo-org/passport";
import { metaMaskWallet, injectedWallet } from "@rainbow-me/rainbowkit/wallets";

const connectors = connectorsForWallets(
  [
    {
      groupName: "Bitcoin Wallets",
      wallets: [xverseWalletMezoTestnet, unisatWalletMezoTestnet, okxWalletMezoTestnet],
    },
    {
      groupName: "Browser Wallets",
      wallets: [injectedWallet, metaMaskWallet],
    },
  ],
  {
    appName: "MUSD Streams",
    projectId: "musd-streams-demo",
  }
);

export const wagmiConfig = createConfig({
  chains: [mezoTestnet],
  connectors,
  transports: {
    [mezoTestnet.id]: http("https://rpc.test.mezo.org"),
  },
});
