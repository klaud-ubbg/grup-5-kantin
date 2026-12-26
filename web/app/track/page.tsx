import type { Metadata } from 'next';
import { TrackLookup } from '@/components/TrackLookup';
import './track.css';

export const metadata: Metadata = {
  title: 'Track your order',
  description: 'Enter your Kantin Online pickup code and follow your order live from the kitchen to the counter.',
};

export default function TrackPage() {
  return <TrackLookup />;
}
