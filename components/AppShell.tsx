'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Toaster } from 'react-hot-toast';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CookieConsent from '@/components/CookieConsent';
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
  // /dashboard has its own header + sidebar, so hide the public chrome there
  const hideChrome = pathname
    ? authRoutes.has(pathname) || pathname.startsWith('/dashboard')
    : false;

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <>
      {!hideChrome && <Navbar />}
      <main className={hideChrome ? '' : 'pt-20'}>{children}</main>
      {!hideChrome && <Footer />}
      <CookieConsent />
      <Toaster position="top-right" />
    </>
  );
}
