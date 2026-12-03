import type { Metadata, Viewport } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/customer/language-context';

export const metadata: Metadata = {
  title: 'ShopReward - Customer Loyalty & Spin Wheel',
  description: 'Instant zero-login digital rewards, spin wheel, and coupons for physical retail store shoppers.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#f59e0b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="antialiased bg-slate-50 min-h-screen text-slate-900 selection:bg-amber-200">
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
