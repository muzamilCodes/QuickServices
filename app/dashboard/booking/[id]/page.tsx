'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  AlertTriangle,
  XCircle,
  IndianRupee,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import { servicesById } from '@/lib/services';
import { toLocalDateInput } from '@/lib/utils';
import LiveTrackingMap from '@/components/LiveTrackingMap';
import WhatsAppShareModal from '@/components/WhatsAppShareModal';
import UserAvatar from '@/components/UserAvatar';
import {
  BOOKING_STEPS,
  STANDARD_TIME_SLOTS,
  StatusHistoryEntry,
  StructuredAddress,
  PriceBreakdown,
  AdditionalChargeInfo,
  downloadBookingReceipt,
  formatBookingAddress,
  getStatusBadgeClass,
  getStatusLabel,
} from '@/lib/bookingUtils';

interface DetailedBooking {
  _id: string;
  serviceType: string;
  status: string;
  customerName: string;
  customerPhone: string;
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  createdAt: string;
  completedAt?: string;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  paymentStatus?: string;
  appliedCoupon?: string | null;
  bookingTiming?: string;
  priceBreakdown?: PriceBreakdown;
  additionalCharge?: AdditionalChargeInfo;
  statusHistory?: StatusHistoryEntry[];
  address?: StructuredAddress;
  providerLiveLocation?: { lat: number; lng: number; heading?: number; speed?: number; updatedAt?: string };
  customerLiveLocation?: { lat: number; lng: number; updatedAt?: string };
  review?: { rating: number; comment?: string; createdAt?: string };
  complaint?: { reason: string; description: string; status?: string; createdAt?: string };
  cancelReason?: string;
  rejectReason?: string;
  rescheduleReason?: string;
  provider?: {
    _id?: string;
    name: string;
    phone: string;
    whatsappNumber?: string;
    profilePicture?: string;
    rating?: number;
    totalRatings?: number;
    experience?: number;
    serviceArea?: string;
    category?: string;
  };
}

export default function BookingDetailTrackingPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params?.id || '';
  const router = useRouter();
  const API_URL = getApiBaseUrl();
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();

  const [booking, setBooking] = useState<DetailedBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Modals & forms
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState(toLocalDateInput(new Date()));
  const [newTime, setNewTime] = useState(STANDARD_TIME_SLOTS[0]);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [complaintReason, setComplaintReason] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [chargeNote, setChargeNote] = useState('');

  const fetchBooking = useCallback(async () => {
    if (!bookingId) return;
    try {
      setError('');
      const res = await fetch(`${API_URL}/bookings/${bookingId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await res.json();
      if (data.success && data.booking) {
        setBooking(data.booking);
        if (data.booking.preferredDate) {
          setNewDate(toLocalDateInput(new Date(data.booking.preferredDate)));
        }
        if (data.booking.preferredTime) {
          setNewTime(data.booking.preferredTime);
        }
      } else {
        setError(data.message || 'Booking not found.');
      }
    } catch {
      setError('Unable to reach server. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, [API_URL, bookingId]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push(`/login?redirect=/dashboard/booking/${bookingId}`);
      return;
    }
    if (isAuthenticated && bookingId) {
      const timer = setTimeout(() => {
        void fetchBooking();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [authLoading, isAuthenticated, bookingId, fetchBooking, router]);

  const handleResolveAdditionalCharge = async (action: 'approve' | 'reject') => {
    if (!booking) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${booking._id}/additional-charge/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ action, customerNote: chargeNote }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Revised estimate ${action}d!`);
        setChargeNote('');
        void fetchBooking();
      } else {
        toast.error(data.message || 'Could not update estimate');
      }
    } catch {
      toast.error('Network error while updating estimate');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReschedule = async () => {
    if (!booking) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${booking._id}/reschedule`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ preferredDate: newDate, preferredTime: newTime, reason: rescheduleReason }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Booking rescheduled!');
        setRescheduleOpen(false);
        setRescheduleReason('');
        void fetchBooking();
      } else {
        toast.error(data.message || 'Reschedule failed');
      }
    } catch {
      toast.error('Network error during reschedule');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${booking._id}/cancel`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Booking cancelled.');
        setCancelOpen(false);
        setCancelReason('');
        void fetchBooking();
      } else {
        toast.error(data.message || 'Cancellation failed');
      }
    } catch {
      toast.error('Network error during cancellation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${booking._id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Review submitted! Thank you.');
        void fetchBooking();
      } else {
        toast.error(data.message || 'Review submission failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !complaintReason.trim() || !complaintDesc.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${booking._id}/complaint`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ reason: complaintReason.trim(), description: complaintDesc.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Complaint submitted. Our team will review it.');
        setComplaintReason('');
        setComplaintDesc('');
        void fetchBooking();
      } else {
        toast.error(data.message || 'Could not submit complaint');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm font-bold">Loading live booking tracking...</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="min-h-[70vh] max-w-lg mx-auto flex flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="h-12 w-12 text-rose-500 mb-3" />
        <h2 className="text-xl font-black text-slate-900 dark:text-white">Unable to Load Booking</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error || 'Booking not found.'}</p>
        <Link href="/history" className="mt-5 rounded-2xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white">
          Back to My Bookings
        </Link>
      </div>
    );
  }

  const serviceMeta = servicesById[booking.serviceType];
  const serviceTitle = serviceMeta?.name || booking.serviceType;
  const activeIndex = BOOKING_STEPS.findIndex((s) => s.key === (booking.status === 'rescheduled' ? 'pending' : booking.status));
  const isTerminal = ['cancelled', 'rejected'].includes(booking.status);
  const canModify = !['arrived', 'in-progress', 'completed', 'cancelled', 'rejected'].includes(booking.status);
  const pb = booking.priceBreakdown || {};

  const initialCustomerLoc = booking.customerLiveLocation?.lat && booking.customerLiveLocation?.lng
    ? booking.customerLiveLocation
    : (booking.address?.location?.lat && booking.address?.location?.lng
      ? { lat: booking.address.location.lat, lng: booking.address.location.lng }
      : null);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/history"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-blue-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Bookings
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchBooking()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-blue-500"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => downloadBookingReceipt(booking, serviceTitle)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" /> Receipt
            </button>
          </div>
        </div>

        {/* Hero Header + Live Status Timeline */}
        <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-7 shadow-lg space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Booking #{booking._id.slice(-6).toUpperCase()}
              </p>
              <h1 className="mt-1 text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>{serviceMeta?.icon || '🧰'}</span>
                <span>{serviceTitle}</span>
              </h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-2 flex-wrap">
                <Calendar className="h-3.5 w-3.5" />
                {booking.preferredDate ? new Date(booking.preferredDate).toLocaleDateString('en-IN') : 'TBD'}
                {booking.preferredTime ? ` · ${booking.preferredTime}` : ''}
                {booking.bookingTiming === 'immediate' ? ' · Immediate' : ''}
              </p>
            </div>
            <span className={`self-start rounded-full px-3.5 py-1.5 text-xs font-black ${getStatusBadgeClass(booking.status)}`}>
              {getStatusLabel(booking.status)}
            </span>
          </div>

          {isTerminal ? (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-black">Booking {getStatusLabel(booking.status)}</p>
                {(booking.cancelReason || booking.rejectReason) && (
                  <p className="mt-0.5">{booking.cancelReason || booking.rejectReason}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2">
              {BOOKING_STEPS.map((step, idx) => {
                const done = activeIndex >= idx;
                const current = activeIndex === idx;
                return (
                  <div
                    key={step.key}
                    className={`rounded-2xl border p-2.5 text-center transition ${
                      current
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : done
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className={`h-4 w-4 mx-auto mb-1 ${done ? 'opacity-100' : 'opacity-30'}`} />
                    <p className="text-[11px] font-bold leading-tight">{step.label}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pending Revised Estimate Approval Banner */}
          {booking.additionalCharge?.status === 'pending' && (
            <div className="rounded-2xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-amber-900 dark:text-amber-200">
                    Approval Required: Revised Estimate (+₹{booking.additionalCharge.amount})
                  </h3>
                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                    {booking.additionalCharge.reason}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1 font-mono">
                    Material: ₹{booking.additionalCharge.material || 0} · Labour: ₹{booking.additionalCharge.labour || 0}
                  </p>
                </div>
              </div>
              <input
                type="text"
                placeholder="Optional note for provider..."
                value={chargeNote}
                onChange={(e) => setChargeNote(e.target.value)}
                className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => void handleResolveAdditionalCharge('approve')}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  Approve +₹{booking.additionalCharge.amount}
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => void handleResolveAdditionalCharge('reject')}
                  className="rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-rose-50"
                >
                  Reject Estimate
                </button>
              </div>
            </div>
          )}

          {/* Action Row */}
          {canModify && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRescheduleOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs font-bold text-blue-700 dark:text-blue-300"
              >
                <Clock className="h-3.5 w-3.5" /> Reschedule
              </button>
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                <XCircle className="h-3.5 w-3.5" /> Cancel Booking
              </button>
              {booking.provider?.phone && (
                <a
                  href={`tel:${booking.provider.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <Phone className="h-3.5 w-3.5 text-emerald-600" /> Call Provider
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsWhatsAppOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Share Location
              </button>
            </div>
          )}
        </section>

        {/* Live Tracking Map */}
        {['accepted', 'on-the-way', 'arrived', 'in-progress'].includes(booking.status) && (
          <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-4 sm:p-5 shadow-lg">
            <LiveTrackingMap
              bookingId={booking._id}
              status={booking.status}
              userRole={user?.role === 'provider' ? 'provider' : user?.isAdmin ? 'admin' : 'customer'}
              providerName={booking.provider?.name}
              providerPhone={booking.provider?.phone}
              providerPhoto={booking.provider?.profilePicture}
              customerName={booking.customerName}
              customerPhone={booking.customerPhone}
              customerAddress={formatBookingAddress(booking.address)}
              initialProviderLocation={booking.providerLiveLocation || null}
              initialCustomerLocation={initialCustomerLoc}
              onStatusChange={() => void fetchBooking()}
            />
          </section>
        )}

        {/* Details Grid: Provider + Address + Pricing */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 space-y-4 shadow-lg">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600" /> Assigned Provider &amp; Location
            </h2>

            {booking.provider ? (
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5">
                <UserAvatar src={booking.provider.profilePicture} name={booking.provider.name} className="h-12 w-12 rounded-xl shrink-0" rounded="rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{booking.provider.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {booking.provider.rating && booking.provider.rating > 0
                      ? `★ ${booking.provider.rating.toFixed(1)} (${booking.provider.totalRatings || 0})`
                      : 'No ratings yet'}
                    {booking.provider.phone ? ` · ${booking.provider.phone}` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">Awaiting specialist assignment.</p>
            )}

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <p className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600" /> Service Address
              </p>
              <p className="leading-relaxed">{formatBookingAddress(booking.address)}</p>
              {booking.description && (
                <p className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <strong>Instructions:</strong> {booking.description}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 space-y-3 shadow-lg">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-emerald-600" /> Price Breakdown
            </h2>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between"><span>Labour Charges</span><span className="font-mono font-bold text-slate-900 dark:text-white">₹{pb.labour ?? booking.originalAmount ?? booking.amount}</span></div>
              <div className="flex justify-between"><span>Visiting / Inspection</span><span className="font-mono">₹{pb.visiting ?? 0}</span></div>
              <div className="flex justify-between"><span>Estimated Materials</span><span className="font-mono">₹{pb.material ?? 0}</span></div>
              {(pb.additional ?? 0) > 0 && (
                <div className="flex justify-between text-blue-600 dark:text-blue-400 font-bold"><span>Approved Additional Charges</span><span className="font-mono">+₹{pb.additional}</span></div>
              )}
              {(pb.discount ?? booking.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold"><span>Discount</span><span className="font-mono">-₹{pb.discount ?? booking.discountAmount}</span></div>
              )}
            </div>
            <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-base font-black text-slate-900 dark:text-white">
              <span>Total</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">₹{booking.amount}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Payment Status: <strong className="uppercase">{booking.paymentStatus || 'pending'}</strong>
            </p>
          </section>
        </div>

        {/* Status History Feed */}
        {Array.isArray(booking.statusHistory) && booking.statusHistory.length > 0 && (
          <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 space-y-3 shadow-lg">
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Activity Timeline</h2>
            <div className="space-y-2">
              {booking.statusHistory.slice().reverse().map((h, i) => (
                <div key={`${h.status}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(h.status)}`}>{getStatusLabel(h.status)}</span>
                    <span className="text-slate-700 dark:text-slate-300">{h.note}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {h.updatedAt ? new Date(h.updatedAt).toLocaleString('en-IN') : ''}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Review & Complaint (Completed bookings only for review) */}
        {booking.status === 'completed' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" /> Service Review
              </h2>
              {booking.review?.rating ? (
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-amber-500">★ {booking.review.rating}/5 Rated</p>
                  {booking.review.comment && <p className="text-slate-600 dark:text-slate-300">{booking.review.comment}</p>}
                </div>
              ) : (
                <form onSubmit={handleReview} className="space-y-3">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button key={s} type="button" onClick={() => setRating(s)}>
                        <Star className={`h-6 w-6 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'}`} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Share your feedback..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button type="submit" disabled={actionLoading} className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-white">
                    Submit Review
                  </button>
                </form>
              )}
            </section>

            <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 space-y-3 shadow-lg">
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" /> Report an Issue
              </h2>
              {booking.complaint?.reason ? (
                <div className="text-xs space-y-1">
                  <p className="font-bold text-rose-600 dark:text-rose-400">{booking.complaint.reason} ({booking.complaint.status || 'open'})</p>
                  <p className="text-slate-600 dark:text-slate-300">{booking.complaint.description}</p>
                </div>
              ) : (
                <form onSubmit={handleComplaint} className="space-y-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Short reason"
                    value={complaintReason}
                    onChange={(e) => setComplaintReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <textarea
                    rows={2}
                    required
                    placeholder="Describe the issue..."
                    value={complaintDesc}
                    onChange={(e) => setComplaintDesc(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button type="submit" disabled={actionLoading} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white">
                    Submit Complaint
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">Reschedule Booking</h3>
              <button type="button" onClick={() => setRescheduleOpen(false)}><X className="h-4 w-4 text-slate-500" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">New Date</label>
                <input
                  type="date"
                  min={toLocalDateInput(new Date())}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">New Time Slot</label>
                <select
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
                >
                  {STANDARD_TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <input
                type="text"
                placeholder="Reason (optional)"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setRescheduleOpen(false)} className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300">Cancel</button>
              <button type="button" disabled={actionLoading} onClick={() => void handleReschedule()} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-extrabold text-white">Save New Slot</button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-slate-900 dark:text-white">Cancel Booking?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Cancellation Policy: You can cancel free before the provider arrives or begins work.
            </p>
            <input
              type="text"
              placeholder="Reason for cancellation (optional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setCancelOpen(false)} className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300">Keep Booking</button>
              <button type="button" disabled={actionLoading} onClick={() => void handleCancel()} className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white">Confirm Cancel</button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppShareModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        serviceName={serviceTitle}
        customerName={booking.customerName}
        customerAddress={formatBookingAddress(booking.address)}
        lat={booking.address?.location?.lat || null}
        lng={booking.address?.location?.lng || null}
        bookingDate={booking.preferredDate ? new Date(booking.preferredDate).toLocaleDateString('en-IN') : ''}
        bookingTime={booking.preferredTime || ''}
        providerWhatsapp={booking.provider?.whatsappNumber || booking.provider?.phone}
        bookingRef={booking._id.slice(-6).toUpperCase()}
      />
    </div>
  );
}
