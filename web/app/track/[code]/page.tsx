import type { Metadata } from 'next';
import { TrackClient } from '@/components/TrackClient';
import '../track.css';

interface PageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `Order ${decodeURIComponent(code).toUpperCase()}`,
    description: 'Follow your Kantin Online order live — from the kitchen to the pickup counter.',
    robots: { index: false, follow: false },
  };
}

export default async function TrackOrderPage({ params }: PageProps) {
  const { code } = await params;
  return <TrackClient code={code} />;
}
