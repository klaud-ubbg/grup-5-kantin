import type { Metadata } from 'next';
import { RegisterClient } from '@/components/auth/RegisterClient';
import { sanitizeNextPath } from '@/lib/navigation';
import type { UserRole } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Register as a Kantin Online customer or kitchen staff member before signing in.',
};

interface RegisterPageProps {
  searchParams: Promise<{ role?: string | string[]; next?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const role: UserRole = params.role === 'staff' ? 'staff' : 'customer';
  const next = sanitizeNextPath(params.next, null);
  return <RegisterClient initialRole={role} nextPath={next} />;
}
