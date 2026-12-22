import { describe, it, expect, beforeEach } from 'vitest';
const {
  recordRequest,
  getMetricsSnapshot,
  resetMetrics,
  percentile,
} = require('../../../utils/metrics');

describe('utils/metrics.js', () => {
  beforeEach(() => {
    resetMetrics();
  });

  it('mengembalikan 0 untuk persentil saat belum ada sampel', () => {
    expect(percentile([], 50)).toBe(0);
    expect(getMetricsSnapshot().latencyMs).toEqual({ p50: 0, p95: 0, p99: 0 });
  });

  it('menghitung total request, statusCounts, error5xx, dan p50/p95/p99 dengan benar', () => {
    [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].forEach((ms) => recordRequest(200, ms));
    recordRequest(404, 15);
    recordRequest(500, 120);

    const snap = getMetricsSnapshot();
    expect(snap.totalRequests).toBe(12);
    expect(snap.error5xx).toBe(1);
    expect(snap.statusCounts['200']).toBe(10);
    expect(snap.statusCounts['404']).toBe(1);
    expect(snap.statusCounts['500']).toBe(1);
    expect(snap.latencyMs.p50).toBe(50);
    expect(snap.latencyMs.p95).toBe(120);
    expect(snap.memoryMB.rss).toBeGreaterThan(0);
  });
});
