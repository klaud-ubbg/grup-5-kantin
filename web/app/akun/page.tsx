import type { Metadata } from 'next';
import { AccountClient } from '@/components/auth/AccountClient';

export const metadata: Metadata = {
  title: 'My account',
  description: 'Your Kantin Online profile, saved pickup codes and order history.',
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountClient />;
}
