'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Clock3,
  Star,
  AlertCircle,
  Loader2,
  IndianRupee,
  RefreshCw,
  Sparkles,
  WifiOff,
  BriefcaseBusiness,
  CheckCircle2,
  MapPin,
  FileText,
  ChevronDown,
  ChevronUp,
  Calendar,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { usePwa } from '@/components/PwaProvider';
import { getApiBaseUrl } from '@/lib/apiBase';
import { toLocalDateInput } from '@/lib/utils';
import CustomerLocationPicker, { AreaValidationInfo, LocationData } from '@/components/CustomerLocationPicker';
import ProviderCard, { ProviderDetails, AvailabilityInfo } from '@/components/ProviderCard';
import WhatsAppShareModal from '@/components/WhatsAppShareModal';
import Breadcrumbs from '@/components/Breadcrumbs';
import UserAvatar from '@/components/UserAvatar';

interface ServiceDetailsData {
  _id?: string;
  id?: string;
  name?: string;
  category?: string;
  icon?: string;
  description?: string;
  details?: string[];
  rating?: number;
  basePrice?: number;
  numericPrice?: number;
  priceUnit?: string;
  pricingUnit?: string;
  hourlyRate?: number;
  minDurationHours?: number;
  additionalTimeBilling?: string;
  visitingCharges?: number;
  materialCharges?: number;
  estimatedLabourCost?: number;
  totalEstimatedPrice?: number;
}

interface AnalyticsWindow extends Window {
  gtag?: (command: string, eventName: string, params: Record<string, string | number>) => void;
}

const EMPTY_LOCATION: LocationData = {
  district: '',
  area: '',
  houseNumber: '',
  streetAddress: '',
  landmark: '',
  fullAddress: '',
  city: '',
  pincode: '',
  lat: null,
  lng: null,
};

function BookingSkeleton() {
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
        <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-28 w-full rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="space-y-6">
            <div className="h-64 rounded-[30px] bg-slate-200 dark:bg-slate-800" />
            <div className="h-80 rounded-[28px] bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-[640px] rounded-[30px] bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    </div>
  );
}

function BookingPageContent() {
  const router = useRouter();
  const [serviceIdParam, setServiceIdParam] = useState('');
  const [autoLocateParam, setAutoLocateParam] = useState(false);

  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const { isOnline, retryConnection } = usePwa();
  const formRef = useRef<HTMLFormElement>(null);

  // Service, Multi-Provider Comparison & Availability State
  const [serviceData, setServiceData] = useState<ServiceDetailsData | null>(null);
  const [providerData, setProviderData] = useState<ProviderDetails | null>(null);
  const [availableProviders, setAvailableProviders] = useState<ProviderDetails[]>([]);
  const [unavailableProviders, setUnavailableProviders] = useState<ProviderDetails[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [availabilityData, setAvailabilityData] = useState<AvailabilityInfo | null>(null);
  const [areaValidation, setAreaValidation] = useState<AreaValidationInfo | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');

  // Date, Timing & Slot
  const todayIso = toLocalDateInput(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [bookingTiming, setBookingTiming] = useState<'immediate' | 'scheduled'>('immediate');
  const [selectedSlot, setSelectedSlot] = useState<string>('09:00 AM - 11:00 AM');

  // Structured Location & Form State
  const [location, setLocation] = useState<LocationData>(EMPTY_LOCATION);

  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [jobDescription, setJobDescription] = useState<string>('');
  const [selectedDuration, setSelectedDuration] = useState<number>(2);

  // Loyalty Program State
  const [isLoyalCustomer, setIsLoyalCustomer] = useState(false);
  const [loyaltyCouponCode, setLoyaltyCouponCode] = useState<string | null>(null);
  const [bookingCount, setBookingCount] = useState(0);

  // Summary Review, OTP & Submission State
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showOTP, setShowOTP] = useState(false);
  const [otp, setOtp] = useState('');
  const [createdBookingId, setCreatedBookingId] = useState<string>('');
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  const API_URL = getApiBaseUrl();

  // Resolve URL params & saved homepage GPS location on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('service') || 'plumber';
    const cityParam = params.get('city')?.trim() || '';
    const providerParam = params.get('providerId')?.trim() || '';
    const shouldAutoLocate = params.get('autolocate') === '1';

    let savedLoc: LocationData | null = null;
    try {
      const raw = sessionStorage.getItem('qs_detected_location');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocationData>;
        if (parsed && (parsed.fullAddress || parsed.city || parsed.district || (parsed.lat !== null && parsed.lng !== null))) {
          savedLoc = {
            district: String(parsed.district || ''),
            area: String(parsed.area || ''),
            houseNumber: String(parsed.houseNumber || ''),
            streetAddress: String(parsed.streetAddress || parsed.fullAddress || ''),
            landmark: String(parsed.landmark || ''),
            fullAddress: String(parsed.fullAddress || ''),
            city: String(parsed.city || cityParam || ''),
            pincode: String(parsed.pincode || ''),
            lat: typeof parsed.lat === 'number' ? parsed.lat : null,
            lng: typeof parsed.lng === 'number' ? parsed.lng : null,
          };
        }
      }
    } catch {
      // ignore corrupted sessionStorage entry
    }

    const timer = setTimeout(() => {
      setServiceIdParam(param);
      if (providerParam) setSelectedProviderId(providerParam);
      setAutoLocateParam(shouldAutoLocate && !savedLoc);
      if (savedLoc) {
        setLocation(savedLoc);
      } else if (cityParam) {
        setLocation((prev) => ({ ...prev, city: prev.city || cityParam }));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Prefill user details when authenticated
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      if (!customerName && user.username) setCustomerName(user.username);
      if (!customerPhone && user.mobile) setCustomerPhone(user.mobile);
    }, 0);
    return () => clearTimeout(timer);
  }, [user, customerName, customerPhone]);

  // Auth Guard
  useEffect(() => {
    if (!authLoading && !isAuthenticated && serviceIdParam) {
      router.push(`/login?redirect=/booking?service=${encodeURIComponent(serviceIdParam)}`);
    }
  }, [authLoading, isAuthenticated, router, serviceIdParam]);

  // Fetch Service, ALL Matching Providers & Real-Time Slots
  const fetchServiceDetails = useCallback(async (opts?: { date?: string; providerId?: string; district?: string; city?: string }) => {
    if (!serviceIdParam) return;
    setFetchingDetails(true);
    setFetchError('');
    try {
      const q = new URLSearchParams();
      q.set('date', opts?.date ?? selectedDate);
      const pid = opts?.providerId !== undefined ? opts.providerId : selectedProviderId;
      if (pid) q.set('providerId', pid);
      const dist = opts?.district !== undefined ? opts.district : location.district;
      const cty = opts?.city !== undefined ? opts.city : location.city;
      if (dist) q.set('district', dist);
      if (cty) q.set('city', cty);

      const res = await fetch(`${API_URL}/public/service-details/${encodeURIComponent(serviceIdParam)}?${q.toString()}`);
      const data = await res.json();

      if (data.success && data.service) {
        setServiceData(data.service);
        setProviderData(data.provider || null);
        setAvailableProviders(Array.isArray(data.providers) ? data.providers : []);
        setUnavailableProviders(Array.isArray(data.unavailableProviders) ? data.unavailableProviders : []);
        setAvailabilityData(data.availability || null);
        setAreaValidation(data.areaValidation || null);

        if (data.provider?._id && !selectedProviderId) {
          setSelectedProviderId(data.provider._id);
        }

        if (Array.isArray(data.availability?.availableSlots)) {
          const firstOpen = data.availability.availableSlots.find((s: { available?: boolean; time: string }) => s.available);
          if (firstOpen) {
            setSelectedSlot((prev) => {
              const prevStillOpen = data.availability.availableSlots.some(
                (s: { available?: boolean; time: string }) => s.time === prev && s.available
              );
              return prevStillOpen ? prev : firstOpen.time;
            });
          }
        }

        if (data.service.minDurationHours) {
          setSelectedDuration((prev) => Math.max(prev, Number(data.service.minDurationHours) || 1));
        }
      } else {
        setFetchError(data.message || 'Service or provider information could not be retrieved.');
      }
    } catch {
      setFetchError('Unable to connect to service backend. Please try again.');
    } finally {
      setFetchingDetails(false);
    }
  }, [API_URL, serviceIdParam, selectedDate, selectedProviderId, location.district, location.city]);

  useEffect(() => {
    if (!serviceIdParam) return;
    const timer = setTimeout(() => {
      void fetchServiceDetails({
        date: selectedDate,
        providerId: selectedProviderId,
        district: location.district,
        city: location.city,
      });
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceIdParam, selectedDate, selectedProviderId, location.district, location.city]);

  // Check Loyalty discount
  useEffect(() => {
    const checkLoyalty = async () => {
      if (!isAuthenticated) return;
      try {
        const token = localStorage.getItem('token');
        const [bookingsRes, couponRes] = await Promise.all([
          fetch(`${API_URL}/bookings/my-bookings`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${API_URL}/loyalty/coupons/me`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        const bData = await bookingsRes.json();
        const cData = await couponRes.json();

        if (bData.success && Array.isArray(bData.bookings)) {
          const completed = bData.bookings.filter((b: { status?: string }) => b.status === 'completed').length;
          setBookingCount(completed);
        }

        if (cData.success && Array.isArray(cData.availableCoupons) && cData.availableCoupons.length > 0) {
          setLoyaltyCouponCode(cData.availableCoupons[0].code);
          setIsLoyalCustomer(true);
        }
      } catch {
        // ignore quietly
      }
    };
    if (isAuthenticated && !authLoading) {
      void checkLoyalty();
    }
  }, [API_URL, isAuthenticated, authLoading]);

  // Transparent Price Calculations (from real service/DB data)
  const isHourly = serviceData?.pricingUnit === 'per_hour' || serviceData?.priceUnit === 'hour';
  const hourlyRate = Number(serviceData?.hourlyRate) || Number(serviceData?.basePrice) || 0;
  const minDuration = Number(serviceData?.minDurationHours) || 1;
  const effectiveDuration = Math.max(minDuration, selectedDuration || minDuration);

  const labourTotal = isHourly
    ? hourlyRate * effectiveDuration
    : (Number(serviceData?.estimatedLabourCost) || Number(serviceData?.basePrice) || 499);

  const visitingFee = Number(serviceData?.visitingCharges) || 0;
  const materialFee = Number(serviceData?.materialCharges) || 0;
  const additionalServiceCharges = 0;
  const originalBookingAmount = labourTotal + visitingFee + materialFee + additionalServiceCharges;
  const loyaltyDiscountAmount = isLoyalCustomer ? Math.round(originalBookingAmount * 0.5) : 0;
  const finalPayableAmount = Math.max(0, originalBookingAmount - loyaltyDiscountAmount);

  const lm = String(location.landmark || '').trim();
  const formattedLandmark = lm ? (/^near\b/i.test(lm) ? lm : `Near ${lm}`) : '';
  const fullFormattedAddress = [
    location.houseNumber,
    location.streetAddress || location.fullAddress,
    location.area,
    formattedLandmark,
    location.city,
    location.district,
    location.pincode,
  ]
    .map((s) => String(s || '').trim())
    .filter((v, idx, arr) => v && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx)
    .join(', ');

  // Validate form -> open Booking Summary review modal before sending OTP
  const handleReviewBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setErrorMessage('You are offline. Bookings require an active internet connection so we can dispatch a specialist and verify your OTP.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!customerPhone.trim() || customerPhone.replace(/\D/g, '').length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!location.district.trim()) {
      setErrorMessage('Please select your District.');
      return;
    }
    if (!location.area.trim()) {
      setErrorMessage('Please enter your Area / Locality.');
      return;
    }
    if (!location.houseNumber.trim()) {
      setErrorMessage('Please enter your House / Flat / Building Number.');
      return;
    }
    if (!(location.streetAddress.trim() || location.fullAddress.trim())) {
      setErrorMessage('Please enter your Full Street Address.');
      return;
    }
    if (!location.landmark.trim()) {
      setErrorMessage('Please enter the Nearest Landmark so our provider can reach you faster.');
      return;
    }
    if (!location.city.trim()) {
      setErrorMessage('Please specify your City / Town.');
      return;
    }
    if (!location.pincode.trim() || location.pincode.length < 6) {
      setErrorMessage('Please enter a valid 6-digit postal pincode.');
      return;
    }
    if (!jobDescription.trim()) {
      setErrorMessage('Please describe the service work or repair needed.');
      return;
    }
    const chosenSlot = availabilityData?.availableSlots?.find((s) => s.time === selectedSlot);
    if (availabilityData?.availableSlots?.length && chosenSlot && !chosenSlot.available) {
      setErrorMessage('The selected time slot is already booked. Please choose another open slot.');
      return;
    }

    setShowSummaryModal(true);
  };

  // Send OTP after customer reviews Booking Summary and clicks "Confirm Booking"
  const handleConfirmAndSendOTP = async () => {
    setErrorMessage('');
    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setErrorMessage('You are offline. Reconnect before confirming your booking.');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const composedFull = fullFormattedAddress || location.streetAddress || location.fullAddress;
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.replace(/\D/g, '').slice(-10),
        serviceType: serviceData?.id || serviceIdParam,
        providerId: providerData?._id || undefined,
        preferredDate: selectedDate,
        preferredTime: selectedSlot,
        bookingTiming,
        durationHours: isHourly ? effectiveDuration : 0,
        amount: finalPayableAmount,
        originalAmount: originalBookingAmount,
        couponCode: loyaltyCouponCode || null,
        description: jobDescription.trim(),
        address: {
          district: location.district.trim(),
          area: location.area.trim(),
          houseNumber: location.houseNumber.trim(),
          streetAddress: (location.streetAddress || location.fullAddress).trim(),
          landmark: location.landmark.trim(),
          fullAddress: composedFull,
          city: location.city.trim(),
          pincode: location.pincode.trim(),
          location: location.lat && location.lng ? { lat: location.lat, lng: location.lng } : undefined,
        },
      };

      const res = await fetch(`${API_URL}/bookings/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setShowSummaryModal(false);
        setShowOTP(true);
      } else {
        setErrorMessage(data.message || 'Unable to place booking request. Please try another time slot.');
      }
    } catch {
      setErrorMessage('Booking network request failed. Please verify your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  // Verify OTP
  const handleVerifyOTP = async () => {
    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setErrorMessage('You are offline. Please reconnect to verify your OTP and confirm your booking.');
      return;
    }
    if (!otp || otp.length < 6) {
      setErrorMessage('Please enter the full 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/bookings/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ otp, bookingMode: 'system' }),
      });

      const data = await res.json();
      if (data.success) {
        if (typeof window !== 'undefined' && typeof (window as AnalyticsWindow).gtag === 'function') {
          (window as AnalyticsWindow).gtag?.('event', 'booking_confirmed', {
            service_id: serviceData?.id || serviceIdParam || 'unknown',
            service_name: serviceData?.name || 'Home Service',
            value: data.booking?.amount || finalPayableAmount,
            currency: 'INR',
          });
        }
        setShowOTP(false);
        if (data.booking?._id) {
          setCreatedBookingId(data.booking._id);
          router.push(`/dashboard/booking/${data.booking._id}`);
        } else {
          router.push('/history');
        }
      } else {
        setErrorMessage(data.message || 'Verification code failed. Please check and re-enter.');
      }
    } catch {
      setErrorMessage('Verification request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  if (authLoading || (fetchingDetails && !serviceData)) {
    return <BookingSkeleton />;
  }

  if (fetchError && !serviceData) {
    return (
      <div className="min-h-[70vh] max-w-xl mx-auto flex flex-col items-center justify-center p-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mb-4">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">
          {!isOnline ? 'You Are Offline' : 'Service Not Found'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {!isOnline
            ? 'Booking details require an active internet connection. Reconnect and retry to load available slots.'
            : fetchError}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={async () => {
              await retryConnection();
              void fetchServiceDetails({ date: selectedDate });
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
          <Link
            href="/services"
            className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition"
          >
            Browse All Services
          </Link>
        </div>
      </div>
    );
  }

  const totalMatchingCount = availableProviders.length + unavailableProviders.length;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip px-4 py-6 sm:px-6 lg:px-8 transition-colors">
      <div className="mx-auto max-w-6xl space-y-6 min-w-0">
        <Breadcrumbs
          items={[
            { name: 'Services', href: '/services' },
            { name: serviceData?.name || 'Service Booking' },
          ]}
        />

        {/* SECTION 1: VERIFIED PROVIDER SELECTION & COMPARISON */}
        <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-4 sm:p-6 shadow-lg shadow-slate-100 dark:shadow-black/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                Choose a Verified Provider
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {totalMatchingCount > 0
                  ? `Showing ${availableProviders.length} available & ${unavailableProviders.length} currently unavailable verified provider${totalMatchingCount === 1 ? '' : 's'} from our live database.`
                  : 'No verified providers are currently listed for this service yet. You can still place a request for admin assignment.'}
              </p>
            </div>
            {(location.district || location.city) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
                <MapPin className="h-3.5 w-3.5" />
                {location.district || location.city}
              </span>
            )}
          </div>

          {availableProviders.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {availableProviders.map((prov) => {
                const isSelected = providerData?._id === prov._id;
                return (
                  <div
                    key={prov._id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/35 ring-2 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 hover:border-blue-400'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-3">
                        <UserAvatar
                          src={prov.profilePicture}
                          name={prov.name}
                          className="h-12 w-12 shrink-0 rounded-xl border border-white dark:border-slate-700 shadow-sm"
                          rounded="rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{prov.name}</h3>
                            <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {prov.serviceArea || prov.location?.city || 'Service area unlisted'}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            {prov.rating > 0 && prov.totalRatings > 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
                                <Star className="h-3 w-3 fill-current" />
                                {prov.rating.toFixed(1)} ({prov.totalRatings})
                              </span>
                            ) : (
                              <span className="text-slate-400 font-semibold">No ratings yet</span>
                            )}
                            {prov.experience ? (
                              <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
                                <BriefcaseBusiness className="h-3 w-3" /> {prov.experience}y
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                          {prov.pricePerHour ? `₹${prov.pricePerHour}/hr` : 'Standard rate'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Available
                        </span>
                      </div>

                      {(location.district || location.city) && (
                        <p className={`text-[10px] font-bold ${prov.servesLocation ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                          {prov.servesLocation
                            ? `✓ Serves ${location.district || location.city}`
                            : `Outside ${location.district || location.city}`}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProviderId(prov._id)}
                      className={`w-full rounded-xl py-2 text-xs font-extrabold transition ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600'
                      }`}
                    >
                      {isSelected ? '✓ Selected Provider' : 'Select Provider'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Separate Unavailable Providers Section */}
          {unavailableProviders.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowUnavailable((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <span>Currently Unavailable Providers ({unavailableProviders.length})</span>
                {showUnavailable ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showUnavailable && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {unavailableProviders.map((prov) => (
                    <div
                      key={prov._id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 p-3.5 opacity-80 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar src={prov.profilePicture} name={prov.name} className="h-10 w-10 rounded-xl shrink-0" rounded="rounded-xl" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate">{prov.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {prov.availabilityStatus === 'BUSY' ? 'Busy on active job' : 'Currently offline'}
                            {prov.serviceArea ? ` · ${prov.serviceArea}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedProviderId(prov._id)}
                        className="shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:border-blue-400"
                      >
                        Schedule
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* MAIN 2-COLUMN WORKSPACE: Sticky Provider Info + Booking Form */}
        <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] items-start">
          {/* LEFT COLUMN (Sticky on Desktop) */}
          <div className="w-full min-w-0 space-y-6 lg:sticky lg:top-24">
            {/* Service Overview Card */}
            <section className="min-w-0 rounded-[30px] border border-slate-800 bg-slate-950 p-5 sm:p-6 text-white shadow-2xl shadow-slate-900/40 relative overflow-hidden">
              <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />

              <div className="flex items-center justify-between gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl border border-white/10">
                  {serviceData?.icon || '🔧'}
                </div>
                <span className="rounded-full bg-blue-500/20 border border-blue-400/30 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-blue-300">
                  {serviceData?.category || 'Doorstep Service'}
                </span>
              </div>

              <h1 className="mt-4 text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                {serviceData?.name}
              </h1>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
                {serviceData?.description}
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-2.5 text-center sm:text-left">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300 mx-auto sm:mx-0" />
                  <p className="mt-1 text-sm font-black">
                    {serviceData?.rating ? serviceData.rating.toFixed(1) : 'New'}
                  </p>
                  <p className="text-[10px] text-slate-400">Rating</p>
                </div>

                <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-2.5 text-center sm:text-left">
                  <IndianRupee className="h-3.5 w-3.5 text-emerald-300 mx-auto sm:mx-0" />
                  <p className="mt-1 text-sm font-black font-mono">
                    ₹{isHourly ? hourlyRate : (serviceData?.basePrice || 499)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {isHourly ? 'per hr' : `per ${serviceData?.priceUnit || 'visit'}`}
                  </p>
                </div>

                <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-2.5 text-center sm:text-left">
                  <Clock3 className="h-3.5 w-3.5 text-blue-300 mx-auto sm:mx-0" />
                  <p className="mt-1 text-xs font-black truncate">
                    {availabilityData?.estimatedArrival || 'TBD'}
                  </p>
                  <p className="text-[10px] text-slate-400">Dispatch</p>
                </div>
              </div>

              {Array.isArray(serviceData?.details) && serviceData.details.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {serviceData.details.map((detail) => (
                    <span
                      key={detail}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 border border-white/10"
                    >
                      ✓ {detail}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Selected Provider & Real-Time Slots Card */}
            <ProviderCard
              provider={providerData}
              availability={availabilityData}
              selectedSlot={selectedSlot}
              onSelectSlot={setSelectedSlot}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              bookingTiming={bookingTiming}
              onChangeBookingTiming={setBookingTiming}
              onOpenWhatsAppShare={() => setIsWhatsAppModalOpen(true)}
              onScrollToForm={scrollToForm}
            />
          </div>

          {/* RIGHT COLUMN: Form, Structured Location Picker & Pricing */}
          <div className="w-full min-w-0">
            <section className="min-w-0 rounded-[30px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-7 shadow-xl shadow-slate-100 dark:shadow-black/50 space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Complete Booking Details
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Enter your doorstep details and review the transparent estimate before confirming.
                </p>
              </div>

              {isLoyalCustomer && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <h4 className="text-sm font-black text-amber-900 dark:text-amber-200">
                      50% Loyalty Reward Applied!
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                    You completed {bookingCount} previous bookings. Coupon <strong>{loyaltyCouponCode}</strong> automatically applies 50% off.
                  </p>
                </div>
              )}

              <form ref={formRef} onSubmit={handleReviewBooking} className="space-y-6">
                {/* 1. Contact Info */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    1. Contact Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. War Muzamil"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 shadow-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 shadow-sm font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Structured Doorstep Location */}
                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    2. Doorstep Service Location
                  </h3>
                  <CustomerLocationPicker
                    value={location}
                    onChange={setLocation}
                    disabled={submitting}
                    autoDetectOnMount={autoLocateParam}
                    areaValidation={areaValidation}
                    onAutoDetected={(detectedLoc) => {
                      setLocation(detectedLoc);
                      try {
                        sessionStorage.setItem('qs_detected_location', JSON.stringify(detectedLoc));
                      } catch {
                        // ignore storage quota errors
                      }
                    }}
                  />
                </div>

                {/* 3. Issue Description / Special Instructions */}
                <div className="space-y-1 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    3. Issue Description &amp; Special Instructions <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder={`Describe the repair, materials needed, or entry instructions for this ${serviceData?.name?.toLowerCase() || 'service'}...`}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 shadow-sm"
                  />
                </div>

                {/* Hourly Duration Picker */}
                {isHourly && hourlyRate > 0 && (
                  <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">Required Hours:</span>
                      <span className="text-blue-600 dark:text-blue-400 font-bold">Min: {minDuration} hr{minDuration === 1 ? '' : 's'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {[minDuration, minDuration + 1, minDuration + 2, minDuration + 3, 6, 8]
                        .filter((v, idx, arr) => arr.indexOf(v) === idx && v >= minDuration)
                        .slice(0, 5)
                        .map((hrs) => (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() => setSelectedDuration(hrs)}
                            className={`flex-1 rounded-xl py-2 text-xs font-bold transition border ${
                              effectiveDuration === hrs
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {hrs}h
                          </button>
                        ))}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Rate: ₹{hourlyRate}/hour · Billed per {serviceData?.additionalTimeBilling || '1 hour'}.
                    </p>
                  </div>
                )}

                {/* Transparent Price Breakdown */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Transparent Price Breakdown
                    </span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                      Pay After Completion
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between">
                      <span>Labour Charges {isHourly && hourlyRate > 0 ? `(${effectiveDuration}h @ ₹${hourlyRate}/hr)` : ''}:</span>
                      <span className="font-bold text-slate-900 dark:text-white font-mono">₹{labourTotal}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Visiting / Inspection Charges:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                        {visitingFee > 0 ? `+₹${visitingFee}` : '₹0 (Included)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Estimated Material Charges:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                        {materialFee > 0 ? `+₹${materialFee}` : '₹0 (As actuals)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Additional Service Charges:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                        ₹{additionalServiceCharges}
                      </span>
                    </div>
                    {isLoyalCustomer && (
                      <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>50% Loyalty Discount ({loyaltyCouponCode}):</span>
                        <span className="font-mono">-₹{loyaltyDiscountAmount}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2.5">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Total Estimated Amount:
                    </span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      ₹{finalPayableAmount}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    If extra work or materials are needed on-site, the provider sends a revised estimate and <strong>no extra charge applies without your approval</strong>.
                  </p>
                </div>

                {!isOnline && (
                  <div className="flex items-center gap-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <WifiOff className="h-4 w-4 shrink-0" />
                    <span>You are offline. Reconnect to review and confirm your booking.</span>
                  </div>
                )}

                {errorMessage && (
                  <div className="flex items-start gap-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-400">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isOnline}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white py-3.5 px-6 text-sm font-extrabold shadow-xl shadow-blue-600/20 transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  <span>{!isOnline ? 'Reconnect to Continue' : `Review Booking Summary · ₹${finalPayableAmount}`}</span>
                </button>

                <p className="text-[11px] text-center text-slate-400 dark:text-slate-500">
                  🔒 Protected with email OTP verification. No upfront card required.
                </p>
              </form>
            </section>
          </div>
        </div>
      </div>

      {/* BOOKING SUMMARY REVIEW MODAL */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Booking Summary</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Verify all details before sending your OTP confirmation code.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1.5">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Service &amp; Provider</p>
                <p className="text-sm font-black text-slate-900 dark:text-white">{serviceData?.icon} {serviceData?.name}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  Provider: <strong>{providerData ? providerData.name : 'To be assigned by Admin'}</strong>
                  {providerData?.phone ? ` · ${providerData.phone}` : ''}
                </p>
                <p className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  <span>{bookingTiming === 'immediate' ? 'Immediate Dispatch' : 'Scheduled'} · {selectedDate} · {selectedSlot}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1.5">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Customer &amp; Complete Address</p>
                <p className="font-bold text-slate-900 dark:text-white">{customerName} · {customerPhone}</p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{fullFormattedAddress}</p>
                {jobDescription && (
                  <p className="text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <strong>Instructions:</strong> {jobDescription}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1">
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mb-1">Estimated Price</p>
                <div className="flex justify-between text-slate-600 dark:text-slate-400"><span>Labour</span><span className="font-mono">₹{labourTotal}</span></div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400"><span>Visiting / Inspection</span><span className="font-mono">₹{visitingFee}</span></div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400"><span>Estimated Materials</span><span className="font-mono">₹{materialFee}</span></div>
                {loyaltyDiscountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold"><span>Loyalty Discount</span><span className="font-mono">-₹{loyaltyDiscountAmount}</span></div>
                )}
                <div className="flex justify-between pt-2 mt-1 border-t border-slate-200 dark:border-slate-800 text-sm font-black text-slate-900 dark:text-white">
                  <span>Total Estimated</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">₹{finalPayableAmount}</span>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-400">
                {errorMessage}
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-2xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Back to Edit
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAndSendOTP()}
                disabled={submitting || !isOnline}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white py-3 px-4 text-sm font-extrabold shadow-lg transition disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm Booking</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OTP VERIFICATION MODAL */}
      {showOTP && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Verify Booking OTP</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Enter the 6-digit code sent to your registered email.</p>
              </div>
            </div>

            <input
              type="text"
              autoFocus
              placeholder="• • • • • •"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-3 text-center text-2xl font-black tracking-[0.35em] text-slate-900 dark:text-white outline-none focus:border-blue-500 font-mono shadow-sm"
            />

            {errorMessage && (
              <p className="text-xs text-center font-bold text-rose-600 dark:text-rose-400">{errorMessage}</p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleVerifyOTP()}
                disabled={submitting || otp.length < 6 || !isOnline}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3 px-4 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Verify &amp; Place Booking</span>}
              </button>
              <button
                type="button"
                onClick={() => setShowOTP(false)}
                className="rounded-2xl border border-slate-300 dark:border-slate-700 py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppShareModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        serviceName={serviceData?.name || 'Home Service'}
        customerName={customerName}
        customerAddress={fullFormattedAddress}
        lat={location.lat}
        lng={location.lng}
        bookingDate={selectedDate}
        bookingTime={selectedSlot}
        providerWhatsapp={providerData?.whatsappNumber || providerData?.phone}
        bookingRef={createdBookingId ? createdBookingId.slice(-6).toUpperCase() : undefined}
      />
    </div>
  );
}

export default function BookingPage() {
  return <BookingPageContent />;
}
