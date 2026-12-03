/**
 * Automated verification suite for TailGuard AI (unit + live CoinGecko API + MCP stdio smoke test).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  analyzePool,
  runAutonomousScan,
  fetchPoolOhlcv,
  simulateAgentSwapGuardrail,
  FALLBACK_POOLS,
} from "./tailguard_engine.mjs";

async function runTests() {
  console.log("1) Unit test: 7-factor continuous risk differentiation on fallback dataset...");
  const auditedFallback = FALLBACK_POOLS.map(analyzePool);
  const scores = new Set(auditedFallback.map((p) => p.riskScore));
  assert.ok(scores.size >= 5, `Expected differentiated risk scores, got: ${[...scores]}`);

  const safeJup = auditedFallback.find((p) => p.name.includes("JUP"));
  const rugCat = auditedFallback.find((p) => p.name.includes("RUGCAT"));
  assert.equal(safeJup.verdict, "SAFE_ALPHA", `Expected JUP SAFE_ALPHA, got ${safeJup.verdict}`);
  assert.equal(rugCat.verdict, "RUG_ALERT", `Expected RUGCAT RUG_ALERT, got ${rugCat.verdict}`);
  assert.ok(safeJup.riskScore < 25, `Expected low JUP risk, got ${safeJup.riskScore}`);
  assert.ok(rugCat.riskScore >= 75, `Expected high RUGCAT risk, got ${rugCat.riskScore}`);
  console.log(`   PASS (JUP risk=${safeJup.riskScore}/${safeJup.verdict}, RUGCAT risk=${rugCat.riskScore}/${rugCat.verdict}, unique scores=${scores.size})`);

  console.log("2) Live CoinGecko Onchain API test: runAutonomousScan(trending)...");
  const scan = await runAutonomousScan({ mode: "trending", minLiquidityUsd: 10000, maxRiskScore: 100 });
  console.log(`   dataSource=${scan.dataSource}, fetched=${scan.summary.fetched}, eligible=${scan.summary.eligible}, safeAlpha=${scan.summary.safeAlpha}, rugAlert=${scan.summary.rugAlert}`);
  assert.ok(scan.summary.fetched >= 5, "Expected >= 5 pools fetched");
  assert.ok(scan.pools.length >= 1, "Expected >= 1 eligible pool");

  const topPool = scan.pools[0];
  console.log(`   Top pool: ${topPool.name} (${topPool.address}) | Risk=${topPool.riskScore} | Alpha=${topPool.alphaScore} | ${topPool.verdict}`);

  console.log("3) Live OHLCV + Pre-Trade Swap Guardrail test...");
  if (scan.dataSource.startsWith("live")) {
    const ohlcv = await fetchPoolOhlcv(topPool.address, "hour", 12);
    console.log(`   OHLCV candles=${ohlcv.candleCount}, realizedVol=${ohlcv.realizedVolatilityPct}%`);
    assert.ok(ohlcv.candleCount >= 1, "Expected live OHLCV candles");
  }
  const guard = await simulateAgentSwapGuardrail({
    poolAddress: topPool.address,
    proposedTradeUsd: 2500,
    portfolioUsd: 25000,
  });
  console.log(`   Guardrail decision=${guard.decision}, approved=$${guard.approvedTradeUsd}, impact=${guard.estimatedPriceImpactPct}%, vol24h=${guard.realizedVolatility24hPct}%`);
  assert.ok(["APPROVE", "CLAMP_SIZE", "BLOCK"].includes(guard.decision));

  console.log("4) MCP Server JSON-RPC 2.0 stdio handshake & tool list test...");
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["mcp_server.mjs"], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    const responses = [];
    let buf = "";
    child.stdout.on("data", (chunk) => {
      buf += chunk.toString();
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        if (line.trim()) responses.push(JSON.parse(line));
      }
      if (responses.length >= 2) {
        child.kill();
        try {
          assert.equal(responses[0].result.serverInfo.name, "tailguard-solana-mcp");
          assert.equal(responses[1].result.tools.length, 5);
          console.log(`   PASS (MCP tools=${responses[1].result.tools.map((t) => t.name).join(", ")})`);
          resolve();
        } catch (err) {
          reject(err);
        }
      }
    });
    child.on("error", reject);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
  });

  console.log("\nALL TAILGUARD TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
