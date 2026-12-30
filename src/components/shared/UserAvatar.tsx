import React from 'react';

function extractInitials(name: string): string {
  const withoutTitles = name.split(',')[0] ?? name;
  const parts = withoutTitles
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function isSafeRenderableAvatar(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://')) return true;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed);
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
} as const;

export const UserAvatar: React.FC<{
  name: string;
  avatarUrl?: string | null;
  size?: keyof typeof SIZE_MAP;
  variant?: 'light' | 'dark';
  className?: string;
}> = ({ name, avatarUrl, size = 'md', variant = 'light', className = '' }) => {
  const sizeCls = SIZE_MAP[size];
  const safeSrc = isSafeRenderableAvatar(avatarUrl) ? avatarUrl : null;

  if (safeSrc) {
    return (
      <div
        className={`${sizeCls} rounded-full overflow-hidden shrink-0 ring-1 ${
          variant === 'dark' ? 'ring-[#D4AF37]/70 bg-[#1B3252]' : 'ring-[#D8CEBC] bg-[#FBF8F2]'
        } ${className}`}
      >
        <img
          src={safeSrc}
          alt={`Foto profil ${name}`}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeCls} rounded-full shrink-0 flex items-center justify-center font-bold tracking-tight select-none ${
        variant === 'dark'
          ? 'bg-[#1D3557] text-[#F2D58B] ring-1 ring-[#D4AF37]/60'
          : 'bg-[#FBF5E8] text-[#8A5D12] ring-1 ring-[#DFD3BA]'
      } ${className}`}
    >
      {extractInitials(name)}
    </div>
  );
};
