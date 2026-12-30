'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';

interface Complaint {
  bookingId: string;
  customerName: string;
  serviceType: string;
  status: string;
  complaint: { reason: string; description: string; status: string; createdAt: string };
  user?: { username?: string; email?: string };
}

const API_URL = getApiBaseUrl();

export default function AdminComplaintsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
    'Content-Type': 'application/json',
  });

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/complaints`, { headers: getHeaders() });
      const data = await res.json();
      if (data.success) setComplaints(data.complaints || []);
    } catch {
      // handled cleanly by empty state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      void fetchComplaints();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, isLoading, fetchComplaints, router]);

  const updateStatus = async (bookingId: string, status: string) => {
    setUpdating(bookingId);
    try {
      const res = await fetch(`${API_URL}/admin/complaints/${bookingId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) {
        setComplaints((prev) =>
          prev.map((c) => (c.bookingId === bookingId ? { ...c, complaint: { ...c.complaint, status } } : c))
        );
      }
    } catch {
      // keep existing status
    } finally {
      setUpdating(null);
    }
  };

  const statusColor = (s: string) =>
    s === 'open'
      ? 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60'
      : s === 'under_review'
        ? 'bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60'
        : s === 'resolved'
          ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
          : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white transition-colors">
      <div className="mx-auto max-w-5xl">
        <section className="rounded-[30px] border border-slate-800 bg-slate-950 p-6 sm:p-8 text-white shadow-2xl shadow-slate-900/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                onClick={() => router.push('/admin')}
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white mb-3"
              >
                <ArrowLeft className="h-4 w-4" /> Back to Dashboard
              </button>
              <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-3">
                <AlertCircle className="h-7 w-7 text-rose-400 shrink-0" />
                <span>Customer Complaints &amp; Disputes</span>
              </h1>
              <p className="mt-1.5 text-slate-400 text-xs sm:text-sm">
                {complaints.length} total complaint{complaints.length === 1 ? '' : 's'} recorded in MongoDB
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/booking"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
              >
                View Bookings
              </Link>
              <button
                onClick={() => void fetchComplaints()}
                className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="mt-8 space-y-4 animate-pulse">
            <div className="h-28 rounded-3xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          </div>
        ) : complaints.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center shadow-sm">
            <AlertCircle className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 font-bold text-slate-900 dark:text-white">No complaints found</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Great! No customer complaints or disputes right now.</p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {complaints.map((c) => (
              <div
                key={c.bookingId}
                className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-extrabold text-slate-900 dark:text-white">
                        {c.customerName || c.user?.username || 'Customer'}
                      </h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusColor(c.complaint?.status || 'open')}`}>
                        {(c.complaint?.status || 'open').replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Service: <span className="font-bold text-slate-700 dark:text-slate-200 capitalize">{c.serviceType}</span> · Booking #{c.bookingId?.slice(-6).toUpperCase()}
                    </p>
                    {c.user?.email && <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{c.user.email}</p>}
                    <div className="mt-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 p-4 border border-rose-200 dark:border-rose-800/60">
                      <p className="text-sm font-bold text-rose-800 dark:text-rose-200">{c.complaint?.reason}</p>
                      <p className="mt-1 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">{c.complaint?.description}</p>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                      Filed: {c.complaint?.createdAt ? new Date(c.complaint.createdAt).toLocaleDateString('en-IN') : 'N/A'}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:items-end shrink-0">
                    <select
                      value={c.complaint?.status || 'open'}
                      disabled={updating === c.bookingId}
                      onChange={(e) => void updateStatus(c.bookingId, e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500"
                    >
                      <option value="open">Open</option>
                      <option value="under_review">Under Review</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <Link
                      href={`/dashboard/booking/${c.bookingId}`}
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Inspect Booking →
                    </Link>
                    {updating === c.bookingId && <p className="text-[11px] text-slate-400">Updating...</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
