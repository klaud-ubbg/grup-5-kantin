import type { LogLevel } from '../config';

export interface Logger {
  debug(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
}

const WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

/** Tiny structured JSON logger — one line per event, easy to read in Render logs. */
export function createLogger(level: LogLevel = 'info', bindings: Record<string, unknown> = {}): Logger {
  const emit = (lvl: Exclude<LogLevel, 'silent'>, msg: string, meta?: Record<string, unknown>) => {
    if (WEIGHT[lvl] < WEIGHT[level] || level === 'silent') return;
    const line = JSON.stringify({ level: lvl, time: new Date().toISOString(), msg, ...bindings, ...meta });
    if (lvl === 'warn' || lvl === 'error') console.error(line);
    else console.log(line);
  };
  return {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta),
  };
}

export const silentLogger: Logger = createLogger('silent');
