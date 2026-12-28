'use client';

import { getApiBaseUrl } from '@/lib/apiBase';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  rounded?: string;
}

const PLACEHOLDER_SRCS = new Set(['', '/hero-user.jpg', 'null', 'undefined']);

export default function UserAvatar({
  src,
  name,
  size,
  className = '',
  rounded = 'rounded-full',
}: UserAvatarProps) {
  const resolved = (() => {
    if (!src || PLACEHOLDER_SRCS.has(src)) return '';
    if (src.startsWith('http') || src.startsWith('data:') || src.startsWith('blob:')) return src;
    return `${getApiBaseUrl()}${src.startsWith('/') ? src : `/${src}`}`;
  })();

  const initial = ((name || '').trim().charAt(0) || 'U').toUpperCase();

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-slate-200 ${rounded} ${className}`}
      style={size ? { width: size, height: size } : undefined}
    >
      <div
        className="absolute inset-0 flex items-center justify-center bg-gradient-to-tr from-blue-700 to-sky-500 font-black text-white"
        style={{ fontSize: Math.round(size ? size * 0.42 : 16) }}
      >
        {initial}
      </div>
      {resolved && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={resolved}
          src={resolved}
          alt={`${name || 'user'} avatar`}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}
    </div>
  );
}
