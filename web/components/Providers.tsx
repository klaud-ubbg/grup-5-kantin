'use client';

import type { ReactNode } from 'react';
import { LanguageProvider } from '@/lib/i18n';
import { AuthProvider } from './auth/AuthProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>{children}</AuthProvider>
    </LanguageProvider>
  );
}
