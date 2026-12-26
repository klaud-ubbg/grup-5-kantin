import type { Metadata } from 'next';
import { LoginClient } from '@/components/auth/LoginClient';
import { sanitizeNextPath } from '@/lib/navigation';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Kantin Online to save your canteen pre-orders, pickup codes and order history.',
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return <LoginClient nextPath={sanitizeNextPath(params.next, null)} />;
}
