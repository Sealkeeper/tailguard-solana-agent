#!/usr/bin/env node
/**
 * TailGuard CLI — Quick autonomous scan & pre-trade firewall from terminal.
 * Usage:
 *   node cli.mjs scan [trending|new]
 *   node cli.mjs audit <token_or_address>
 *   node cli.mjs guard <poolAddress> [tradeUsd] [portfolioUsd]
 */
import {
  runAutonomousScan,
  searchSolanaPools,
  analyzePool,
  simulateAgentSwapGuardrail,
} from "./tailguard_engine.mjs";

const [, , cmd = "scan", arg1, arg2, arg3] = process.argv;

async function main() {
  if (cmd === "scan") {
    const mode = arg1 === "new" ? "new" : "trending";
    const res = await runAutonomousScan({
      mode,
      minLiquidityUsd: mode === "new" ? 0 : 10_000,
      maxRiskScore: 100,
    });
    console.log(`\n=== TailGuard AI Solana Scan (${res.mode.toUpperCase()} | ${res.dataSource}) ===`);
    console.log(
      `Fetched: ${res.summary.fetched} | SAFE_ALPHA: ${res.summary.safeAlpha} | WATCHLIST: ${res.summary.watchlist} | HIGH_RISK: ${res.summary.highRisk} | RUG_ALERT: ${res.summary.rugAlert}\n`
    );
    for (const p of res.pools.slice(0, 10)) {
      console.log(
        `#${String(p.rank).padStart(2, "0")} ${p.name.padEnd(20)} | Risk ${String(p.riskScore).padStart(2)} | Alpha ${String(p.alphaScore).padStart(2)} | Liq $${Math.round(p.liquidityUsd).toLocaleString().padStart(10)} | ${p.verdict}`
      );
    }
    return;
  }

  if (cmd === "audit") {
    if (!arg1) {
      console.error("Usage: node cli.mjs audit <symbol_or_pool>");
      process.exit(1);
    }
    const pools = await searchSolanaPools(arg1);
    const audited = pools.slice(0, 3).map(analyzePool);
    console.log(JSON.stringify({ query: arg1, results: audited }, null, 2));
    return;
  }

  if (cmd === "guard") {
    if (!arg1) {
      console.error("Usage: node cli.mjs guard <poolAddress> [tradeUsd] [portfolioUsd]");
      process.exit(1);
    }
    const res = await simulateAgentSwapGuardrail({
      poolAddress: arg1,
      proposedTradeUsd: Number(arg2 || 2000),
      portfolioUsd: Number(arg3 || 25000),
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  console.error(`Unknown command: ${cmd}. Use scan | audit | guard`);
  process.exit(1);
}

main().catch((err) => {
  console.error("TailGuard CLI Error:", err.message);
  process.exit(1);
});
