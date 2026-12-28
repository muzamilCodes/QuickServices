'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import {
  BellRing,
  Check,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Monitor,
  PlusSquare,
  RefreshCw,
  Share,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    __qsInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

type PlatformTab = 'android' | 'ios' | 'desktop';

const INSTALL_DISMISSED_KEY = 'quickservices_pwa_install_dismissed_until';
const INSTALL_COMPLETED_KEY = 'quickservices_pwa_installed_at';
const DISMISS_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  isIOSSafari: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  canInstallNative: boolean;
  canInstall: boolean;
  installBannerVisible: boolean;
  installModalOpen: boolean;
  setInstallModalOpen: (open: boolean) => void;
  openInstallModal: () => void;
  triggerInstall: () => Promise<void>;
  retryConnection: () => Promise<boolean>;
}

const PwaContext = createContext<PwaContextValue>({
  isOnline: true,
  isStandalone: false,
  isIOS: false,
  isIOSSafari: false,
  isAndroid: false,
  isInAppBrowser: false,
  canInstallNative: false,
  canInstall: false,
  installBannerVisible: false,
  installModalOpen: false,
  setInstallModalOpen: () => {},
  openInstallModal: () => {},
  triggerInstall: async () => {},
  retryConnection: async () => true,
});

export function usePwa() {
  return useContext(PwaContext);
}

const emptySubscribe = () => () => {};

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function subscribeStandalone(callback: () => void) {
  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener?.('change', callback);
  window.addEventListener('appinstalled', callback);
  window.addEventListener('qs:app-installed', callback);
  return () => {
    mq.removeEventListener?.('change', callback);
    window.removeEventListener('appinstalled', callback);
    window.removeEventListener('qs:app-installed', callback);
  };
}

function getStandaloneSnapshot() {
  const mq = window.matchMedia('(display-mode: standalone)');
  const navStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  const androidAppRef = document.referrer.includes('android-app://');
  return mq.matches || navStandalone || androidAppRef;
}

function detectIOSDevice() {
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectIOSSafari() {
  if (!detectIOSDevice()) return false;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

function detectAndroidDevice() {
  return /Android/i.test(navigator.userAgent || '');
}

function detectInAppBrowser() {
  return /FBAN|FBAV|Instagram|WhatsApp|Line|Twitter|Snapchat/i.test(navigator.userAgent || '');
}

function subscribeInstallPrompt(callback: () => void) {
  const onBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    window.__qsInstallPrompt = event as BeforeInstallPromptEvent;
    callback();
  };
  const onAppInstalled = () => {
    window.__qsInstallPrompt = null;
    callback();
  };

  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.addEventListener('qs:install-available', callback);
  window.addEventListener('appinstalled', onAppInstalled);
  window.addEventListener('qs:app-installed', onAppInstalled);

  return () => {
    window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.removeEventListener('qs:install-available', callback);
    window.removeEventListener('appinstalled', onAppInstalled);
    window.removeEventListener('qs:app-installed', onAppInstalled);
  };
}

function getInstallPromptSnapshot(): BeforeInstallPromptEvent | null {
  return window.__qsInstallPrompt ?? null;
}

function isBannerHiddenRoute(pathname: string) {
  return (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/otp') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/booking') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/offline')
  );
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const browserOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );
  const [verifiedOnline, setVerifiedOnline] = useState<boolean | null>(null);
  const isOnline = verifiedOnline ?? browserOnline;

  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );
  const isIOS = useSyncExternalStore(emptySubscribe, detectIOSDevice, () => false);
  const isIOSSafari = useSyncExternalStore(emptySubscribe, detectIOSSafari, () => false);
  const isAndroid = useSyncExternalStore(emptySubscribe, detectAndroidDevice, () => false);
  const isInAppBrowser = useSyncExternalStore(emptySubscribe, detectInAppBrowser, () => false);
  const deferredPrompt = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstallPromptSnapshot,
    () => null
  );

  const [retrying, setRetrying] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [showFloatingBanner, setShowFloatingBanner] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [selectedTab, setSelectedTab] = useState<PlatformTab | null>(null);
  const [copied, setCopied] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const reloadingRef = useRef(false);

  const defaultTab: PlatformTab = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  const activeTab: PlatformTab = selectedTab ?? defaultTab;

  // Sync manual verification override back to browser events
  useEffect(() => {
    const resetOverride = () => setVerifiedOnline(null);
    window.addEventListener('online', resetOverride);
    window.addEventListener('offline', resetOverride);
    return () => {
      window.removeEventListener('online', resetOverride);
      window.removeEventListener('offline', resetOverride);
    };
  }, []);

  // Register Service Worker & detect updates
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const onControllerChange = () => {
      if (reloadingRef.current) {
        window.location.reload();
      }
    };

    const registerSw = () => {
      navigator.serviceWorker
        .register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        })
        .then((registration) => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            waitingWorkerRef.current = registration.waiting;
            setUpdateAvailable(true);
          }

          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorkerRef.current = newWorker;
                setUpdateAvailable(true);
              }
            });
          });

          void registration.update();
        })
        .catch((err) => {
          console.error('Service worker registration failed:', err);
        });
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Floating Install App Banner (like Sportify Kashmir — non-intrusive, snoozable for 7 days)
  useEffect(() => {
    if (!mounted || isStandalone || isBannerHiddenRoute(pathname)) return;

    const ua = navigator.userAgent || '';
    if (/Lighthouse|Speed Insights|Googlebot|HeadlessChrome/i.test(ua)) return;

    try {
      if (localStorage.getItem(INSTALL_COMPLETED_KEY)) return;
      const dismissedUntil = Number(localStorage.getItem(INSTALL_DISMISSED_KEY) || 0);
      if (dismissedUntil > Date.now()) return;
    } catch {
      return;
    }

    // Show the slim Install App bar quickly like Sportify Kashmir (unless snoozed/installed)
    const timer = window.setTimeout(() => {
      setShowFloatingBanner(true);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [mounted, isStandalone, pathname]);

  // Listen for manual modal open event and appinstalled
  useEffect(() => {
    const handleInstalled = () => {
      setInstallModalOpen(false);
      setShowFloatingBanner(false);
      try {
        localStorage.setItem(INSTALL_COMPLETED_KEY, String(Date.now()));
      } catch {
        // ignore
      }
      toast.success('QuickServices app installed!');
    };
    const handleManualOpen = () => {
      setShowFloatingBanner(false);
      setSelectedTab(null);
      setInstallModalOpen(true);
    };
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('qs:app-installed', handleInstalled);
    window.addEventListener('qs:show-install', handleManualOpen);
    return () => {
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('qs:app-installed', handleInstalled);
      window.removeEventListener('qs:show-install', handleManualOpen);
    };
  }, []);

  // Escape key closes install modal
  useEffect(() => {
    if (!installModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInstallModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [installModalOpen]);

  const applyAppUpdate = useCallback(() => {
    reloadingRef.current = true;
    setUpdateAvailable(false);
    if (waitingWorkerRef.current) {
      waitingWorkerRef.current.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const dismissFloatingBanner = useCallback(() => {
    setShowFloatingBanner(false);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now() + DISMISS_SNOOZE_MS));
    } catch {
      // ignore
    }
  }, []);

  const retryConnection = useCallback(async () => {
    setRetrying(true);
    try {
      const res = await fetch(`/manifest.webmanifest?ping=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        setVerifiedOnline(true);
        toast.success('Internet connection restored!');
        return true;
      }
      setVerifiedOnline(false);
      toast.error('Still offline. Please check your connection.');
      return false;
    } catch {
      setVerifiedOnline(false);
      toast.error('Still offline. Please check your connection.');
      return false;
    } finally {
      setRetrying(false);
    }
  }, []);

  const openInstallModal = useCallback(() => {
    setShowFloatingBanner(false);
    setSelectedTab(null);
    setInstallModalOpen(true);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isStandalone) return;
    setShowFloatingBanner(false);

    const promptEvent = deferredPrompt || window.__qsInstallPrompt;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          window.__qsInstallPrompt = null;
          setInstallModalOpen(false);
          window.dispatchEvent(new CustomEvent('qs:app-installed'));
        } else {
          toast('You can install QuickServices anytime from the menu or footer.', {
            icon: 'ℹ️',
          });
        }
      } catch (err) {
        console.debug('Install prompt error:', err);
        openInstallModal();
      }
      return;
    }

    // Fallback when native prompt isn't available (iPhone/iPad, desktop browsers, in-app browsers)
    openInstallModal();
  }, [deferredPrompt, isStandalone, openInstallModal]);

  const handleCopyLink = useCallback(async () => {
    try {
      const url =
        typeof window !== 'undefined'
          ? window.location.origin
          : 'https://quick-services-beta.vercel.app';
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('App link copied! Open in Chrome or Safari to install.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Could not copy link.');
    }
  }, []);

  const handleShareApp = useCallback(async () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://quick-services-beta.vercel.app';
    const shareData = {
      title: 'QuickServices — Official App',
      text: 'Install QuickServices for verified home services, fast dispatch & live tracking in Kashmir!',
      url: origin,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
      } catch {
        // user cancelled share sheet
      }
      return;
    }

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
      `${shareData.text}\n${shareData.url}`
    )}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  }, []);

  const canInstallNative = Boolean(deferredPrompt);
  const canInstall = mounted && !isStandalone;
  const installBannerVisible =
    showFloatingBanner &&
    canInstall &&
    !installModalOpen &&
    !updateAvailable &&
    !isBannerHiddenRoute(pathname);

  const value = useMemo<PwaContextValue>(
    () => ({
      isOnline,
      isStandalone,
      isIOS,
      isIOSSafari,
      isAndroid,
      isInAppBrowser,
      canInstallNative,
      canInstall,
      installBannerVisible,
      installModalOpen,
      setInstallModalOpen,
      openInstallModal,
      triggerInstall,
      retryConnection,
    }),
    [
      isOnline,
      isStandalone,
      isIOS,
      isIOSSafari,
      isAndroid,
      isInAppBrowser,
      canInstallNative,
      canInstall,
      installBannerVisible,
      installModalOpen,
      openInstallModal,
      triggerInstall,
      retryConnection,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}

      {/* Global Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="assertive"
          className="fixed top-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-xl z-[80]"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-600 text-white px-4 py-2.5 shadow-2xl shadow-rose-950/30">
            <div className="flex items-center gap-2.5 min-w-0">
              <WifiOff className="h-4 w-4 shrink-0" />
              <p className="text-xs sm:text-sm font-bold leading-snug">
                You&apos;re offline. Bookings, OTPs &amp; payments are paused until you reconnect.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void retryConnection()}
              disabled={retrying}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/20 hover:bg-white/30 px-3 py-1.5 text-xs font-extrabold text-white transition disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
              <span>{retrying ? 'Checking' : 'Retry'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Service Worker Update Banner */}
      {updateAvailable && isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-20 sm:max-w-sm z-[75]"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-slate-900 text-white px-4 py-3 shadow-2xl">
            <p className="text-xs font-bold">A new version of QuickServices is ready.</p>
            <button
              type="button"
              onClick={applyAppUpdate}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3 py-1.5 text-xs font-extrabold text-white hover:opacity-95 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Update</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Install App Bar (matches Sportify Kashmir mobile bar directly above bottom nav) */}
      {installBannerVisible && (
        <div
          role="region"
          aria-label="Install QuickServices App"
          className="fixed bottom-[66px] left-2 right-2 md:bottom-5 md:left-5 md:right-auto md:w-[360px] z-40"
        >
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/15 bg-white/98 dark:bg-[#161b22]/98 backdrop-blur-md px-3 py-2.5 shadow-[0_6px_28px_rgba(15,23,42,0.14)]">
            <div className="hidden md:block absolute top-0 left-0 right-0 h-1 bg-[linear-gradient(90deg,#0f62c9,#ff8a3d)]" />
            <div className="flex items-center gap-2.5 md:gap-3 md:pt-0.5">
              <Image
                src="/icon-192x192.png"
                alt="QuickServices App Icon"
                width={40}
                height={40}
                onClick={() => void triggerInstall()}
                className="h-10 w-10 md:h-11 md:w-11 shrink-0 rounded-xl shadow-sm cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs md:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                  Install QuickServices App
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  Quick access &amp; booking updates
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3.5 text-xs font-extrabold text-white shadow-md shadow-blue-500/20 hover:opacity-95 active:scale-95 transition"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>Install</span>
                </button>
                <button
                  type="button"
                  onClick={dismissFloatingBanner}
                  aria-label="Dismiss install banner"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Platform App Installation Center Modal (inspired by Sportify Kashmir) */}
      {installModalOpen && !isStandalone && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qs-install-title"
          className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setInstallModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* QuickServices Brand Accent Bar */}
            <div className="h-1.5 w-full bg-[linear-gradient(90deg,#0f62c9,#2563eb,#ff8a3d)] shrink-0" />

            <button
              type="button"
              onClick={() => setInstallModalOpen(false)}
              aria-label="Close install dialog"
              className="absolute top-4 right-4 z-10 rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
              {/* Header */}
              <div className="flex items-center gap-3.5 pr-8">
                <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden shadow-lg shadow-blue-500/20 shrink-0">
                  <Image
                    src="/icon-192x192.png"
                    alt="QuickServices App Icon"
                    width={64}
                    height={64}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    id="qs-install-title"
                    className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight"
                  >
                    Install QuickServices
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    1-tap access to verified home services, GPS booking &amp; live tracking.
                  </p>
                </div>
              </div>

              {/* 1-Click Native Install CTA when browser supports beforeinstallprompt */}
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-3.5 px-4 text-sm font-black text-white shadow-lg shadow-blue-500/25 hover:opacity-95 active:scale-[0.99] transition"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Install QuickServices App (1-Click)</span>
                </button>
              )}

              {/* In-App Browser Warning */}
              {isInAppBrowser && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <ExternalLink className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold">In-App Browser Detected</strong>
                    WhatsApp / Instagram / Facebook browsers block app installation. Tap{' '}
                    <strong>(⋮ or ⋯)</strong> and choose{' '}
                    <strong>&ldquo;Open in Chrome / Safari&rdquo;</strong> to install.
                  </div>
                </div>
              )}

              {/* Platform Selector Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedTab('android')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 transition ${
                    activeTab === 'android'
                      ? 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  <span>Android</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTab('ios')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 transition ${
                    activeTab === 'ios'
                      ? 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">iPhone / iPad</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTab('desktop')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 transition ${
                    activeTab === 'desktop'
                      ? 'bg-[linear-gradient(135deg,#0f62c9,#2563eb)] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5 shrink-0" />
                  <span>Desktop</span>
                </button>
              </div>

              {/* Android Instructions */}
              {activeTab === 'android' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4 text-xs sm:text-sm">
                  <p className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[#0f62c9] dark:text-[#4f9cff]" />
                    Install on Android (Chrome / Edge / Samsung)
                  </p>
                  <ol className="space-y-2.5 text-slate-700 dark:text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        1
                      </span>
                      <span>
                        Tap the browser <strong>Menu (⋮)</strong> in the top-right corner of Chrome.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        2
                      </span>
                      <span>
                        Tap <strong>&ldquo;Install app&rdquo;</strong> or{' '}
                        <strong>&ldquo;Add to Home screen&rdquo;</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        3
                      </span>
                      <span>
                        Confirm <strong>&ldquo;Install&rdquo;</strong>. QuickServices opens fullscreen without the address bar.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* iPhone / iPad Instructions */}
              {activeTab === 'ios' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4 text-xs sm:text-sm">
                  <p className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[#0f62c9] dark:text-[#4f9cff]" />
                    Add to Home Screen on iPhone &amp; iPad (Safari)
                  </p>
                  {isIOS && !isIOSSafari && (
                    <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Open this link in <strong>Safari</strong> to add QuickServices to your Home Screen.
                    </div>
                  )}
                  <ol className="space-y-2.5 text-slate-700 dark:text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        1
                      </span>
                      <span>
                        In <strong>Safari</strong>, tap the <strong>Share</strong> button{' '}
                        <Share className="inline h-3.5 w-3.5 text-[#0f62c9] dark:text-[#4f9cff] mx-0.5" />{' '}
                        (bottom toolbar on iPhone, top-right on iPad).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        2
                      </span>
                      <span>
                        Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>{' '}
                        <PlusSquare className="inline h-3.5 w-3.5 text-[#0f62c9] dark:text-[#4f9cff] mx-0.5" />.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        3
                      </span>
                      <span>
                        Tap <strong>&ldquo;Add&rdquo;</strong> in the top-right corner. Launch QuickServices from your Home Screen.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* Desktop Instructions */}
              {activeTab === 'desktop' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4 text-xs sm:text-sm">
                  <p className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-[#0f62c9] dark:text-[#4f9cff]" />
                    Install on Desktop (Chrome / Edge)
                  </p>
                  <ol className="space-y-2.5 text-slate-700 dark:text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        1
                      </span>
                      <span>
                        Look at the right side of the browser <strong>address bar</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        2
                      </span>
                      <span>
                        Click the <strong>Install icon</strong> and confirm <strong>&ldquo;Install&rdquo;</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9]/15 text-[#0f62c9] dark:text-[#4f9cff] text-[11px] font-black mt-0.5">
                        3
                      </span>
                      <span>
                        Or open the browser menu (<strong>⋮</strong> / <strong>⋯</strong>) →{' '}
                        <strong>&ldquo;Save and share&rdquo;</strong> →{' '}
                        <strong>&ldquo;Install QuickServices&rdquo;</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* Share & Copy Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 py-2.5 px-3 text-xs font-bold text-slate-800 dark:text-slate-100 transition"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? 'Link Copied!' : 'Copy App Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareApp()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 px-3 text-xs font-bold text-white shadow-sm transition"
                >
                  <Share className="h-3.5 w-3.5" />
                  <span>Share App</span>
                </button>
              </div>

              {/* QuickServices App Benefits */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 dark:border-white/8 bg-slate-50 dark:bg-white/5 p-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                  <span>Instant 1-Tap Launch</span>
                </div>
                <div className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#4f9cff] shrink-0" />
                  <span>Lightweight App</span>
                </div>
                <div className="flex items-center gap-2">
                  <BellRing className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                  <span>Booking Updates</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Official &amp; Secure</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 px-5 py-3 text-xs shrink-0">
              <span className="text-slate-400">QuickServices Progressive Web App</span>
              <button
                type="button"
                onClick={() => setInstallModalOpen(false)}
                className="font-bold text-[#0f62c9] dark:text-[#4f9cff] hover:underline"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}
