import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'QuickServices',
    short_name: 'QuickServices',
    description:
      'Book verified plumbers, electricians, appliance technicians, and home cleaners across Kashmir. 30-min fast dispatch, secure OTP booking, and clear upfront pricing.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    lang: 'en',
    dir: 'ltr',
    prefer_related_applications: false,
    background_color: '#f8fafc',
    theme_color: '#0f62c9',
    categories: ['utilities', 'lifestyle', 'business'],
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Book a Service',
        short_name: 'Book',
        description: 'Browse verified plumbers, electricians, cleaners & more',
        url: '/services',
        icons: [{ src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'My Bookings',
        short_name: 'Bookings',
        description: 'Track active and past doorstep service bookings',
        url: '/dashboard/history',
        icons: [{ src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Dashboard',
        short_name: 'Dashboard',
        description: 'Open your QuickServices dashboard',
        url: '/dashboard',
        icons: [{ src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
