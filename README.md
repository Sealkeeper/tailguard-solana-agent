# TailGuard AI — Autonomous Solana Long-Tail Pre-Trade Risk Firewall & MCP Server

> **Built for the Superteam × CoinGecko `Long Tail` Solana Hackathon (AI Agents & Analytics Tracks)**
> Live Interactive Dashboard: **[https://sealkeeper.github.io/tailguard-solana-agent/](https://sealkeeper.github.io/tailguard-solana-agent/)**

![TailGuard AI Live Solana Dashboard](docs/dashboard-preview.png)

---

## Why TailGuard AI Exists

Solana's long-tail DEX ecosystem (Raydium, Orca, Meteora, PumpSwap) launches thousands of tokens daily. Autonomous AI trading agents (Solana Agent Kit, ElizaOS, Claude Code, Codex) fail catastrophically on long-tail pools because raw price feeds hide:
1. **Ultra-thin exit liquidity** (high constant-product AMM price impact),
2. **Wash-trading & sniper churn** (extreme `24h Vol / Liquidity > 12x`),
3. **One-sided distribution or honeypot flows** (buy/sell transaction skew),
4. **Severe FDV/Liquidity overhangs** and early-hour rug windows.

**TailGuard AI** turns live **CoinGecko Onchain API** telemetry into an autonomous **7-Factor Risk Firewall + Alpha Discovery Layer** delivered in three zero-dependency forms:
- **Interactive Command Center UI** (`index.html`, zero external CDN/build dependencies) with live 24h OHLCV sparklines, Risk-vs-Alpha Quadrant Radar, and an interactive Pre-Trade Swap Guardrail Simulator.
- **Model Context Protocol (MCP) Server** (`mcp_server.mjs`, stdio JSON-RPC 2.0) exposing **4 live tools** to Claude Desktop, Cursor, Codex, and Antigravity.
- **Node.js ESM SDK & CLI** (`tailguard_engine.mjs`, `cli.mjs`) with zero npm runtime dependencies.

---

## Architecture

```mermaid
flowchart LR
    CG["CoinGecko Onchain API<br/>(Pro Analyst / GeckoTerminal v2)"]
    ENG["TailGuard 7-Factor Engine<br/>tailguard_engine.mjs"]
    UI["Live Web Command Center<br/>index.html (OHLCV + Radar + Firewall)"]
    MCP["Zero-Dep MCP Server<br/>mcp_server.mjs (JSON-RPC 2.0)"]
    CLI["Terminal CLI<br/>cli.mjs"]
    AGENTS["Solana AI Agents<br/>(Claude / Cursor / ElizaOS / Agent Kit)"]

    CG -->|"trending_pools, new_pools,<br/>search/pools, pools/{addr}, ohlcv/hour"| ENG
    ENG --> UI
    ENG --> MCP
    ENG --> CLI
    MCP -->|"scan / audit / ohlcv / simulate_swap_guardrail"| AGENTS
```

---

## CoinGecko Onchain API Endpoints Utilized

TailGuard natively supports **CoinGecko Pro / Analyst API** (`https://pro-api.coingecko.com/api/v3/onchain` via `COINGECKO_API_KEY` / `x-cg-pro-api-key`) and seamlessly falls back to the public **GeckoTerminal v2 API** (`https://api.geckoterminal.com/api/v2`) for zero-config evaluation:

| Endpoint | Purpose in TailGuard |
| :--- | :--- |
| `GET /networks/solana/trending_pools` | Autonomous long-tail momentum & liquidity scan |
| `GET /networks/solana/new_pools` | High-risk early-launch rug radar |
| `GET /networks/solana/pools/{pool_address}` | Live single-pool state lookup for pre-trade firewall |
| `GET /networks/solana/pools/{pool_address}/ohlcv/hour` | 24h hourly candlestick sparkline + realized log-return volatility |
| `GET /search/pools?query={q}&network=solana` | Instant symbol / mint / pool address audit |

---

## 7-Factor Continuous Risk & Pre-Trade Firewall Model

Every Solana pool receives a continuous **Risk Score (5–100)**, **Alpha Score (5–99)**, and **Verdict (`SAFE_ALPHA` / `WATCHLIST` / `HIGH_RISK` / `RUG_ALERT`)** computed across 6 weighted risk factors plus realized OHLCV volatility:

1. **Liquidity Depth (0–32 pts)** — logarithmic decay from `$2k` (32 pts) to `$2.5M+` (0 pts)
2. **Pool Maturity (0–20 pts)** — logarithmic decay from `0.5h` launch window (20 pts) to `180d+` (0 pts)
3. **Turnover / Wash-Trade Anomaly (0–18 pts)** — penalizes `Vol/Liq > 12x` sniper churn or dead pools `< 0.08x`
4. **Order-Flow Imbalance (0–14 pts)** — detects heavy sell distribution (`buyRatio < 44%`) or launch honeypot buying (`> 85%`)
5. **FDV / Liquidity Overhang (0–12 pts)** — flags extreme supply dilution ratios
6. **Drawdown & Blowoff Shock (0–14 pts)** — catches sharp 1h LP drains (`< -15%`) and micro-cap parabolic spikes
7. **Pre-Trade Swap Firewall (`simulate_agent_swap_guardrail`)** — computes constant-product AMM price impact `trade / (reserve/2 + trade)`, applies a 24h OHLCV realized-volatility haircut, and enforces hard `APPROVE` / `CLAMP_SIZE` / `BLOCK` clip limits.

---

## Quick Start (Zero Dependencies, Node 18+)

```bash
# 1. Clone the repo
git clone https://github.com/Sealkeeper/tailguard-solana-agent.git
cd tailguard-solana-agent

# 2. Run automated unit + live CoinGecko API + MCP handshake tests
npm test

# 3. Run autonomous trending or new-launch Solana scan from CLI
node cli.mjs scan trending
node cli.mjs scan new

# 4. Audit any Solana token or simulate an AI agent swap guardrail
node cli.mjs audit BONK
node cli.mjs guard <SOLANA_POOL_ADDRESS> 2500 25000
```

Set `COINGECKO_API_KEY` to unlock higher rate limits on CoinGecko Pro/Analyst API:

```bash
export COINGECKO_API_KEY="CG-xxxxxxxxxxxxxxxx"
npm run scan
```

---

## Plug into Claude Desktop / Cursor / Codex via MCP

Add this block to your MCP client config:

```json
{
  "mcpServers": {
    "tailguard-solana": {
      "command": "node",
      "args": ["/absolute/path/to/tailguard-solana-agent/mcp_server.mjs"],
      "env": {
        "COINGECKO_API_KEY": "OPTIONAL_COINGECKO_ANALYST_KEY"
      }
    }
  }
}
```

### Exposed MCP Tools
1. `scan_solana_longtail` — Scan `trending` or `new` Solana pools with `minLiquidityUsd` & `maxRiskScore` guardrails.
2. `audit_solana_token` — Search & audit any Solana symbol or pool address with full 7-factor breakdown.
3. `get_pool_ohlcv` — Fetch hourly/5m/daily OHLCV candles + realized volatility %.
4. `simulate_agent_swap_guardrail` — Pre-trade firewall returning `APPROVE` / `CLAMP_SIZE` / `BLOCK`, `approvedTradeUsd`, and `estimatedPriceImpactPct`.

---

## License

MIT — built for the Solana & CoinGecko developer ecosystem.
