# MUSD Streams Subgraph

## Deploy to Goldsky

1. Install Goldsky CLI:
   ```bash
   curl https://goldsky.com/install | sh
   ```

2. Login:
   ```bash
   goldsky login
   ```

3. Deploy subgraph:
   ```bash
   goldsky subgraph deploy musd-streams/1.0.0 --path .
   ```

4. Query endpoint will be:
   ```
   https://api.goldsky.com/api/public/<project-id>/subgraphs/musd-streams/1.0.0/gn
   ```

## Network
- Chain: Mezo Testnet (Chain ID 31611)
- StreamRouter: `0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e`

## Entities
- `Stream` — one per createStream() call
- `PullEvent` — one per successful pull()
- `CancelEvent` — one per cancelStream() or auto-cancel
