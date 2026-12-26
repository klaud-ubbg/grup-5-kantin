import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import './globals.css';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const body = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://g5.cloud-projects.web.id';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Kantin Online — Skip the queue · Kantin UBBG',
    template: '%s · Kantin Online',
  },
  description:
    'Kantin Online lets UBBG students pre-order canteen favourites, watch the kitchen cook in real time, and pick up the moment their food is ready. Group 5 — Cloud Computing final project.',
  applicationName: 'Kantin Online',
  keywords: ['Kantin Online', 'UBBG', 'canteen', 'pre-order', 'cloud computing', 'Group 5'],
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: 'Kantin Online',
    title: 'Kantin Online — Skip the queue · Kantin UBBG',
    description: 'Pre-order canteen favourites, track your order live, and grab your meal the moment it is ready.',
    images: [{ url: '/brand/og-image.png', width: 1200, height: 630, alt: 'Kantin Online — Skip the queue · Kantin UBBG' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kantin Online — Skip the queue · Kantin UBBG',
    description: 'Pre-order canteen favourites, track your order live, and grab your meal the moment it is ready.',
    images: ['/brand/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/brand/logo-mark.svg', type: 'image/svg+xml' },
      { url: '/brand/logo-mark-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/brand/logo-mark-180.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#F7F1E4',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
