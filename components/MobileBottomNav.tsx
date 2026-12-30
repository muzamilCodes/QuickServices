'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  BriefcaseBusiness,
  CalendarPlus,
  ClipboardList,
  House,
  LayoutDashboard,
  ReceiptText,
  Settings,
  User,
  Wrench,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const HIDDEN_PREFIXES = [
  '/login',
  '/register',
  '/otp',
  '/forgot-password',
  '/reset-password',
  '/offline',
  '/dashboard/booking/',
];

type NavTab = {
  href: string;
  label: string;
  icon: typeof House;
  active: boolean;
  center?: boolean;
};

export default function MobileBottomNav() {
  const pathname = usePathname() || '/';
  const { user, isAuthenticated } = useAuthStore();

  const shouldHide = HIDDEN_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (shouldHide) return null;

  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
  const isProvider = user?.role === 'provider';
  const onAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  if (onAdminRoute && (!isAuthenticated || !isAdmin)) return null;
  const onProviderDashboard =
    pathname.startsWith('/dashboard/provider') || (isProvider && pathname.startsWith('/dashboard'));

  let tabs: NavTab[];

  if (onAdminRoute) {
    tabs = [
      {
        href: '/',
        label: 'Home',
        icon: House,
        active: pathname === '/',
      },
      {
        href: '/admin',
        label: 'Admin',
        icon: LayoutDashboard,
        active: pathname === '/admin',
      },
      {
        href: '/admin/providers',
        label: 'Providers',
        icon: BriefcaseBusiness,
        active: pathname.startsWith('/admin/providers'),
        center: true,
      },
      {
        href: '/admin/booking',
        label: 'Bookings',
        icon: ClipboardList,
        active: pathname.startsWith('/admin/booking'),
      },
      {
        href: '/admin/settings',
        label: 'Profile',
        icon: User,
        active: pathname.startsWith('/admin/settings'),
      },
    ];
  } else if (onProviderDashboard) {
    tabs = [
      {
        href: '/',
        label: 'Home',
        icon: House,
        active: pathname === '/',
      },
      {
        href: '/services',
        label: 'Services',
        icon: Wrench,
        active: pathname === '/services' || pathname.startsWith('/services/'),
      },
      {
        href: '/dashboard/provider',
        label: 'Jobs',
        icon: BriefcaseBusiness,
        active: pathname.startsWith('/dashboard/provider'),
        center: true,
      },
      {
        href: '/dashboard/notifications',
        label: 'Alerts',
        icon: Bell,
        active: pathname.startsWith('/dashboard/notifications'),
      },
      {
        href: '/dashboard/settings',
        label: 'Settings',
        icon: Settings,
        active: pathname.startsWith('/dashboard/settings'),
      },
    ];
  } else {
    const accountHref = !isAuthenticated
      ? '/login'
      : isAdmin
        ? '/admin'
        : isProvider
          ? '/dashboard/provider'
          : '/dashboard';

    tabs = [
      {
        href: '/',
        label: 'Home',
        icon: House,
        active: pathname === '/',
      },
      {
        href: '/services',
        label: 'Services',
        icon: Wrench,
        active: pathname === '/services' || pathname.startsWith('/services/'),
      },
      {
        href: '/booking',
        label: 'Book',
        icon: CalendarPlus,
        active: pathname === '/booking' || pathname === '/dashboard/booking',
        center: true,
      },
      {
        href: '/dashboard/history',
        label: 'Bookings',
        icon: ReceiptText,
        active: pathname === '/history' || pathname.startsWith('/dashboard/history'),
      },
      {
        href: accountHref,
        label: 'Account',
        icon: User,
        active:
          pathname === '/dashboard' ||
          pathname === '/dashboard/home' ||
          pathname === '/dashboard/settings' ||
          pathname === '/dashboard/profile' ||
          pathname === '/profile',
      },
    ];
  }

  const activeClass = 'text-[#0f62c9] dark:text-[#4f9cff] font-bold';
  const inactiveClass = 'text-slate-600 dark:text-slate-400 hover:text-[#0f62c9] dark:hover:text-[#4f9cff]';

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden safe-bottom select-none bg-white/98 dark:bg-[#0d1117]/98 border-t border-slate-200/90 dark:border-white/10 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-lg"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1 pt-1.5 pb-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          if (tab.center) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-label={tab.label}
                className="relative flex flex-col items-center justify-end gap-1 rounded-xl pb-0.5 font-bold text-[#0f62c9] dark:text-[#4f9cff] active:scale-95 transition-transform"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md shadow-blue-500/30 ${
                    tab.active
                      ? 'bg-[linear-gradient(135deg,#0b4bb0,#ea580c)] ring-2 ring-blue-300 dark:ring-blue-400/60'
                      : 'bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.3} />
                </span>
                <span className="text-[10px] leading-tight tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative flex min-h-[48px] flex-col items-center justify-end gap-1 rounded-xl pb-0.5 transition-colors ${
                tab.active ? activeClass : inactiveClass
              }`}
            >
              {tab.active && (
                <span className="absolute -top-1.5 h-1 w-7 rounded-b-full bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
              )}
              <Icon className="h-5 w-5" strokeWidth={tab.active ? 2.4 : 1.9} />
              <span className="text-[10px] leading-tight tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
