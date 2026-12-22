// scripts/loadTest.js
// Script pengujian beban HTTP sederhana (Node.js native fetch) untuk Week 15.
// Contoh: node scripts/loadTest.js --url=http://localhost:3000 --requests=200 --concurrency=20
const { performance } = require('perf_hooks');
const { percentile } = require('../utils/metrics');

function parseArgs(argv) {
  const opts = {
    url: process.env.LOAD_TEST_URL || 'http://localhost:3000',
    requests: Number(process.env.LOAD_TEST_REQUESTS || 200),
    concurrency: Number(process.env.LOAD_TEST_CONCURRENCY || 20),
    timeoutMs: Number(process.env.LOAD_TEST_TIMEOUT_MS || 10000),
    endpoints: ['/health', '/', '/api/produk'],
  };

  for (const arg of argv) {
    if (arg.startsWith('--url=')) opts.url = arg.slice(6).replace(/\/+$/, '');
    else if (arg.startsWith('--requests=')) opts.requests = Math.max(1, Number(arg.slice(11)) || 200);
    else if (arg.startsWith('--concurrency=')) opts.concurrency = Math.max(1, Number(arg.slice(14)) || 20);
    else if (arg.startsWith('--timeout=')) opts.timeoutMs = Math.max(500, Number(arg.slice(10)) || 10000);
  }
  return opts;
}

/**
 * Menguji satu endpoint dengan jumlah request dan concurrency tertentu.
 * @param {string} baseUrl - Base URL server target.
 * @param {string} endpoint - Path endpoint yang diuji.
 * @param {{ requests: number, concurrency: number, timeoutMs: number }} opts - Opsi beban.
 * @returns {Promise<object>} Ringkasan latensi, RPS, dan distribusi HTTP status.
 */
async function runEndpoint(baseUrl, endpoint, opts) {
  const durations = [];
  const statuses = {};
  let nextIndex = 0;
  let timeouts = 0;
  let errors = 0;

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const i = nextIndex++;
      if (i >= opts.requests) break;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${endpoint}`, { signal: controller.signal });
        await res.arrayBuffer(); // pastikan seluruh body selesai diterima
        const elapsed = performance.now() - t0;
        durations.push(elapsed);
        const key = String(res.status);
        statuses[key] = (statuses[key] || 0) + 1;
      } catch (err) {
        if (err && err.name === 'AbortError') timeouts += 1;
        else errors += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  const workers = Array.from({ length: Math.min(opts.concurrency, opts.requests) }, () => worker());
  await Promise.all(workers);

  const totalTimeSec = Math.max((performance.now() - startedAt) / 1000, 0.001);
  const sorted = durations.sort((a, b) => a - b);
  const rps = Number((opts.requests / totalTimeSec).toFixed(2));

  return {
    endpoint,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    rps,
    statuses,
    timeouts,
    errors,
    durationSec: Number(totalTimeSec.toFixed(2)),
  };
}

function formatStatuses(result) {
  const parts = Object.entries(result.statuses)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([code, count]) => `${code}: ${count}`);
  if (result.timeouts > 0) parts.push(`timeout: ${result.timeouts}`);
  if (result.errors > 0) parts.push(`error: ${result.errors}`);
  return parts.join(', ') || '-';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(`Target: ${opts.url} | Requests: ${opts.requests} | Concurrency: ${opts.concurrency}\n`);
  console.log('| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |');
  console.log('|---|---|---|---|---|---|');

  const results = [];
  for (const endpoint of opts.endpoints) {
    const r = await runEndpoint(opts.url, endpoint, opts);
    results.push(r);
    console.log(
      `| ${r.endpoint} | ${r.p50} ms | ${r.p95} ms | ${r.p99} ms | ${r.rps} | ${formatStatuses(r)} |`
    );
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[loadTest] Gagal menjalankan pengujian beban:', err.message);
    process.exit(1);
  });
}

module.exports = { parseArgs, runEndpoint, formatStatuses };
