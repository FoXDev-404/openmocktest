import type { Metadata, Viewport } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { Providers } from '@/components/Providers';
import { SkipToContent } from '@/components/SkipToContent';
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/config/site';
import './globals.css';
import './theme.css';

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

export const viewport: Viewport = {
  colorScheme: 'light dark',
};

export const metadata: Metadata = {
  ...(process.env.CATALOG_BUILD_ID && { other: { 'catalog-build': process.env.CATALOG_BUILD_ID } }),
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'OpenMockTest.com — Free Government Exam Practice',
    template: '%s | OpenMockTest.com',
  },
  description:
    'Practise Indian government exams with free CBT papers, chapter drills, a daily quiz, and a typing test. Start as a guest in English or Hindi.',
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
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'OpenMockTest.com' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OpenMockTest.com — Free Government Exam Mock Tests',
    description:
      '100% free CBT mocks for SSC GD, SSC CGL, RRB NTPC, UP Police, IBPS PO & more with zero login or OTP.',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        {/* Resolve preference before paint, including on pages without a header. */}
        <script>{`(() => {
          const root = document.documentElement;
          const system = matchMedia('(prefers-color-scheme: dark)');
          const refresh = () => {
            root.dataset.theme = root.dataset.preference === 'system'
              ? (system.matches ? 'dark' : 'light') : root.dataset.preference;
            window.dispatchEvent(new Event('omt:appearance'));
          };
          const apply = value => {
            root.dataset.preference = ['light', 'dark'].includes(value) ? value : 'system';
            refresh();
          };
          let initial;
          try { initial = localStorage.getItem('omt:theme'); } catch {}
          apply(initial);
          system.addEventListener('change', refresh);
          window.addEventListener('storage', e => {
            if (e.key === 'omt:theme' || e.key === null) apply(e.newValue);
          });
          window.addEventListener('omt:set-theme', e => apply(e.detail));
        })();`}</script>
      </head>
      <body
        className={`${inter.variable} ${devanagari.variable} ${display.variable} ${mono.variable} font-sans antialiased`}
      >
        <SkipToContent />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
