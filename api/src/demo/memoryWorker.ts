import type { EventBus } from '../queue/types';
import { MemoryOrderQueue } from '../queue/memory';
import { MemoryRepository } from '../repositories/memory';
import type { Logger } from '../lib/logger';
import type { OrderJob } from '../types';

/**
 * Demo-mode twin of apps/worker. It consumes MemoryOrderQueue jobs, computes the
 * ETA, records the worker event and publishes live updates — the exact same
 * business logic the Redis-backed Render worker performs.
 */
export function computeEtaMinutes(orderPrepMinutes: number, ordersAhead: number): number {
  const eta = Math.round(orderPrepMinutes + Math.max(0, ordersAhead) * 2);
  return Math.min(45, Math.max(5, eta));
}

export class MemoryWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private busy = false;
  private processed = 0;
  private failed = 0;
  private lastJobAt: string | null = null;
  private readonly startedAt = Date.now();

  constructor(
    private readonly repo: MemoryRepository,
    private readonly queue: MemoryOrderQueue,
    private readonly events: EventBus,
    private readonly logger: Logger,
    private readonly tickMs = 300,
    seed?: { processed: number; lastJobAt: string | null }
  ) {
    if (seed) {
      this.processed = seed.processed;
      this.lastJobAt = seed.lastJobAt;
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.queue.workerOnline = true;
    this.heartbeat();
    this.timer = setInterval(() => void this.tick(), this.tickMs);
    this.timer.unref?.();
  }

  stop(): void {
    this.running = false;
    this.queue.workerOnline = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private heartbeat(): void {
    this.queue.worker = {
      worker: 'demo-worker',
      at: new Date().toISOString(),
      processed: this.processed,
      failed: this.failed,
      lastJobAt: this.lastJobAt,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
    };
  }

  /** Runs until both queues are empty (exported for tests). */
  async drain(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      let job = this.queue.take();
      while (job) {
        await this.handle(job);
        job = this.queue.take();
      }
    } finally {
      this.busy = false;
      this.heartbeat();
    }
  }

  private async tick(): Promise<void> {
    await this.drain();
  }

  private async handle(job: OrderJob): Promise<void> {
    try {
      const order = await this.repo.getOrderById(job.orderId);
      if (!order || order.queueState === 'processed') return;

      const now = new Date().toISOString();
      const menuIds = order.items.map((item) => item.menuItemId).filter((id): id is string => Boolean(id));
      const menu = await this.repo.getMenuItemsByIds(menuIds);
      const prepById = new Map(menu.map((item) => [item.id, item.prepMinutes]));
      const prepTimes = order.items.map((item) => (item.menuItemId ? prepById.get(item.menuItemId) ?? 5 : 5));
      const orderPrep = Math.max(5, ...prepTimes);
      const active = await this.repo.getActiveOrders();
      const ahead = active.filter((candidate) => candidate.id !== order.id && candidate.createdAt <= order.createdAt).length;
      const etaMinutes = computeEtaMinutes(orderPrep, ahead);
      const estimatedReadyAt = new Date(Date.now() + etaMinutes * 60_000).toISOString();

      await this.repo.applyWorkerResult({
        orderId: order.id,
        etaMinutes,
        estimatedReadyAt,
        note: `Kitchen accepted your order · estimated ready in ${etaMinutes} min`,
        now,
      });
      this.processed += 1;
      this.lastJobAt = now;
      this.queue.processedTotal += 1;
      try {
        await this.events.publish({
          type: 'order.eta',
          orderCode: order.orderCode,
          etaMinutes,
          estimatedReadyAt,
          at: now,
        });
      } catch {
        /* best effort */
      }
      this.logger.info('demo worker accepted order', { orderCode: order.orderCode, etaMinutes, ahead });
    } catch (error) {
      this.failed += 1;
      this.queue.failedTotal += 1;
      this.logger.error('demo worker failed to process job', { orderCode: job.orderCode, error: (error as Error).message });
    }
  }
}
