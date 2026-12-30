'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  ClipboardList,
  Wrench,
  BriefcaseBusiness,
  Tag,
  UsersRound,
  ShieldCheck,
  Headphones,
  House,
  CircleAlert,
  LogOut,
  Menu,
  X,
  UserCog,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import UserAvatar from '@/components/UserAvatar';
import InstallAppButton from '@/components/InstallAppButton';
import ThemeToggle from '@/components/ThemeToggle';

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/booking', label: 'All Bookings', icon: ClipboardList },
  { href: '/admin/services', label: 'Services', icon: Wrench },
  { href: '/admin/providers', label: 'Providers', icon: BriefcaseBusiness },
  { href: '/admin/offers', label: 'Offers', icon: Tag },
  { href: '/admin/users', label: 'Users', icon: UsersRound },
  { href: '/admin/deletions', label: 'Deletion Requests', icon: ShieldCheck },
  { href: '/admin/contacts', label: 'Contacts', icon: Headphones },
  { href: '/admin/complaints', label: 'Complaints', icon: CircleAlert },
  { href: '/admin/settings', label: 'My Profile', icon: UserCog },
  { href: '/', label: 'Home Page', icon: House, exact: true },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const hasValidToken = Boolean(
      token && token !== 'null' && token !== 'undefined' && token.trim().length > 10
    );
    if (!hasValidToken || (!isLoading && !isAuthenticated)) {
      router.replace('/login');
      return;
    }
    if (!isLoading && isAuthenticated && !isAdmin && pathname !== '/admin') {
      router.replace(user?.role === 'provider' ? '/dashboard/provider' : '/dashboard');
    }
  }, [isAuthenticated, isLoading, isAdmin, user?.role, pathname, router]);

  const isActive = (item: (typeof NAV_ITEMS)[0]) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  const adminName = user?.username || 'Admin';

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  // Never show any admin UI while checking auth or redirecting to /login
  if (isLoading || !isAuthenticated) {
    return null;
  }

  // Non-admins visiting /admin only see the page guard (never the admin chrome)
  if (!isAdmin) {
    return pathname === '/admin' ? <>{children}</> : null;
  }

  const renderNavLinks = (onClick?: () => void) =>
    NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const active = isActive(item);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onClick}
          className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
            active
              ? 'bg-[#1a56db] text-white shadow-lg shadow-blue-900/40'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className="flex-1 truncate">{item.label}</span>
        </Link>
      );
    });

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-slate-800 dark:bg-[#090d14] dark:text-slate-100 antialiased font-sans flex flex-col">
      {/* ── TOP NAVBAR ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white dark:bg-[#0d1117] border-b border-slate-200/80 dark:border-white/10 shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 shrink-0"
              aria-label="Toggle menu"
            >
              <Menu className="h-6 w-6" />
            </button>

            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-slate-900 to-blue-800 shadow-md shadow-blue-900/25 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="block truncate text-base sm:text-lg font-black tracking-tight text-slate-950 dark:text-white">QuickServices</span>
                <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 -mt-1 tracking-wide">Admin Panel</span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition"
              title="Open QuickServices Home Page"
            >
              <House className="h-3.5 w-3.5" />
              <span>Home</span>
            </Link>
            <ThemeToggle />
            <InstallAppButton variant="mobile-icon" className="hidden sm:inline-flex" />
            <Link href="/admin/settings" className="flex items-center gap-2.5 rounded-full transition hover:opacity-80 pl-0.5" title="Edit profile & photo">
              <UserAvatar
                src={user?.profilePic}
                name={adminName}
                className="h-9 w-9 rounded-full border-2 border-white dark:border-slate-700 shadow-sm ring-1 ring-slate-200 dark:ring-white/15"
              />
              <span className="hidden sm:inline text-sm font-bold text-slate-900 dark:text-slate-100">{adminName}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── BODY: SIDEBAR + MAIN CONTENT ──────────────────────────── */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        <aside className="hidden lg:flex lg:w-64 lg:flex-col shrink-0 bg-[#0c1833] text-white self-stretch justify-between">
          <div className="p-4 space-y-1">
            {renderNavLinks()}
            <div className="pt-2 space-y-2">
              <InstallAppButton variant="sidebar" />
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 transition-all border border-white/5"
              >
                <LogOut className="h-5 w-5 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
          <div className="p-4 pt-0">
            <p className="text-[11px] text-slate-500 border-t border-white/5 pt-3">Restricted — admin access only</p>
          </div>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <div
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-[#0c1833] text-white p-4 shadow-2xl flex flex-col justify-between gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-3">
                  <span className="font-black text-lg">Admin Panel</span>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-1 rounded-xl bg-white/10 text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {renderNavLinks(() => setSidebarOpen(false))}
                  <InstallAppButton variant="sidebar" onAction={() => setSidebarOpen(false)} />
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    <LogOut className="h-5 w-5 shrink-0" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 overflow-x-clip overflow-y-auto pb-24 md:pb-0">{children}</main>
      </div>
    </div>
  );
}
