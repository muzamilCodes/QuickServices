'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, BriefcaseBusiness, CalendarDays, Camera, CircleAlert, ClipboardList, Headphones, IndianRupee, RefreshCw, ShieldCheck, Tag, UsersRound, Wallet, Wrench } from 'lucide-react';
import { servicesById } from '@/lib/services';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import UserAvatar from '@/components/UserAvatar';

interface AdminStats {
  totalUsers: number;
  totalBookings: number;
  pendingBookings: number;
  completedBookings: number;
  totalProviders: number;
  pendingProviders: number;
}

interface Booking {
  _id: string;
  serviceType: string;
  status: string;
  customerName?: string;
  customerPhone?: string;
  createdAt: string;
  provider?: {
    name: string;
    phone: string;
  };
  address?: {
    fullAddress?: string;
    city?: string;
    pincode?: string;
    landmark?: string;
  };
  user?: {
    username?: string;
    email?: string;
    mobile?: string;
  };
}

interface ProviderRevenue {
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalEarnings: number;
  completedEarnings: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: 'paid' | 'pending';
  lastPaymentDate?: string | null;
}

interface Provider {
  _id: string;
  name: string;
  phone: string;
  category?: string;
  services?: string[];
  isApproved: boolean;
  isAvailable: boolean;
  rating?: number;
  revenue?: ProviderRevenue;
}

interface UserRow {
  _id: string;
  username: string;
  email: string;
  isAdmin?: boolean;
  isActive?: boolean;
  createdAt?: string;
}

interface ContactRow {
  _id: string;
  name: string;
  topic: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
}

interface AnalyticsData {
  todayBookings?: number;
  totalRevenue?: number;
  completedRevenue?: number;
  providerTotalRevenue?: number;
  totalPaid?: number;
  totalPending?: number;
  monthlyBookings?: number;
  cancellationRate?: number | null;
}

const API_URL = getApiBaseUrl();

const statCards = [
  { key: 'totalUsers', label: 'Users', icon: UsersRound },
  { key: 'totalBookings', label: 'Bookings', icon: ClipboardList },
  { key: 'pendingBookings', label: 'Pending', icon: CircleAlert },
  { key: 'completedBookings', label: 'Completed', icon: BadgeCheck },
  { key: 'totalProviders', label: 'Providers', icon: BriefcaseBusiness },
  { key: 'pendingProviders', label: 'Provider approvals', icon: ShieldCheck },
] as const;

const bookingStatuses = ['pending', 'accepted', 'on-the-way', 'in-progress', 'completed', 'cancelled'];

export default function AdminPage() {
  const router = useRouter();
  const { user: authUser, isAuthenticated, isLoading } = useAuthStore();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
    'Content-Type': 'application/json',
  });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setMessage('');

    try {
      const verifyRes = await fetch(`${API_URL}/user/verify/admin`, { headers: getHeaders() });
      const verifyData = (await verifyRes.json()) as { success?: boolean; message?: string };

      if (!verifyData.success) {
        setAuthorized(false);
        setMessage(verifyData.message || 'Admin access required.');
        return;
      }

      setAuthorized(true);

      const [dashboardRes, bookingsRes, providersRes, usersRes, contactsRes, analyticsRes] = await Promise.all([
        fetch(`${API_URL}/admin/dashboard`, { headers: getHeaders() }),
        fetch(`${API_URL}/admin/bookings?limit=8`, { headers: getHeaders() }),
        fetch(`${API_URL}/admin/providers`, { headers: getHeaders() }),
        fetch(`${API_URL}/user/getAll`, { headers: getHeaders() }),
        fetch(`${API_URL}/admin/contacts?limit=6`, { headers: getHeaders() }),
        fetch(`${API_URL}/admin/analytics`, { headers: getHeaders() }),
      ]);

      const dashboardData = (await dashboardRes.json()) as { success?: boolean; stats?: AdminStats };
      const bookingsData = (await bookingsRes.json()) as { success?: boolean; bookings?: Booking[] };
      const providersData = (await providersRes.json()) as { success?: boolean; providers?: Provider[] };
      const usersData = (await usersRes.json()) as { success?: boolean; data?: UserRow[] };
      const contactsData = (await contactsRes.json()) as { success?: boolean; contacts?: ContactRow[] };
      const analyticsData = (await analyticsRes.json()) as { success?: boolean; analytics?: AnalyticsData };

      if (dashboardData.success && dashboardData.stats) setStats(dashboardData.stats);
      if (bookingsData.success && bookingsData.bookings) setBookings(bookingsData.bookings);
      if (providersData.success && providersData.providers) setProviders(providersData.providers);
      if (usersData.success && usersData.data) setUsers(usersData.data);
      if (contactsData.success && contactsData.contacts) setContacts(contactsData.contacts);
      if (analyticsData.success && analyticsData.analytics) setAnalytics(analyticsData.analytics);
    } catch {
      setMessage('Unable to load admin dashboard. Check that the backend server is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  const updateBookingStatus = async (bookingId: string, status: string) => {
    setMessage('');

    try {
      const res = await fetch(`${API_URL}/admin/bookings/${bookingId}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string; booking?: Booking };

      if (!data.success) {
        setMessage(data.message || 'Unable to update booking status.');
        return;
      }

      setBookings((current) =>
        current.map((booking) =>
          booking._id === bookingId ? { ...booking, status: data.booking?.status || status } : booking,
        ),
      );

      if (stats) {
        setStats({
          ...stats,
          pendingBookings: status === 'pending'
            ? stats.pendingBookings
            : Math.max(0, stats.pendingBookings - (bookings.find((booking) => booking._id === bookingId)?.status === 'pending' ? 1 : 0)),
          completedBookings: stats.completedBookings
            + (status === 'completed' ? 1 : 0)
            - (bookings.find((booking) => booking._id === bookingId)?.status === 'completed' && status !== 'completed' ? 1 : 0),
        });
      }
    } catch {
      setMessage('Status update failed. Check backend server.');
    }
  };

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token || (!isLoading && !isAuthenticated)) {
      router.replace('/login');
      return;
    }

    if (isAuthenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadAdminData();
    }
  }, [isAuthenticated, isLoading, loadAdminData, router]);

  if (isLoading || !isAuthenticated) {
    return null;
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-slate-500 dark:text-slate-300">Loading admin dashboard...</div>;
  }

  const claimAdminAccess = async () => {
    try {
      const res = await fetch(`${API_URL}/user/init-first-admin`, {
        method: 'POST',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (data.success && data.payload) {
        localStorage.setItem('user', JSON.stringify(data.payload));
        useAuthStore.getState().checkAuth();
        void loadAdminData();
      } else {
        setMessage(data.message || 'Could not initialize admin.');
      }
    } catch {
      setMessage('Error connecting to backend.');
    }
  };

  if (!authorized) {
    return (
      <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl rounded-[30px] border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-8 text-center shadow-xl shadow-slate-100 dark:shadow-none">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-6 text-3xl font-semibold text-slate-950 dark:text-white">Admin access needed</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
            {message || 'Your account is logged in, but it is not marked as admin yet.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={claimAdminAccess}
              className="rounded-full bg-gradient-to-r from-orange-500 to-red-500 px-6 py-3 text-sm font-medium text-white shadow-md hover:opacity-95"
            >
              Activate Admin Access
            </button>
            <button
              onClick={() => router.push('/')}
              className="rounded-full border border-slate-300 dark:border-white/20 px-6 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10"
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-3 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="rounded-[28px] sm:rounded-[32px] bg-slate-950 border border-slate-800 dark:border-white/10 p-5 sm:p-8 text-white shadow-2xl shadow-slate-200 dark:shadow-black/40">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <Link href="/admin/settings" title="Edit profile & photo" className="group relative shrink-0">
                <UserAvatar
                  src={authUser?.profilePic}
                  name={authUser?.username || 'Admin'}
                  className="h-16 w-16 rounded-full border-2 border-white/25 shadow-lg"
                />
                <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white ring-2 ring-slate-950 transition group-hover:scale-110">
                  <Camera className="h-3 w-3" />
                </span>
              </Link>
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-slate-400">Admin dashboard</p>
                <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">Welcome, {authUser?.username || 'Admin'}</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                  Manage bookings, services, providers, offers, users, complaints, and contact messages from one place.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                href="/admin/settings"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <Camera className="h-4 w-4" />
                Edit Profile
              </Link>
              <button
                onClick={() => void loadAdminData()}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </div>
        </section>

        <section className="mt-6 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { href: '/admin/booking', label: 'Bookings', icon: ClipboardList },
            { href: '/admin/services', label: 'Services', icon: Wrench },
            { href: '/admin/providers', label: 'Providers', icon: BriefcaseBusiness },
            { href: '/admin/offers', label: 'Offers', icon: Tag },
            { href: '/admin/users', label: 'Users', icon: UsersRound },
            { href: '/admin/deletions', label: 'Deletions', icon: ShieldCheck },
            { href: '/admin/contacts', label: 'Contacts', icon: Headphones },
            { href: '/admin/complaints', label: 'Complaints', icon: CircleAlert },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 dark:hover:border-blue-500/50 hover:shadow-md"
            >
              <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{label}</span>
            </Link>
          ))}
        </section>


        {stats && (
          <section className="mt-8 grid gap-4 sm:gap-5 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {statCards.map(({ key, label, icon: Icon }) => (
              <div key={key} className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
                <Icon className="h-5 w-5 text-blue-700 dark:text-blue-400" />
                <p className="mt-4 text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">{stats[key]}</p>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">{label}</p>
              </div>
            ))}
          </section>
        )}

        {analytics && (
          <section className="mt-6 space-y-4">
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
                <CalendarDays className="h-5 w-5 text-orange-500 dark:text-orange-400" />
                <p className="mt-3 text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">{analytics.todayBookings ?? 0}</p>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Today&apos;s Bookings</p>
              </div>
              <div className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
                <IndianRupee className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-3 text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">₹{(analytics.totalRevenue ?? 0).toLocaleString('en-IN')}</p>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Total Revenue (excl. cancelled)</p>
              </div>
              <div className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
                <BadgeCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <p className="mt-3 text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">{analytics.monthlyBookings ?? 0}</p>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">This Month</p>
              </div>
              <div className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
                <CircleAlert className="h-5 w-5 text-rose-500 dark:text-rose-400" />
                <p className="mt-3 text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">{analytics.cancellationRate != null ? `${analytics.cancellationRate}%` : '0%'}</p>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Cancellation Rate</p>
              </div>
            </div>

            <div className="rounded-[24px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-lg shadow-slate-100 dark:shadow-none">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">Provider Revenue &amp; Payouts</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Live totals synced with MongoDB bookings. Cancelled bookings are excluded.</p>
                  </div>
                </div>
                <Link
                  href="/admin/providers"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition self-start sm:self-auto"
                >
                  <span>Manage Payouts</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Provider Revenue</p>
                  <p className="mt-1 text-xl font-black text-slate-950 dark:text-white">₹{(analytics.providerTotalRevenue ?? 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Amount Paid</p>
                  <p className="mt-1 text-xl font-black text-emerald-800 dark:text-emerald-300">₹{(analytics.totalPaid ?? 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Amount Pending</p>
                  <p className="mt-1 text-xl font-black text-amber-800 dark:text-amber-300">₹{(analytics.totalPending ?? 0).toLocaleString('en-IN')}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {message && (
          <div className="mt-6 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            {message}
          </div>
        )}

        <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div className="min-w-0 rounded-[28px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-6 shadow-xl shadow-slate-100 dark:shadow-none">
            <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">Recent bookings</h2>
            <div className="mt-5 space-y-4">
              {bookings.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 dark:bg-[#0f1419] p-4 text-sm text-slate-600 dark:text-slate-300">No bookings found yet.</p>
              ) : (
                bookings.map((booking) => (
                  <div key={booking._id} className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-950 dark:text-white">
                          {servicesById[booking.serviceType]?.icon || '🧰'} {servicesById[booking.serviceType]?.name || booking.serviceType}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                          {booking.customerName || booking.user?.username || 'Customer'} · {booking.user?.email || 'No email'}
                        </p>
                        
                        {/* Customer Phone */}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Customer Phone:</span>
                          <a
                            href={`tel:${booking.customerPhone || booking.user?.mobile}`}
                            className="rounded-lg bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 font-mono text-xs font-bold text-blue-700 dark:text-blue-300 hover:underline"
                          >
                            📞 {booking.customerPhone || booking.user?.mobile || 'Not provided'}
                          </a>
                        </div>

                        {/* Assigned Provider */}
                        {booking.provider && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Assigned Specialist:</span>
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{booking.provider.name}</span>
                            <a
                              href={`tel:${booking.provider.phone}`}
                              className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                            >
                              ({booking.provider.phone})
                            </a>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 sm:items-end">
                        <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-700 dark:text-blue-300">{booking.status}</span>
                        <select
                          value={booking.status}
                          onChange={(event) => void updateBookingStatus(booking._id, event.target.value)}
                          className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-100 outline-none transition focus:border-blue-500"
                        >
                          {bookingStatuses.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Exact Location & Google Maps Link */}
                    <div className="mt-3 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-[#161b22] px-4 py-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900 dark:text-white">📍 Exact Service Location</p>
                        {booking.address?.fullAddress && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${booking.address.fullAddress}, ${booking.address.city || ''} ${booking.address.pincode || ''}`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            🗺️ Open in Google Maps
                          </a>
                        )}
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-200">
                        {booking.address?.fullAddress || 'Address not available'}
                        {booking.address?.landmark ? `, Near ${booking.address.landmark}` : ''}
                        {booking.address?.city ? `, ${booking.address.city}` : ''}
                        {booking.address?.pincode ? ` - ${booking.address.pincode}` : ''}
                      </p>
                    </div>

                    <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(booking.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[28px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-6 shadow-xl shadow-slate-100 dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">Providers</h2>
                <Link href="/admin/providers" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
                  View all ({providers.length})
                </Link>
              </div>
              <div className="mt-5 space-y-3">
                {providers.slice(0, 6).map((provider) => (
                  <div key={provider._id} className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-950 dark:text-white truncate">{provider.name}</h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{provider.phone}{provider.category ? ` · ${provider.category}` : ''}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${provider.isApproved ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                        {provider.isApproved ? 'Approved' : 'Pending'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{provider.revenue?.totalBookings ?? 0} bookings · ₹{(provider.revenue?.totalEarnings ?? 0).toLocaleString('en-IN')}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${provider.revenue?.paymentStatus === 'paid' ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'}`}>
                        {provider.revenue?.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                  </div>
                ))}
                {providers.length === 0 && <p className="rounded-2xl bg-slate-50 dark:bg-[#0f1419] p-4 text-sm text-slate-600 dark:text-slate-300">No providers found yet.</p>}
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-6 shadow-xl shadow-slate-100 dark:shadow-none">
              <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">Users</h2>
              <div className="mt-5 space-y-3">
                {users.slice(0, 6).map((user) => (
                  <div key={user._id} className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-950 dark:text-white truncate">{user.username}</h3>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 truncate">{user.email}</p>
                      </div>
                      {user.isAdmin && <span className="shrink-0 rounded-full bg-blue-50 dark:bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-700 dark:text-blue-300">Admin</span>}
                    </div>
                  </div>
                ))}
                {users.length === 0 && <p className="rounded-2xl bg-slate-50 dark:bg-[#0f1419] p-4 text-sm text-slate-600 dark:text-slate-300">No users found yet.</p>}
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161b22] p-6 shadow-xl shadow-slate-100 dark:shadow-none">
              <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">Recent contacts</h2>
              <div className="mt-5 space-y-3">
                {contacts.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 dark:bg-[#0f1419] p-4 text-sm text-slate-600 dark:text-slate-300">No contact messages yet.</p>
                ) : (
                  contacts.slice(0, 6).map((c) => (
                    <div key={c._id} className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-950 dark:text-white truncate">{c.name} · {c.topic}</h3>
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 truncate">{c.email} · {c.phone}</p>
                        </div>
                        <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{c.message.length > 120 ? `${c.message.slice(0, 120)}...` : c.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
