'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Gift,
  IndianRupee,
  MapPin,
  Percent,
  Phone,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Breadcrumbs from '@/components/Breadcrumbs';
import { allServices } from '@/lib/services';
import { getApiBaseUrl } from '@/lib/apiBase';

interface LiveOffer {
  _id: string;
  title: string;
  code: string;
  text: string;
  discount: number;
  discountType: 'percent' | 'fixed';
  service?: string;
  serviceId?: { id?: string; name?: string; icon?: string; basePrice?: number } | null;
  href?: string;
  expiryDate?: string | null;
}

const MIN_PRICE = Math.min(...allServices.map((s) => s.numericPrice));

const VALUE_PERKS = [
  {
    icon: IndianRupee,
    badge: 'Always On',
    title: '₹0 Advance Payment',
    desc: `Upfront rates start from ₹${MIN_PRICE}. Pay Cash or UPI only after the job is done.`,
    tone: 'from-[#0f62c9] to-[#2563eb]',
  },
  {
    icon: Award,
    badge: 'Repeat Customers',
    title: '50% Loyalty Reward',
    desc: 'Complete eligible repeat bookings to unlock automatic 50% loyalty coupons in your account.',
    tone: 'from-[#ea580c] to-[#f59e0b]',
  },
  {
    icon: Zap,
    badge: 'Fast Dispatch',
    title: 'Same-Day Express Help',
    desc: 'Need urgent plumbing, wiring, or cooling fixes? Average dispatch across Kashmir is ~30 mins.',
    tone: 'from-emerald-600 to-teal-600',
  },
  {
    icon: ShieldCheck,
    badge: 'Verified Safety',
    title: 'OTP-Secured Visits',
    desc: 'Every order is verified with a 6-digit email OTP so only your approved specialist starts work.',
    tone: 'from-slate-800 to-slate-950',
  },
];

const CARE_BUNDLES = [
  {
    badge: 'Most Needed',
    title: 'Urgent Repair Visit',
    subtitle: 'For sudden leaks, tripping power, or broken locks.',
    items: ['Plumber or Electrician dispatch', 'On-site fault diagnosis', 'Direct technician call unlocked'],
    href: '/booking?service=plumber',
    cta: 'Book Urgent Fix',
  },
  {
    badge: 'Seasonal Pick',
    title: 'AC & Appliance Check',
    subtitle: 'Keep cooling, heating, and kitchen gear running cleanly.',
    items: ['Appliance inspection & tune-up', 'Transparent spare-part quote', 'No surprise visit fees'],
    href: '/booking?service=appliance',
    cta: 'Schedule Service',
  },
  {
    badge: 'Home Refresh',
    title: 'Deep Home Care',
    subtitle: 'Ideal before family events, Eid, or shifting houses.',
    items: ['Room & bathroom deep cleaning', 'Paint touch-ups & wall care', 'Flexible time slots'],
    href: '/booking?service=cleaner',
    cta: 'Plan Home Care',
  },
];

export default function OffersPage() {
  const API_URL = getApiBaseUrl();
  const [offers, setOffers] = useState<LiveOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/public/offers`)
      .then((res) => res.json())
      .then((data: { success?: boolean; offers?: LiveOffer[] }) => {
        if (active && data.success && Array.isArray(data.offers)) {
          setOffers(data.offers);
        }
      })
      .catch(() => {
        // show clean fallback without inventing fake coupon codes
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [API_URL]);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Coupon "${code}" copied!`);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      toast.error('Could not copy coupon code.');
    }
  };

  const formatExpiry = (iso?: string | null) => {
    if (!iso) return 'No expiry';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Limited time';
    return `Valid till ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
  };

  const popularServices = allServices.filter((s) => s.popular).slice(0, 8);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--background)] pb-20 sm:pb-14">
      {/* ── HERO ── */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_58%,#12315f_100%)] px-4 pt-6 pb-14 text-white sm:px-6 lg:px-8 border-b border-white/10">
        <div className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#ff8a3d]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-[#0f62c9]/30 blur-3xl" />

        <div className="relative mx-auto max-w-6xl space-y-5">
          <div className="[&_nav]:text-blue-200/80 [&_a]:text-blue-200/80 [&_a:hover]:text-white [&_span.font-semibold]:text-white">
            <Breadcrumbs items={[{ name: 'Highlights & Offers' }]} />
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-center">
            <div className="min-w-0 space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-bold text-orange-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                <span>Highlights, Deals &amp; Honest Pricing</span>
              </span>
              <h1 className="text-3xl sm:text-5xl font-black leading-[1.1] tracking-tight">
                More value on every{' '}
                <span className="bg-[linear-gradient(90deg,#60a5fa,#ff9f5a)] bg-clip-text text-transparent">
                  doorstep service.
                </span>
              </h1>
              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-blue-100/90">
                Live promo coupons, loyalty rewards, and upfront Kashmir-wide rates starting from{' '}
                <strong className="text-white">₹{MIN_PRICE}</strong> — with zero advance payment and no hidden visit fees.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  href="/services"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-950/30 hover:opacity-95 transition"
                >
                  <span>Explore All Services</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard/coupons"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-bold text-white hover:bg-white/18 transition"
                >
                  <Ticket className="h-4 w-4 text-amber-300" />
                  <span>My Coupons</span>
                </Link>
              </div>
            </div>

            {/* Compact Pricing Highlights Card */}
            <div className="min-w-0 rounded-3xl border border-white/15 bg-white/[0.06] backdrop-blur-md p-5 sm:p-6 space-y-4">
              <p className="text-[11px] font-black uppercase tracking-wider text-orange-300">
                Why Customers Save With Us
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-white">₹{MIN_PRICE}</p>
                  <p className="text-[11px] text-blue-100/80 mt-0.5">Starting rate</p>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-emerald-300">₹0</p>
                  <p className="text-[11px] text-blue-100/80 mt-0.5">Advance required</p>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-amber-300">50%</p>
                  <p className="text-[11px] text-blue-100/80 mt-0.5">Loyalty milestone</p>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5">
                  <p className="text-2xl sm:text-3xl font-black text-sky-300">20+</p>
                  <p className="text-[11px] text-blue-100/80 mt-0.5">Verified trades</p>
                </div>
              </div>
              <p className="text-[11px] text-blue-100/75 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                <span>Serving Srinagar, Handwara, Kupwara, Baramulla &amp; nearby areas.</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 pt-10">
        {/* ── 1. LIVE COUPONS FROM BACKEND ── */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 border border-orange-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                <Tag className="h-3.5 w-3.5" /> Live Coupons
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Active Promo Codes
              </h2>
            </div>
            <Link
              href="/contact?topic=Offer%20proposal"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f62c9] dark:text-[#60a5fa] hover:underline shrink-0"
            >
              <span>Partner / propose a deal</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="h-44 animate-pulse rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22]"
                />
              ))}
            </div>
          ) : offers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {offers.map((offer) => {
                const badgeText =
                  offer.discountType === 'percent'
                    ? `${offer.discount}% OFF`
                    : `₹${offer.discount} OFF`;
                const targetHref =
                  offer.href ||
                  (offer.serviceId?.id ? `/booking?service=${encodeURIComponent(offer.serviceId.id)}` : '/services');
                return (
                  <div
                    key={offer._id}
                    className="min-w-0 flex flex-col justify-between rounded-3xl border border-dashed border-[#0f62c9]/40 dark:border-[#4f9cff]/40 bg-white dark:bg-[#161b22] p-5 shadow-sm hover:shadow-lg transition gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3 py-1 text-[11px] font-black text-white">
                          <Percent className="h-3 w-3" /> {badgeText}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          <Clock3 className="h-3 w-3" /> {formatExpiry(offer.expiryDate)}
                        </span>
                      </div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                        {offer.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {offer.text}
                      </p>
                      <p className="text-[11px] font-semibold text-[#0f62c9] dark:text-[#60a5fa]">
                        Applies to: {offer.serviceId?.name || offer.service || 'Any service'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => void copyCode(offer.code)}
                        className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3 py-2 text-xs font-mono font-black text-slate-900 dark:text-white hover:border-[#0f62c9] transition"
                      >
                        {copiedCode === offer.code ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{offer.code}</span>
                      </button>
                      <Link
                        href={targetHref}
                        className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#0f62c9] px-3.5 py-2 text-xs font-extrabold text-white hover:opacity-95 transition"
                      >
                        <span>Book</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0f62c9] dark:text-[#60a5fa]">
                  <Gift className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    No public flash coupon running right now
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Every booking still includes upfront pricing from ₹{MIN_PRICE}, ₹0 advance, and our automatic 50% loyalty reward program for returning customers.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/coupons"
                className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition"
              >
                <Ticket className="h-3.5 w-3.5" />
                <span>Check My Account Coupons</span>
              </Link>
            </div>
          )}
        </section>

        {/* ── 2. ALWAYS-ON VALUE PERKS ── */}
        <section className="space-y-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#60a5fa]">
              <BadgeCheck className="h-3.5 w-3.5" /> Built-In Benefits
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Savings included on every booking
            </h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {VALUE_PERKS.map((perk) => {
              const Icon = perk.icon;
              return (
                <div
                  key={perk.title}
                  className={`min-w-0 rounded-2xl sm:rounded-3xl bg-gradient-to-br ${perk.tone} p-4 sm:p-6 text-white shadow-lg flex flex-col justify-between gap-4`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-white/20 backdrop-blur">
                      <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                    </span>
                    <span className="hidden sm:inline rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                      {perk.badge}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-lg font-black leading-tight">{perk.title}</h3>
                    <p className="mt-1.5 text-[11px] sm:text-xs text-white/85 leading-relaxed">{perk.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── 3. POPULAR SERVICES (2-PER-ROW ON MOBILE) ── */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" /> Upfront Rate Board
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Most booked services &amp; rates
              </h2>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f62c9] dark:text-[#60a5fa] hover:underline shrink-0"
            >
              <span>View full catalog</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {popularServices.map((srv) => (
              <Link
                key={srv.id}
                href={`/booking?service=${encodeURIComponent(srv.id)}`}
                className="group min-w-0 flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-3.5 sm:p-5 shadow-xs hover:border-[#0f62c9] dark:hover:border-[#4f9cff] hover:shadow-lg transition gap-3"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl sm:text-3xl">{srv.icon}</span>
                    <span className="rounded-full bg-slate-100 dark:bg-white/8 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate max-w-[90px]">
                      {srv.category}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-base font-black text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-[#0f62c9] dark:group-hover:text-[#60a5fa] transition">
                    {srv.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                    {srv.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-1 pt-2 border-t border-slate-100 dark:border-white/8">
                  <span className="text-sm sm:text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {srv.price}
                    <span className="text-[10px] font-sans font-semibold text-slate-400">/{srv.priceUnit}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0f62c9] group-hover:translate-x-0.5 transition shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── 4. SMART CARE PLANS ── */}
        <section className="space-y-5">
          <div className="text-center max-w-xl mx-auto space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Quick ways to book
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pick the visit type that matches your home right now.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CARE_BUNDLES.map((plan) => (
              <div
                key={plan.title}
                className="min-w-0 flex flex-col justify-between rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-6 shadow-sm gap-5"
              >
                <div className="space-y-3">
                  <span className="inline-block rounded-full bg-orange-50 dark:bg-orange-500/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                    {plan.badge}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">{plan.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{plan.subtitle}</p>
                  <ul className="space-y-2 pt-1 text-xs text-slate-700 dark:text-slate-200">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={plan.href}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-3 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition"
                >
                  <span>{plan.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* ── 5. BOTTOM DUAL CTA ── */}
        <section className="rounded-3xl bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-5 border border-white/10 shadow-xl">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-orange-300">
              Need custom pricing or bulk work?
            </p>
            <h3 className="text-xl sm:text-2xl font-black">
              Talk directly to our Handwara helpdesk
            </h3>
            <p className="text-xs sm:text-sm text-blue-100/85">
              Or join as a verified specialist for a one-time ₹100 onboarding fee.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <a
              href="tel:+919682645127"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs sm:text-sm font-black text-slate-950 hover:bg-slate-100 transition"
            >
              <Phone className="h-4 w-4 text-[#0f62c9]" />
              <span>Call Support</span>
            </a>
            <Link
              href="/providers/register"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md hover:opacity-95 transition"
            >
              <BriefcaseBusiness className="h-4 w-4" />
              <span>Join as Provider</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
