import type { Metadata } from 'next';
import { AdminClient } from '@/components/admin/AdminClient';
import './admin.css';

export const metadata: Metadata = {
  title: 'Kitchen Console',
  description: 'Kantin Online staff console — manage incoming orders, the menu and service health.',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminClient />;
}
