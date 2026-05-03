// Contract addresses for MUSD Streams — update TBD values from Mezo Discord #dev-support
//
// Research notes (2026-05-01):
// - BorrowerOperations, TroveManager, and other MUSD CDP contracts confirmed from:
//   https://mezo.org/docs/developers/musd/musd-redemptions
// - MUSD_SAVINGS_VAULT (mainnet) confirmed from CLAUDE.md / Mezo docs.
//   NOTE: The vault contract IS the sMUSD token. When you deposit MUSD you receive
//   sMUSD shares — the vault address doubles as the sMUSD ERC-4626 token address.
//   There is no separate sMUSD token address distinct from the vault.
// - MUSD_SAVINGS_VAULT testnet address: not published in official docs as of 2026-05-01.
//   The vault address 0xb4D498029af77680cD1eF828b967f010d06C51CC responds on testnet
//   explorer but is the mainnet address — verify the real testnet deployment via Discord.
// - veMEZO and veBTC: lock-escrow NFT positions on Mezo chain; contract addresses not
//   yet published in public documentation. Resolve from Mezo Discord #dev-support or
//   mezo.org/docs/users/resources/contracts-reference/ once updated.
// - PoolFactory (mainnet): 0x83FE469C636C4081b87bA5b3Ae9991c6Ed104248
// - MUSD/BTC Pool (mainnet): 0x52e604c44417233b6CcEDDDc0d640A405Caacefb
// - MEZO token on Ethereum: 0x8e4cbBcc33dB6c0a18561fDE1F6bA35906d4848b

export const ADDRESSES = {
  testnet: {
    chainId: 31611,
    MUSD: "0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503",
    // sMUSD vault on testnet — not published in docs; the vault IS the sMUSD token (ERC-4626)
    // Verify from Mezo Discord #dev-support before deploying VaultAdapter
    MUSD_SAVINGS_VAULT: "TBD",
    SMUSD_TOKEN: "TBD", // Same address as MUSD_SAVINGS_VAULT (vault IS the token)
    VEMEZO: "TBD",      // veMEZO escrow NFT contract — verify from Discord / docs
    VEBTC: "TBD",       // veBTC escrow NFT contract — verify from Discord / docs
    BORROWER_OPERATIONS: "0xCdF7028ceAB81fA0C6971208e83fa7872994beE5",
    TROVE_MANAGER: "0xE47c80e8c23f6B4A1aE41c34837a0599D5D16bb0",
    HINT_HELPERS: "0x4e4cBA3779d56386ED43631b4dCD6d8EacEcBCF6",
    SORTED_TROVES: "0x722E4D24FD6Ff8b0AC679450F3D91294607268fA",
    PRICE_FEED: "0x86bCF0841622a5dAC14A313a15f96A95421b9366",
  },
  mainnet: {
    chainId: 31612,
    MUSD: "0xdD468A1DDc392dcdbEf6db6e34E89AA338F9F186",
    // The vault IS the sMUSD token — depositing MUSD returns sMUSD shares from this contract
    MUSD_SAVINGS_VAULT: "0xb4D498029af77680cD1eF828b967f010d06C51CC",
    SMUSD_TOKEN: "0xb4D498029af77680cD1eF828b967f010d06C51CC", // same as vault (ERC-4626)
    MEZO_TOKEN: "0x7B7c000000000000000000000000000000000001",
    VEMEZO: "TBD",      // veMEZO escrow NFT contract — verify from Mezo Discord #dev-support
    VEBTC: "TBD",       // veBTC escrow NFT contract — verify from Mezo Discord #dev-support
    BORROWER_OPERATIONS: "0x44b1bac67dDA612a41a58AAf779143B181dEe031",
    TROVE_MANAGER: "0x94AfB503dBca74aC3E4929BACEeDfCe19B93c193",
    HINT_HELPERS: "0xD267b3bE2514375A075fd03C3D9CBa6b95317DC3",
    SORTED_TROVES: "0x8C5DB4C62BF29c1C4564390d10c20a47E0b2749f",
    PRICE_FEED: "0xc5aC5A8892230E0A3e1c473881A2de7353fFcA88",
    POOL_FACTORY: "0x83FE469C636C4081b87bA5b3Ae9991c6Ed104248",
    MUSD_BTC_POOL: "0x52e604c44417233b6CcEDDDc0d640A405Caacefb",
  },
} as const;

// Vault interface note:
// The IMUSDSavingsRate interface in mezo-org/musd only exposes receiveProtocolYield(uint256).
// The vault's deposit/redeem interface must be verified via the Mezo explorer ABI tab:
//   https://explorer.mezo.org/address/0xb4D498029af77680cD1eF828b967f010d06C51CC
// Most likely ERC-4626. Use IERC4626 from OpenZeppelin if confirmed.
