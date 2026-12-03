#!/usr/bin/env node
/**
 * TailGuard MCP Server (Model Context Protocol over stdio JSON-RPC 2.0)
 * Zero-dependency MCP server giving Claude Desktop / Cursor / Codex / Antigravity
 * autonomous Solana long-tail token rug-risk & pre-trade firewall via CoinGecko Onchain API.
 */
import readline from "node:readline";
import {
  runAutonomousScan,
  fetchPoolOhlcv,
  fetchSolanaMintSecurity,
  searchSolanaPools,
  analyzePool,
  simulateAgentSwapGuardrail,
} from "./tailguard_engine.mjs";

const SERVER_INFO = {
  name: "tailguard-solana-mcp",
  version: "1.2.0",
};

const TOOLS = [
  {
    name: "scan_solana_longtail",
    description:
      "Autonomously scan trending or newly launched Solana long-tail DEX pools via CoinGecko Onchain API, computing a 7-factor rug-risk score (5-100), alpha score (5-99), wash-trading heuristics, and agent execution guardrails.",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["trending", "new"],
          default: "trending",
          description: "Scan trending Solana pools or newly created long-tail pools.",
        },
        minLiquidityUsd: {
          type: "number",
          default: 10000,
          description: "Minimum USD liquidity filter.",
        },
        maxRiskScore: {
          type: "number",
          default: 70,
          description: "Maximum tolerable rug-risk score (5-100).",
        },
      },
    },
  },
  {
    name: "audit_solana_token",
    description:
      "Search a Solana long-tail token by symbol, name, or pool address via CoinGecko Onchain API and return its 7-factor risk breakdown, flags, and autonomous agent action plan.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Token ticker (e.g. BONK, JUP, POPCAT) or Solana pool address.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_pool_ohlcv",
    description:
      "Fetch hourly/5m/daily OHLCV candles and realized volatility for a Solana DEX pool via CoinGecko Onchain API.",
    inputSchema: {
      type: "object",
      properties: {
        poolAddress: { type: "string", description: "Solana pool contract address." },
        timeframe: { type: "string", enum: ["minute", "hour", "day"], default: "hour" },
        limit: { type: "number", default: 24 },
      },
      required: ["poolAddress"],
    },
  },
  {
    name: "simulate_agent_swap_guardrail",
    description:
      "Pre-trade execution firewall for autonomous Solana trading agents. Evaluates a proposed trade USD clip against live CoinGecko pool depth, constant-product AMM price impact, 24h OHLCV realized volatility, and 7-factor rug risk to output APPROVE, CLAMP_SIZE, or BLOCK.",
    inputSchema: {
      type: "object",
      properties: {
        poolAddress: { type: "string", description: "Target Solana DEX pool address." },
        proposedTradeUsd: { type: "number", default: 1000, description: "Proposed swap size in USD." },
        portfolioUsd: { type: "number", default: 20000, description: "Total agent portfolio equity in USD." },
        maxAllowedSlippagePct: { type: "number", default: 1.5, description: "Max tolerable AMM price impact percentage." },
      },
      required: ["poolAddress"],
    },
  },
  {
    name: "verify_solana_mint_security",
    description:
      "Query Solana Mainnet-Beta JSON-RPC (getAccountInfo, getTokenSupply, getTokenLargestAccounts) to verify SPL mintAuthority, freezeAuthority, and Top-10 holder concentration in real time.",
    inputSchema: {
      type: "object",
      properties: {
        mintAddress: { type: "string", description: "Solana SPL token mint address." },
      },
      required: ["mintAddress"],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

async function handleRequest(req) {
  const { id, method, params } = req;
  try {
    if (method === "initialize") {
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
    }
    if (method === "notifications/initialized") {
      return;
    }
    if (method === "tools/list") {
      return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    }
    if (method === "tools/call") {
      const { name, arguments: args = {} } = params || {};
      let payload;
      if (name === "scan_solana_longtail") {
        payload = await runAutonomousScan({
          mode: args.mode || "trending",
          minLiquidityUsd: Number(args.minLiquidityUsd ?? 10000),
          maxRiskScore: Number(args.maxRiskScore ?? 70),
        });
      } else if (name === "audit_solana_token") {
        const matches = await searchSolanaPools(String(args.query || ""));
        const audited = (matches || []).slice(0, 5).map(analyzePool);
        payload = { query: args.query, count: audited.length, results: audited };
      } else if (name === "get_pool_ohlcv") {
        payload = await fetchPoolOhlcv(
          String(args.poolAddress || ""),
          args.timeframe || "hour",
          Number(args.limit ?? 24)
        );
      } else if (name === "simulate_agent_swap_guardrail") {
        payload = await simulateAgentSwapGuardrail({
          poolAddress: String(args.poolAddress || ""),
          proposedTradeUsd: Number(args.proposedTradeUsd ?? 1000),
          portfolioUsd: Number(args.portfolioUsd ?? 20000),
          maxAllowedSlippagePct: Number(args.maxAllowedSlippagePct ?? 1.5),
        });
      } else if (name === "verify_solana_mint_security") {
        payload = await fetchSolanaMintSecurity(String(args.mintAddress || ""));
      } else {
        throw new Error(`Unknown tool: ${name}`);
      }
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        },
      });
    }
    if (id !== undefined) {
      send({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: err?.message || String(err) },
      });
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
});
