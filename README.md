# TailGuard AI — Autonomous Solana Long-Tail Pre-Trade Risk Firewall & MCP Server

[![Live API & Engine CI](https://github.com/Sealkeeper/tailguard-solana-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Sealkeeper/tailguard-solana-agent/actions/workflows/ci.yml)

> **Superteam × CoinGecko `Long Tail` Solana Hackathon — Trading & Financial Markets Track**
> **Live Interactive App**: **[https://sealkeeper.github.io/tailguard-solana-agent/](https://sealkeeper.github.io/tailguard-solana-agent/)**
> **Video Demo (51s Narrated Walkthrough)**: **[https://youtu.be/eTkxc0Ddzgk](https://youtu.be/eTkxc0Ddzgk)** ([Backup HD Web Player](https://sealkeeper.github.io/tailguard-solana-agent/demo.html))
> **Data Attribution**: On-chain Solana DEX pool telemetry & OHLCV data powered by **[CoinGecko API](https://www.coingecko.com/en/api)** & GeckoTerminal.

![TailGuard AI Live Solana Dashboard](docs/dashboard-preview.png)

---

## The Problem

Solana's long-tail DEX markets (Raydium, Orca, Meteora, PumpSwap) launch thousands of pools every week. Both human traders and autonomous trading agents lose capital because spot price charts conceal:
1. **Thin AMM exit depth** (catastrophic constant-product price impact on market buys),
2. **Wash-trading & sniper churn** (`24h Volume / Liquidity > 12x`),
3. **Active SPL Mint / Freeze Authorities** (dev wallet can dilute supply or freeze buyer accounts),
4. **Severe FDV/Liquidity overhangs** and parabolic micro-cap blowoffs.

**TailGuard AI** is a zero-dependency **Pre-Trade Risk Firewall** that fuses live **CoinGecko Onchain API** market microstructure with live **Solana Mainnet-Beta JSON-RPC** SPL security checks, delivered across three production interfaces:
1. **Live Web Risk Terminal** (`index.html`, zero build/CDN dependencies)
2. **Zero-Dependency MCP Server** (`mcp_server.mjs`, stdio JSON-RPC 2.0 exposing **5 tools** to Claude Desktop, Cursor, Codex, and Antigravity)
3. **Node.js ESM SDK & Terminal CLI** (`tailguard_engine.mjs`, `cli.mjs`)

---

## How CoinGecko API is Used

TailGuard AI uses the **CoinGecko Onchain API** (`https://pro-api.coingecko.com/api/v3/onchain` via `COINGECKO_API_KEY` / `x-cg-pro-api-key`) with automatic zero-config fallback to the public **GeckoTerminal v2 API** (`https://api.geckoterminal.com/api/v2`) so judges and traders can test immediately with or without a key.

| CoinGecko Onchain Endpoint | Role in TailGuard Risk Math |
| :--- | :--- |
| `GET /networks/solana/trending_pools` | Streams live trending Solana DEX pairs (price, reserve USD, 24h volume, FDV, 1h/24h returns, buy/sell swap counts, pool creation timestamp). |
| `GET /networks/solana/new_pools` | Powers the **Newly Launched Rug Radar**, flagging early-hour micro-cap pools before traders route orders. |
| `GET /networks/solana/pools/{pool_address}` | Fetches fresh single-pool reserve depth and buy/sell order flow during pre-trade swap simulation. |
| `GET /networks/solana/pools/{pool_address}/ohlcv/hour` | Renders the live **24h hourly OHLCV chart** and computes **24h realized log-return volatility** (`sqrt(var(ln(C_t/C_{t-1})) * N)`), triggering automatic 25%–50% position-size haircuts when volatility spikes. |
| `GET /search/pools?query={q}&network=solana` | Instant long-tail token lookup by ticker or Solana pool/mint address. |

All frontend views attribute data directly to **[CoinGecko API](https://www.coingecko.com/en/api)** per the official CoinGecko Attribution Guide.

---

## How Solana is Used

TailGuard integrates directly with **Solana Mainnet-Beta** across three live layers:
1. **Live SPL Token Security Audit via Solana Mainnet-Beta JSON-RPC** (`https://api.mainnet-beta.solana.com`, configurable via `SOLANA_RPC_URL`):
   - `getAccountInfo` (`encoding: "jsonParsed"`) inspects each pool's base SPL mint on-chain to verify whether **`mintAuthority`** or **`freezeAuthority`** is still active. If either authority is active, TailGuard escalates immediately and hard-blocks trade approval (`Approved Clip = $0`).
   - `getTokenSupply` + `getTokenLargestAccounts` computes live **Top-10 Solana holder concentration %** and links directly to Solscan.
2. **Solana Wallet Connection (`Phantom` / `Solflare`)**:
   - Traders can connect their browser Solana wallet (`window.solana.connect()`) to read live SOL balance via `getBalance`.
3. **Guardrailed Jupiter Swap Routing (`jup.ag/swap`)**:
   - The Pre-Trade Swap Firewall computes constant-product AMM price impact `tradeUsd / (reserveUsd/2 + tradeUsd)`, applies portfolio and OHLCV volatility caps, and outputs `APPROVE`, `CLAMP_SIZE`, or `BLOCK`.
   - When approved or clamped, TailGuard unlocks a pre-filled **Jupiter Swap link** (`https://jup.ag/swap/USDC-{baseMint}`). When `HIGH_RISK`, `RUG_ALERT`, or an active SPL Mint/Freeze authority is detected, **Jupiter routing is hard-locked**.

---

## Product Screenshots

### 1. Live Trending Solana Scan, 24h CoinGecko OHLCV & Solana Mainnet RPC Audit
![TailGuard Trending Scan and Live OHLCV](docs/dashboard-preview.png)

### 2. Pre-Trade Swap Firewall Blocking a High-Risk Wash-Trading Pool (`$0` & Jupiter Locked)
![TailGuard Hard Block Firewall](docs/rug-block-firewall.png)

### 3. Newly Launched Solana Pools Rug Radar (`CoinGecko /new_pools`)
![TailGuard New Pools Rug Radar](docs/new-pools-radar.png)

---

## Architecture

```mermaid
flowchart LR
    CG["CoinGecko Onchain API<br/>(Pro Analyst / GeckoTerminal v2)"]
    SOL["Solana Mainnet-Beta JSON-RPC<br/>(SPL Mint/Freeze + Top-10 Holders)"]
    ENG["TailGuard 7-Factor Risk Engine<br/>tailguard_engine.mjs"]
    UI["Live Web Risk Terminal<br/>index.html + Phantom + Jupiter Lock"]
    MCP["Zero-Dep 5-Tool MCP Server<br/>mcp_server.mjs (JSON-RPC 2.0)"]
    CLI["Terminal CLI & Test Suite<br/>cli.mjs / test.mjs"]

    CG -->|"trending / new / pool / ohlcv / search"| ENG
    SOL -->|"getAccountInfo / Supply / LargestAccounts"| ENG
    ENG --> UI
    ENG --> MCP
    ENG --> CLI
```

---

## Local Setup & Quick Start (Zero Dependencies, Node.js 18+)

```bash
# 1. Clone the repository
git clone https://github.com/Sealkeeper/tailguard-solana-agent.git
cd tailguard-solana-agent

# 2. Configure optional environment variables (never commit real API keys!)
cp .env.example .env

# 3. Run automated unit + live CoinGecko API + Solana RPC + 5-tool MCP tests
npm test

# 4. Run live Solana trending / new-launch scans from CLI
node cli.mjs scan trending
node cli.mjs scan new

# 5. Audit a token or run the pre-trade swap guardrail from CLI
node cli.mjs audit BONK
node cli.mjs guard <SOLANA_POOL_ADDRESS> 2500 25000
```

> **Note**: To use your CoinGecko Analyst API key in Node.js, export `COINGECKO_API_KEY="CG-..."` (or paste it into the web UI toolbar input — stored in memory only, never persisted or committed).

---

## Plug into Claude Desktop / Cursor / Codex via MCP (5 Tools)

```json
{
  "mcpServers": {
    "tailguard-solana": {
      "command": "node",
      "args": ["/absolute/path/to/tailguard-solana-agent/mcp_server.mjs"],
      "env": {
        "COINGECKO_API_KEY": "OPTIONAL_COINGECKO_ANALYST_KEY",
        "SOLANA_RPC_URL": "https://api.mainnet-beta.solana.com"
      }
    }
  }
}
```

### Exposed MCP Tools
1. `scan_solana_longtail` — Scan `trending` or `new` Solana pools with `minLiquidityUsd` & `maxRiskScore` guardrails.
2. `audit_solana_token` — Search & audit any Solana symbol or pool address with full 7-factor breakdown.
3. `get_pool_ohlcv` — Fetch hourly/5m/daily OHLCV candles + realized volatility %.
4. `simulate_agent_swap_guardrail` — Combined CoinGecko OHLCV + AMM slippage + live Solana SPL mint pre-trade firewall (`APPROVE` / `CLAMP_SIZE` / `BLOCK`).
5. `verify_solana_mint_security` — Direct Solana Mainnet-Beta JSON-RPC check of `mintAuthority`, `freezeAuthority`, and Top-10 holder concentration.

---

## Hackathon Build Scope
Built from scratch in December 2026 specifically for the **Superteam × CoinGecko Long Tail Solana Hackathon**.

## License
MIT
