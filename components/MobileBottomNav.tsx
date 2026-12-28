'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarPlus, House, ReceiptText, User, Wrench } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const HIDDEN_PREFIXES = [
  '/admin',
  '/login',
  '/register',
  '/otp',
  '/forgot-password',
  '/reset-password',
  '/offline',
  '/dashboard/booking/',
];

export default function MobileBottomNav() {
  const pathname = usePathname() || '/';
  const { user, isAuthenticated } = useAuthStore();

  const shouldHide = HIDDEN_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (shouldHide) return null;

  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
  const isProvider = user?.role === 'provider';
  const accountHref = !isAuthenticated
    ? '/login'
    : isAdmin
      ? '/admin'
      : isProvider
        ? '/dashboard/provider'
        : '/dashboard';

  const isHome = pathname === '/';
  const isServices = pathname === '/services' || pathname.startsWith('/services/');
  const isBook = pathname === '/booking' || pathname === '/dashboard/booking';
  const isBookings = pathname === '/history' || pathname.startsWith('/dashboard/history');
  const isAccount =
    pathname === '/dashboard' ||
    pathname === '/dashboard/home' ||
    pathname === '/dashboard/settings' ||
    pathname === '/dashboard/profile' ||
    pathname === '/profile' ||
    pathname.startsWith('/dashboard/provider');

  const activeClass = 'text-[#0f62c9] dark:text-[#4f9cff] font-bold';
  const inactiveClass = 'text-slate-600 dark:text-slate-400 hover:text-[#0f62c9] dark:hover:text-[#4f9cff]';

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden safe-bottom select-none bg-white/98 dark:bg-[#0d1117]/98 border-t border-slate-200/90 dark:border-white/10 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-lg"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1.5 py-1">
        {/* Home */}
        <Link
          href="/"
          className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-xl py-1 transition-colors ${
            isHome ? activeClass : inactiveClass
          }`}
        >
          {isHome && (
            <span className="absolute top-0 h-1 w-7 rounded-b-full bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
          )}
          <House className="h-5 w-5" strokeWidth={isHome ? 2.4 : 1.9} />
          <span className="mt-0.5 text-[10px] tracking-tight whitespace-nowrap">Home</span>
        </Link>

        {/* Services */}
        <Link
          href="/services"
          className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-xl py-1 transition-colors ${
            isServices ? activeClass : inactiveClass
          }`}
        >
          {isServices && (
            <span className="absolute top-0 h-1 w-7 rounded-b-full bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
          )}
          <Wrench className="h-5 w-5" strokeWidth={isServices ? 2.4 : 1.9} />
          <span className="mt-0.5 text-[10px] tracking-tight whitespace-nowrap">Services</span>
        </Link>

        {/* Center CTA: Book Now */}
        <Link
          href="/booking"
          aria-label="Book a Service"
          className="relative flex min-h-[50px] flex-col items-center justify-center rounded-xl py-1 font-bold text-[#0f62c9] dark:text-[#4f9cff] active:scale-95 transition-transform"
        >
          <span className={`-mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-white shadow-md shadow-blue-500/30 ${
            isBook
              ? 'bg-[linear-gradient(135deg,#0b4bb0,#ea580c)] ring-2 ring-blue-300'
              : 'bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)]'
          }`}>
            <CalendarPlus className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <span className="mt-0.5 text-[10px] leading-none tracking-tight whitespace-nowrap">Book</span>
        </Link>

        {/* My Bookings */}
        <Link
          href="/dashboard/history"
          className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-xl py-1 transition-colors ${
            isBookings ? activeClass : inactiveClass
          }`}
        >
          {isBookings && (
            <span className="absolute top-0 h-1 w-7 rounded-b-full bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
          )}
          <ReceiptText className="h-5 w-5" strokeWidth={isBookings ? 2.4 : 1.9} />
          <span className="mt-0.5 text-[10px] tracking-tight whitespace-nowrap">Bookings</span>
        </Link>

        {/* Account */}
        <Link
          href={accountHref}
          className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-xl py-1 transition-colors ${
            isAccount ? activeClass : inactiveClass
          }`}
        >
          {isAccount && (
            <span className="absolute top-0 h-1 w-7 rounded-b-full bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
          )}
          <User className="h-5 w-5" strokeWidth={isAccount ? 2.4 : 1.9} />
          <span className="mt-0.5 text-[10px] tracking-tight whitespace-nowrap">Account</span>
        </Link>
      </div>
    </nav>
  );
}
