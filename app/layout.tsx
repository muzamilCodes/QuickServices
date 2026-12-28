import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import AppShell from '@/components/AppShell';
import JsonLd from '@/components/JsonLd';
import { ThemeProvider } from '@/components/ThemeProvider';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://quick-services-beta.vercel.app';
// Only load analytics when a real measurement ID is configured — no placeholder script
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export const viewport: Viewport = {
  themeColor: '#0f62c9',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'QuickServices',
  title: {
    default: 'QuickServices | Verified Home Services & Repair in Kashmir',
    template: '%s | QuickServices',
  },
  description:
    'Book verified plumbers, electricians, appliance technicians, and home cleaners across Kashmir. 30-min fast dispatch, secure OTP booking, and clear upfront pricing.',
  keywords: [
    'QuickServices',
    'Quick Services Kashmir',
    'Home services Srinagar',
    'Plumber in Handwara',
    'Electrician Kupwara',
    'Appliance repair Kashmir',
    'Home cleaning Srinagar',
    'Verified local technician',
    'Doorstep repair Kashmir',
    'War Muzamil',
  ],
  authors: [{ name: 'War Muzamil', url: SITE_URL }],
  creator: 'War Muzamil',
  publisher: 'QuickServices',
  formatDetection: {
    telephone: true,
    email: true,
    address: true,
  },
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '64x64', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.png',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'QuickServices',
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: 'QuickServices',
    title: 'QuickServices | Verified Home Services & Repair in Kashmir',
    description:
      'Book verified plumbers, electricians, cleaners, and appliance technicians across Kashmir with fast 30-min dispatch and OTP confirmation.',
    images: [
      {
        url: '/hero-user.jpg',
        width: 1200,
        height: 630,
        alt: 'QuickServices Verified Home Services in Kashmir - Founded by Muzamil War',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'QuickServices | Verified Home Services & Repair in Kashmir',
    description:
      'Book verified plumbers, electricians, cleaners, and appliance technicians across Kashmir with fast 30-min dispatch.',
    images: ['/hero-user.jpg'],
    creator: '@getsocialgrow',
  },
  verification: {
    // Only emit verification meta tags when real codes are provided via env —
    // placeholder tokens confuse crawlers and can fail Search Console verification.
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_BING_VERIFICATION
      ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION } }
      : {}),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" data-theme="light" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('app_theme');
                  if (t === 'dark') {
                    document.documentElement.classList.remove('light');
                    document.documentElement.classList.add('dark');
                    document.documentElement.setAttribute('data-theme', 'dark');
                    document.documentElement.style.colorScheme = 'dark';
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.classList.add('light');
                    document.documentElement.setAttribute('data-theme', 'light');
                    document.documentElement.style.colorScheme = 'light';
                  }
                } catch(e) {
                  document.documentElement.classList.add('light');
                }
              })();
              window.__qsInstallPrompt = null;
              window.addEventListener('beforeinstallprompt', function(e) {
                e.preventDefault();
                window.__qsInstallPrompt = e;
                window.dispatchEvent(new CustomEvent('qs:install-available'));
              });
              window.addEventListener('appinstalled', function() {
                window.__qsInstallPrompt = null;
                window.dispatchEvent(new CustomEvent('qs:app-installed'));
              });
            `,
          }}
        />
        <JsonLd />
        {/* Google Analytics 4 (GA4) */}
        {GA_ID && (
          <>
            <Script
              strategy="lazyOnload"
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            />
            <Script
              id="google-analytics"
              strategy="lazyOnload"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${GA_ID}', {
                    page_path: window.location.pathname,
                  });
                `,
              }}
            />
          </>
        )}
      </head>
      <body className="antialiased min-h-screen">
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
