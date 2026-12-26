import { NextResponse } from 'next/server';

// Every deployed service in Kantin Online exposes GET /health (project guide, requirement 3):
//   web    → https://g5.cloud-projects.web.id/health   (this route, served by Vercel)
//   api    → https://api-g5.cloud-projects.web.id/health (Render)
//   worker → https://worker-g5.cloud-projects.web.id/health (Render)
export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'kantin-web-g5',
      version: process.env.APP_VERSION ?? '1.0.0',
      runtime: 'nextjs',
      region: process.env.VERCEL_REGION ?? 'local',
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
