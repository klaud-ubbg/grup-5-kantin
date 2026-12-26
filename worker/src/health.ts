import http, { type Server } from 'node:http';
import type { WorkerConfig } from './config';
import type { Logger } from './logger';
import type { WorkerInfo } from './worker';

export interface HealthDeps {
  config: WorkerConfig;
  logger: Logger;
  startedAt: number;
  getWorkerInfo: () => WorkerInfo;
  checkDatabase: () => Promise<void>;
  checkRedis: () => Promise<void>;
}

interface Check {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

async function timedCheck(task: () => Promise<void>): Promise<Check> {
  const started = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      task(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timed out after 3s')), 3000);
        timer.unref?.();
      }),
    ]);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (error) {
    return { ok: false, latencyMs: Date.now() - started, error: (error as Error).message };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Tiny dependency-free HTTP server exposing GET /health for Render and uptime monitors. */
export function createHealthServer(deps: HealthDeps): Server {
  return http.createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    const sendJson = (status: number, body: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(body));
    };

    if (req.method !== 'GET') {
      sendJson(405, { error: 'method_not_allowed', message: 'Only GET is supported.' });
      return;
    }
    if (path === '/') {
      sendJson(200, {
        service: deps.config.serviceName,
        description: 'Kantin Online (Group 5) — queue worker, notifier and scheduler',
        version: deps.config.version,
        health: 'GET /health',
      });
      return;
    }
    if (path !== '/health') {
      sendJson(404, { error: 'not_found', message: 'Try GET /health' });
      return;
    }

    void (async () => {
      const [database, redis] = await Promise.all([timedCheck(deps.checkDatabase), timedCheck(deps.checkRedis)]);
      const worker = deps.getWorkerInfo();
      const ok = database.ok && redis.ok && worker.running;
      sendJson(ok ? 200 : 503, {
        status: ok ? 'ok' : 'degraded',
        service: deps.config.serviceName,
        version: deps.config.version,
        uptimeSeconds: Math.round((Date.now() - deps.startedAt) / 1000),
        timestamp: new Date().toISOString(),
        worker,
        checks: { database, redis },
      });
    })().catch((error) => {
      deps.logger.error('health check failed', { error: (error as Error).message });
      sendJson(503, { status: 'degraded', service: deps.config.serviceName, error: 'health_check_failed' });
    });
  });
}
