'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  BriefcaseBusiness,
  ChevronDown,
  House,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  ReceiptText,
  Settings,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import ThemeToggle from '@/components/ThemeToggle';
import { useTheme } from '@/components/ThemeProvider';
import NotificationBell from '@/components/NotificationBell';
import UserAvatar from '@/components/UserAvatar';
import InstallAppButton from '@/components/InstallAppButton';

const mainNavLinks = [
  { name: 'Home', href: '/', icon: House },
  { name: 'Services', href: '/services', icon: Wrench },
  { name: 'Highlights', href: '/offers', icon: Sparkles },
  { name: 'About', href: '/about', icon: Info },
  { name: 'Contact', href: '/contact', icon: MessageSquareText },
];

export default function Navbar() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close user dropdown when clicking outside
  useEffect(() => {
    if (!userMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [userMenuOpen]);

  // Prevent background scroll when mobile menu drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    router.push('/');
  };

  const isPro = user?.role === 'provider';
  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
  const profileHref = isAdmin ? '/admin/settings' : '/dashboard/settings';
  const workspaceHref = isAdmin ? '/admin' : isPro ? '/dashboard/provider' : '/dashboard';
  const workspaceLabel = isAdmin ? 'Admin Portal' : isPro ? 'Pro Workspace' : 'Dashboard';

  const isNavActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 safe-top transition-all duration-300 ${
          isDark
            ? scrolled
              ? 'bg-[#0d1117]/95 shadow-lg shadow-black/40 backdrop-blur-xl border-b border-white/10'
              : 'bg-[#0d1117]/88 backdrop-blur-lg border-b border-white/8'
            : scrolled
              ? 'bg-white/95 shadow-md shadow-slate-900/5 border-b border-slate-200/90 backdrop-blur-xl'
              : 'bg-white/90 border-b border-slate-200/60 backdrop-blur-lg'
        }`}
      >
        <div className="mx-auto flex h-16 lg:h-[72px] max-w-7xl items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-6 lg:px-8">
          {/* ================= 1. Left: Mobile Menu + Brand Logo ================= */}
          <div className="flex flex-1 lg:flex-none items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((curr) => !curr)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className={`flex lg:hidden h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
                isDark
                  ? 'border-white/12 bg-white/6 text-slate-200 hover:bg-white/12'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
            </button>

            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-1.5 sm:gap-2.5 group min-w-0"
            >
              <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-md shadow-blue-500/25 transition-transform duration-200 group-hover:scale-105">
                <BriefcaseBusiness className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span
                  className={`text-sm sm:text-lg font-black tracking-tight leading-none truncate ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  Quick<span className={isDark ? 'text-[#4f9cff]' : 'text-[#0f62c9]'}>Services</span>
                </span>
                <span className="hidden sm:block text-[10px] uppercase tracking-[0.18em] font-bold text-slate-500 dark:text-slate-400 mt-1 leading-none">
                  Home Support, Faster
                </span>
              </div>
            </Link>
          </div>

          {/* ================= 2. Center: Desktop Navigation Pill ================= */}
          <nav
            aria-label="Primary navigation"
            className={`hidden lg:flex items-center gap-0.5 rounded-full border p-1.5 backdrop-blur-md ${
              isDark
                ? 'border-white/10 bg-white/[0.04]'
                : 'border-slate-200/80 bg-slate-100/80 shadow-inner shadow-slate-900/[0.02]'
            }`}
          >
            {mainNavLinks.map(({ name, href, icon: Icon }) => {
              const active = isNavActive(href);
              return (
                <Link
                  key={name}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 xl:px-4 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? isDark
                        ? 'bg-[#0f62c9]/25 text-[#60a5fa] border border-[#4f9cff]/35 shadow-sm'
                        : 'bg-white text-[#0f62c9] border border-blue-200/80 shadow-sm'
                      : isDark
                        ? 'border border-transparent text-slate-300 hover:text-white hover:bg-white/8'
                        : 'border border-transparent text-slate-600 hover:text-slate-950 hover:bg-white/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{name}</span>
                </Link>
              );
            })}
          </nav>

          {/* ================= 3. Right: Desktop Actions ================= */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <InstallAppButton variant="header" />
            <ThemeToggle />

            {!isAuthenticated ? (
              <>
                <Link
                  href="/login"
                  className={`rounded-full px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                    isDark
                      ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-4 xl:px-5 py-2 text-xs font-extrabold text-white shadow-md shadow-blue-500/25 transition hover:opacity-95 active:scale-95 whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Register</span>
                </Link>
              </>
            ) : (
              <>
                <NotificationBell />

                <Link
                  href={workspaceHref}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-95 whitespace-nowrap ${
                    isAdmin
                      ? 'bg-gradient-to-r from-red-600 to-orange-500'
                      : isPro
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)]'
                  }`}
                >
                  {isAdmin ? (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  ) : isPro ? (
                    <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{workspaceLabel}</span>
                </Link>

                {/* Clean Account Dropdown */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((open) => !open)}
                    aria-expanded={userMenuOpen}
                    aria-label="Open account menu"
                    className={`flex items-center gap-2 rounded-full border pl-1 pr-2.5 py-1 text-xs font-bold whitespace-nowrap transition ${
                      isDark
                        ? 'border-white/12 bg-white/6 text-slate-100 hover:bg-white/12'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <UserAvatar
                      src={user?.profilePic}
                      name={user?.username || 'Account'}
                      size={26}
                      className="h-6.5 w-6.5 rounded-full"
                    />
                    <span className="max-w-[96px] xl:max-w-[120px] truncate">
                      {user?.username || 'Account'}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                        userMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {userMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border shadow-2xl z-50 ${
                        isDark
                          ? 'border-white/12 bg-[#161b22] text-slate-100 shadow-black/60'
                          : 'border-slate-200 bg-white text-slate-900 shadow-slate-900/12'
                      }`}
                    >
                      <div
                        className={`px-4 py-3 border-b ${
                          isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-100 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-black truncate">{user?.username || 'Account'}</p>
                          {isAdmin ? (
                            <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-black shrink-0">
                              ADMIN
                            </span>
                          ) : isPro ? (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-black shrink-0">
                              PRO
                            </span>
                          ) : (
                            <span className="rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-[10px] font-black shrink-0">
                              USER
                            </span>
                          )}
                        </div>
                        {user?.email && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {user.email}
                          </p>
                        )}
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <Link
                          href={workspaceHref}
                          onClick={() => setUserMenuOpen(false)}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                            isDark ? 'hover:bg-white/8' : 'hover:bg-slate-100'
                          }`}
                        >
                          <LayoutDashboard className="h-4 w-4 text-[#0f62c9] dark:text-[#4f9cff]" />
                          <span>{workspaceLabel}</span>
                        </Link>
                        {!isAdmin && !isPro && (
                          <Link
                            href="/dashboard/history"
                            onClick={() => setUserMenuOpen(false)}
                            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                              isDark ? 'hover:bg-white/8' : 'hover:bg-slate-100'
                            }`}
                          >
                            <ReceiptText className="h-4 w-4 text-[#ff8a3d]" />
                            <span>My Bookings</span>
                          </Link>
                        )}
                        <Link
                          href={profileHref}
                          onClick={() => setUserMenuOpen(false)}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                            isDark ? 'hover:bg-white/8' : 'hover:bg-slate-100'
                          }`}
                        >
                          <Settings className="h-4 w-4 text-slate-400" />
                          <span>Profile &amp; Settings</span>
                        </Link>
                        <div className={`my-1 border-t ${isDark ? 'border-white/8' : 'border-slate-100'}`} />
                        <button
                          type="button"
                          onClick={handleLogout}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 transition ${
                            isDark ? 'hover:bg-rose-500/12' : 'hover:bg-rose-50'
                          }`}
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* ================= 4. Mobile / Tablet Right Actions ================= */}
          <div className="flex items-center gap-1 sm:gap-2 lg:hidden shrink-0">
            <InstallAppButton variant="mobile-icon" className="!h-8 !w-8 sm:!h-9 sm:!w-auto !px-0 sm:!px-2.5 !rounded-xl" />
            <ThemeToggle className="!h-8 !w-8 sm:!h-9 sm:!w-9" />
            {isAuthenticated ? (
              <>
                <NotificationBell />
                <Link
                  href={workspaceHref}
                  aria-label={workspaceLabel}
                  className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full ring-2 ring-blue-500/20 overflow-hidden"
                >
                  <UserAvatar
                    src={user?.profilePic}
                    name={user?.username || 'Account'}
                    size={36}
                    className="h-8 w-8 sm:h-9 sm:w-9 rounded-full"
                  />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-8 sm:h-9 items-center rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-2.5 sm:px-3 text-xs font-extrabold text-white shadow-sm whitespace-nowrap active:scale-95 transition"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ================= 5. Mobile Slide-Out Navigation Drawer ================= */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
        >
          {/* Backdrop */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
          />

          {/* Drawer Panel */}
          <aside
            className={`relative z-10 flex h-[100dvh] w-[86vw] max-w-[340px] flex-col shadow-2xl ${
              isDark ? 'bg-[#0d1117] text-white' : 'bg-white text-slate-900'
            }`}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between bg-[#0b192c] px-4 py-4 text-white safe-top border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                {isAuthenticated ? (
                  <UserAvatar
                    src={user?.profilePic}
                    name={user?.username || 'User'}
                    size={36}
                    className="h-9 w-9 rounded-full ring-2 ring-white/25 shrink-0"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)]">
                    <BriefcaseBusiness className="h-4.5 w-4.5 text-white" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate leading-tight">
                    {isAuthenticated ? `Hello, ${user?.username || 'User'}` : 'QuickServices'}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {isAuthenticated
                      ? isAdmin
                        ? 'Admin Control Panel'
                        : isPro
                          ? 'Verified Provider'
                          : 'Customer Account'
                      : 'Verified Home Services'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Scroll Body */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {/* Install App Prominent CTA */}
              <InstallAppButton variant="drawer" onAction={() => setMobileMenuOpen(false)} />

              {/* Primary Navigation */}
              <div className="space-y-1">
                <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Explore
                </p>
                {mainNavLinks.map(({ name, href, icon: Icon }) => {
                  const active = isNavActive(href);
                  return (
                    <Link
                      key={name}
                      href={href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                        active
                          ? isDark
                            ? 'bg-[#0f62c9]/20 text-[#60a5fa] border border-[#4f9cff]/30'
                            : 'bg-blue-50 text-[#0f62c9] border border-blue-200/80'
                          : isDark
                            ? 'text-slate-200 hover:bg-white/6'
                            : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span>{name}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Quick Booking & Account Links */}
              <div
                className={`space-y-1 pt-3 border-t ${
                  isDark ? 'border-white/10' : 'border-slate-100'
                }`}
              >
                <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Quick Actions
                </p>
                <Link
                  href="/booking"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    isDark ? 'text-slate-200 hover:bg-white/6' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <BriefcaseBusiness className="h-4.5 w-4.5 text-[#ff8a3d] shrink-0" />
                  <span>Book a Service</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new CustomEvent('qs:open-assistant'));
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition text-left ${
                    isDark ? 'text-slate-200 hover:bg-white/6' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Sparkles className="h-4.5 w-4.5 text-[#0f62c9] dark:text-[#4f9cff] shrink-0" />
                  <span>Ask Assistant (Voice &amp; Chat)</span>
                </button>
                {isAuthenticated && !isAdmin && !isPro && (
                  <Link
                    href="/dashboard/history"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                      isDark ? 'text-slate-200 hover:bg-white/6' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ReceiptText className="h-4.5 w-4.5 text-[#0f62c9] dark:text-[#4f9cff] shrink-0" />
                    <span>My Bookings</span>
                  </Link>
                )}
                <Link
                  href="/providers"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    isDark ? 'text-slate-200 hover:bg-white/6' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <UserPlus className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                  <span>Become a Provider</span>
                </Link>
              </div>
            </div>

            {/* Drawer Footer */}
            <div
              className={`border-t p-3.5 safe-bottom space-y-2 ${
                isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-100 bg-slate-50/70'
              }`}
            >
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      router.push(workspaceHref);
                    }}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-white shadow-sm ${
                      isAdmin
                        ? 'bg-gradient-to-r from-red-600 to-orange-500'
                        : isPro
                          ? 'bg-emerald-600'
                          : 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)]'
                    }`}
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>{workspaceLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl border py-2.5 text-sm font-bold text-rose-600 dark:text-rose-400 transition ${
                      isDark
                        ? 'border-rose-500/30 bg-rose-500/10'
                        : 'border-rose-200 bg-rose-50'
                    }`}
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      router.push('/login');
                    }}
                    className={`flex items-center justify-center rounded-2xl border py-2.5 text-sm font-bold transition ${
                      isDark
                        ? 'border-white/15 bg-white/6 text-slate-100'
                        : 'border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      router.push('/register');
                    }}
                    className="flex items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-2.5 text-sm font-extrabold text-white shadow-md shadow-blue-500/20"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
