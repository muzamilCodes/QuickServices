'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Minus,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiBaseUrl } from '@/lib/apiBase';
import Breadcrumbs from '@/components/Breadcrumbs';
import { usePwa } from '@/components/PwaProvider';

const PHONE_DISPLAY = '+91 96826 45127';
const PHONE_TEL = '+919682645127';
const EMAIL_ADDRESS = 'Quickservices114@gmail.com';
const WHATSAPP_URL =
  'https://wa.me/919682645127?text=' +
  encodeURIComponent('Hi QuickServices, I need help with a home service or account.');

const TOPICS = [
  'Booking support',
  'Provider signup',
  '₹100 fee verification',
  'Offer proposal',
  'Account issue',
  'General support',
];

const SERVICE_AREAS = [
  'Srinagar',
  'Handwara',
  'Kupwara',
  'Baramulla',
  'Sopore',
  'Budgam',
  'Anantnag',
  'Pulwama',
  'Ganderbal',
];

const SUPPORT_FAQS = [
  {
    q: 'How fast does QuickServices support reply?',
    a: 'For urgent booking issues, call or WhatsApp +91 96826 45127 during working hours (Mon–Sat, 9 AM – 6 PM). Messages sent through this form are answered within 24 hours on weekdays.',
  },
  {
    q: 'I did not receive my 6-digit booking OTP email — what should I do?',
    a: 'Check your Spam or Promotions folder first. If it still has not arrived, message us on WhatsApp or submit this form with your registered email and we will help immediately.',
  },
  {
    q: 'How can I verify my ₹100 provider registration fee faster?',
    a: 'Send your Application ID and 12-digit UTR / payment screenshot on WhatsApp right after registering — our admin team verifies and approves profiles daily.',
  },
  {
    q: 'Can I reschedule or cancel a confirmed booking?',
    a: 'Yes. Open My Bookings from your dashboard, or contact our helpdesk before the technician arrives to reschedule at no extra fee.',
  },
];

export default function ContactPage() {
  const { isOnline } = usePwa();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    topic: 'Booking support',
    message: '',
    website: '', // honeypot
  });

  useEffect(() => {
    const topic = new URLSearchParams(window.location.search).get('topic');
    if (!topic) return;
    const timer = window.setTimeout(() => {
      setForm((f) => ({ ...f, topic }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      toast.success(`${label} copied!`);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error(`Could not copy ${label}.`);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!isOnline) {
      toast.error('You are offline. Reconnect to send your message.');
      return;
    }

    if (form.website) {
      toast.success('Message sent successfully');
      setForm({ name: '', phone: '', email: '', topic: 'Booking support', message: '', website: '' });
      return;
    }

    if (!form.name.trim() || !form.phone.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    const cleanPhone = form.phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error('Please enter a valid email address');
      return;
    }

    if (form.message.trim().length < 10) {
      toast.error('Message must be at least 10 characters long');
      return;
    }

    setLoading(true);
    try {
      const apiUrl = getApiBaseUrl();
      const res = await fetch(`${apiUrl}/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: cleanPhone,
          email: form.email.trim().toLowerCase(),
          topic: form.topic,
          message: form.message.trim(),
          website: form.website,
        }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };

      if (data.success) {
        setSubmitted(true);
        setForm({ name: '', phone: '', email: '', topic: 'Booking support', message: '', website: '' });
        toast.success('Support message received!');
      } else {
        toast.error(data.message || 'Message send failed');
      }
    } catch {
      toast.error('Message send failed. Please check network connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--background)] pb-20 sm:pb-14">
      {/* ── HERO BANNER ── */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] px-4 pt-6 pb-16 text-white sm:px-6 lg:px-8 border-b border-white/10">
        <div className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#ff8a3d]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-[#0f62c9]/30 blur-3xl" />

        <div className="relative mx-auto max-w-6xl space-y-5">
          <div className="[&_nav]:text-blue-200/80 [&_a]:text-blue-200/80 [&_a:hover]:text-white [&_span.font-semibold]:text-white">
            <Breadcrumbs items={[{ name: 'Contact Support' }]} />
          </div>

          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-[11px] font-bold text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Local Kashmir Helpdesk • Mon–Sat, 9 AM – 6 PM</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black leading-[1.1] tracking-tight">
              We&apos;re here to{' '}
              <span className="bg-[linear-gradient(90deg,#60a5fa,#ff9f5a)] bg-clip-text text-transparent">
                help you fast.
              </span>
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-blue-100/90">
              Booking issue, OTP help, provider verification, or ₹100 fee check? Reach our Handwara team directly by call, WhatsApp, or the form below.
            </p>
          </div>
        </div>
      </section>

      <div className="relative mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 -mt-8 space-y-10">
        {/* ── 1. 4 QUICK-ACTION CONTACT CARDS ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {/* Call */}
          <div className="min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-3.5 sm:p-5 shadow-lg shadow-slate-900/5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0f62c9] dark:text-[#60a5fa]">
                <Phone className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">Call Desk</p>
                <a
                  href={`tel:${PHONE_TEL}`}
                  className="text-[11px] sm:text-xs font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline break-words"
                >
                  {PHONE_DISPLAY}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href={`tel:${PHONE_TEL}`}
                className="flex-1 text-center rounded-xl bg-[#0f62c9] py-1.5 text-[11px] font-bold text-white hover:opacity-95 transition"
              >
                Call Now
              </a>
              <button
                type="button"
                onClick={() => void handleCopy('phone', PHONE_TEL, 'Phone number')}
                aria-label="Copy phone number"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/15 text-slate-500 dark:text-slate-300 hover:border-[#0f62c9]"
              >
                {copied === 'phone' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* WhatsApp */}
          <div className="min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-3.5 sm:p-5 shadow-lg shadow-slate-900/5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">WhatsApp</p>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Fastest reply &amp; QR
                </p>
              </div>
            </div>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-center rounded-xl bg-[#25D366] py-1.5 text-[11px] font-extrabold text-white hover:brightness-95 transition"
            >
              Chat Now
            </a>
          </div>

          {/* Email */}
          <div className="min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-3.5 sm:p-5 shadow-lg shadow-slate-900/5 flex flex-col justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-50 dark:bg-orange-500/15 text-[#ea580c] dark:text-[#ff9f5a]">
                <Mail className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">Email Us</p>
                <a
                  href={`mailto:${EMAIL_ADDRESS}`}
                  title={EMAIL_ADDRESS}
                  className="block text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline truncate"
                >
                  {EMAIL_ADDRESS}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('email', EMAIL_ADDRESS, 'Email')}
              className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#ff8a3d]"
            >
              {copied === 'email' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              <span>{copied === 'email' ? 'Copied' : 'Copy Email'}</span>
            </button>
          </div>

          {/* Office */}
          <div className="min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-3.5 sm:p-5 shadow-lg shadow-slate-900/5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">Office Desk</p>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Handwara Qalamabad, J&amp;K — 193221
                </p>
              </div>
            </div>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Handwara+Qalamabad"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-center rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-purple-400"
            >
              Open Map →
            </a>
          </div>
        </div>

        {/* ── 2. SPLIT SUPPORT FORM + HELPDESK PANEL ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)] items-start">
          {/* Left Helpdesk Info Panel */}
          <div className="min-w-0 space-y-4">
            <div className="rounded-3xl bg-[linear-gradient(155deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] p-5 sm:p-7 text-white border border-white/10 shadow-xl space-y-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] shadow-md">
                  <Headphones className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-black leading-tight">QuickServices Helpdesk</h2>
                  <p className="text-xs text-blue-200">Real humans from Handwara, Kashmir</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-blue-100/90">
                <div className="flex items-center gap-2.5 rounded-2xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                  <Clock className="h-4 w-4 text-[#ff9f5a] shrink-0" />
                  <span>Mon – Sat: 9:00 AM to 6:00 PM (Reply within 24h)</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-2xl bg-white/8 border border-white/10 px-3.5 py-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>OTP, booking rescheduling &amp; ₹100 fee verification help</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('qs:open-assistant'))}
                className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-4 py-3 text-xs font-extrabold text-white shadow-md hover:opacity-95 transition"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span className="truncate">Try Smart Assistant (Voice &amp; Chat)</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-200/80">
                  Active Coverage Areas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_AREAS.map((area) => (
                    <span
                      key={area}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Links Card */}
            <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 space-y-2.5 shadow-sm">
              <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                Quick Shortcuts
              </p>
              {[
                { label: 'Track My Bookings', href: '/dashboard/history' },
                { label: 'Register as a Service Provider', href: '/providers/register' },
                { label: 'Browse All Home Services', href: '/services' },
                { label: 'Highlights & Active Offers', href: '/offers' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-200 hover:border-[#0f62c9] dark:hover:border-[#4f9cff] transition"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa]" />
                </Link>
              ))}
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="min-w-0 rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-5 sm:p-8 shadow-xl shadow-slate-900/5">
            {submitted ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white">Message Sent!</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm leading-relaxed">
                  Thank you for contacting QuickServices. Our Handwara team will get back to you within 24 hours on weekdays.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5 pt-3">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm"
                  >
                    Send Another Message
                  </button>
                  <Link
                    href="/services"
                    className="rounded-2xl border border-slate-300 dark:border-white/15 px-5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    Browse Services
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-slate-100 dark:border-white/10 pb-4">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#60a5fa]">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    <span>Send a Message</span>
                  </div>
                  <h2 className="mt-1 text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    Tell us how we can help
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Fill the quick form below and our team will reach out shortly.
                  </p>
                </div>

                {!isOnline && (
                  <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/12 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-200">
                    <WifiOff className="h-4 w-4 shrink-0" />
                    <span>You&apos;re offline. Reconnect to submit your message.</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {/* Honeypot */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="website">Leave this field empty</label>
                    <input
                      id="website"
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                    />
                  </div>

                  {/* Topic Quick Chips */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Topic
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TOPICS.map((t) => {
                        const active = form.topic === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setForm({ ...form, topic: t })}
                            className={`rounded-full px-3 py-1.5 text-[11px] font-bold border transition ${
                              active
                                ? 'border-[#0f62c9] bg-[#0f62c9] text-white shadow-xs'
                                : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:border-[#0f62c9]/50'
                            }`}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                    {form.topic === 'Offer proposal' && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Include: offer code, discount value, applicable services, expiry date, and brief terms.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="min-w-0">
                      <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white outline-none transition focus:border-[#0f62c9]"
                        placeholder="e.g. Amir Khan"
                        type="text"
                        required
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
                        }
                        className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm font-mono text-slate-900 dark:text-white outline-none transition focus:border-[#0f62c9]"
                        placeholder="10-digit number"
                        type="tel"
                        maxLength={10}
                        required
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white outline-none transition focus:border-[#0f62c9]"
                      placeholder="yourname@email.com"
                      type="email"
                      required
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label className="font-bold text-slate-700 dark:text-slate-200">
                        Message <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[11px] text-slate-400">{form.message.length}/1000</span>
                    </div>
                    <textarea
                      value={form.message}
                      maxLength={1000}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white outline-none transition focus:border-[#0f62c9] leading-relaxed"
                      placeholder="Describe your booking issue, OTP problem, or question..."
                      rows={4}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !isOnline}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-500/20 transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Support Message</span>
                        <Send className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        {/* ── 3. COMPACT SUPPORT FAQ ── */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Common Helpdesk Questions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SUPPORT_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className={`rounded-2xl border bg-white dark:bg-[#161b22] overflow-hidden transition ${
                    isOpen
                      ? 'border-[#0f62c9]/50 dark:border-[#4f9cff]/50 shadow-md'
                      : 'border-slate-200 dark:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left"
                  >
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      {faq.q}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 dark:border-white/15 text-slate-500 dark:text-slate-300">
                      {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                  {isOpen && (
                    <p className="px-4 pb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
