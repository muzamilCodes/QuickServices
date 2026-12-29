'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Download,
  ExternalLink,
  Mic,
  MicOff,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { allServices, Service } from '@/lib/services';

const MIN_PRICE = Math.min(...allServices.map((s) => s.numericPrice));
const PHONE_TEL = '+919682645127';
const WHATSAPP_URL =
  'https://wa.me/919682645127?text=' +
  encodeURIComponent('Hi QuickServices, I need help booking a home service.');

const SERVICE_KEYWORDS: Record<string, string[]> = {
  plumber: ['plumber', 'plumbing', 'pipe', 'leak', 'tap', 'drain', 'nal', 'paani', 'tank', 'bathroom', 'sink', 'toilet', 'water'],
  electrician: ['electrician', 'electric', 'electrical', 'wire', 'wiring', 'fan', 'switch', 'light', 'bijli', 'mcb', 'inverter', 'socket', 'short circuit'],
  cleaner: ['clean', 'cleaning', 'cleaner', 'safai', 'maid', 'bathroom', 'kitchen', 'deep clean', 'sofa', 'floor', 'dust', 'jhadoo'],
  ac: ['ac', 'air conditioner', 'cooling', 'gas refill', 'split ac', 'window ac', 'hvac'],
  appliance: ['appliance', 'fridge', 'refrigerator', 'washing', 'washer', 'microwave', 'geyser', 'tv', 'ro', 'purifier', 'heater', 'machine'],
  carpenter: ['carpenter', 'carpentry', 'wood', 'door', 'lock', 'furniture', 'almari', 'cupboard', 'window', 'lakdi', 'bed', 'hinge'],
  painter: ['paint', 'painter', 'painting', 'wall', 'rang', 'putty', 'polish', 'ceiling', 'primer'],
};

interface ActionLink {
  label: string;
  href?: string;
  external?: boolean;
  event?: 'qs:show-install';
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  services?: Service[];
  actions?: ActionLink[];
  followUps?: string[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface SpeechWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: `Salaam! I'm the **QuickServices Assistant**.\n\nType or tap the **mic** to ask in English or Hinglish — find verified pros, check real prices from **₹${MIN_PRICE}**, track bookings, get OTP help, or install the app.`,
  followUps: [
    'Find a plumber',
    'Services under ₹500',
    'How does OTP work?',
    'Install QuickServices app',
  ],
  actions: [
    { label: 'Browse All Services', href: '/services' },
    { label: 'Book Now', href: '/booking' },
  ],
};

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={lineIdx} className="block min-h-[0.75em]">
        {tokens.map((tok, i) =>
          tok.startsWith('**') && tok.endsWith('**') && tok.length > 4 ? (
            <strong key={i} className="font-extrabold">
              {tok.slice(2, -2)}
            </strong>
          ) : (
            <span key={i}>{tok}</span>
          )
        )}
      </span>
    );
  });
}

function extractBudgetMax(lower: string): number | null {
  const match =
    lower.match(/(?:under|below|less than|within|max|upto|up to|budget|tak)\s*₹?\s*(\d{3,5})/) ||
    lower.match(/₹\s*(\d{3,5})\s*(?:se kam|under|tak|below|max)/);
  if (match?.[1]) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 100) return val;
  }
  return null;
}

function findMatchingServices(lower: string): Service[] {
  const scored: Array<{ service: Service; score: number }> = [];

  for (const service of allServices) {
    let score = 0;
    const idLower = service.id.toLowerCase();
    const nameLower = service.name.toLowerCase();
    const catLower = service.category.toLowerCase();
    const descLower = service.description.toLowerCase();

    if (lower.includes(idLower)) score += 6;
    if (nameLower.split(/\s+/).some((w) => w.length > 3 && lower.includes(w))) score += 4;
    if (lower.includes(catLower)) score += 4;
    if (service.details.some((d) => lower.includes(d.toLowerCase()))) score += 3;

    const synonyms = SERVICE_KEYWORDS[idLower] || [];
    for (const kw of synonyms) {
      if (lower.includes(kw)) score += 5;
    }

    if (score === 0 && lower.length > 3) {
      const words = lower.split(/\s+/).filter((w) => w.length > 3);
      for (const w of words) {
        if (nameLower.includes(w) || descLower.includes(w) || catLower.includes(w)) {
          score += 2;
        }
      }
    }

    if (score > 0) scored.push({ service, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.service.numericPrice - b.service.numericPrice)
    .slice(0, 3)
    .map((item) => item.service);
}

function buildAssistantReply(query: string): Omit<ChatMessage, 'id' | 'sender'> {
  const lower = query.toLowerCase().trim();

  // Greetings
  if (/^(hi|hello|hey|salaam|salam|assalam|namaste|good morning|good evening|kaise ho)\b/.test(lower)) {
    return {
      text: `Wa-alaikum-salaam / Hello! How can I help you with your home service today?`,
      services: allServices.filter((s) => s.popular).slice(0, 3),
      followUps: ['Services under ₹500', 'How to book?', 'Call support', 'Track my booking'],
    };
  }

  // Install / PWA
  if (/(install|download|app|home screen|pwa|iphone|ipad|android)/.test(lower)) {
    return {
      text: `You can install **QuickServices** right from your browser — no Play Store / App Store needed!\n\n• **Android / Desktop:** Tap **Install App** and confirm.\n• **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen → Add**.`,
      actions: [
        { label: 'Install QuickServices App', event: 'qs:show-install' },
      ],
      followUps: ['Find a plumber', 'How does OTP work?', 'Areas covered'],
    };
  }

  // OTP help
  if (/(otp|verification|verify|code|spam|resend)/.test(lower)) {
    return {
      text: `Every booking uses a **6-digit email OTP** for your safety.\n\n1. Check your registered email inbox (and **Spam / Promotions**).\n2. Enter the 6-digit code to confirm the booking.\n3. Share it at your doorstep before work starts.`,
      actions: [
        { label: 'Open Login', href: '/login' },
        { label: 'Contact Support', href: '/contact' },
      ],
      followUps: ['How to book?', 'Track my booking', 'Call support'],
    };
  }

  // Track booking / history
  if (/(track|status|my booking|bookings|history|kahan hai|mera order|mera booking)/.test(lower)) {
    return {
      text: `To track your technician live:\n\n1. Open **My Bookings**.\n2. Select your active booking.\n3. View live **GPS radar tracking** and call your assigned specialist directly.`,
      actions: [
        { label: 'My Bookings', href: '/dashboard/history' },
        { label: 'Dashboard', href: '/dashboard' },
      ],
      followUps: ['Cancel or support help', 'Find another service'],
    };
  }

  // Provider registration
  if (/(provider|join|partner|kaam|job|earn|technician|register as)/.test(lower)) {
    return {
      text: `Want to grow your trade business with **QuickServices**? Register as a verified Service Provider across Kashmir — once approved by Admin, you'll receive customer bookings directly.`,
      actions: [
        { label: 'Become a Provider', href: '/providers' },
        { label: 'Provider Sign Up', href: '/providers/register' },
      ],
      followUps: ['Areas covered', 'Call support'],
    };
  }

  // Coverage / areas
  if (/(area|city|district|location|kashmir|srinagar|handwara|kupwara|baramulla|sopore|budgam|anantnag|pulwama|ganderbal|jammu)/.test(lower)) {
    return {
      text: `QuickServices actively serves **Srinagar, Handwara, Kupwara, Baramulla, Sopore, Budgam, Anantnag, Pulwama, and Ganderbal** — with ongoing expansion to Jammu.\n\nAverage urgent dispatch time is **30 minutes**!`,
      actions: [
        { label: 'Book a Service', href: '/booking' },
        { label: 'Browse Services', href: '/services' },
      ],
      followUps: ['Find a plumber', 'Services under ₹500'],
    };
  }

  // Support / contact / complaints
  if (/(support|help|contact|call|phone|number|whatsapp|complaint|issue|problem|madad)/.test(lower)) {
    return {
      text: `Our Handwara support team is ready to help with bookings, rescheduling, spare-part quotes, or complaints.\n\n• **Phone:** +91 96826 45127\n• **Email:** Quickservices114@gmail.com`,
      actions: [
        { label: 'Call +91 96826 45127', href: `tel:${PHONE_TEL}`, external: true },
        { label: 'WhatsApp Support', href: WHATSAPP_URL, external: true },
        { label: 'Open Support Form', href: '/contact' },
      ],
      followUps: ['Track my booking', 'How does OTP work?'],
    };
  }

  // Login / password
  if (/(login|sign in|password|forgot|account|google)/.test(lower)) {
    return {
      text: `You can sign in with your **email & password** or **Continue with Google**. Forgot your password? Reset it securely with email OTP.`,
      actions: [
        { label: 'Go to Login', href: '/login' },
        { label: 'Forgot Password', href: '/forgot-password' },
      ],
      followUps: ['How does OTP work?', 'Call support'],
    };
  }

  // Budget query
  const maxBudget = extractBudgetMax(lower);
  if (maxBudget !== null) {
    const matches = allServices
      .filter((s) => s.numericPrice <= maxBudget)
      .sort((a, b) => a.numericPrice - b.numericPrice)
      .slice(0, 3);
    if (matches.length > 0) {
      return {
        text: `Here are verified QuickServices starting at or under **₹${maxBudget}** (with **₹0 advance payment**):`,
        services: matches,
        actions: [{ label: 'See All Services', href: '/services' }],
        followUps: ['How to book?', 'Areas covered', 'Call support'],
      };
    }
    return {
      text: `Our services currently start from **₹${MIN_PRICE}** (no advance payment). Here are our lowest-priced options:`,
      services: [...allServices].sort((a, b) => a.numericPrice - b.numericPrice).slice(0, 3),
      actions: [{ label: 'See All Services', href: '/services' }],
    };
  }

  // Service match (English + Hinglish keywords)
  const matchedServices = findMatchingServices(lower);
  if (matchedServices.length > 0) {
    return {
      text: `I found **${matchedServices.length}** matching verified service${matchedServices.length > 1 ? 's' : ''} with upfront pricing and **₹0 advance payment**:`,
      services: matchedServices,
      actions: [{ label: 'Browse All Services', href: '/services' }],
      followUps: ['How to book?', 'How does OTP work?', 'Areas covered'],
    };
  }

  // Pricing / payment / advance
  if (/(price|pricing|rate|cost|charge|kitna|paisa|fee|pay|payment|upi|cash|advance)/.test(lower)) {
    return {
      text: `All QuickServices rates are upfront starting from **₹${MIN_PRICE}**.\n\n• **₹0 Advance Payment** — pay Cash or UPI only after job completion.\n• If spare parts are needed, the technician quotes the price first.`,
      services: [...allServices].sort((a, b) => a.numericPrice - b.numericPrice).slice(0, 3),
      actions: [{ label: 'Explore Prices', href: '/services' }],
      followUps: ['Services under ₹500', 'How to book?'],
    };
  }

  // Booking guide
  if (/(book|booking|schedule|kaise|slot|gps|dispatch)/.test(lower)) {
    return {
      text: `Booking takes under **60 seconds**:\n\n1. Choose your service.\n2. Tap **Detect My Location** (1-click GPS) & pick a time slot.\n3. Confirm with your **6-digit email OTP** and track your pro live!`,
      actions: [
        { label: 'Start Booking', href: '/booking' },
        { label: 'Explore Services', href: '/services' },
      ],
      followUps: ['Find a plumber', 'How does OTP work?', 'Areas covered'],
    };
  }

  // Fallback
  return {
    text: `I didn't quite catch that — here are popular services you can book right away, or call/WhatsApp our Kashmir team directly:`,
    services: allServices.filter((s) => s.popular).slice(0, 3),
    actions: [
      { label: 'Browse Services', href: '/services' },
      { label: 'WhatsApp Help', href: WHATSAPP_URL, external: true },
    ],
    followUps: ['Services under ₹500', 'Track my booking', 'Install QuickServices app'],
  };
}

export default function QuickServicesAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speak = useCallback(
    (rawText: string) => {
      if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const plain = rawText.replace(/\*\*/g, '').replace(/[•→]/g, ' ');
        const utterance = new SpeechSynthesisUtterance(plain.slice(0, 260));
        utterance.lang = 'en-IN';
        utterance.rate = 1.02;
        window.speechSynthesis.speak(utterance);
      } catch {
        // ignore speech synthesis errors
      }
    },
    [speakReplies]
  );

  // Listen for global open event
  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    window.addEventListener('qs:open-assistant', onOpen);
    return () => window.removeEventListener('qs:open-assistant', onOpen);
  }, []);

  // Escape closes assistant
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Stop recognition/speech on close
  useEffect(() => {
    if (!isOpen) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isOpen]);

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      };
      const reply = buildAssistantReply(trimmed);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        ...reply,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput('');
      speak(reply.text);
    },
    [speak]
  );

  const toggleVoice = () => {
    if (typeof window === 'undefined') return;
    const w = window as SpeechWindow;
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      toast.error('Voice input is supported in Chrome, Edge, and Android Chrome.');
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      setIsListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        setIsListening(false);
        if (transcript) {
          sendMessage(transcript);
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        toast.error('Could not hear voice clearly. Please try again or type.');
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.start();
    } catch {
      setIsListening(false);
      toast.error('Microphone permission is required for voice search.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="QuickServices Assistant"
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => setIsOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[84dvh] sm:h-[620px] w-full sm:max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 bg-[linear-gradient(135deg,#0b192c,#0f62c9,#2563eb)] px-4 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/18 backdrop-blur">
              <Sparkles className="h-5 w-5 text-[#ffbe85]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black leading-tight truncate">QuickServices Assistant</p>
              <p className="text-[11px] text-blue-100 truncate">Voice &amp; Chat Helper • English / Hinglish</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              title={speakReplies ? 'Mute voice replies' : 'Speak replies aloud'}
              aria-label={speakReplies ? 'Mute voice replies' : 'Speak replies aloud'}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/12 hover:bg-white/22 transition"
            >
              {speakReplies ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMessages([INITIAL_MESSAGE])}
              title="Reset chat"
              aria-label="Reset chat"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/12 hover:bg-white/22 transition"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/12 hover:bg-white/22 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 bg-slate-50/70 dark:bg-[#090d14]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} gap-2`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)] text-white rounded-br-md font-medium'
                    : 'bg-white dark:bg-[#161b22] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-md'
                }`}
              >
                {renderFormattedText(msg.text)}
              </div>

              {/* Service Cards */}
              {msg.services && msg.services.length > 0 && (
                <div className="w-full space-y-2">
                  {msg.services.map((service) => (
                    <Link
                      key={service.id}
                      href={`/booking?service=${encodeURIComponent(service.id)}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-2.5 hover:border-[#0f62c9] transition shadow-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-lg">
                          {service.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {service.name}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {service.category} • <span className="text-emerald-600 dark:text-emerald-400">{service.price}</span>
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0f62c9]/10 px-2.5 py-1.5 text-[11px] font-extrabold text-[#0f62c9] dark:text-[#60a5fa]">
                        Book <ArrowRight className="h-3 w-3" />
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {/* Action Links */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {msg.actions.map((act) =>
                    act.event === 'qs:show-install' ? (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          window.dispatchEvent(new CustomEvent('qs:show-install'));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:opacity-95 transition"
                      >
                        <Download className="h-3 w-3" />
                        <span>{act.label}</span>
                      </button>
                    ) : act.external && act.href ? (
                      <a
                        key={act.label}
                        href={act.href}
                        target={act.href.startsWith('http') ? '_blank' : undefined}
                        rel={act.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#0f62c9] transition"
                      >
                        {act.href.startsWith('tel:') ? (
                          <Phone className="h-3 w-3 text-[#0f62c9] dark:text-[#4f9cff]" />
                        ) : (
                          <ExternalLink className="h-3 w-3 text-emerald-500" />
                        )}
                        <span>{act.label}</span>
                      </a>
                    ) : act.href ? (
                      <Link
                        key={act.label}
                        href={act.href}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/12 px-3 py-1.5 text-[11px] font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:bg-blue-100 dark:hover:bg-blue-500/20 transition"
                      >
                        <span>{act.label}</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : null
                  )}
                </div>
              )}

              {/* Quick Follow-ups */}
              {msg.followUps && msg.followUps.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {msg.followUps.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => sendMessage(chip)}
                      className="rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#ff8a3d] hover:text-[#ea580c] dark:hover:text-[#ff9f5a] transition"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d1117] px-3 py-2.5 safe-bottom shrink-0"
        >
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={isListening ? 'Stop listening' : 'Speak your question'}
            title={isListening ? 'Listening... tap to stop' : 'Ask with voice'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
              isListening
                ? 'border-rose-500 bg-rose-500 text-white animate-pulse shadow-md'
                : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:border-[#0f62c9] hover:text-[#0f62c9]'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? 'Listening...' : 'Ask in English or Hinglish...'}
            className="min-w-0 flex-1 rounded-full border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/6 px-4 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0f62c9] focus:outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-md hover:opacity-95 disabled:opacity-40 active:scale-95 transition"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
