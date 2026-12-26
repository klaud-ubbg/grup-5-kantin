import type { OrderEventMessage, OrderJob, QueueStats, WorkerHeartbeat } from '../types';
import type { EventBus, OrderQueue } from './types';

/** FIFO queue + in-process pub/sub for demo mode and tests. */
export class MemoryOrderQueue implements OrderQueue {
  private readonly jobs: OrderJob[] = [];
  processedTotal = 0;
  failedTotal = 0;
  workerOnline = false;
  worker: WorkerHeartbeat | null = null;

  async enqueue(job: OrderJob): Promise<string> {
    this.jobs.push({ ...job });
    return `mem-${Date.now()}-${this.jobs.length}`;
  }

  take(): OrderJob | undefined {
    return this.jobs.shift();
  }

  get waiting(): number {
    return this.jobs.length;
  }

  async getStats(): Promise<QueueStats> {
    const fresh = this.worker ? Date.now() - Date.parse(this.worker.at) < 60_000 : false;
    return {
      waiting: this.jobs.length,
      processedTotal: this.processedTotal,
      failedTotal: this.failedTotal,
      workerOnline: Boolean(this.workerOnline && this.worker && fresh),
      worker: this.worker ? { ...this.worker } : null,
    };
  }

  async ping(): Promise<void> {
    /* always healthy */
  }
}

export class MemoryEventBus implements EventBus {
  private readonly listeners = new Map<string, Set<(message: OrderEventMessage) => void>>();

  async publish(message: OrderEventMessage): Promise<void> {
    const listeners = this.listeners.get(message.orderCode);
    if (!listeners) return;
    for (const listener of [...listeners]) {
      try {
        listener(message);
      } catch {
        /* listener errors must never break the publisher */
      }
    }
  }

  async subscribe(orderCode: string, onEvent: (message: OrderEventMessage) => void): Promise<() => void> {
    let listeners = this.listeners.get(orderCode);
    if (!listeners) {
      listeners = new Set();
      this.listeners.set(orderCode, listeners);
    }
    listeners.add(onEvent);
    return () => {
      const current = this.listeners.get(orderCode);
      if (!current) return;
      current.delete(onEvent);
      if (current.size === 0) this.listeners.delete(orderCode);
    };
  }
}
