import { startDemo } from './demo/server';

/**
 * `npm run demo` — one-process local demo of Kantin Online.
 * API + in-memory worker + seeded menu and sample orders.
 */
async function main() {
  process.env.ADMIN_EMAILS ??= 'admin@kantin.test';
  const demo = await startDemo({ port: Number(process.env.PORT ?? 8080) });
  const line = '─'.repeat(64);
  console.log(`\n${line}
   Kantin Online - local demo stack (dev auth)
${line}
  API base URL   : ${demo.url}
  Health         : ${demo.url}/health
  Menu           : ${demo.url}/api/menu
  Status         : ${demo.url}/api/status
  Accounts       : register + sign in at /register and /login
                   (staff: register with the Staff role, then open /admin)
                   (admin: register with admin@kantin.test)
  Sample orders  : K5-7Q2M (received) · K5-9XK4 (preparing) · K5-3HTR (ready)
  Start frontend : cd apps/web && npm run start   (NEXT_PUBLIC_AUTH_MODE=dev)
${line}\n`);

  const shutdown = async () => {
    await demo.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((error) => {
  console.error('Failed to start demo:', error);
  process.exit(1);
});
