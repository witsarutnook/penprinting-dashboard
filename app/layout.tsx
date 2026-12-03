import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { defaultMetadata } from '@/lib/seo';
import { SentryInit } from '@/components/sentry-init';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata = defaultMetadata;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body
        className={`${fontVariables} font-sans antialiased`}
      >
        <SentryInit />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
