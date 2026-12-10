/**
 * Lightweight structured logger avoiding raw console.log calls in production code.
 */
export const logger = {
  info(scope: string, message: string, meta?: unknown): void {
    const suffix = meta !== undefined ? ` ${JSON.stringify(meta)}` : '';
    process.stdout.write(`[${new Date().toISOString()}] INFO [${scope}] ${message}${suffix}\n`);
  },
  warn(scope: string, message: string, meta?: unknown): void {
    const suffix = meta !== undefined ? ` ${JSON.stringify(meta)}` : '';
    console.warn(`[${new Date().toISOString()}] WARN [${scope}] ${message}${suffix}`);
  },
  error(scope: string, message: string, meta?: unknown): void {
    const suffix = meta !== undefined ? ` ${JSON.stringify(meta)}` : '';
    console.error(`[${new Date().toISOString()}] ERROR [${scope}] ${message}${suffix}`);
  },
};

