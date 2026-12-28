'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, WifiOff, ShieldCheck, Home } from 'lucide-react';
import { usePwa } from '@/components/PwaProvider';

export default function OfflinePage() {
  const { isOnline, retryConnection } = usePwa();
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (isOnline) {
      window.location.replace('/');
    }
  }, [isOnline]);

  const handleRetry = async () => {
    setChecking(true);
    setFeedback('');
    const ok = await retryConnection();
    if (ok) {
      window.location.reload();
    } else {
      setFeedback('Still offline. Please check your Wi-Fi or mobile data and try again.');
    }
    setChecking(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-[28px] border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-7 sm:p-8 shadow-2xl text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
          <WifiOff className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 dark:bg-rose-950/70 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
            No Internet Connection
          </span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            You&apos;re currently offline
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            QuickServices needs an active internet connection to load live services, bookings, OTP verification, and payments.
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/30 p-3.5 text-left text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <span>
            Bookings and payments cannot be submitted while offline so your requests never appear successful by mistake.
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleRetry}
            disabled={checking}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0f62c9] hover:bg-[#0b4bb0] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-500/20 transition disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking...' : 'Retry Connection'}</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-5 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </Link>
        </div>

        {feedback && (
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400" role="status">
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
}
