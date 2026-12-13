import type { Metadata } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

const devanagari = Noto_Sans_Devanagari({
  variable: '--font-devanagari',
  subsets: ['devanagari', 'latin'],
  display: 'swap',
});

const display = Plus_Jakarta_Sans({
  variable: '--font-display',
  subsets: ['latin'],
  display: 'swap',
});

const mono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'OpenMockTest.com — 100% Free SSC, Railway, Police & Banking Mock Tests',
    template: '%s | OpenMockTest.com',
  },
  description:
    'Attempt 100% free full-length CBT mock tests, shift-wise previous year papers, typing speed tests, and chapter-wise accuracy analytics for SSC, Railways, Police, and Banking exams. Zero login or OTP required.',
  icons: {
    icon: [
      { url: '/openmocktest-logo.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'OpenMockTest.com',
    title: 'OpenMockTest.com — Practice Like Exam Day. Zero Paywalls.',
    description:
      'Instant full-length CBT mocks, shift-wise previous year papers, and chapter-wise accuracy analytics for SSC, Railways, Police & Banking exams.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OpenMockTest.com — Free Government Exam Mock Tests',
    description:
      '100% free CBT mocks for SSC GD, SSC CGL, RRB NTPC, UP Police, IBPS PO & more with zero login or OTP.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${inter.variable} ${devanagari.variable} ${display.variable} ${mono.variable} font-sans antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
