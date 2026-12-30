'use client';

import React from 'react';
import { toLocalDateInput } from '@/lib/utils';
import UserAvatar from '@/components/UserAvatar';
import {
  ShieldCheck,
  Star,
  Clock,
  Phone,
  MessageCircle,
  AlertTriangle,
  XCircle,
  Zap,
  Calendar,
  BriefcaseBusiness,
  IndianRupee,
} from 'lucide-react';

export interface ProviderSlot {
  time: string;
  available: boolean;
}

export interface ProviderDetails {
  _id: string;
  name: string;
  profilePicture: string;
  phone: string;
  whatsappNumber?: string;
  rating: number;
  totalRatings: number;
  isApproved: boolean;
  isAvailable: boolean;
  serviceArea: string;
  category?: string;
  experience?: number;
  pricePerHour?: number;
  completedBookings?: number;
  qualifications?: string;
  workingHours?: string;
  workingDays?: string[];
  timeSlots?: string[];
  location?: { city?: string; address?: string; lat?: number | null; lng?: number | null };
  servesLocation?: boolean;
  availabilityStatus?: 'AVAILABLE' | 'BUSY' | 'OFFLINE' | 'UNAVAILABLE';
  availabilityReason?: string;
  estimatedArrival?: string;
  availableSlots?: ProviderSlot[];
}

export interface AvailabilityInfo {
  status: 'AVAILABLE' | 'BUSY' | 'OFFLINE' | 'UNAVAILABLE' | 'BOOKED';
  reason: string;
  estimatedArrival: string;
  workingHours: string;
  workingDays: string[];
  availableSlots: ProviderSlot[];
}

interface ProviderCardProps {
  provider: ProviderDetails | null;
  availability: AvailabilityInfo | null;
  selectedSlot: string;
  onSelectSlot: (slot: string) => void;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  bookingTiming: 'immediate' | 'scheduled';
  onChangeBookingTiming: (timing: 'immediate' | 'scheduled') => void;
  onOpenWhatsAppShare: () => void;
  onScrollToForm: () => void;
}

export default function ProviderCard({
  provider,
  availability,
  selectedSlot,
  onSelectSlot,
  selectedDate,
  onSelectDate,
  bookingTiming,
  onChangeBookingTiming,
  onOpenWhatsAppShare,
  onScrollToForm
}: ProviderCardProps) {
  const status = availability?.status || provider?.availabilityStatus || (provider ? (provider.isAvailable ? 'AVAILABLE' : 'OFFLINE') : 'UNAVAILABLE');
  const isAvailable = status === 'AVAILABLE';
  const isBusy = status === 'BUSY';
  const isOffline = status === 'OFFLINE';
  const isUnavailable = status === 'UNAVAILABLE';

  const todayIso = toLocalDateInput(new Date());
  const dateOptions = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = toLocalDateInput(d);
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    return { iso, label };
  });

  const handleSelectTiming = (timing: 'immediate' | 'scheduled') => {
    onChangeBookingTiming(timing);
    if (timing === 'immediate') {
      onSelectDate(todayIso);
      const firstOpen = availability?.availableSlots?.find((s) => s.available);
      if (firstOpen) onSelectSlot(firstOpen.time);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-4 sm:p-6 shadow-xl shadow-slate-100 dark:shadow-black/40 space-y-5 transition">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex w-full min-w-0 items-center gap-3.5">
          <UserAvatar
            src={provider?.profilePicture}
            name={provider?.name || 'Service Provider'}
            className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white dark:border-slate-800 shadow-md"
            rounded="rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {provider ? provider.name : 'No Provider Assigned Yet'}
              </h3>
              {provider?.isApproved && (
                <span title="Verified Professional" className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                  <ShieldCheck className="h-3 w-3" /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 break-words mt-0.5">
              {provider
                ? [provider.category, provider.serviceArea].filter(Boolean).join(' · ') || 'Registered service provider'
                : 'Your request will be assigned by our admin team once submitted.'}
            </p>
            {provider && (
              <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs">
                {provider.rating > 0 && provider.totalRatings > 0 ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-500 dark:text-amber-400">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {provider.rating.toFixed(1)}
                    <span className="font-normal text-slate-400 dark:text-slate-500">({provider.totalRatings} review{provider.totalRatings === 1 ? '' : 's'})</span>
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    No ratings yet
                  </span>
                )}
                {provider.experience ? (
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <BriefcaseBusiness className="h-3 w-3" /> {provider.experience} yr{provider.experience === 1 ? '' : 's'}
                  </span>
                ) : null}
                {provider.pricePerHour ? (
                  <span className="inline-flex items-center gap-0.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    <IndianRupee className="h-3 w-3" />{provider.pricePerHour}/hr
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Availability Status Badge */}
        <div className="shrink-0">
          {isAvailable && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-[11px] font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              Available
            </span>
          )}
          {isBusy && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-1 text-[11px] font-black text-amber-700 dark:text-amber-400 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              Busy on Job
            </span>
          )}
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Offline
            </span>
          )}
          {isUnavailable && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
              <XCircle className="h-3.5 w-3.5" />
              Unavailable
            </span>
          )}
        </div>
      </div>

      {/* Warning banner if busy/offline/unavailable */}
      {!isAvailable && availability?.reason && (
        <div className={`flex items-start gap-2 rounded-2xl p-3 text-xs border ${
          isBusy
            ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300'
        }`}>
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{availability.reason}</p>
        </div>
      )}

      {/* Key Meta Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-2.5">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Est. Arrival</span>
          <span className="font-extrabold text-slate-900 dark:text-white mt-0.5 block">{availability?.estimatedArrival || 'Confirmed on accept'}</span>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-2.5">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Working Hours</span>
          <span className="font-extrabold text-slate-900 dark:text-white mt-0.5 block break-words">{availability?.workingHours || provider?.workingHours || 'By appointment'}</span>
        </div>
        <div className="col-span-2 sm:col-span-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-2.5">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Service Area</span>
          <span className="font-extrabold text-slate-900 dark:text-white mt-0.5 block break-words">{provider?.serviceArea || 'Pending assignment'}</span>
        </div>
      </div>

      {/* Immediate vs Scheduled Switch */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleSelectTiming('immediate')}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
            bookingTiming === 'immediate'
              ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-blue-400'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          Book Immediately
        </button>
        <button
          type="button"
          onClick={() => handleSelectTiming('scheduled')}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
            bookingTiming === 'scheduled'
              ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-blue-400'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          Schedule Later
        </button>
      </div>

      {/* Date Selector Pills */}
      <div className="w-full min-w-0">
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
          Select Booking Date
        </label>
        <div className="flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {dateOptions.map((opt) => (
            <button
              key={opt.iso}
              type="button"
              onClick={() => {
                onSelectDate(opt.iso);
                onChangeBookingTiming(opt.iso === todayIso ? 'immediate' : 'scheduled');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border shrink-0 ${
                selectedDate === opt.iso
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Available Time Slots */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Real-Time Time Slots
          </label>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Booked slots disabled automatically
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(availability?.availableSlots || []).map((slot) => (
            <button
              key={slot.time}
              type="button"
              disabled={!slot.available}
              onClick={() => onSelectSlot(slot.time)}
              className={`flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition border ${
                !slot.available
                  ? 'opacity-45 cursor-not-allowed bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 line-through'
                  : selectedSlot === slot.time
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-600/30'
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-400'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{slot.time}</span>
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider ml-2 shrink-0">
                {slot.available ? 'Open' : 'Booked'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={onScrollToForm}
          className="flex-1 min-w-[130px] rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 text-center"
        >
          Proceed to Address
        </button>

        {provider?.phone && (
          <a
            href={`tel:${provider.phone}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Call</span>
          </a>
        )}

        <button
          type="button"
          onClick={onOpenWhatsAppShare}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>Share Location</span>
        </button>
      </div>
    </div>
  );
}
