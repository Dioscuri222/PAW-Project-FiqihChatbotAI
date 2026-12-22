import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
const app = require('../../app');
const db = require('../../config/database');
const { resetMetrics } = require('../../utils/metrics');

describe('Integration: Monitoring & X-Request-Id', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetMetrics();
  });

  it('GET /health mengembalikan 200 ok dan header X-Request-Id', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toMatch(/^req-/);
  });

  it('GET /ready mengembalikan 200 ketika database terhubung', async () => {
    vi.spyOn(db, 'query').mockResolvedValue({ rows: [{ '?column?': 1 }] });
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.database).toBe('connected');
  });

  it('GET /ready mengembalikan 503 ketika database gagal dihubungi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db, 'query').mockRejectedValue(new Error('Connection refused'));
    const res = await request(app).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.database).toBe('disconnected');
  });

  it('GET /api/metrics mengembalikan ringkasan metrik performa & latensi', async () => {
    await request(app).get('/health');
    const res = await request(app).get('/api/metrics');
    expect(res.status).toBe(200);
    expect(res.body.totalRequests).toBeGreaterThanOrEqual(1);
    expect(res.body.latencyMs).toHaveProperty('p50');
    expect(res.body.latencyMs).toHaveProperty('p95');
    expect(res.body.latencyMs).toHaveProperty('p99');
    expect(res.body.memoryMB).toHaveProperty('rss');
  });
});
