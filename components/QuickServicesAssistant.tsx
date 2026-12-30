'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mic,
  MicOff,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { allServices, Service } from '@/lib/services';
import { getApiBaseUrl } from '@/lib/apiBase';
import { useAuthStore } from '@/store/authStore';
import {
  ActionLink,
  buildAssistantReply,
  LiveOffer,
  normalizeLiveServices,
  ProviderAggregateStats,
} from '@/lib/assistantEngine';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  services?: Service[];
  offers?: LiveOffer[];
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

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <span key={lineIdx} className="block min-h-[0.75em]">
        {tokens.map((tok, i) => {
          if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
            return (
              <strong key={i} className="font-extrabold">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
            return (
              <em key={i} className="italic opacity-90">
                {tok.slice(1, -1)}
              </em>
            );
          }
          return <span key={i}>{tok}</span>;
        })}
      </span>
    );
  });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export default function QuickServicesAssistant() {
  const { user, isAuthenticated } = useAuthStore();
  const API_URL = getApiBaseUrl();

  const [isOpen, setIsOpen] = useState(false);
  const [liveServices, setLiveServices] = useState<Service[]>(allServices);
  const [liveOffers, setLiveOffers] = useState<LiveOffer[]>([]);
  const [providerStats, setProviderStats] = useState<ProviderAggregateStats | null>(null);
  const [isLiveSynced, setIsLiveSynced] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const hasFetchedRef = useRef(false);

  const minPrice = useMemo(
    () => Math.min(...liveServices.map((s) => s.numericPrice)),
    [liveServices]
  );

  const welcomeMessage = useMemo<ChatMessage>(() => {
    const isProvider = user?.role === 'provider';
    const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
    const followUps = isProvider
      ? ['Provider earnings & payouts', 'Add a custom service', 'Areas covered', 'Call support']
      : isAdmin
        ? ['Open Admin Panel', 'Offers & coupons', 'Become a provider (₹100)', 'Areas covered']
        : [
            'Find a plumber',
            'Offers & coupons',
            'Services under ₹500',
            'Become a provider (₹100)',
            'Track my booking',
            'Install QuickServices app',
          ];

    return {
      id: 'welcome',
      sender: 'assistant',
      text: `Salaam${user?.username ? `, **${user.username}**` : ''}! I'm the **QuickServices Assistant**.\n\nType or tap the **mic** in English or Hinglish to check live prices from **₹${minPrice}**, active offers, booking tracking, OTP help, or provider registration (**₹100** upfront).`,
      followUps,
      actions: [
        { label: 'Browse All Services', href: '/services' },
        { label: 'Book Now', href: '/booking' },
      ],
    };
  }, [minPrice, user]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const displayMessages = useMemo(
    () => (messages.length > 0 ? messages : [welcomeMessage]),
    [messages, welcomeMessage]
  );

  // Fetch live MongoDB catalog, active offers, and aggregate provider counts when opened
  useEffect(() => {
    if (!isOpen || hasFetchedRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    hasFetchedRef.current = true;
    let cancelled = false;

    const loadLiveContext = async () => {
      // Primary: single fast public endpoint
      const snapshot = await fetchJsonWithTimeout(`${API_URL}/public/assistant-data`);
      if (cancelled) return;

      if (snapshot?.success) {
        if (Array.isArray(snapshot.services) && snapshot.services.length > 0) {
          setLiveServices(normalizeLiveServices(snapshot.services));
        }
        if (Array.isArray(snapshot.offers)) {
          setLiveOffers(snapshot.offers);
        }
        if (snapshot.providerStats) {
          setProviderStats(snapshot.providerStats);
        }
        setIsLiveSynced(true);
        return;
      }

      // Fallback: existing public endpoints (works on older deployed backend too)
      const [svcData, offerData] = await Promise.all([
        fetchJsonWithTimeout(`${API_URL}/public/services`),
        fetchJsonWithTimeout(`${API_URL}/public/offers`),
      ]);
      if (cancelled) return;

      let synced = false;
      if (svcData?.success && Array.isArray(svcData.services) && svcData.services.length > 0) {
        setLiveServices(normalizeLiveServices(svcData.services));
        synced = true;
      }
      if (offerData?.success && Array.isArray(offerData.offers)) {
        setLiveOffers(offerData.offers);
        synced = true;
      }
      if (synced) setIsLiveSynced(true);
    };

    void loadLiveContext();
    return () => {
      cancelled = true;
    };
  }, [isOpen, API_URL]);

  const speak = useCallback(
    (rawText: string) => {
      if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const plain = rawText.replace(/\*\*/g, '').replace(/\*/g, '').replace(/[•→]/g, ' ');
        const utterance = new SpeechSynthesisUtterance(plain.slice(0, 280));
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

  const copyCoupon = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Coupon ${code} copied!`);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      toast.error('Could not copy coupon code.');
    }
  };

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      };
      const reply = buildAssistantReply(trimmed, {
        services: liveServices,
        offers: liveOffers,
        providerStats,
        userRole: user?.isAdmin ? 'admin' : user?.role || null,
        isAuthenticated,
        isLiveSynced,
      });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        ...reply,
      };

      setMessages((prev) =>
        prev.length > 0
          ? [...prev, userMsg, assistantMsg]
          : [welcomeMessage, userMsg, assistantMsg]
      );
      setInput('');
      speak(reply.text);
    },
    [isAuthenticated, isLiveSynced, liveOffers, liveServices, providerStats, speak, user, welcomeMessage]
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

  const resetChat = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setMessages([]);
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
        className="flex h-[85dvh] sm:h-[640px] w-full sm:max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 bg-[linear-gradient(135deg,#0b192c,#0f62c9,#2563eb)] px-4 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/18 backdrop-blur">
              <Sparkles className="h-5 w-5 text-[#ffbe85]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black leading-tight truncate">QuickServices Assistant</p>
              <p className="text-[11px] text-blue-100 truncate flex items-center gap-1.5">
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${isLiveSynced ? 'bg-emerald-300' : 'bg-amber-300'}`} />
                <span>{isLiveSynced ? 'Live catalog synced' : 'English / Hinglish helper'}</span>
              </p>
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
              onClick={resetChat}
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
          {displayMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} gap-2`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)] text-white rounded-br-md font-medium'
                    : 'bg-white dark:bg-[#161b22] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-md'
                }`}
              >
                {renderFormattedText(msg.text)}
              </div>

              {/* Live Offer Cards */}
              {msg.offers && msg.offers.length > 0 && (
                <div className="w-full space-y-2">
                  {msg.offers.map((offer, idx) => (
                    <div
                      key={offer._id || `${offer.code}-${idx}`}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-500/12 p-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                          <Tag className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {offer.title}
                          </p>
                          <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 truncate">
                            {offer.code}
                            {offer.discount
                              ? ` • ${offer.discountType === 'flat' ? `₹${offer.discount}` : `${offer.discount}%`} OFF`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyCoupon(offer.code)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white dark:bg-[#0d1117] border border-amber-300 dark:border-amber-500/40 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-amber-100 dark:hover:bg-white/10 transition"
                      >
                        {copiedCode === offer.code ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedCode === offer.code ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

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
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                            {service.category} •{' '}
                            <span className="text-emerald-600 dark:text-emerald-400">{service.price}</span>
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
