import type { OrderEventMessage, OrderJob, QueueStats } from '../types';

/** Producer side of the Upstash Redis queue between API and worker. */
export interface OrderQueue {
  enqueue(job: OrderJob): Promise<string>;
  getStats(): Promise<QueueStats>;
  ping(): Promise<void>;
  close?(): Promise<void>;
}

/** Pub/Sub used to push live order updates to tracking pages (SSE). */
export interface EventBus {
  publish(message: OrderEventMessage): Promise<void>;
  /** Resolves with an unsubscribe function. Throws when the broker is unavailable. */
  subscribe(orderCode: string, onEvent: (message: OrderEventMessage) => void): Promise<() => void>;
  close?(): Promise<void>;
}

export interface RedisKeys {
  queueKey: string;
  heartbeatKey: string;
  processedKey: string;
  failedKey: string;
  eventsChannel: string;
}
