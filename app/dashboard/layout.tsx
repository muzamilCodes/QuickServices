'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  CalendarDays,
  MapPin,
  CreditCard,
  Star,
  Bell,
  Tag,
  Headphones,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Wrench,
  Home,
  Sparkles,
  Info,
  Mail,
  BriefcaseBusiness,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import UserAvatar from '@/components/UserAvatar';
import InstallAppButton from '@/components/InstallAppButton';
import ThemeToggle from '@/components/ThemeToggle';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/history', label: 'My Bookings', icon: CalendarDays },
  { href: '/dashboard/addresses', label: 'My Addresses', icon: MapPin },
  { href: '/dashboard/payments', label: 'Payments & Invoices', icon: CreditCard },
  { href: '/dashboard/reviews', label: 'My Reviews', icon: Star },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: true },
  { href: '/dashboard/coupons', label: 'Coupons', icon: Tag },
  { href: '/dashboard/support', label: 'Support', icon: Headphones },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

// Providers get their own shell: the customer booking/account pages are not theirs
const PROVIDER_NAV_ITEMS = [
  { href: '/dashboard/provider', label: 'Workspace', icon: BriefcaseBusiness },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: true },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  // The dashboard home belongs to customers; other roles land on their own dashboard
  useEffect(() => {
    if (isLoading || !isAuthenticated || pathname !== '/dashboard') return;
    if (user?.role === 'provider') router.replace('/dashboard/provider');
    else if (user?.isAdmin || user?.role === 'admin') router.replace('/admin');
  }, [isAuthenticated, isLoading, user, pathname, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const token = localStorage.getItem('token');
    const API = getApiBaseUrl();
    fetch(`${API}/user/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.notifications)) {
          const unread = typeof d.unreadCount === 'number' ? d.unreadCount : d.notifications.filter((n: { read?: boolean; isRead?: boolean }) => !n.read && !n.isRead).length;
          setNotifCount(unread > 0 ? unread : 0);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const isActive = (item: (typeof NAV_ITEMS)[0]) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  const userName = user?.username || 'User';

  const isProvider = user?.role === 'provider';
  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
  const navItems = isProvider ? PROVIDER_NAV_ITEMS : NAV_ITEMS;
  const tagline = isProvider ? 'Provider Workspace' : 'Home Support, Faster';

  if (!isLoading && isAuthenticated && pathname === '/dashboard' && (isProvider || isAdmin)) {
    return null;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#f1f5f9] dark:bg-[#090d14] text-slate-800 dark:text-slate-100 antialiased font-sans flex flex-col">
      {/* ── TOP NAVBAR ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0d1117]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-6 lg:px-8">
          {/* Logo & Slogan */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
              aria-label="Toggle menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] shadow-md shadow-blue-500/25 text-white">
                <BriefcaseBusiness className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-sm sm:text-lg font-black tracking-tight text-slate-950 dark:text-white truncate leading-none">
                  QuickServices
                </span>
                <span className="hidden sm:block text-[10px] font-semibold text-slate-400 mt-0.5 tracking-wide truncate">
                  {tagline}
                </span>
              </div>
            </Link>
          </div>

          {/* Center Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-700">
            <Link href="/" className="flex items-center gap-1.5 hover:text-blue-600 transition">
              <Home className="h-4 w-4 text-slate-400" /> Home
            </Link>
            <Link href="/services" className="flex items-center gap-1.5 hover:text-blue-600 transition">
              <Wrench className="h-4 w-4 text-slate-400" /> Services
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </Link>
            <Link href="/offers" className="flex items-center gap-1.5 hover:text-blue-600 transition">
              <Sparkles className="h-4 w-4 text-amber-500" /> Highlights
            </Link>
            <Link href="/about" className="flex items-center gap-1.5 hover:text-blue-600 transition">
              <Info className="h-4 w-4 text-slate-400" /> About
            </Link>
            <Link href="/contact" className="flex items-center gap-1.5 hover:text-blue-600 transition">
              <Mail className="h-4 w-4 text-slate-400" /> Contact
            </Link>
          </nav>

          {/* Right User Bar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
            <InstallAppButton variant="mobile-icon" className="hidden sm:inline-flex" />
            <ThemeToggle className="!h-8 !w-8 sm:!h-9 sm:!w-9" />

            {/* Notification Bell */}
            <Link
              href="/dashboard/notifications"
              className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 transition"
              title="Notifications"
            >
              <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              {notifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white dark:ring-[#0d1117]">
                  {notifCount}
                </span>
              )}
            </Link>

            {/* Profile Avatar & Name */}
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2 rounded-full p-0.5 sm:p-1 sm:pr-3 hover:bg-slate-100 dark:hover:bg-white/10 transition"
            >
              <UserAvatar
                src={user?.profilePic}
                name={userName}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-full border-2 border-white dark:border-white/20 shadow-sm ring-1 ring-slate-200 dark:ring-white/10"
              />
              <span className="hidden sm:inline text-sm font-bold text-slate-900 dark:text-white max-w-[120px] truncate">{userName}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── BODY: SIDEBAR + MAIN CONTENT ───────────────────────────── */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {/* Desktop Sidebar (dark navy background matching screenshot) */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col shrink-0 bg-[#0c1833] text-white self-stretch flex-col justify-between">
          <div className="p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
                    active
                      ? 'bg-[#1a56db] text-white shadow-lg shadow-blue-900/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && notifCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                      {notifCount}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Install App & Logout Button */}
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

          {/* Bottom Clean Kashmir Service Area Card (no background photo) */}
          <div className="p-4 pt-0">
            <div className="rounded-2xl bg-[linear-gradient(135deg,rgba(15,98,201,0.35),rgba(255,138,61,0.22))] p-3.5 text-white border border-white/10 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                <MapPin className="h-3.5 w-3.5 text-[#ff9f5a] shrink-0" />
                <span>Handwara, Kashmir</span>
              </div>
              <p className="text-[11px] text-blue-100/80 leading-snug">
                Verified doorstep experts across Valley districts.
              </p>
            </div>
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
                  <span className="font-black text-lg">QuickServices</span>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-1 rounded-xl bg-white/10 text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
                          active
                            ? 'bg-[#1a56db] text-white shadow-lg'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {item.badge && notifCount > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                            {notifCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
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

              <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-red-400" /> Handwara, Kashmir
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 w-full max-w-full overflow-x-clip overflow-y-auto pb-24 md:pb-0">
          {children}
        </main>
      </div>
    </div>
  );
}
