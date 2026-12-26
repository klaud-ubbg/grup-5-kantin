'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Cloud,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  HeartPulse,
  Loader2,
  Radio,
  RefreshCw,
  Server,
  Timer,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  API_URL,
  ApiRequestError,
  WORKER_URL,
  downloadOrdersCsv,
  fetchAdminQueue,
  fetchHealth,
} from '@/lib/api';
import { formatClock, formatDateTime, formatDuration, formatUptime, timeAgo } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { AdminQueueResponse, ApiHealth, HealthCheck } from '@/lib/types';
import type { Notify } from './AdminClient';

interface SystemTabProps {
  token: string;
  notify: Notify;
  onUnauthorized: () => void;
}

type ExportRange = 'today' | '7d' | 'all';

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) return error.message;
  return (error as Error)?.message || fallback;
}

function CheckCard({
  title,
  role,
  icon: Icon,
  ok,
  latencyMs,
  primary,
  secondary,
  error,
}: {
  title: string;
  role: string;
  icon: typeof Server;
  ok: boolean;
  latencyMs?: number;
  primary: string;
  secondary?: string;
  error?: string;
}) {
  const { t } = useLanguage();
  return (
    <article className={`health-card ${ok ? 'is-ok' : 'is-down'}`}>
      <div className="health-card__top">
        <span className="health-card__icon">
          <Icon size={20} aria-hidden="true" />
        </span>
        <span className={`health-badge ${ok ? 'is-ok' : 'is-down'}`}>
          {ok ? <CheckCircle2 size={13} aria-hidden="true" /> : <XCircle size={13} aria-hidden="true" />}
          {ok ? t('Operational') : t('Degraded')}
        </span>
      </div>
      <h3>{title}</h3>
      <span className="health-card__role">{role}</span>
      <div className="health-card__metric">
        <strong>{primary}</strong>
        {typeof latencyMs === 'number' && <span>{latencyMs} ms</span>}
      </div>
      {secondary && <p className="health-card__sub">{secondary}</p>}
      {error && !ok && <p className="health-card__error">{error}</p>}
    </article>
  );
}

export function SystemTab({ token, notify, onUnauthorized }: SystemTabProps) {
  const { t, lang } = useLanguage();
  const [data, setData] = useState<AdminQueueResponse | null>(null);
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [range, setRange] = useState<ExportRange>('today');
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);

  const refresh = useCallback(
    async (silent: boolean) => {
      if (!silent) setRefreshing(true);
      try {
        const [queueData, healthData] = await Promise.all([
          fetchAdminQueue(token),
          fetchHealth().catch(() => null),
        ]);
        setData(queueData);
        setHealth(healthData);
        setLastSync(new Date());
        setError(null);
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(errorMessage(err, t('Something went wrong. Please try again.')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, onUnauthorized, t]
  );

  useEffect(() => {
    void refresh(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void refresh(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const exportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { blob, filename } = await downloadOrdersCsv(token, range);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setLastExport(
        t('{filename} downloaded at {time} WIB', { filename, time: formatClock(new Date().toISOString()) })
      );
      notify(t('CSV exported: {filename}', { filename }), 'success');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      notify(errorMessage(err, t('Something went wrong. Please try again.')), 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="system-tab" aria-busy="true" aria-label={t('Loading service health')}>
        <div className="skeleton skeleton--line" style={{ height: 34, width: 240 }} />
        <div className="pipeline">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="pipeline__node">
              <div className="skeleton" style={{ width: 38, height: 38, borderRadius: 12 }} />
              <div className="skeleton skeleton--line" style={{ width: '70%' }} />
              <div className="skeleton skeleton--line" style={{ width: '50%' }} />
            </div>
          ))}
        </div>
        <div className="health-grid">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="health-card">
              <div className="skeleton skeleton--line" style={{ width: '40%' }} />
              <div className="skeleton skeleton--line" style={{ height: 24, width: '60%', marginTop: 12 }} />
              <div className="skeleton skeleton--line" style={{ width: '80%' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const db: HealthCheck = data?.checks.database ?? { ok: false, latencyMs: 0, error: 'No data' };
  const redis: HealthCheck = data?.checks.redis ?? { ok: false, latencyMs: 0, error: 'No data' };
  const queue = data?.queue ?? { waiting: 0, processedTotal: 0, failedTotal: 0, workerOnline: false, worker: null };
  const worker = queue.worker;
  const heartbeatAge = worker ? Math.max(0, Math.round((nowMs - Date.parse(worker.at)) / 1000)) : null;
  const apiOk = Boolean(data) && data?.api != null;

  const pipeline = [
    { key: 'web', label: t('Storefront'), sub: 'Next.js · Vercel', icon: Globe, ok: true, note: t('This page') },
    {
      key: 'api',
      label: t('Orders API'),
      sub: 'Express · Render',
      icon: Server,
      ok: apiOk,
      note: data ? `v${data.api.version}` : '—',
    },
    {
      key: 'redis',
      label: t('Queue'),
      sub: 'Upstash Redis',
      icon: Radio,
      ok: redis.ok,
      note: t('{count} waiting', { count: queue.waiting }),
    },
    {
      key: 'worker',
      label: t('Kitchen worker'),
      sub: 'Node · Render',
      icon: ChefHat,
      ok: queue.workerOnline,
      note: queue.workerOnline ? t('Online') : t('Offline'),
    },
    {
      key: 'db',
      label: t('Database'),
      sub: 'Supabase Postgres',
      icon: Database,
      ok: db.ok,
      note: db.ok ? `${db.latencyMs} ms` : t('Unreachable'),
    },
  ];

  return (
    <div className="system-tab">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">{t('Service health')}</span>
          <h1>{t('System status')}</h1>
          <p>
            {t(
              'Live view of the three deployed services, the Redis queue and the worker — plus CSV exports for your report.'
            )}
          </p>
        </div>
        <div className="admin-page-head__actions">
          <span className="sync-pill">
            <span className="sync-pill__dot" />
            {lastSync
              ? t('Synced {time} WIB · auto-refresh 15s', { time: formatClock(lastSync.toISOString()) })
              : t('Auto-refresh 15s')}
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void refresh(false)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" /> {t('Refresh')}
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => void refresh(false)}>
            {t('Retry')}
          </button>
        </div>
      )}

      <section className="system-card pipeline-card" aria-label={t('Request flow')}>
        <header className="system-card__head">
          <h2>
            <Cloud size={19} aria-hidden="true" /> {t('Request flow')}
          </h2>
          <span className="system-card__meta">
            {t('Three separately deployed services · one Redis queue')}
          </span>
        </header>
        <div className="pipeline">
          {pipeline.map((node, index) => {
            const Icon = node.icon;
            return (
              <div key={node.key} className="pipeline__item">
                <div className={`pipeline__node ${node.ok ? 'is-ok' : 'is-down'}`}>
                  <div className="pipeline__node-top">
                    <span className="pipeline__icon">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span
                      className={`pipeline__dot ${node.ok ? 'is-ok' : 'is-down'}`}
                      title={node.ok ? t('Operational') : t('Unavailable')}
                    />
                  </div>
                  <strong>{node.label}</strong>
                  <span className="pipeline__sub">{node.sub}</span>
                  <span className={`pipeline__note ${node.ok ? '' : 'is-down'}`}>{node.note}</span>
                </div>
                {index < pipeline.length - 1 && (
                  <span className="pipeline__arrow" aria-hidden="true">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="health-grid">
        <CheckCard
          title={t('API service')}
          role="Express 5 · Render Web Service (Docker)"
          icon={Server}
          ok={apiOk}
          primary={data ? `v${data.api.version}` : t('Unreachable')}
          secondary={
            data
              ? t('Up {uptime} · server clock {time} WIB', {
                  uptime: formatUptime(data.api.uptimeSeconds),
                  time: formatClock(data.api.now),
                })
              : t('The admin API did not answer.')
          }
        />
        <CheckCard
          title="PostgreSQL"
          role={t('Supabase · managed database')}
          icon={Database}
          ok={db.ok}
          latencyMs={db.latencyMs}
          primary={db.ok ? t('Accepting queries') : t('Check failed')}
          secondary={t('Orders, menu, events and notification audit rows')}
          error={db.error}
        />
        <CheckCard
          title={t('Redis queue')}
          role="Upstash · Streams + Pub/Sub"
          icon={Radio}
          ok={redis.ok}
          latencyMs={redis.latencyMs}
          primary={redis.ok ? t('{count} waiting in stream', { count: queue.waiting }) : t('Check failed')}
          secondary={t('{processed} processed · {failed} failed', {
            processed: queue.processedTotal,
            failed: queue.failedTotal,
          })}
          error={redis.error}
        />
        <CheckCard
          title={t('Kitchen worker')}
          role="Node 22 · Render Web Service (Docker)"
          icon={ChefHat}
          ok={queue.workerOnline}
          primary={queue.workerOnline ? (worker ? worker.worker : t('Online')) : t('Offline')}
          secondary={
            worker
              ? t('Heartbeat {age} · {processed} processed · up {uptime}', {
                  age: heartbeatAge !== null ? t('{seconds}s ago', { seconds: heartbeatAge }) : '—',
                  processed: worker.processed,
                  uptime: formatUptime(worker.uptimeSeconds),
                })
              : t('No heartbeat found in Redis yet. Render may be waking the worker up.')
          }
        />
      </div>

      <div className="system-grid">
        <section className="system-card">
          <header className="system-card__head">
            <h2>
              <Timer size={19} aria-hidden="true" /> {t('Queue & worker details')}
            </h2>
          </header>
          <div className="queue-counters">
            <div>
              <span>{t('Waiting in stream')}</span>
              <strong>{queue.waiting}</strong>
            </div>
            <div>
              <span>{t('Jobs processed')}</span>
              <strong>{queue.processedTotal}</strong>
            </div>
            <div>
              <span>{t('Jobs failed')}</span>
              <strong>{queue.failedTotal}</strong>
            </div>
            <div>
              <span>{t('Heartbeat age')}</span>
              <strong>{heartbeatAge !== null ? `${heartbeatAge}s` : '—'}</strong>
            </div>
          </div>
          <dl className="kv-list">
            <div>
              <dt>{t('Stream key')}</dt>
              <dd>
                <code>kantin:orders:jobs</code>
              </dd>
            </div>
            <div>
              <dt>{t('Consumer group')}</dt>
              <dd>
                <code>kitchen-workers</code>
              </dd>
            </div>
            <div>
              <dt>{t('Worker identity')}</dt>
              <dd>{worker?.worker ?? '—'}</dd>
            </div>
            <div>
              <dt>{t('Last job processed')}</dt>
              <dd>
                {worker?.lastJobAt
                  ? `${formatDateTime(worker.lastJobAt)} WIB (${timeAgo(worker.lastJobAt, nowMs, lang)})`
                  : t('No jobs yet')}
              </dd>
            </div>
            <div>
              <dt>{t('Heartbeat key')}</dt>
              <dd>
                <code>kantin:worker:heartbeat</code> · TTL 45s
              </dd>
            </div>
          </dl>
          <p className="system-note">
            {t(
              'The API writes each job to the Redis Stream right after the order is committed to Postgres. If Redis is unavailable, the order stays'
            )}{' '}
            <code>pending</code>{' '}
            {t("and the worker's outbox sweeper picks it up within seconds.")}
          </p>
        </section>

        <div className="system-stack">
          <section className="system-card">
            <header className="system-card__head">
              <h2>
                <FileSpreadsheet size={19} aria-hidden="true" /> {t('Export orders (CSV)')}
              </h2>
            </header>
            <p className="system-card__desc">
              {t(
                'Stretch goal: one row per order with items, totals and timestamps in WIB — UTF-8 with BOM so it opens cleanly in Excel or Google Sheets.'
              )}
            </p>
            <div className="segmented export-range" role="radiogroup" aria-label={t('Export date range')}>
              {(
                [
                  { key: 'today', label: t('Today') },
                  { key: '7d', label: t('Last 7 days') },
                  { key: 'all', label: t('All time') },
                ] as Array<{ key: ExportRange; label: string }>
              ).map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={range === option.key}
                  className={range === option.key ? 'is-active' : ''}
                  onClick={() => setRange(option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn--dark btn--block"
              onClick={() => void exportCsv()}
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <Loader2 size={17} className="spin" aria-hidden="true" /> {t('Preparing CSV…')}
                </>
              ) : (
                <>
                  <Download size={17} aria-hidden="true" /> {t('Download CSV')}
                </>
              )}
            </button>
            {lastExport && (
              <p className="export-last">
                <CheckCircle2 size={15} aria-hidden="true" /> {lastExport}
              </p>
            )}
          </section>

          <section className="system-card">
            <header className="system-card__head">
              <h2>
                <HeartPulse size={19} aria-hidden="true" /> {t('Health endpoints')}
              </h2>
            </header>
            <p className="system-card__desc">
              {t('Every deployed service exposes a JSON health endpoint for Render and uptime checks.')}
            </p>
            <div className="endpoint-list">
              <div className="endpoint-row">
                <div>
                  <strong>{t('Orders API')}</strong>
                  <code>{API_URL}/health</code>
                </div>
                <a
                  href={`${API_URL}/health`}
                  target="_blank"
                  rel="noreferrer"
                  className="icon-btn"
                  aria-label={t('Open API health endpoint')}
                >
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              </div>
              {WORKER_URL ? (
                <div className="endpoint-row">
                  <div>
                    <strong>{t('Kitchen worker')}</strong>
                    <code>{WORKER_URL}/health</code>
                  </div>
                  <a
                    href={`${WORKER_URL}/health`}
                    target="_blank"
                    rel="noreferrer"
                    className="icon-btn"
                    aria-label={t('Open worker health endpoint')}
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <div className="endpoint-row endpoint-row--muted">
                  <div>
                    <strong>{t('Kitchen worker')}</strong>
                    <span>{t("Add NEXT_PUBLIC_WORKER_URL to link the worker's /health page here.")}</span>
                  </div>
                </div>
              )}
              <div className="endpoint-row">
                <div>
                  <strong>{t('Storefront')}</strong>
                  <code>/health</code>
                </div>
                <a
                  href="/health"
                  target="_blank"
                  rel="noreferrer"
                  className="icon-btn"
                  aria-label={t('Open storefront health endpoint')}
                >
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
            {health && (
              <p className="system-snapshot">
                {t('Last public check:')} <strong>{health.status}</strong> · DB{' '}
                {health.checks.database.ok ? 'ok' : 'down'} ({health.checks.database.latencyMs} ms) · Redis{' '}
                {health.checks.redis.ok ? 'ok' : 'down'} ({health.checks.redis.latencyMs} ms)
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export { formatDuration };
