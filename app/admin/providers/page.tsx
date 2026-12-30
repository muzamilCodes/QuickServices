'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle,
  Clock,
  FileText,
  Images,
  IndianRupee,
  LayoutGrid,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import UserAvatar from '@/components/UserAvatar';

interface PayoutRecord {
  _id?: string;
  amount: number;
  paymentDate?: string | null;
  status: 'paid' | 'pending';
  method?: string;
  notes?: string;
  recordedAt?: string | null;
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
  payouts?: PayoutRecord[];
}

interface ProviderSummary {
  totalProviders: number;
  approvedProviders: number;
  pendingProviders: number;
  totalRevenue: number;
  completedRevenue: number;
  totalPaid: number;
  totalPending: number;
  paidProviders: number;
  pendingPayoutProviders: number;
}

interface Provider {
  _id: string;
  name: string;
  phone: string;
  whatsappNumber?: string;
  email?: string;
  category?: string;
  services: string[];
  serviceArea?: string;
  location?: { city?: string; address?: string };
  pricePerHour?: number;
  pricingDetails?: string;
  experience?: number;
  description?: string;
  profilePicture?: string;
  portfolio?: string[];
  documents?: { name?: string; url?: string }[];
  languages?: string[];
  emergencyAvailable?: boolean;
  registrationPayment?: {
    amount?: number;
    currency?: string;
    method?: string;
    utr?: string;
    payerName?: string;
    screenshot?: string;
    status?: 'pending_verification' | 'paid_verified' | 'pay_later' | 'rejected';
    submittedAt?: string;
    verifiedAt?: string;
    notes?: string;
  };
  isApproved: boolean;
  isAvailable: boolean;
  rating?: number;
  totalBookings?: number;
  completedBookings?: number;
  revenue?: ProviderRevenue;
  createdAt?: string;
}

const EMPTY_REVENUE: ProviderRevenue = {
  totalBookings: 0,
  activeBookings: 0,
  completedBookings: 0,
  cancelledBookings: 0,
  totalEarnings: 0,
  completedEarnings: 0,
  paidAmount: 0,
  pendingAmount: 0,
  paymentStatus: 'pending',
  lastPaymentDate: null,
  payouts: [],
};

const formatDate = (value?: string | null) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatCurrency = (value?: number) => `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;

const getTodayInputDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function AdminProvidersPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [summary, setSummary] = useState<ProviderSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'pending_approval' | 'approved' | 'payout_pending' | 'payout_paid'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [expandedPayoutId, setExpandedPayoutId] = useState<string | null>(null);

  // Payout update modal state
  const [payoutModal, setPayoutModal] = useState<Provider | null>(null);
  const [payoutStatus, setPayoutStatus] = useState<'paid' | 'pending'>('paid');
  const [payoutMode, setPayoutMode] = useState<'add' | 'set'>('add');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutDate, setPayoutDate] = useState(getTodayInputDate());
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank_transfer' | 'cash' | 'other'>('upi');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);

  const API_URL = getApiBaseUrl();

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
    'Content-Type': 'application/json',
  });

  const fetchProviders = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/admin/providers`, { headers: getHeaders() });
      const data = await res.json();
      if (data.success) {
        setProviders(Array.isArray(data.providers) ? data.providers : []);
        if (data.summary) setSummary(data.summary);
      } else {
        setMessage({ type: 'error', text: data.message || 'Could not load providers.' });
      }
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: 'Network error loading providers.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [API_URL]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      void fetchProviders();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, fetchProviders]);

  const computedSummary = useMemo<ProviderSummary>(() => {
    if (summary) return summary;
    let totalRevenue = 0;
    let completedRevenue = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let paidProviders = 0;
    let pendingPayoutProviders = 0;
    for (const p of providers) {
      const r = p.revenue || EMPTY_REVENUE;
      totalRevenue += r.totalEarnings;
      completedRevenue += r.completedEarnings;
      totalPaid += r.paidAmount;
      totalPending += r.pendingAmount;
      if (r.paymentStatus === 'paid') paidProviders += 1;
      else pendingPayoutProviders += 1;
    }
    return {
      totalProviders: providers.length,
      approvedProviders: providers.filter((p) => p.isApproved).length,
      pendingProviders: providers.filter((p) => !p.isApproved).length,
      totalRevenue,
      completedRevenue,
      totalPaid,
      totalPending,
      paidProviders,
      pendingPayoutProviders,
    };
  }, [providers, summary]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      const rev = p.revenue || EMPTY_REVENUE;
      if (filterMode === 'pending_approval' && p.isApproved) return false;
      if (filterMode === 'approved' && !p.isApproved) return false;
      if (filterMode === 'payout_pending' && rev.paymentStatus !== 'pending') return false;
      if (filterMode === 'payout_paid' && rev.paymentStatus !== 'paid') return false;

      if (!q) return true;
      const hay = [
        p.name,
        p.email,
        p.phone,
        p.whatsappNumber,
        p.category,
        p.location?.city,
        p.serviceArea,
        ...(p.services || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [providers, filterMode, searchQuery]);

  const approveProvider = async (id: string, approved: boolean) => {
    setActionLoading(id);
    try {
      const endpoint = approved ? 'approve' : 'reject';
      const res = await fetch(`${API_URL}/admin/providers/${id}/${endpoint}`, {
        method: 'PUT',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({
          type: 'success',
          text: approved ? 'Provider approved! Notification email sent.' : 'Provider unapproved/rejected.',
        });
        await fetchProviders();
      } else {
        setMessage({ type: 'error', text: data.message || 'Action failed' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Update failed' });
    } finally {
      setActionLoading(null);
    }
  };

  const verifyPayment = async (id: string, status: 'paid_verified' | 'rejected') => {
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/admin/providers/${id}/verify-payment`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({
          type: 'success',
          text: status === 'paid_verified'
            ? '₹100 registration payment verified!'
            : 'Registration payment marked as rejected.',
        });
        await fetchProviders();
      } else {
        setMessage({ type: 'error', text: data.message || 'Payment update failed' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Payment update failed' });
    } finally {
      setActionLoading(null);
    }
  };

  const deleteProvider = async (id: string) => {
    if (!confirm('Are you sure you want to delete this provider account?')) return;
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/admin/providers/${id}`, { method: 'DELETE', headers: getHeaders() });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Provider deleted successfully!' });
        await fetchProviders();
      } else {
        setMessage({ type: 'error', text: data.message || 'Delete failed' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Delete failed' });
    } finally {
      setActionLoading(null);
    }
  };

  const openPayoutModal = (provider: Provider) => {
    const rev = provider.revenue || EMPTY_REVENUE;
    setPayoutModal(provider);
    setPayoutStatus(rev.pendingAmount > 0 ? 'paid' : rev.paymentStatus);
    setPayoutMode('add');
    setPayoutAmount(rev.pendingAmount > 0 ? String(rev.pendingAmount) : String(rev.paidAmount || 0));
    setPayoutDate(getTodayInputDate());
    setPayoutMethod('upi');
    setPayoutNotes('');
  };

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutModal) return;

    const num = payoutAmount.trim() === '' ? 0 : Number(payoutAmount);
    if (!Number.isFinite(num) || num < 0) {
      setMessage({ type: 'error', text: 'Please enter a valid non-negative payout amount.' });
      return;
    }

    setSavingPayout(true);
    try {
      const res = await fetch(`${API_URL}/admin/providers/${payoutModal._id}/payout`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          status: payoutStatus,
          mode: payoutStatus === 'pending' ? 'set' : payoutMode,
          amount: num,
          paymentDate: payoutDate || getTodayInputDate(),
          method: payoutMethod,
          notes: payoutNotes.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message || 'Provider payment status updated.' });
        setPayoutModal(null);
        await fetchProviders();
      } else {
        setMessage({ type: 'error', text: data.message || 'Could not update payout.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error updating payout.' });
    } finally {
      setSavingPayout(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <button
              onClick={() => router.push('/admin')}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 shadow-sm transition"
              aria-label="Back to admin dashboard"
            >
              ←
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white">
                Service Providers &amp; Revenue
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                All registered providers, booking totals, earnings, paid/pending tracking, and verification. Cancelled bookings are excluded from revenue.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchProviders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <div className="hidden md:inline-flex items-center rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'table'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'cards'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </button>
            </div>
          </div>
        </div>

        {/* Revenue & Payout Summary Banner */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Providers</span>
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-950 dark:text-white">{computedSummary.totalProviders}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {computedSummary.approvedProviders} approved · {computedSummary.pendingProviders} pending
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Revenue</span>
              <IndianRupee className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-950 dark:text-white">{formatCurrency(computedSummary.totalRevenue)}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {formatCurrency(computedSummary.completedRevenue)} completed (no cancelled)
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Amount Paid</span>
              <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-black text-emerald-800 dark:text-emerald-300">{formatCurrency(computedSummary.totalPaid)}</p>
            <p className="mt-1 text-[11px] font-medium text-emerald-700/80 dark:text-emerald-300/80">
              {computedSummary.paidProviders} provider{computedSummary.paidProviders === 1 ? '' : 's'} settled
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Amount Pending</span>
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-black text-amber-800 dark:text-amber-300">{formatCurrency(computedSummary.totalPending)}</p>
            <p className="mt-1 text-[11px] font-medium text-amber-700/80 dark:text-amber-300/80">
              {computedSummary.pendingPayoutProviders} provider{computedSummary.pendingPayoutProviders === 1 ? '' : 's'} pending
            </p>
          </div>
        </section>

        {/* Search & Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, email, category, or city..."
              className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-1.5">
            {([
              { id: 'all', label: `All (${providers.length})` },
              { id: 'pending_approval', label: `Needs Approval (${computedSummary.pendingProviders})` },
              { id: 'approved', label: `Approved (${computedSummary.approvedProviders})` },
              { id: 'payout_pending', label: `Payout Pending (${computedSummary.pendingPayoutProviders})` },
              { id: 'payout_paid', label: `Paid (${computedSummary.paidProviders})` },
            ] as const).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterMode(pill.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  filterMode === pill.id
                    ? pill.id === 'pending_approval' || pill.id === 'payout_pending'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : pill.id === 'approved' || pill.id === 'payout_paid'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-900 text-white dark:bg-blue-600 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Status Message Alert */}
        {message && (
          <div
            className={`rounded-2xl border p-4 text-xs font-bold flex items-center justify-between gap-3 ${
              message.type === 'error'
                ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
                : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} className="opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        {/* Desktop Table View (toggleable) */}
        {viewMode === 'table' && filteredProviders.length > 0 && (
          <div className="hidden md:block overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-3.5 font-bold">Provider &amp; Joined</th>
                    <th className="py-3.5 px-3 font-bold">Contact &amp; Category</th>
                    <th className="py-3.5 px-2.5 font-bold">Status</th>
                    <th className="py-3.5 px-2.5 font-bold text-center">Bookings</th>
                    <th className="py-3.5 px-3 font-bold text-right">Revenue Breakdown</th>
                    <th className="py-3.5 px-2.5 font-bold">Payout</th>
                    <th className="py-3.5 px-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {filteredProviders.map((provider) => {
                    const rev = provider.revenue || EMPTY_REVENUE;
                    const waDigits = (provider.whatsappNumber || provider.phone || '').replace(/\D/g, '').slice(-10);
                    return (
                      <tr key={provider._id} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-3.5 px-3.5 align-top">
                          <div className="flex items-start gap-2.5">
                            <UserAvatar
                              src={provider.profilePicture}
                              name={provider.name}
                              className="h-9 w-9 shrink-0 mt-0.5"
                              rounded="rounded-xl"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-950 dark:text-white leading-tight">{provider.name}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {provider.location?.city || provider.serviceArea || 'Kashmir'}
                              </p>
                              <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                <CalendarDays className="h-3 w-3 shrink-0" /> {formatDate(provider.createdAt)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-top space-y-0.5">
                          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                            {provider.category || 'General Maintenance'}
                            <span className="ml-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              · ₹100 {provider.registrationPayment?.status === 'paid_verified' ? 'Verified' : provider.registrationPayment?.status === 'pending_verification' ? 'Check' : provider.registrationPayment?.status === 'rejected' ? 'Rejected' : 'Due'}
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            <a href={`tel:${provider.phone}`} className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap">
                              <Phone className="h-3 w-3 shrink-0" /> {provider.phone}
                            </a>
                            {waDigits.length === 10 && (
                              <a href={`https://wa.me/91${waDigits}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap">
                                <MessageSquare className="h-3 w-3 shrink-0" /> WA
                              </a>
                            )}
                          </div>
                          {provider.email && (
                            <a href={`mailto:${provider.email}`} className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:underline truncate max-w-[190px]">
                              <Mail className="h-3 w-3 shrink-0" /> {provider.email}
                            </a>
                          )}
                        </td>

                        <td className="py-3.5 px-2.5 align-top whitespace-nowrap">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            provider.isApproved
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}>
                            {provider.isApproved ? 'Approved' : 'Pending'}
                          </span>
                        </td>

                        <td className="py-3.5 px-2.5 align-top text-center whitespace-nowrap">
                          <p className="font-extrabold text-sm text-slate-950 dark:text-white">{rev.totalBookings}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {rev.completedBookings} done
                            {rev.cancelledBookings > 0 ? <span className="block text-rose-500 dark:text-rose-400">{rev.cancelledBookings} cancelled</span> : ''}
                          </p>
                        </td>

                        <td className="py-3.5 px-3 align-top text-right whitespace-nowrap space-y-0.5 font-mono text-[11px]">
                          <p className="font-extrabold text-slate-950 dark:text-white">
                            <span className="font-sans text-[10px] font-semibold text-slate-500 dark:text-slate-400 mr-1.5">Total:</span>
                            {formatCurrency(rev.totalEarnings)}
                          </p>
                          <p className="font-bold text-emerald-700 dark:text-emerald-400">
                            <span className="font-sans text-[10px] font-semibold opacity-80 mr-1.5">Paid:</span>
                            {formatCurrency(rev.paidAmount)}
                          </p>
                          <p className="font-bold text-amber-700 dark:text-amber-400">
                            <span className="font-sans text-[10px] font-semibold opacity-80 mr-1.5">Pending:</span>
                            {formatCurrency(rev.pendingAmount)}
                          </p>
                        </td>

                        <td className="py-3.5 px-2.5 align-top whitespace-nowrap">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            rev.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                              : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30'
                          }`}>
                            {rev.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                          </span>
                          {rev.lastPaymentDate && (
                            <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{formatDate(rev.lastPaymentDate)}</p>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPayoutModal(provider)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 transition"
                            >
                              <Wallet className="h-3 w-3" /> Update Payment
                            </button>
                            <div className="flex items-center gap-1.5">
                              {!provider.isApproved && (
                                <button
                                  type="button"
                                  disabled={actionLoading === provider._id}
                                  onClick={() => void approveProvider(provider._id, true)}
                                  className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setViewMode('cards')}
                                className="rounded-lg border border-slate-200 dark:border-white/15 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10"
                              >
                                Full Card
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Cards View (always shown on mobile, toggleable on desktop) */}
        <div className={`${viewMode === 'table' ? 'md:hidden' : 'grid'} grid grid-cols-1 lg:grid-cols-2 gap-5`}>
          {filteredProviders.map((provider) => {
            const rev = provider.revenue || EMPTY_REVENUE;
            const waDigits = (provider.whatsappNumber || provider.phone || '').replace(/\D/g, '').slice(-10);
            const showHistory = expandedPayoutId === provider._id;
            return (
              <div
                key={provider._id}
                className={`rounded-3xl border bg-white dark:bg-[#161b22] p-5 sm:p-6 shadow-md transition-all space-y-4 ${
                  !provider.isApproved
                    ? 'border-amber-300 dark:border-amber-500/40 ring-2 ring-amber-100 dark:ring-amber-500/15'
                    : 'border-slate-200 dark:border-white/10'
                }`}
              >
                {/* Top Row: Profile Pic, Name, Status */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <UserAvatar
                      src={provider.profilePicture}
                      name={provider.name}
                      className="h-14 w-14 shrink-0"
                      rounded="rounded-2xl"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-white truncate">{provider.name}</h3>
                        {provider.isApproved && <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                      </div>
                      <p className="text-xs font-bold text-orange-600 dark:text-orange-400">{provider.category || 'General Maintenance'}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <CalendarDays className="h-3 w-3" /> Registered: {formatDate(provider.createdAt)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <a href={`tel:${provider.phone}`} className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:underline">
                          <Phone className="h-3 w-3 text-slate-400" /> {provider.phone}
                        </a>
                        {provider.email && (
                          <a href={`mailto:${provider.email}`} className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:underline truncate max-w-[200px]">
                            <Mail className="h-3 w-3 text-slate-400" /> {provider.email}
                          </a>
                        )}
                        {waDigits.length === 10 && (
                          <a href={`https://wa.me/91${waDigits}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                            <MessageSquare className="h-3 w-3" /> WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={`px-3 py-1 text-xs font-extrabold rounded-full shrink-0 ${
                    provider.isApproved
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40'
                  }`}>
                    {provider.isApproved ? 'Approved / Active' : 'Pending Verification'}
                  </span>
                </div>

                {/* Provider Revenue & Payout Tracking Box */}
                <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 p-3.5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Wallet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      Revenue &amp; Payout Status
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      rev.paymentStatus === 'paid'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                        : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30'
                    }`}>
                      {rev.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="rounded-xl bg-white dark:bg-[#0f1419] border border-slate-200/80 dark:border-white/10 p-2">
                      <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Bookings</p>
                      <p className="mt-0.5 text-sm font-black text-slate-950 dark:text-white">{rev.totalBookings}</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0f1419] border border-slate-200/80 dark:border-white/10 p-2">
                      <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Earnings</p>
                      <p className="mt-0.5 text-sm font-black text-slate-950 dark:text-white">{formatCurrency(rev.totalEarnings)}</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0f1419] border border-emerald-200/80 dark:border-emerald-500/30 p-2">
                      <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Paid</p>
                      <p className="mt-0.5 text-sm font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(rev.paidAmount)}</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0f1419] border border-amber-200/80 dark:border-amber-500/30 p-2">
                      <p className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Pending</p>
                      <p className="mt-0.5 text-sm font-black text-amber-700 dark:text-amber-400">{formatCurrency(rev.pendingAmount)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>
                      {rev.completedBookings} completed · {rev.activeBookings} active{rev.cancelledBookings > 0 ? ` · ${rev.cancelledBookings} cancelled (excluded)` : ''}
                    </span>
                    {rev.lastPaymentDate && <span>Last paid: <strong className="text-slate-900 dark:text-white">{formatDate(rev.lastPaymentDate)}</strong></span>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openPayoutModal(provider)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 transition"
                    >
                      <Wallet className="h-3.5 w-3.5" /> Record / Update Payment
                    </button>
                    {rev.payouts && rev.payouts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedPayoutId(showHistory ? null : provider._id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10"
                      >
                        {showHistory ? 'Hide History' : `Payout History (${rev.payouts.length})`}
                      </button>
                    )}
                  </div>

                  {showHistory && rev.payouts && rev.payouts.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-blue-200/70 dark:border-white/10">
                      {rev.payouts.map((entry, i) => (
                        <div key={entry._id || i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#0f1419] px-3 py-2 text-[11px] border border-slate-200/70 dark:border-white/10">
                          <div>
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(entry.amount)}</span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="uppercase text-slate-600 dark:text-slate-300">{entry.method?.replaceAll('_', ' ') || 'upi'}</span>
                            {entry.notes && <span className="block text-slate-500 dark:text-slate-400">{entry.notes}</span>}
                          </div>
                          <span className="text-slate-500 dark:text-slate-400">{formatDate(entry.paymentDate)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Details Grid: Experience, Pricing, Location */}
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-[#0f1419] p-3 text-center border border-slate-100 dark:border-white/10">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Experience</p>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">{provider.experience || 1} Years</p>
                  </div>
                  <div className="border-x border-slate-200 dark:border-white/10">
                    <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Rate / Fee</p>
                    <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">{formatCurrency(provider.pricePerHour || 499)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Location</p>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5 truncate px-1">
                      {provider.location?.city || provider.serviceArea || 'Kashmir'}
                    </p>
                  </div>
                </div>

                {provider.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0f1419] rounded-2xl p-3 border border-slate-100 dark:border-white/10 leading-relaxed">
                    {provider.description}
                  </p>
                )}

                {/* Services Offered */}
                {provider.services && provider.services.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Services Offered:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {provider.services.map((svc, i) => (
                        <span key={i} className="rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 dark:text-blue-300">
                          {svc}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Portfolio Images */}
                {provider.portfolio && provider.portfolio.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                      <Images className="h-3.5 w-3.5" /> Portfolio ({provider.portfolio.length}):
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {provider.portfolio.map((imgUrl, idx) => (
                        <a key={idx} href={imgUrl} target="_blank" rel="noreferrer" className="relative h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 hover:opacity-90 transition">
                          <img src={imgUrl} alt={`Portfolio ${idx + 1}`} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Registration Fee (₹100) Payment & Verification Box */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-3.5 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <IndianRupee className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Registration Fee: ₹{provider.registrationPayment?.amount ?? 100}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      provider.registrationPayment?.status === 'paid_verified'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                        : provider.registrationPayment?.status === 'pending_verification'
                          ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30'
                          : provider.registrationPayment?.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30'
                            : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30'
                    }`}>
                      {provider.registrationPayment?.status === 'paid_verified'
                        ? 'Fee Verified'
                        : provider.registrationPayment?.status === 'pending_verification'
                          ? 'Needs Fee Check'
                          : provider.registrationPayment?.status === 'rejected'
                            ? 'Fee Rejected'
                            : 'Pay at Verification'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>
                      Method: <strong className="text-slate-900 dark:text-white uppercase">{provider.registrationPayment?.method?.replaceAll('_', ' ') || 'pay later'}</strong>
                    </span>
                    {provider.registrationPayment?.utr && (
                      <span>
                        UTR: <strong className="font-mono text-slate-900 dark:text-white break-all">{provider.registrationPayment.utr}</strong>
                      </span>
                    )}
                    {provider.registrationPayment?.payerName && (
                      <span>
                        Payer: <strong className="text-slate-900 dark:text-white">{provider.registrationPayment.payerName}</strong>
                      </span>
                    )}
                  </div>

                  {provider.registrationPayment?.screenshot && (
                    <a
                      href={provider.registrationPayment.screenshot}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-white dark:bg-[#161b22] px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/15"
                    >
                      <FileText className="h-3.5 w-3.5" /> View Payment Screenshot
                    </a>
                  )}

                  {provider.documents && provider.documents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {provider.documents.map((doc, idx) =>
                        doc.url?.startsWith('data:') || doc.url?.startsWith('http') ? (
                          <a
                            key={idx}
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400"
                          >
                            <FileText className="h-3 w-3" /> {doc.name || `Document ${idx + 1}`}
                          </a>
                        ) : (
                          <span key={idx} className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300">
                            <FileText className="h-3 w-3" /> {doc.name}: {doc.url}
                          </span>
                        )
                      )}
                    </div>
                  )}

                  {provider.registrationPayment?.status !== 'paid_verified' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actionLoading === provider._id}
                        onClick={() => void verifyPayment(provider._id, 'paid_verified')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle className="h-3 w-3" /> Verify ₹100 Fee
                      </button>
                      {provider.registrationPayment?.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={actionLoading === provider._id}
                          onClick={() => void verifyPayment(provider._id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Reject Fee
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons: Approve / Reject / Delete */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    {!provider.isApproved ? (
                      <button
                        disabled={actionLoading === provider._id}
                        onClick={() => void approveProvider(provider._id, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition disabled:opacity-50"
                      >
                        <CheckCircle className="h-4 w-4" /> Verify &amp; Approve
                      </button>
                    ) : (
                      <>
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 px-3 py-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                          <ShieldCheck className="h-4 w-4" /> Verified
                        </div>
                        <button
                          disabled={actionLoading === provider._id}
                          onClick={() => void approveProvider(provider._id, true)}
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 transition disabled:opacity-50"
                        >
                          <Mail className="h-3.5 w-3.5" /> Resend Email
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    disabled={actionLoading === provider._id}
                    onClick={() => void deleteProvider(provider._id)}
                    className="inline-flex items-center gap-1 rounded-xl p-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredProviders.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/20 bg-white dark:bg-[#161b22] p-12 text-center text-slate-500 dark:text-slate-400">
            <AlertTriangle className="mx-auto mb-2 h-6 w-6 opacity-60" />
            No service providers matched your current search or filter.
          </div>
        )}
      </div>

      {/* Record / Update Payout Modal */}
      {payoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => !savingPayout && setPayoutModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">Update Provider Payment</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{payoutModal.name} · {payoutModal.category || 'Provider'}</p>
              </div>
              <button
                type="button"
                onClick={() => !savingPayout && setPayoutModal(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-[#0f1419] border border-slate-200/80 dark:border-white/10 p-3 text-center text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Earnings</p>
                <p className="font-black text-slate-950 dark:text-white">{formatCurrency(payoutModal.revenue?.totalEarnings)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Paid</p>
                <p className="font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(payoutModal.revenue?.paidAmount)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Pending</p>
                <p className="font-black text-amber-700 dark:text-amber-400">{formatCurrency(payoutModal.revenue?.pendingAmount)}</p>
              </div>
            </div>

            <form onSubmit={(e) => void handleSavePayout(e)} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Payment Status</span>
                  <select
                    value={payoutStatus}
                    onChange={(e) => {
                      const next = e.target.value as 'paid' | 'pending';
                      setPayoutStatus(next);
                      if (next === 'pending') {
                        setPayoutAmount('0');
                      } else {
                        const rem = payoutModal.revenue?.pendingAmount ?? 0;
                        setPayoutAmount(String(rem > 0 ? rem : payoutModal.revenue?.totalEarnings || 0));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2.5 text-slate-900 dark:text-white"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Payment Date</span>
                  <input
                    type="date"
                    value={payoutDate}
                    onChange={(e) => setPayoutDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2.5 text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              {payoutStatus === 'paid' && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-1">
                  <button
                    type="button"
                    onClick={() => setPayoutMode('add')}
                    className={`flex-1 rounded-lg py-1.5 font-bold transition ${payoutMode === 'add' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    Add New Payout
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMode('set')}
                    className={`flex-1 rounded-lg py-1.5 font-bold transition ${payoutMode === 'set' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    Set Total Paid
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {payoutStatus === 'pending' ? 'Amount Kept Paid (₹)' : payoutMode === 'add' ? 'Amount Paid Now (₹)' : 'Total Paid Amount (₹)'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="0"
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2.5 text-slate-900 dark:text-white font-mono"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Method</span>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as 'upi' | 'bank_transfer' | 'cash' | 'other')}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2.5 text-slate-900 dark:text-white"
                  >
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="other">Other</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="font-bold text-slate-700 dark:text-slate-200">Notes (optional)</span>
                <input
                  type="text"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  maxLength={300}
                  placeholder="UTR reference, bank note, or settlement memo..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1c2333] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayoutModal(null)}
                  disabled={savingPayout}
                  className="rounded-xl border border-slate-200 dark:border-white/15 px-4 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayout}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingPayout && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
