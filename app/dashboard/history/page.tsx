'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Download,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Star,
  Trash2,
  XCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { servicesById } from '@/lib/services';
import { getApiBaseUrl } from '@/lib/apiBase';
import { toLocalDateInput } from '@/lib/utils';
import WhatsAppShareModal from '@/components/WhatsAppShareModal';
import {
  AdditionalChargeInfo,
  PriceBreakdown,
  STANDARD_TIME_SLOTS,
  StructuredAddress,
  downloadBookingReceipt,
  formatBookingAddress,
  getStatusBadgeClass,
  getStatusLabel,
} from '@/lib/bookingUtils';

interface Booking {
  _id: string;
  serviceType: string;
  status: string;
  createdAt: string;
  preferredDate?: string;
  preferredTime?: string;
  amount?: number;
  originalAmount?: number;
  discountAmount?: number;
  paymentStatus?: string;
  description?: string;
  customerPhone?: string;
  customerName?: string;
  priceBreakdown?: PriceBreakdown;
  additionalCharge?: AdditionalChargeInfo;
  review?: { rating: number; comment?: string };
  complaint?: { reason: string; description: string; status?: string };
  provider?: {
    name: string;
    phone: string;
    whatsappNumber?: string;
  };
  address?: StructuredAddress;
}

interface ReviewFormState {
  bookingId: string;
  rating: number;
  comment: string;
  submitting: boolean;
}

interface ComplaintFormState {
  bookingId: string;
  reason: string;
  description: string;
  submitting: boolean;
}

export default function HistoryPage() {
  const API_URL = getApiBaseUrl();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'upcoming' | 'history'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  const [reviewForm, setReviewForm] = useState<ReviewFormState | null>(null);
  const [complaintForm, setComplaintForm] = useState<ComplaintFormState | null>(null);
  const [rescheduleBooking, setRescheduleBooking] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState(toLocalDateInput(new Date()));
  const [newTime, setNewTime] = useState(STANDARD_TIME_SLOTS[0]);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [shareBooking, setShareBooking] = useState<Booking | null>(null);

  const fetchBookings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/bookings/my-bookings`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = (await res.json()) as { success?: boolean; bookings?: Booking[]; message?: string };
      if (data.success && data.bookings) {
        setBookings(data.bookings);
      } else {
        setMessage(data.message || 'Unable to load bookings.');
      }
    } catch {
      setMessage('Unable to connect to the server. Please check your network or backend URL.');
    } finally {
      setLoading(false);
    }
  }, [API_URL]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    if (isAuthenticated) {
      const timer = setTimeout(() => {
        void fetchBookings();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [fetchBookings, isAuthenticated, isLoading, router]);

  const cancelBooking = async (bookingId: string) => {
    const reason = window.prompt('Reason for cancellation (optional):') ?? '';
    setBusyId(bookingId);
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/cancel`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reason }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string; booking?: Booking };
      if (!data.success) {
        setMessage(data.message || 'Unable to cancel booking.');
        return;
      }
      setBookings((current) =>
        current.map((b) => (b._id === bookingId ? { ...b, status: data.booking?.status || 'cancelled' } : b))
      );
      setMessage('Booking cancelled successfully.');
    } catch {
      setMessage('Cancel failed. Please try again.');
    } finally {
      setBusyId('');
    }
  };

  const handleRescheduleSubmit = async () => {
    if (!rescheduleBooking) return;
    setBusyId(rescheduleBooking._id);
    try {
      const res = await fetch(`${API_URL}/bookings/${rescheduleBooking._id}/reschedule`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ preferredDate: newDate, preferredTime: newTime, reason: rescheduleReason }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage('Booking rescheduled successfully.');
        setRescheduleBooking(null);
        setRescheduleReason('');
        void fetchBookings();
      } else {
        setMessage(data.message || 'Reschedule failed.');
      }
    } catch {
      setMessage('Reschedule failed. Please try again.');
    } finally {
      setBusyId('');
    }
  };

  const handleResolveAdditional = async (bookingId: string, action: 'approve' | 'reject') => {
    setBusyId(bookingId);
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/additional-charge/resolve`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(`Revised estimate ${action}d.`);
        void fetchBookings();
      } else {
        setMessage(data.message || 'Could not resolve estimate.');
      }
    } catch {
      setMessage('Network error while resolving estimate.');
    } finally {
      setBusyId('');
    }
  };

  const deleteBooking = async (bookingId: string) => {
    if (!confirm('Delete this booking from your history?')) return;
    setBusyId(bookingId);
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!data.success) {
        setMessage(data.message || 'Unable to delete booking.');
        return;
      }
      setBookings((current) => current.filter((b) => b._id !== bookingId));
      setMessage('Booking removed from history.');
    } catch {
      setMessage('Delete failed. Please try again.');
    } finally {
      setBusyId('');
    }
  };

  const submitReview = async () => {
    if (!reviewForm) return;
    setReviewForm((f) => (f ? { ...f, submitting: true } : null));
    try {
      const res = await fetch(`${API_URL}/bookings/${reviewForm.bookingId}/review`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ rating: reviewForm.rating, comment: reviewForm.comment }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (data.success) {
        setMessage('Review submitted! Thank you.');
        setBookings((curr) =>
          curr.map((b) =>
            b._id === reviewForm.bookingId ? { ...b, review: { rating: reviewForm.rating, comment: reviewForm.comment } } : b
          )
        );
        setReviewForm(null);
      } else {
        setMessage(data.message || 'Could not submit review.');
        setReviewForm((f) => (f ? { ...f, submitting: false } : null));
      }
    } catch {
      setMessage('Review submission failed. Please try again.');
      setReviewForm((f) => (f ? { ...f, submitting: false } : null));
    }
  };

  const submitComplaint = async () => {
    if (!complaintForm) return;
    setComplaintForm((f) => (f ? { ...f, submitting: true } : null));
    try {
      const res = await fetch(`${API_URL}/bookings/${complaintForm.bookingId}/complaint`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reason: complaintForm.reason, description: complaintForm.description }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (data.success) {
        setMessage('Complaint reported. Our team will review it shortly.');
        setBookings((curr) =>
          curr.map((b) =>
            b._id === complaintForm.bookingId
              ? { ...b, complaint: { reason: complaintForm.reason, description: complaintForm.description, status: 'open' } }
              : b
          )
        );
        setComplaintForm(null);
      } else {
        setMessage(data.message || 'Could not submit complaint.');
        setComplaintForm((f) => (f ? { ...f, submitting: false } : null));
      }
    } catch {
      setMessage('Complaint submission failed. Please try again.');
      setComplaintForm((f) => (f ? { ...f, submitting: false } : null));
    }
  };

  const upcomingStatuses = new Set(['pending', 'accepted', 'on-the-way', 'arrived', 'in-progress', 'rescheduled']);
  const upcomingCount = bookings.filter((b) => upcomingStatuses.has(b.status)).length;
  const historyCount = bookings.length - upcomingCount;
  const visibleBookings = bookings.filter((b) =>
    activeTab === 'all' ? true : activeTab === 'upcoming' ? upcomingStatuses.has(b.status) : !upcomingStatuses.has(b.status)
  );

  if (isLoading || loading) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-4 animate-pulse">
          <div className="h-32 rounded-[30px] bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-[28px] bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-[28px] bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 transition-colors">
      <div className="mx-auto max-w-5xl">
        <section className="rounded-[30px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-6 sm:p-8 shadow-xl shadow-slate-100 dark:shadow-black/40">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">My Bookings</p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                Track every service request
              </h1>
              <p className="mt-2 max-w-2xl text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                View upcoming visits, reschedule, approve revised estimates, download receipts, and review completed jobs.
              </p>
            </div>
            <button
              onClick={() => router.push('/services')}
              className="inline-flex items-center justify-center rounded-2xl bg-blue-600 hover:bg-blue-700 px-5 py-3 text-xs font-extrabold text-white shadow-md"
            >
              Book another service
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {([
              { id: 'all', label: `All (${bookings.length})` },
              { id: 'upcoming', label: `Upcoming (${upcomingCount})` },
              { id: 'history', label: `History (${historyCount})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition border ${
                  activeTab === tab.id
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6">
          {message && (
            <div className="mb-5 flex items-center justify-between gap-2 rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-4 py-3 text-xs font-semibold text-blue-900 dark:text-blue-200">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage('')}><X className="h-3.5 w-3.5" /></button>
            </div>
          )}

          {visibleBookings.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-2xl">📋</div>
              <h2 className="mt-4 text-xl font-black text-slate-900 dark:text-white">No bookings here yet</h2>
              <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Your service bookings will appear here with live status, address details, receipts, and actions.
              </p>
              <button
                onClick={() => router.push('/services')}
                className="mt-5 rounded-2xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white"
              >
                Explore services
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {visibleBookings.map((booking) => {
                const serviceTitle = servicesById[booking.serviceType]?.name || booking.serviceType;
                const canModify = !['arrived', 'in-progress', 'completed', 'cancelled', 'rejected'].includes(booking.status);

                return (
                  <div
                    key={booking._id}
                    className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-6 shadow-lg shadow-slate-100 dark:shadow-black/40"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex gap-3.5 min-w-0 flex-1">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-2xl">
                          {servicesById[booking.serviceType]?.icon || '🧰'}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-black text-slate-900 dark:text-white">{serviceTitle}</h2>
                            <span className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(booking.status)}`}>
                              {getStatusLabel(booking.status)}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">#{booking._id.slice(-6).toUpperCase()}</span>
                          </div>

                          {booking.description && (
                            <p className="rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300">
                              {booking.description}
                            </p>
                          )}

                          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                            <p className="inline-flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                              <span>{formatBookingAddress(booking.address)}</span>
                            </p>
                            <p className="inline-flex items-center gap-1.5 flex-wrap">
                              <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                              <span>
                                {booking.preferredDate ? new Date(booking.preferredDate).toLocaleDateString('en-IN') : new Date(booking.createdAt).toLocaleDateString('en-IN')}
                                {booking.preferredTime ? ` · ${booking.preferredTime}` : ''}
                              </span>
                            </p>
                            <p className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm">
                              ₹{booking.amount ?? booking.originalAmount ?? 0}
                              <span className="ml-2 text-[10px] font-sans uppercase text-slate-500 dark:text-slate-400">
                                ({booking.paymentStatus || 'pending'})
                              </span>
                            </p>
                          </div>

                          {booking.provider && (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs border border-blue-100 dark:border-blue-900">
                              <span className="font-semibold text-slate-600 dark:text-slate-300">Provider:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{booking.provider.name}</span>
                              {booking.provider.phone && (
                                <a
                                  href={`tel:${booking.provider.phone}`}
                                  className="inline-flex items-center gap-1 font-mono font-bold text-blue-700 dark:text-blue-300 hover:underline"
                                >
                                  <Phone className="h-3 w-3" /> {booking.provider.phone}
                                </a>
                              )}
                            </div>
                          )}

                          {/* Pending Revised Estimate Approval */}
                          {booking.additionalCharge?.status === 'pending' && (
                            <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs space-y-2">
                              <p className="font-black text-amber-900 dark:text-amber-200">
                                Revised Estimate Pending: +₹{booking.additionalCharge.amount}
                              </p>
                              <p className="text-amber-800 dark:text-amber-300">{booking.additionalCharge.reason}</p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === booking._id}
                                  onClick={() => void handleResolveAdditional(booking._id, 'approve')}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === booking._id}
                                  onClick={() => void handleResolveAdditional(booking._id, 'reject')}
                                  className="rounded-lg border border-rose-300 dark:border-rose-700 px-3 py-1.5 font-bold text-rose-600 dark:text-rose-400"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          )}

                          {booking.review?.rating && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                              <Star className="h-3 w-3 fill-current" /> Rated {booking.review.rating}/5
                            </span>
                          )}
                          {booking.complaint?.reason && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 ml-2">
                              <AlertTriangle className="h-3 w-3" /> {booking.complaint.reason}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions Column */}
                      <div className="flex flex-wrap gap-2 lg:flex-col lg:items-end lg:w-48 shrink-0">
                        <button
                          onClick={() => router.push(`/dashboard/booking/${booking._id}`)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 lg:w-full"
                        >
                          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                          Track Live Status
                        </button>

                        <button
                          onClick={() => downloadBookingReceipt(booking, serviceTitle)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 lg:w-full"
                        >
                          <Download className="h-3.5 w-3.5" /> Receipt
                        </button>

                        {canModify && (
                          <>
                            <button
                              onClick={() => {
                                setRescheduleBooking(booking);
                                setNewDate(booking.preferredDate ? toLocalDateInput(new Date(booking.preferredDate)) : toLocalDateInput(new Date()));
                                setNewTime(booking.preferredTime || STANDARD_TIME_SLOTS[0]);
                              }}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-bold text-blue-700 dark:text-blue-300 lg:w-full"
                            >
                              <Clock className="h-3.5 w-3.5" /> Reschedule
                            </button>
                            <button
                              onClick={() => setShareBooking(booking)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 lg:w-full"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Share Location
                            </button>
                            <button
                              onClick={() => void cancelBooking(booking._id)}
                              disabled={busyId === booking._id}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60 lg:w-full"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </>
                        )}

                        {booking.status === 'completed' && !booking.review?.rating && (
                          <button
                            onClick={() => setReviewForm({ bookingId: booking._id, rating: 5, comment: '', submitting: false })}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs font-bold text-amber-700 dark:text-amber-300 lg:w-full"
                          >
                            <Star className="h-3.5 w-3.5" /> Leave Review
                          </button>
                        )}

                        {booking.status === 'completed' && !booking.complaint?.reason && (
                          <button
                            onClick={() => setComplaintForm({ bookingId: booking._id, reason: '', description: '', submitting: false })}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 lg:w-full"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" /> Report Issue
                          </button>
                        )}

                        {(booking.status === 'cancelled' || booking.status === 'completed') && (
                          <button
                            onClick={() => void deleteBooking(booking._id)}
                            disabled={busyId === booking._id}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-500 hover:text-rose-600 lg:w-full"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        )}

                        <button
                          onClick={() => router.push(`/booking?service=${encodeURIComponent(booking.serviceType)}`)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 lg:w-full"
                        >
                          Book Again <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {reviewForm?.bookingId === booking._id && (
                      <div className="mt-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                          <MessageSquare className="h-4 w-4 text-amber-600" /> Leave a Review
                        </div>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button key={s} type="button" onClick={() => setReviewForm((f) => (f ? { ...f, rating: s } : null))}>
                              <Star className={`h-6 w-6 ${s <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'}`} />
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={reviewForm.comment}
                          onChange={(e) => setReviewForm((f) => (f ? { ...f, comment: e.target.value } : null))}
                          placeholder="Share your experience..."
                          className="w-full rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => setReviewForm(null)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold">Cancel</button>
                          <button onClick={() => void submitReview()} disabled={reviewForm.submitting} className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-white">Submit</button>
                        </div>
                      </div>
                    )}

                    {complaintForm?.bookingId === booking._id && (
                      <div className="mt-4 rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-2.5">
                        <input
                          type="text"
                          value={complaintForm.reason}
                          onChange={(e) => setComplaintForm((f) => (f ? { ...f, reason: e.target.value } : null))}
                          placeholder="Short reason (e.g. Late arrival, Quality issue)"
                          className="w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <textarea
                          rows={2}
                          value={complaintForm.description}
                          onChange={(e) => setComplaintForm((f) => (f ? { ...f, description: e.target.value } : null))}
                          placeholder="Describe the issue..."
                          className="w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => setComplaintForm(null)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold">Cancel</button>
                          <button
                            onClick={() => void submitComplaint()}
                            disabled={complaintForm.submitting || !complaintForm.reason || !complaintForm.description}
                            className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-bold text-white"
                          >
                            Submit Report
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Reschedule Modal */}
      {rescheduleBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">Reschedule Booking</h3>
              <button type="button" onClick={() => setRescheduleBooking(null)}><X className="h-4 w-4 text-slate-500" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="date"
                min={toLocalDateInput(new Date())}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
              />
              <select
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
              >
                {STANDARD_TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input
                type="text"
                placeholder="Reason (optional)"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setRescheduleBooking(null)} className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-bold">Cancel</button>
              <button onClick={() => void handleRescheduleSubmit()} disabled={busyId === rescheduleBooking._id} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-extrabold text-white">Save Slot</button>
            </div>
          </div>
        </div>
      )}

      {shareBooking && (
        <WhatsAppShareModal
          isOpen={true}
          onClose={() => setShareBooking(null)}
          serviceName={servicesById[shareBooking.serviceType]?.name || shareBooking.serviceType}
          customerName={shareBooking.customerName || 'Customer'}
          customerAddress={formatBookingAddress(shareBooking.address)}
          lat={shareBooking.address?.location?.lat || null}
          lng={shareBooking.address?.location?.lng || null}
          bookingDate={shareBooking.preferredDate ? new Date(shareBooking.preferredDate).toLocaleDateString('en-IN') : ''}
          bookingTime={shareBooking.preferredTime || ''}
          providerWhatsapp={shareBooking.provider?.whatsappNumber || shareBooking.provider?.phone}
          bookingRef={shareBooking._id.slice(-6).toUpperCase()}
        />
      )}
    </div>
  );
}
