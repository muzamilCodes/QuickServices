'use client';

import { useState } from 'react';
import { MessageCircle, Phone, X } from 'lucide-react';
import { usePwa } from '@/components/PwaProvider';

const PHONE_TEL = '+919682645127';
const WHATSAPP_HREF =
  'https://wa.me/919682645127?text=' +
  encodeURIComponent('Hi QuickServices, I need help booking a home service.');

export default function FloatingContact() {
  const [open, setOpen] = useState(false);
  const { installBannerVisible } = usePwa();

  return (
    <div
      className={`fixed right-3 md:right-5 z-40 flex flex-col items-end gap-3 transition-all duration-200 ${
        installBannerVisible ? 'bottom-[138px] md:bottom-5' : 'bottom-[74px] md:bottom-5'
      }`}
    >
      {open && (
        <div className="flex flex-col items-end gap-2">
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-tap items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-95 active:scale-95"
          >
            <MessageCircle className="h-5 w-5" /> WhatsApp us
          </a>
          <a
            href={`tel:${PHONE_TEL}`}
            className="flex min-h-tap items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-500/30 transition hover:bg-brand-strong active:scale-95"
          >
            <Phone className="h-5 w-5" /> Call now
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close contact options' : 'Open contact options'}
        aria-expanded={open}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-emerald-500/30 transition hover:brightness-95 active:scale-95"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
