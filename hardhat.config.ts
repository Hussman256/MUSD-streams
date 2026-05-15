import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";
dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "london",
    },
  },
  networks: {
    hardhat: {
      forking: {
        url: process.env.MEZO_TESTNET_RPC || "https://rpc.test.mezo.org",
        blockNumber: 13020000,
        enabled: process.env.FORK === "true",
      },
    },
    mezotestnet: {
      url: process.env.MEZO_TESTNET_RPC || "https://rpc.test.mezo.org",
      chainId: 31611,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
  etherscan: {
    apiKey: {
      mezotestnet: process.env.MEZO_EXPLORER_API_KEY || "no-api-key-required",
    },
    customChains: [
      {
        network: "mezotestnet",
        chainId: 31611,
        urls: {
          apiURL: "https://explorer.test.mezo.org/api",
          browserURL: "https://explorer.test.mezo.org",
        },
      },
    ],
  },
  sourcify: {
    enabled: false,
  },
};

export default config;
