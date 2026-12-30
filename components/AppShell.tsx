'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Toaster } from 'react-hot-toast';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CookieConsent from '@/components/CookieConsent';
import FloatingContact from '@/components/FloatingContact';
import MobileBottomNav from '@/components/MobileBottomNav';
import QuickServicesAssistant from '@/components/QuickServicesAssistant';
import { PwaProvider } from '@/components/PwaProvider';
import { useAuthStore } from '@/store/authStore';

const authRoutes = new Set([
  '/login',
  '/register',
  '/otp',
  '/forgot-password',
  '/reset-password',
]);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  // /dashboard and /admin have their own headers + sidebars, so hide the public chrome there
  const hideChrome = pathname
    ? authRoutes.has(pathname) || pathname.startsWith('/dashboard') || pathname.startsWith('/admin')
    : false;
  // Floating quick-contact shows only on public marketing pages
  const showFloatingContact = Boolean(pathname) && !hideChrome && !pathname!.startsWith('/admin');

  useEffect(() => {
    checkAuth();
    void refreshUser();
  }, [checkAuth, refreshUser]);

  // Global 401 guard: a stale/invalid session token must log the user out cleanly
  // instead of leaving every dashboard action failing with "401 Unauthorized".
  useEffect(() => {
    const w = window as unknown as { __qsFetchPatched?: boolean };
    if (w.__qsFetchPatched) return;
    w.__qsFetchPatched = true;

    const origFetch = window.fetch.bind(window);
    // Auth endpoints answer 401 for wrong credentials too — never auto-logout there.
    const AUTH_WHITELIST = /\/user\/(login|google|register|verify-otp|resend-otp|send-otp|forgot-password|forgot-pass|reset-password|verify-reset-otp)(\?|$)/;

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await origFetch(input, init);
      try {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
            ? input.href
            : (input as Request).url || '';
        if (res.status === 401 && localStorage.getItem('token') && !AUTH_WHITELIST.test(url)) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          useAuthStore.getState().logout();
          if (!window.location.pathname.startsWith('/login')) {
            window.location.href = '/login?session=expired';
          }
        }
      } catch {
        // never break the caller's fetch on cleanup errors
      }
      return res;
    };
  }, []);

  return (
    <PwaProvider>
      {!hideChrome && <Navbar />}
      <main className={hideChrome ? 'w-full max-w-full min-w-0 overflow-x-clip' : 'w-full max-w-full min-w-0 overflow-x-clip pt-16 lg:pt-[72px]'}>{children}</main>
      {!hideChrome && <Footer />}
      {showFloatingContact && <FloatingContact />}
      <QuickServicesAssistant />
      <MobileBottomNav />
      <CookieConsent />
      <Toaster position="top-right" />
    </PwaProvider>
  );
}
