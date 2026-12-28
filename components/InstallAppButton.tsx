'use client';

import { Download, Smartphone } from 'lucide-react';
import { usePwa } from '@/components/PwaProvider';

interface InstallAppButtonProps {
  variant?: 'header' | 'mobile-icon' | 'drawer' | 'sidebar' | 'footer';
  onAction?: () => void;
  className?: string;
}

export default function InstallAppButton({
  variant = 'header',
  onAction,
  className = '',
}: InstallAppButtonProps) {
  const { canInstall, isIOS, triggerInstall } = usePwa();

  if (!canInstall) return null;

  const label = isIOS ? 'Add to Home Screen' : 'Install App';
  const shortLabel = 'Install App';

  const handleClick = () => {
    onAction?.();
    void triggerInstall();
  };

  if (variant === 'footer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#4f9cff] hover:text-[#ff8a3d] transition whitespace-nowrap cursor-pointer ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (variant === 'mobile-icon') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        title={label}
        className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 px-2.5 text-xs font-bold text-blue-700 dark:text-blue-300 shadow-sm transition hover:opacity-90 active:scale-95 ${className}`}
      >
        {isIOS ? <Smartphone className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
        <span className="hidden sm:inline whitespace-nowrap">{shortLabel}</span>
      </button>
    );
  }

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] py-3 px-4 text-sm font-extrabold text-white shadow-md shadow-blue-500/20 transition hover:opacity-95 active:scale-[0.99] cursor-pointer ${className}`}
      >
        {isIOS ? <Smartphone className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
        <span>{label}</span>
      </button>
    );
  }

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`w-full flex items-center gap-3.5 rounded-2xl px-4 py-3 text-sm font-semibold text-sky-200 bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/30 transition-all ${className}`}
      >
        {isIOS ? <Smartphone className="h-5 w-5 shrink-0" /> : <Download className="h-5 w-5 shrink-0" />}
        <span className="flex-1 text-left truncate">{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#0f62c9]/30 dark:border-[#4f9cff]/35 bg-[#0f62c9]/10 dark:bg-[#4f9cff]/15 px-3.5 py-2 text-xs font-extrabold text-[#0f62c9] dark:text-[#60a5fa] shadow-xs transition hover:bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] hover:text-white hover:border-transparent active:scale-95 whitespace-nowrap cursor-pointer ${className}`}
    >
      {isIOS ? <Smartphone className="h-3.5 w-3.5 shrink-0" /> : <Download className="h-3.5 w-3.5 shrink-0" />}
      <span>{shortLabel}</span>
    </button>
  );
}
