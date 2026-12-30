'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  Headphones,
  HelpCircle,
  IndianRupee,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  PhoneCall,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import ServicesCatalog from '@/components/ServicesCatalog';
import { getApiBaseUrl } from '@/lib/apiBase';

interface LiveServiceItem {
  _id?: string;
  id?: string;
  name: string;
  icon?: string;
  category?: string;
  basePrice?: number;
  hourlyRate?: number;
  totalEstimatedPrice?: number;
  priceUnit?: string;
  pricingUnit?: string;
}

interface AreaServiceItem {
  id: string;
  name: string;
  icon: string;
  category: string;
  price: number | null;
  priceUnit: string;
  providerCount: number;
}

interface ActiveAreaItem {
  name: string;
  providerCount: number;
  onlineCount: number;
  serviceCount: number;
  services: AreaServiceItem[];
}

interface DetectedGpsLocation {
  fullAddress: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
}

const faqs = [
  {
    q: 'How quickly can a service specialist arrive at my doorstep in Kashmir?',
    a: 'Technician dispatch average is 30 minutes for urgent repair needs across Srinagar, Handwara, Kupwara, and Baramulla. Same-day appointments can also be scheduled at your preferred time slot.',
  },
  {
    q: 'How does the OTP verification work for home service bookings?',
    a: 'A secure 6-digit OTP is delivered instantly to your registered email inbox to confirm identity and prevent unauthorized orders. The specialist verifies this code at your door before starting the task.',
  },
  {
    q: 'Are the repair prices fixed or will there be hidden charges?',
    a: 'Every service shows its upfront rate before you book and is confirmed in the app. If spare parts are needed, the specialist gives you a clear revised estimate requiring your approval before any extra charge applies.',
  },
  {
    q: 'Can I call the assigned technician directly before they arrive?',
    a: 'Yes. As soon as your booking is accepted, the assigned specialist’s verified direct phone number is unlocked on your radar and status dashboard.',
  },
  {
    q: 'What areas across Jammu & Kashmir are currently supported?',
    a: 'We actively provide doorstep service across Srinagar, Handwara, Kupwara, Sopore, Baramulla, and neighboring valley districts, with ongoing expansion to Jammu.',
  },
  {
    q: 'Who is behind QuickServices and how are pros vetted?',
    a: 'QuickServices was founded and is locally led by War Muzamil. Every professional passes strict background screening, identity verification, and hands-on skill evaluations.',
  },
];

export default function HomePage() {
  const router = useRouter();
  const API_URL = getApiBaseUrl();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedQuickService, setSelectedQuickService] = useState('');
  const [heroQuery, setHeroQuery] = useState('');

  // Live services from MongoDB (zero hardcoded fallback services)
  const [liveServices, setLiveServices] = useState<LiveServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);

  // Real GPS location detection state (homepage -> booking auto-fill)
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'detecting' | 'geocoding' | 'success' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState('');
  const [detectedLoc, setDetectedLoc] = useState<DetectedGpsLocation | null>(null);

  // Live Active Areas from approved providers in MongoDB
  const [activeAreas, setActiveAreas] = useState<ActiveAreaItem[]>([]);
  const [areasLoading, setAreasLoading] = useState(true);
  const [selectedAreaName, setSelectedAreaName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadAreasAndServices = async () => {
      try {
        const [areasRes, servicesRes] = await Promise.allSettled([
          fetch(`${API_URL}/public/active-areas`),
          fetch(`${API_URL}/public/services`),
        ]);
        if (areasRes.status === 'fulfilled' && areasRes.value.ok) {
          const data = await areasRes.value.json();
          if (!cancelled && data.success && Array.isArray(data.areas)) {
            setActiveAreas(data.areas);
          }
        }
        if (servicesRes.status === 'fulfilled' && servicesRes.value.ok) {
          const sData = await servicesRes.value.json();
          if (!cancelled && sData.success && Array.isArray(sData.services)) {
            setLiveServices(sData.services);
            const firstId = sData.services[0]?.id || sData.services[0]?._id || '';
            if (firstId) setSelectedQuickService(firstId);
          }
        }
      } catch {
        // leave empty cleanly if backend is offline
      } finally {
        if (!cancelled) {
          setAreasLoading(false);
          setServicesLoading(false);
        }
      }
    };
    void loadAreasAndServices();
    return () => {
      cancelled = true;
    };
  }, [API_URL]);

  const selectedArea = activeAreas.find(
    (a) => a.name.toLowerCase() === (selectedAreaName || '').toLowerCase()
  ) || null;

  const handleHomeGpsDetect = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage('GPS is not supported by this browser. Enter your address on the booking page.');
      return;
    }

    setGpsStatus('detecting');
    setGpsMessage('Requesting real GPS access...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGpsStatus('geocoding');
        setGpsMessage('Resolving your doorstep address...');

        let fullAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        let city = '';
        let pincode = '';

        try {
          const res = await fetch(`${API_URL}/public/reverse-geocode?lat=${lat}&lng=${lng}`);
          const data = await res.json();
          if (data.success && data.address) {
            fullAddress = data.address.fullAddress || fullAddress;
            city = data.address.city || '';
            pincode = data.address.pincode || '';
          }
        } catch {
          // keep exact GPS coordinates if reverse geocode fails
        }

        const resolved: DetectedGpsLocation = { fullAddress, city, pincode, lat, lng };
        setDetectedLoc(resolved);
        setGpsStatus('success');
        setGpsMessage(city ? `${fullAddress}` : `GPS pinned: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);

        try {
          sessionStorage.setItem('qs_detected_location', JSON.stringify(resolved));
        } catch {
          // ignore storage quota errors
        }
      },
      (err) => {
        setGpsStatus('error');
        if (err.code === err.PERMISSION_DENIED) {
          setGpsMessage('Location permission denied. Allow GPS in your browser or enter your address at booking.');
        } else if (err.code === err.TIMEOUT) {
          setGpsMessage('GPS timed out. Please retry outdoors or enter your address at booking.');
        } else {
          setGpsMessage('Could not detect GPS location right now. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleGoToBooking = (serviceId: string, city?: string) => {
    const params = new URLSearchParams({ service: serviceId });
    const targetCity = city || detectedLoc?.city || '';
    if (targetCity) params.set('city', targetCity);
    router.push(`/booking?${params.toString()}`);
  };

  // Strictly derived from live MongoDB services — never hardcoded
  const getServiceNumericPrice = (s: LiveServiceItem) =>
    Number(s.totalEstimatedPrice || s.basePrice || s.hourlyRate || 0);

  const minLivePrice = liveServices.length > 0
    ? Math.min(...liveServices.map(getServiceNumericPrice).filter((n) => n > 0))
    : 0;

  const quickServices = liveServices.slice(0, 4).map((s) => {
    const id = s.id || s._id || s.name;
    const numPrice = getServiceNumericPrice(s);
    const isHourly = s.pricingUnit === 'per_hour' || s.priceUnit === 'hour';
    return {
      id,
      name: s.name,
      icon: s.icon || '🔧',
      price: numPrice > 0 ? `From ₹${numPrice}${isHourly ? '/hr' : ''}` : 'Price on request',
    };
  });

  const chipServices = liveServices.slice(0, 6).map((s) => ({
    id: s.id || s._id || s.name,
    label: s.name,
    icon: s.icon || '🔧',
  }));

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim().toLowerCase();
    if (!q) {
      router.push('/services');
      return;
    }
    const exactMatch = liveServices.find(
      (s) =>
        (s.id || '').toLowerCase() === q ||
        s.name.toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q)
    );
    if (exactMatch) {
      router.push(`/booking?service=${encodeURIComponent(exactMatch.id || exactMatch._id || exactMatch.name)}`);
      return;
    }
    const catalog = document.getElementById('popular-services');
    catalog?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="w-full max-w-full overflow-x-clip bg-[var(--background)] transition-colors duration-200">
      {/* =========================================================================
          SECTION 1: HERO (MOBILE-FIRST, FAST ACTION & SEARCH)
      ========================================================================= */}
      <section className="relative w-full max-w-full overflow-hidden pt-4 pb-10 sm:pt-10 sm:pb-16 lg:pt-12 lg:pb-20">
        {/* Ambient Brand Gradients */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(15,98,201,0.16),transparent_38%),radial-gradient(circle_at_85%_15%,rgba(255,138,61,0.14),transparent_34%)]" />

        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
            {/* Left Column: Value Prop + Search + Quick Chips */}
            <div className="w-full min-w-0 space-y-4 sm:space-y-6 text-center lg:text-left">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-blue-500/25 bg-blue-50/90 px-3.5 py-1.5 text-[11px] sm:text-xs font-bold leading-snug text-[#0f62c9] shadow-xs backdrop-blur dark:bg-blue-950/50 dark:text-[#60a5fa] dark:border-blue-500/30">
                <Sparkles className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                <span>Verified Home &amp; Office Services Across Kashmir</span>
              </div>

              <h1 className="mx-auto lg:mx-0 max-w-3xl text-[28px] sm:text-5xl lg:text-[54px] font-black leading-[1.12] tracking-tight text-slate-900 dark:text-white">
                Trusted local experts at your door in{' '}
                <span className="bg-[linear-gradient(135deg,#0f62c9,#2563eb,#ff8a3d)] bg-clip-text text-transparent">
                  30 minutes.
                </span>
              </h1>

              <p className="mx-auto lg:mx-0 max-w-xl text-sm sm:text-base lg:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                Book background-checked local specialists with 1-click GPS location, OTP security, and upfront pricing
                {minLivePrice > 0 && Number.isFinite(minLivePrice) ? (
                  <>
                    {' '}from <strong className="text-slate-900 dark:text-white">₹{minLivePrice}</strong>.
                  </>
                ) : (
                  '.'
                )}
              </p>

              {/* Quick Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="mx-auto lg:mx-0 flex w-full min-w-0 max-w-xl items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b22] p-1.5 shadow-lg shadow-slate-900/5 focus-within:border-[#0f62c9] transition"
              >
                <Search className="ml-2.5 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search plumber, electrician, AC repair..."
                  aria-label="Search home services"
                  className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-0"
                  style={{ boxShadow: 'none', borderColor: 'transparent' }}
                />
                <button
                  type="submit"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3.5 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 active:scale-95 transition"
                >
                  <span>Find Pro</span>
                  <ArrowRight className="h-3.5 w-3.5 hidden sm:inline" />
                </button>
              </form>

              {/* Swipeable Quick Category Chips (from live MongoDB services) */}
              {chipServices.length > 0 && (
                <div className="flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap justify-start lg:justify-start">
                  {chipServices.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuickService(chip.id);
                        router.push(`/booking?service=${encodeURIComponent(chip.id)}`);
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition hover:border-[#0f62c9] hover:text-[#0f62c9] dark:hover:border-[#4f9cff] dark:hover:text-[#60a5fa] active:scale-95"
                    >
                      <span>{chip.icon}</span>
                      <span className="whitespace-nowrap">{chip.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Hero CTAs */}
              <div className="flex w-full min-w-0 flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => router.push('/services')}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-6 sm:px-7 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-xl shadow-blue-500/25 transition hover:opacity-95 active:scale-95"
                >
                  <span>Book a Verified Service</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const element = document.getElementById('popular-services');
                    element?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-6 py-3.5 text-sm font-bold text-slate-700 dark:text-slate-200 shadow-xs transition hover:bg-slate-50 dark:hover:bg-white/6 active:scale-95"
                >
                  <span>{liveServices.length > 0 ? `Explore ${liveServices.length} Service${liveServices.length === 1 ? '' : 's'}` : 'Explore Services'}</span>
                  <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              </div>

              {/* Compact Trust Strip */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> ₹0 Advance Payment
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#4f9cff] shrink-0" /> OTP-Secured
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" /> 30-Min Avg Dispatch
                </span>
              </div>
            </div>

            {/* Right Column: Interactive Instant Booking Card */}
            <div className="flex w-full min-w-0 justify-center lg:justify-end">
              <div className="relative w-full min-w-0 max-w-md overflow-hidden rounded-3xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-[#161b22]/95 shadow-2xl shadow-slate-900/10 dark:shadow-black/60 backdrop-blur-md">
                <div className="h-1.5 w-full bg-[linear-gradient(90deg,#0f62c9,#2563eb,#ff8a3d)]" />

                <div className="p-4 sm:p-6 space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-white/8">
                    <div className="min-w-0">
                      <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Zap className="h-4 w-4 text-[#ff8a3d] shrink-0" />
                        <span className="truncate">Instant Doorstep Help</span>
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Available across Srinagar &amp; Kashmir Valley
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                      </span>
                      <span>Live</span>
                    </div>
                  </div>

                  {/* Quick Category Grid (Strictly Live MongoDB Services) */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Choose Popular Service
                    </p>
                    {servicesLoading ? (
                      <div className="grid grid-cols-2 gap-2.5 animate-pulse">
                        {[0, 1, 2, 3].map((k) => (
                          <div key={k} className="h-20 rounded-2xl bg-slate-200 dark:bg-white/10" />
                        ))}
                      </div>
                    ) : quickServices.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.03] px-4 py-6 text-center space-y-1">
                        <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                          No services added yet
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Add services from the Admin Panel or Provider Dashboard to show them here.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {quickServices.map((s) => {
                          const isSelected = selectedQuickService === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSelectedQuickService(s.id)}
                              className={`flex min-w-0 flex-col items-start rounded-2xl border p-3 text-left transition-all ${
                                isSelected
                                  ? 'border-[#0f62c9] bg-blue-50/80 dark:bg-blue-950/45 dark:border-[#4f9cff] ring-2 ring-[#0f62c9]/15'
                                  : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.04] hover:border-slate-300 dark:hover:border-white/20'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className="text-xl">{s.icon}</span>
                                {isSelected && (
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9] text-white">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                              <span className="mt-1.5 w-full text-xs font-extrabold leading-tight text-slate-900 dark:text-white truncate">
                                {s.name}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {s.price}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Real 1-Click GPS Location Detect */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={handleHomeGpsDetect}
                      disabled={gpsStatus === 'detecting' || gpsStatus === 'geocoding'}
                      className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition disabled:opacity-70 ${
                        gpsStatus === 'success'
                          ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/10'
                          : gpsStatus === 'error'
                            ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:border-[#0f62c9] hover:bg-blue-50/50 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          gpsStatus === 'success'
                            ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-blue-600/10 text-[#0f62c9] dark:text-[#4f9cff]'
                        }`}>
                          {gpsStatus === 'detecting' || gpsStatus === 'geocoding' ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : gpsStatus === 'success' ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <LocateFixed className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {gpsStatus === 'success'
                              ? `Detected: ${detectedLoc?.city || 'GPS Pinned'}`
                              : gpsStatus === 'detecting'
                                ? 'Detecting real GPS...'
                                : gpsStatus === 'geocoding'
                                  ? 'Resolving address...'
                                  : '1-Click GPS Location Detect'}
                          </p>
                          <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 line-clamp-2">
                            {gpsMessage || 'Auto-fill doorstep address at booking'}
                          </p>
                        </div>
                      </div>
                      <span className="ml-2 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap">
                        {gpsStatus === 'success' ? 'Re-detect' : 'Detect →'}
                      </span>
                    </button>
                  </div>

                  {/* Primary Booking CTA */}
                  <button
                    type="button"
                    disabled={quickServices.length === 0}
                    onClick={() => {
                      if (selectedQuickService) handleGoToBooking(selectedQuickService);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-500/25 transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>
                      {quickServices.length === 0
                        ? 'No Services Available Yet'
                        : detectedLoc?.city
                          ? `Book in ${detectedLoc.city}`
                          : 'Continue to Instant Booking'}
                    </span>
                    {quickServices.length > 0 && <ArrowRight className="h-4 w-4" />}
                  </button>

                  {/* Stats Footer */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-white/8 text-center">
                    <div>
                      <p className="text-sm font-black text-slate-900 dark:text-white">
                        {servicesLoading ? '—' : liveServices.length}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Services</p>
                    </div>
                    <div>
                      <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">30 Min</p>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Avg Arrival</p>
                    </div>
                    <div>
                      <p className="text-sm font-black text-[#ff8a3d]">₹0</p>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Advance</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Active Areas Strip (from approved providers in MongoDB) */}
          <div className="mt-8 sm:mt-12 w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/85 dark:bg-[#161b22]/85 px-4 py-3 backdrop-blur">
            <div className="flex min-w-0 flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white shrink-0">
                <MapPin className="h-4 w-4 text-[#ff8a3d]" />
                <span>Active Areas:</span>
              </div>
              <div className="flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar sm:pb-0 sm:flex-wrap">
                {areasLoading ? (
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading live provider areas...
                  </span>
                ) : activeAreas.length === 0 ? (
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Active areas appear automatically once verified providers add their locations.
                  </span>
                ) : (
                  activeAreas.map((area) => {
                    const isSelected = selectedArea?.name.toLowerCase() === area.name.toLowerCase();
                    return (
                      <button
                        key={area.name}
                        type="button"
                        onClick={() => setSelectedAreaName(isSelected ? null : area.name)}
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold border transition ${
                          isSelected
                            ? 'border-[#0f62c9] bg-[#0f62c9] text-white shadow-sm'
                            : 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-200 hover:border-[#0f62c9] hover:text-[#0f62c9] dark:hover:text-[#60a5fa]'
                        }`}
                      >
                        <span>{area.name}</span>
                        <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}>
                          {area.providerCount}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Expandable Services Available in Selected Area */}
            {selectedArea && (
              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      Available Services in {selectedArea.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedArea.providerCount} verified provider{selectedArea.providerCount === 1 ? '' : 's'}
                      {selectedArea.onlineCount > 0 ? ` · ${selectedArea.onlineCount} online now` : ''}
                      {' '}· {selectedArea.serviceCount} service{selectedArea.serviceCount === 1 ? '' : 's'} available
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAreaName(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    <X className="h-3 w-3" /> Close
                  </button>
                </div>

                {selectedArea.services.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 dark:bg-white/[0.04] px-3.5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    No services are currently available in {selectedArea.name}. Please try another area or call support.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {selectedArea.services.map((svc) => (
                      <Link
                        key={svc.id}
                        href={`/booking?service=${encodeURIComponent(svc.id)}&city=${encodeURIComponent(selectedArea.name)}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-3 hover:border-[#0f62c9] dark:hover:border-[#4f9cff] transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-lg">
                            {svc.icon}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {svc.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {svc.category}
                              {svc.price ? ` · From ₹${svc.price}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-extrabold text-[#0f62c9] dark:text-[#60a5fa] whitespace-nowrap">
                          Book →
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 2: FULL SERVICES CATALOG WITH FILTER (EXISTING COMPONENT)
      ========================================================================= */}
      <div id="popular-services">
        <ServicesCatalog title="Reliable home repair and maintenance services" limitCards={8} />
      </div>

      {/* =========================================================================
          SECTION 3: HOW IT WORKS
      ========================================================================= */}
      <section className="relative overflow-hidden py-14 sm:py-20 px-4 sm:px-6 lg:px-8 border-y border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-[#0c121e]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-1/4 h-72 w-72 rounded-full bg-blue-500/10 blur-[90px]" />
          <div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-orange-500/10 blur-[90px]" />
        </div>

        <div className="relative mx-auto max-w-6xl">
          <div className="text-center mb-10 sm:mb-14 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <Zap className="h-3.5 w-3.5" />
              <span>Simple 3-Step Process</span>
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
              Book your service in{' '}
              <span className="bg-[linear-gradient(135deg,#0f62c9,#2563eb,#ff8a3d)] bg-clip-text text-transparent">
                3 simple steps
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
              Fast, transparent, and secure — from selecting your trade to live technician tracking at your doorstep.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
            {/* Step 1 */}
            <div className="min-w-0 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-7 shadow-lg shadow-slate-200/40 dark:shadow-none transition-all hover:-translate-y-1 hover:border-[#0f62c9] dark:hover:border-[#4f9cff] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#4f46e5)] text-white shadow-lg shadow-blue-500/25">
                    <Search className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-3 py-1 text-xs font-black text-blue-700 dark:text-blue-300">
                    Step 01
                  </span>
                </div>
                <p className="text-[11px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#4f9cff]">
                  Browse &amp; Select
                </p>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  Choose Your Service
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Browse 20+ verified categories like Plumbing, Electrical, Cleaning, or Appliance repair with clear upfront rates.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-white/8 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Upfront transparent prices</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Verified local trades</span>
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div className="min-w-0 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-7 shadow-lg shadow-slate-200/40 dark:shadow-none transition-all hover:-translate-y-1 hover:border-orange-400 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#f59e0b,#ea580c)] text-white shadow-lg shadow-orange-500/25">
                    <MapPin className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-3 py-1 text-xs font-black text-orange-700 dark:text-orange-300">
                    Step 02
                  </span>
                </div>
                <p className="text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  GPS Auto-Detect
                </p>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  Share Your Location
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tap &ldquo;Detect My Location&rdquo; for automatic GPS doorstep fill, or enter your address and pick a convenient time slot.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-white/8 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>1-click GPS auto-fill</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Interactive map pin</span>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className="min-w-0 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-7 shadow-lg shadow-slate-200/40 dark:shadow-none transition-all hover:-translate-y-1 hover:border-emerald-400 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#10b981,#0d9488)] text-white shadow-lg shadow-emerald-500/25">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
                    Step 03
                  </span>
                </div>
                <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Safety &amp; Tracking
                </p>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  Confirm OTP &amp; Track
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Confirm with the 6-digit email OTP, call your assigned technician directly, and track their arrival live.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-white/8 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Instant inbox OTP security</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Direct call &amp; live radar map</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/services')}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-500/20 hover:opacity-95 transition active:scale-95"
            >
              <span>Book a Verified Service Now</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => router.push('/contact')}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-7 py-3.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/6 transition"
            >
              <Phone className="h-4 w-4 text-[#0f62c9] dark:text-[#4f9cff]" />
              <span>Talk to Customer Support</span>
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 4: WHY KASHMIR CHOOSES QUICKSERVICES — MODERN BENTO GRID
      ========================================================================= */}
      <section className="relative py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#080c12] border-b border-slate-200/80 dark:border-white/8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 sm:mb-12">
            <div className="space-y-2.5 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#60a5fa]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Why QuickServices</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                Built for speed, safety &amp;{' '}
                <span className="bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] bg-clip-text text-transparent">
                  peace of mind.
                </span>
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              Every booking includes live tracking, verified specialists, OTP security, and zero advance payment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 sm:gap-5">
            {/* Bento A: Live Tracking & Direct Call (Wide Dark Feature Card) */}
            <div className="min-w-0 md:col-span-6 lg:col-span-4 relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] p-5 sm:p-8 text-white shadow-xl border border-white/10">
              <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#0f62c9]/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-[#ff8a3d]/20 blur-3xl" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="min-w-0 space-y-3 max-w-md">
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-[11px] font-bold text-emerald-300">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    <span>Live GPS Radar</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black leading-tight">
                    Track your specialist live &amp; call directly anytime
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Once accepted, follow your technician&apos;s real-time arrival on the map and unlock their verified phone number — no middlemen, no waiting in the dark.
                  </p>
                  <Link
                    href="/services"
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-extrabold text-[#ff9f5a] hover:text-orange-300 transition"
                  >
                    <span>See available pros near you</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {/* Mini Live Dispatch Visual Card */}
                <div className="w-full sm:w-56 shrink-0 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                      Dispatch Status
                    </span>
                    <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
                  </div>
                  <div>
                    <p className="text-lg font-black text-white">~30 mins</p>
                    <p className="text-[11px] text-emerald-300 font-semibold">Average Valley Arrival</p>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-white/10 text-[11px] text-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3 w-3 text-[#ff8a3d]" /> GPS Pin
                      </span>
                      <span className="font-bold text-white">Auto</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <PhoneCall className="h-3 w-3 text-emerald-400" /> Direct Call
                      </span>
                      <span className="font-bold text-white">Unlocked</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bento B: Zero Advance Payment (Bold Highlight) */}
            <div className="min-w-0 md:col-span-6 lg:col-span-2 relative overflow-hidden rounded-3xl bg-[linear-gradient(155deg,#0f62c9_0%,#2563eb_55%,#ff8a3d_130%)] p-5 sm:p-7 text-white shadow-xl flex flex-col justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                <IndianRupee className="h-5 w-5" />
              </div>
              <div className="mt-6 space-y-2">
                <p className="text-4xl sm:text-5xl font-black tracking-tight leading-none">₹0</p>
                <h3 className="text-base font-black">Advance Payment</h3>
                <p className="text-xs text-blue-50/90 leading-relaxed">
                  {minLivePrice > 0 && Number.isFinite(minLivePrice) ? (
                    <>Clear rates from <strong>₹{minLivePrice}</strong>. </>
                  ) : (
                    <>Clear upfront rates. </>
                  )}
                  Pay via Cash or UPI only after you&apos;re satisfied with the completed job.
                </p>
              </div>
            </div>

            {/* Bento C: Background Checked */}
            <div className="min-w-0 md:col-span-3 lg:col-span-2 rounded-3xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b22] p-5 sm:p-6 space-y-3 transition hover:-translate-y-0.5 hover:border-[#0f62c9]/40 hover:shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                ID &amp; Skill Verified Pros
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every plumber, electrician, and technician passes identity verification and hands-on skill checks before onboarding.
              </p>
            </div>

            {/* Bento D: OTP Safety Gate */}
            <div className="min-w-0 md:col-span-3 lg:col-span-2 rounded-3xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b22] p-5 sm:p-6 space-y-3 transition hover:-translate-y-0.5 hover:border-[#0f62c9]/40 hover:shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/12 text-[#0f62c9] dark:text-[#60a5fa]">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                OTP-Protected Doorstep Entry
              </h3>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-500/30 bg-white dark:bg-[#0d1117] px-3 py-1.5 font-mono text-xs font-black tracking-[0.25em] text-[#0f62c9] dark:text-[#60a5fa]">
                ••••••
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                A private 6-digit email OTP prevents fake orders and confirms the right specialist starts your job.
              </p>
            </div>

            {/* Bento E: Local Support Desk */}
            <div className="min-w-0 md:col-span-6 lg:col-span-2 rounded-3xl border border-orange-200/80 dark:border-orange-500/25 bg-[linear-gradient(155deg,#fff7ed_0%,#ffffff_100%)] dark:bg-none dark:bg-[#161b22] p-5 sm:p-6 space-y-3 transition hover:-translate-y-0.5 hover:border-[#ff8a3d]/60 hover:shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500/15 text-[#ea580c] dark:text-[#ff9f5a]">
                <Headphones className="h-5 w-5" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Local Kashmir Support
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Real human help from our Handwara desk for rescheduling, spare-part quotes, and 48-hour follow-up support.
              </p>
              <a
                href="tel:+919682645127"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ea580c] dark:text-[#ff9f5a] hover:underline"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>+91 96826 45127</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 5: SPLIT FAQ & INSTANT HELP
      ========================================================================= */}
      <section
        className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-50/80 dark:bg-[#0c121e]"
        id="faqs"
        aria-labelledby="faq-heading"
      >
        <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] gap-8 lg:gap-12 items-start">
          {/* Left Column: Heading + Quick Support Box */}
          <div className="min-w-0 space-y-5 lg:sticky lg:top-24">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400 border border-orange-500/20">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Help Center</span>
            </span>
            <h2
              id="faq-heading"
              className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight"
            >
              Got questions?{' '}
              <span className="bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] bg-clip-text text-transparent">
                We&apos;ve got answers.
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              Everything you need to know about booking verified doorstep experts, upfront pricing, OTP safety, and service coverage across Jammu &amp; Kashmir.
            </p>

            {/* Quick Help Card */}
            <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 shadow-sm space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-sm">
                  <Headphones className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">Still need help?</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Direct support from our Kashmir team
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="tel:+919682645127"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white/10 px-3 py-2.5 text-xs font-extrabold text-white hover:opacity-90 transition"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call Now</span>
                </a>
                <a
                  href="https://wa.me/919682645127?text=Hi%20QuickServices%2C%20I%20need%20help%20booking%20a%20home%20service."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-extrabold text-white hover:brightness-95 transition"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
              <Link
                href="/contact"
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0f62c9] transition"
              >
                <span>Open Support Form</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa]" />
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('qs:open-assistant'))}
                className="flex w-full items-center justify-between gap-2 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3.5 py-2.5 text-left text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Ask Smart Assistant (Voice &amp; Chat)</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Right Column: Numbered Sleek Accordion */}
          <div className="min-w-0 space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              const num = String(index + 1).padStart(2, '0');
              return (
                <div
                  key={faq.q}
                  className={`rounded-2xl border overflow-hidden transition-all duration-200 bg-white dark:bg-[#161b22] ${
                    isOpen
                      ? 'border-[#0f62c9]/50 dark:border-[#4f9cff]/50 shadow-lg shadow-blue-500/8'
                      : 'border-slate-200 dark:border-white/10 shadow-xs hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="flex w-full items-center gap-3.5 p-4 sm:p-5 text-left transition"
                    aria-expanded={isOpen}
                  >
                    <span
                      className={`text-xs font-black font-mono shrink-0 px-2 py-1 rounded-lg transition ${
                        isOpen
                          ? 'bg-[#0f62c9] text-white'
                          : 'bg-slate-100 dark:bg-white/8 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {num}
                    </span>
                    <span className="flex-1 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                      {faq.q}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                        isOpen
                          ? 'border-[#ff8a3d]/40 bg-orange-500/10 text-[#ff8a3d]'
                          : 'border-slate-200 dark:border-white/12 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 sm:pl-[4.1rem] text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      <p>{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 6: EDITORIAL SPLIT — FOUNDER PROMISE & INSTALL APP (PWA)
      ========================================================================= */}
      <section className="relative overflow-hidden bg-[#080d16] py-16 sm:py-20 px-4 sm:px-6 lg:px-8 text-white">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#0f62c9]/15 blur-[110px]" />
          <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#ff8a3d]/15 blur-[110px]" />
        </div>

        <div className="relative mx-auto max-w-6xl space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)] gap-5 sm:gap-6">
            {/* Left: Founder Promise Card */}
            <div className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-5 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/12 px-3.5 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-400/25">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Locally Founded &amp; Operated in Kashmir</span>
                </div>
                <h3 className="text-xl sm:text-3xl font-black text-white leading-tight tracking-tight">
                  Our Promise: Honest pricing &amp; verified pros in every neighborhood.
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  &ldquo;QuickServices was built to end unreliable callbacks, surprise bills, and unverified work. Every plumber, electrician, cleaner, and technician is vetted for skill, punctuality, and safety before taking their first job.&rdquo;
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-white/10">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#ff8a3d]/80 bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] shadow-lg">
                    <span className="text-lg font-black text-white select-none">MW</span>
                  </div>
                  <div>
                    <p className="text-base font-black text-white flex items-center gap-1.5">
                      <span>War Muzamil</span>
                      <Award className="h-4 w-4 text-[#ff8a3d]" />
                    </p>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                      Founder &amp; Services Lead
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" /> Handwara Qalamabad, Kashmir
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1">
                    <Calendar className="h-3 w-3 text-[#ff8a3d]" /> Verified 2026
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Local Support
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Install QuickServices App Showcase Card (PWA) */}
            <div className="min-w-0 relative overflow-hidden rounded-3xl bg-[linear-gradient(145deg,#0f62c9_0%,#1d4ed8_50%,#ff8a3d_130%)] p-5 sm:p-8 shadow-2xl flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl shadow-xl ring-2 ring-white/30 bg-black">
                    <Image
                      src="/icon-192x192.png"
                      alt="QuickServices App Icon"
                      width={56}
                      height={56}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                      <Smartphone className="h-3 w-3" /> Official Web App
                    </span>
                    <h3 className="text-xl font-black text-white leading-tight mt-1">
                      Get the QuickServices App
                    </h3>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-blue-50 leading-relaxed">
                  Install directly from your browser on Android, iPhone, or Desktop — opens fullscreen with no app store download needed.
                </p>

                <ul className="space-y-2 text-xs font-semibold text-white/95">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span>1-tap launch right from your Home Screen</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span>Instant booking updates &amp; live GPS tracking</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span>Lightweight, fast &amp; privacy-safe offline screen</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('qs:show-install'))}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-white py-3 px-5 text-xs sm:text-sm font-black text-slate-950 shadow-lg hover:bg-slate-100 active:scale-[0.98] transition"
                >
                  <Download className="h-4 w-4 text-[#0f62c9]" />
                  <span>Install App</span>
                </button>
                <Link
                  href="/services"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/30 bg-white/10 py-3 px-4 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition"
                >
                  <span>Services</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Dual CTA Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-3xl border border-white/10 bg-white/[0.04] px-5 py-5 sm:px-8 sm:py-6">
            <div className="flex min-w-0 items-start sm:items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-md">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                  Need a trusted pro today — or ready to earn with us?
                </h3>
                <p className="text-xs text-slate-400">
                  Book in under 60 seconds, or list your skills across Kashmir Valley.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Link
                href="/services"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-lg shadow-blue-500/20 hover:opacity-95 transition active:scale-95"
              >
                <span>Book Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/providers"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/12 transition"
              >
                <span>Become a Provider</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
