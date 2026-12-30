'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Building,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileText,
  Headphones,
  Home as HomeIcon,
  IndianRupee,
  Info,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Truck,
  Wrench,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import UserAvatar from '@/components/UserAvatar';

interface Booking {
  _id: string;
  serviceType: string;
  status: string;
  createdAt: string;
  preferredDate?: string;
  preferredTime?: string;
  amount?: number;
  provider?: { name?: string; phone?: string };
  address?: { fullAddress?: string; city?: string; landmark?: string };
  review?: { rating?: number };
}

interface Address {
  _id: string;
  label?: string;
  fullAddress: string;
  city?: string;
  isDefault?: boolean;
}

interface NotifItem {
  _id: string;
  title?: string;
  message?: string;
  type?: string;
  createdAt?: string;
}

const ACTIVE_STATUSES = ['pending', 'accepted', 'on-the-way', 'in-progress'];

const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  pending: {
    label: 'Pending',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  },
  accepted: {
    label: 'Provider Accepted',
    cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  },
  'on-the-way': {
    label: 'On The Way',
    cls: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
  },
  'in-progress': {
    label: 'In Progress',
    cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
  },
  completed: {
    label: 'Completed',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  },
};

function timeAgo(iso?: string) {
  if (!iso) return '';
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function DashboardHomePage() {
  const router = useRouter();
  const API = getApiBaseUrl();
  const { user, isAuthenticated, isLoading } = useAuthStore();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const [bRes, aRes, nRes] = await Promise.allSettled([
        fetch(`${API}/bookings/my-bookings`, { headers }),
        fetch(`${API}/user/addresses`, { headers }),
        fetch(`${API}/user/notifications`, { headers }),
      ]);

      if (bRes.status === 'fulfilled') {
        const d = await bRes.value.json().catch(() => ({}));
        if (d.success && Array.isArray(d.bookings)) setBookings(d.bookings);
      }
      if (aRes.status === 'fulfilled') {
        const d = await aRes.value.json().catch(() => ({}));
        if (d.success && Array.isArray(d.addresses)) setAddresses(d.addresses);
      }
      if (nRes.status === 'fulfilled') {
        const d = await nRes.value.json().catch(() => ({}));
        if (d.success && Array.isArray(d.notifications)) setNotifications(d.notifications);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [API]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.push('/login');
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      void fetchDashboardData();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, fetchDashboardData]);

  const activeBookings = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const completedBookings = bookings.filter((b) => b.status === 'completed');
  const totalSpent = completedBookings.reduce((sum, b) => sum + (b.amount || 0), 0);
  const ratedBookings = bookings.filter((b) => b.review && typeof b.review.rating === 'number');
  const avgRating = ratedBookings.length
    ? (ratedBookings.reduce((s, b) => s + (b.review!.rating || 0), 0) / ratedBookings.length).toFixed(1)
    : null;

  const realActive = activeBookings[0];
  const activeStatus = realActive ? (STATUS_PILL[realActive.status] || STATUS_PILL.pending) : null;
  const activeLocation = realActive
    ? realActive.address?.fullAddress ||
      [realActive.address?.city, realActive.address?.landmark].filter(Boolean).join(', ')
    : '';
  const activeDate = realActive
    ? new Date(realActive.preferredDate || realActive.createdAt).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : '';

  const userName = user?.username || 'there';
  const val = (v: string | number) => (loading ? '…' : v);

  const quickActions = [
    { label: 'Book Now', href: '/booking', icon: CalendarDays, tone: 'bg-blue-50 dark:bg-blue-500/15 text-[#0f62c9] dark:text-[#60a5fa]' },
    { label: 'Bookings', href: '/dashboard/history', icon: FileText, tone: 'bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400' },
    { label: 'Track Live', href: realActive ? `/dashboard/booking/${realActive._id}` : '/dashboard/history', icon: Truck, tone: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
    { label: 'Addresses', href: '/dashboard/addresses', icon: HomeIcon, tone: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400' },
    { label: 'Payments', href: '/dashboard/payments', icon: CreditCard, tone: 'bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400' },
    { label: 'Support', href: '/dashboard/support', icon: Headphones, tone: 'bg-orange-50 dark:bg-orange-500/15 text-[#ea580c] dark:text-[#ff9f5a]' },
  ];

  const statCards = [
    {
      label: 'Active',
      value: val(activeBookings.length),
      href: '/dashboard/history',
      icon: CalendarDays,
      iconBg: 'bg-[#0f62c9] text-white',
      cardCls: 'border-blue-200/80 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-500/10',
    },
    {
      label: 'Completed',
      value: val(completedBookings.length),
      href: '/dashboard/history',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-600 text-white',
      cardCls: 'border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10',
    },
    {
      label: 'Total Spent',
      value: `₹${val(totalSpent.toLocaleString('en-IN'))}`,
      href: '/dashboard/payments',
      icon: IndianRupee,
      iconBg: 'bg-orange-500 text-white',
      cardCls: 'border-orange-200/80 dark:border-orange-500/25 bg-orange-50/70 dark:bg-orange-500/10',
    },
    {
      label: 'Rating',
      value: loading ? '…' : avgRating ?? 'New',
      href: '/dashboard/reviews',
      icon: Star,
      iconBg: 'bg-purple-600 text-white',
      cardCls: 'border-purple-200/80 dark:border-purple-500/25 bg-purple-50/70 dark:bg-purple-500/10',
    },
  ];

  return (
    <div className="w-full max-w-[1440px] mx-auto p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
      {/* ── 1. CLEAN GRADIENT WELCOME CARD (NO BACKGROUND IMAGE) ─────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_58%,#12315f_100%)] p-5 sm:p-8 text-white shadow-xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#ff8a3d]/22 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#0f62c9]/30 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href="/dashboard/settings"
              title="Edit profile & photo"
              className="group relative shrink-0"
            >
              <UserAvatar
                src={user?.profilePic}
                name={userName}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-2 border-white/30 shadow-lg transition group-hover:brightness-95"
                rounded="rounded-2xl"
              />
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-lg bg-[#ff8a3d] text-white ring-2 ring-[#0b192c] shadow">
                <Camera className="h-3.5 w-3.5" />
              </span>
            </Link>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 mb-1.5">
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span>Verified Customer Account</span>
              </div>
              <h1 className="text-xl sm:text-2xl xl:text-3xl font-black tracking-tight leading-tight">
                Welcome back, {userName}!
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-blue-100/85 max-w-lg leading-relaxed">
                Track active jobs, manage saved addresses, view invoices, and book trusted experts in seconds.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg shadow-blue-950/30 hover:opacity-95 active:scale-95 transition whitespace-nowrap"
            >
              <CalendarDays className="h-4 w-4 shrink-0" />
              <span>Book Service</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
            <Link
              href="/dashboard/history"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-white/18 transition whitespace-nowrap"
            >
              <span>Bookings</span>
            </Link>
            <Link
              href="/dashboard/settings"
              title="Edit Profile"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/5 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold text-white/90 hover:bg-white/15 transition whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Profile</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── 2. QUICK ACTIONS GRID ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="min-w-0 flex items-center gap-2.5 rounded-2xl bg-white dark:bg-[#161b22] px-3.5 py-3 shadow-xs border border-slate-200/80 dark:border-white/10 hover:border-[#0f62c9] dark:hover:border-[#4f9cff] hover:shadow-md transition group"
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tone} transition group-hover:scale-105`}>
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* ── 3. FOUR COMPACT STAT CARDS (2-PER-ROW ON MOBILE) ─────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`min-w-0 flex items-center justify-between gap-2 rounded-2xl sm:rounded-3xl border p-3.5 sm:p-5 shadow-xs hover:shadow-md transition group ${card.cardCls}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl shadow-sm ${card.iconBg}`}>
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white leading-none truncate">
                    {card.value}
                  </p>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 truncate">
                    {card.label}
                  </p>
                </div>
              </div>
              <ChevronRight className="hidden sm:block h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* ── 4. MIDDLE: ACTIVE BOOKING & RECENT NOTIFICATIONS ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Active Booking Card */}
        <div className="min-w-0 lg:col-span-8 rounded-3xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-2 bg-[#0b192c] px-4 sm:px-5 py-3.5 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <Truck className="h-4 w-4 text-[#ff9f5a] shrink-0" />
              <span className="font-extrabold text-sm tracking-tight truncate">Your Active Booking</span>
            </div>
            {realActive && activeStatus && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {activeStatus.label}
              </span>
            )}
          </div>

          {realActive ? (
            <div className="p-4 sm:p-6 space-y-5 flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-md">
                    <Wrench className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white capitalize truncate">
                      {realActive.serviceType.replace(/-/g, ' ')}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <span>Provider:</span>
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {realActive.provider?.name || 'Being assigned'}
                      </span>
                      {realActive.provider?.name && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa] shrink-0" />
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {realActive.preferredDate || realActive.preferredTime
                        ? `${activeDate}${realActive.preferredTime ? ` · ${realActive.preferredTime}` : ''}`
                        : `Booked ${new Date(realActive.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                    </p>
                    {activeLocation && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                        <MapPin className="h-3 w-3 text-[#ff8a3d] shrink-0" />
                        <span className="truncate">{activeLocation}</span>
                      </p>
                    )}
                  </div>
                </div>

                {typeof realActive.amount === 'number' && realActive.amount > 0 && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 px-4 py-2 text-left sm:text-right shrink-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Estimate</p>
                    <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                      ₹{realActive.amount}
                    </p>
                  </div>
                )}
              </div>

              {/* Clean Status Progress Bar (no fake background map image) */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3.5 sm:p-4">
                <div className="grid grid-cols-4 gap-2 text-center text-[10px] sm:text-[11px] font-bold">
                  {(['pending', 'accepted', 'on-the-way', 'in-progress'] as const).map((st, idx) => {
                    const currentIdx = ACTIVE_STATUSES.indexOf(realActive.status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={st} className="space-y-1.5 min-w-0">
                        <div className={`h-1.5 w-full rounded-full ${done ? 'bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]' : 'bg-slate-200 dark:bg-white/10'}`} />
                        <span className={`block truncate ${done ? 'text-[#0f62c9] dark:text-[#60a5fa]' : 'text-slate-400'}`}>
                          {st === 'pending' ? 'Booked' : st === 'accepted' ? 'Accepted' : st === 'on-the-way' ? 'On Way' : 'Working'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/booking/${realActive._id}`)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition"
                >
                  <Truck className="h-3.5 w-3.5 shrink-0" />
                  <span>Track Live</span>
                </button>
                {realActive.provider?.phone && (
                  <a
                    href={`tel:${realActive.provider.phone}`}
                    className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Call Pro</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/booking/${realActive._id}`)}
                  className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition"
                >
                  Details
                </button>
              </div>
            </div>
          ) : (
            <div className="p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3 flex-1">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0f62c9] dark:text-[#60a5fa]">
                <Truck className="h-7 w-7" />
              </div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                No active booking right now
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
                When you book a verified plumber, electrician, or cleaner, live status &amp; technician contact appear here.
              </p>
              <Link
                href="/services"
                className="mt-1 inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-2.5 text-xs font-extrabold text-white shadow-md hover:opacity-95 transition"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Browse Services</span>
              </Link>
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="min-w-0 lg:col-span-4 rounded-3xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/10 p-4 sm:p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0f62c9] dark:text-[#60a5fa]" />
              <span>Notifications</span>
            </h2>
            <Link
              href="/dashboard/notifications"
              className="text-xs font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline"
            >
              View All →
            </Link>
          </div>

          <div className="mt-3 space-y-2.5 flex-1">
            {notifications.length === 0 ? (
              <div className="py-10 text-center">
                <Bell className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs text-slate-400">
                  {loading ? 'Loading…' : 'No notifications yet.'}
                </p>
              </div>
            ) : (
              notifications.slice(0, 4).map((n) => {
                const Icon =
                  n.type && /booking/i.test(n.type)
                    ? CalendarDays
                    : n.type && /review/i.test(n.type)
                      ? Star
                      : n.type && /coupon|offer/i.test(n.type)
                        ? Tag
                        : Info;
                return (
                  <div
                    key={n._id}
                    className="flex items-start gap-3 p-2.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-100 dark:border-white/5"
                  >
                    <span className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-500/15 text-[#0f62c9] dark:text-[#60a5fa]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {n.title || n.message}
                      </p>
                      {n.title && n.message && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {n.message}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">{timeAgo(n.createdAt)}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ── 5. BOTTOM GRID ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Recent Bookings */}
        <div className="min-w-0 lg:col-span-5 rounded-3xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/10 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#0f62c9] dark:text-[#60a5fa]" />
              <span>Recent Bookings</span>
            </h2>
            <Link
              href="/dashboard/history"
              className="text-xs font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline"
            >
              View All →
            </Link>
          </div>

          {bookings.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <CalendarDays className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="text-xs text-slate-400">
                {loading ? 'Loading…' : 'No bookings yet — book your first service.'}
              </p>
              <Link
                href="/booking"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f62c9] px-4 py-2 text-xs font-bold text-white hover:opacity-95 transition"
              >
                <Plus className="h-3.5 w-3.5" /> Book Now
              </Link>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="mt-3 space-y-2.5 sm:hidden">
                {bookings.slice(0, 3).map((b) => {
                  const pill = STATUS_PILL[b.status] || STATUS_PILL.pending;
                  return (
                    <Link
                      key={b._id}
                      href={`/dashboard/booking/${b._id}`}
                      className="block rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white capitalize truncate">
                          {b.serviceType.replace(/-/g, ' ')}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${pill.cls}`}>
                          {pill.label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">{b.provider?.name || 'To be assigned'}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">₹{b.amount || 0}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="mt-3 hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100 dark:border-white/10">
                      <th className="font-semibold py-2">Service</th>
                      <th className="font-semibold py-2">Provider</th>
                      <th className="font-semibold py-2">Amount</th>
                      <th className="font-semibold py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {bookings.slice(0, 4).map((b) => {
                      const pill = STATUS_PILL[b.status] || STATUS_PILL.pending;
                      return (
                        <tr
                          key={b._id}
                          onClick={() => router.push(`/dashboard/booking/${b._id}`)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.04] transition"
                        >
                          <td className="py-2.5 font-bold text-slate-900 dark:text-white capitalize">
                            <span className="flex items-center gap-1.5">
                              <Wrench className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa] shrink-0" />
                              <span className="truncate">{b.serviceType.replace(/-/g, ' ')}</span>
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-600 dark:text-slate-300 truncate max-w-[110px]">
                            {b.provider?.name || 'Assigned soon'}
                          </td>
                          <td className="py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                            ₹{b.amount || 0}
                          </td>
                          <td className="py-2.5 text-right">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${pill.cls}`}>
                              {pill.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* My Addresses */}
        <div className="min-w-0 lg:col-span-3 rounded-3xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/10 p-4 sm:p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#ff8a3d]" />
                <span>Addresses</span>
              </h2>
              <Link
                href="/dashboard/addresses"
                className="text-xs font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline"
              >
                Manage →
              </Link>
            </div>

            {addresses.length === 0 ? (
              <div className="py-8 text-center">
                <HomeIcon className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs text-slate-400">
                  {loading ? 'Loading…' : 'No saved addresses yet.'}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {addresses.slice(0, 2).map((addr, idx) => (
                  <div
                    key={addr._id || idx}
                    className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/5"
                  >
                    <span className="mt-0.5 text-[#0f62c9] dark:text-[#60a5fa] shrink-0">
                      {addr.label === 'Office' ? <Building className="h-4 w-4" /> : <HomeIcon className="h-4 w-4" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{addr.label || 'Home'}</span>
                        {addr.isDefault && (
                          <span className="rounded-full bg-blue-100 dark:bg-blue-500/20 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 dark:text-blue-300">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {addr.fullAddress}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/dashboard/addresses"
            className="w-full mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Add Address
          </Link>
        </div>

        {/* Quick Support */}
        <div className="min-w-0 lg:col-span-2 rounded-3xl bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/10 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
              <Headphones className="h-4 w-4 text-[#0f62c9] dark:text-[#60a5fa]" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Quick Help</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              Need help with a booking or OTP? Our Kashmir team is here.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('qs:open-assistant'))}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-2.5 text-xs font-extrabold text-white hover:opacity-95 transition"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Ask Assistant</span>
            </button>
            <Link
              href="/dashboard/support"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#0b192c] dark:bg-white/10 py-2.5 text-xs font-bold text-white hover:opacity-90 transition"
            >
              <Headphones className="h-3.5 w-3.5 shrink-0" />
              <span>Support Desk</span>
            </Link>
          </div>
        </div>

        {/* Coupons & Offers Card (honest link, no fake hardcoded coupon) */}
        <div className="min-w-0 lg:col-span-2 rounded-3xl bg-[linear-gradient(155deg,#0f62c9_0%,#2563eb_55%,#ff8a3d_130%)] p-4 sm:p-5 text-white shadow-lg flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Ticket className="h-5 w-5" />
            </span>
            <h3 className="font-black text-sm leading-tight">Coupons &amp; Loyalty</h3>
            <p className="text-[11px] text-blue-50/90 leading-relaxed">
              View your eligible loyalty rewards and active promo codes.
            </p>
          </div>

          <div className="space-y-1.5">
            <Link
              href="/dashboard/coupons"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-black text-slate-950 hover:bg-slate-100 transition"
            >
              <span>My Coupons</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/offers"
              className="w-full flex items-center justify-center rounded-xl border border-white/30 bg-white/10 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 transition"
            >
              Explore Offers
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
