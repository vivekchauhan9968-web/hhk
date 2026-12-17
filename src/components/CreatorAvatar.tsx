import React, { useState } from 'react';

interface CreatorAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CreatorAvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const PALETTE = [
  'bg-rose-600/90',
  'bg-amber-600/90',
  'bg-emerald-600/90',
  'bg-sky-600/90',
  'bg-indigo-600/90',
  'bg-stone-600/90',
];

export const CreatorAvatar: React.FC<CreatorAvatarProps> = ({
  src,
  name,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const initials = (name || 'C')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';

  const colorIndex =
    (name || 'C').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    PALETTE.length;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${name} avatar`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 border border-white/20 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} avatar`}
      className={`${SIZE_CLASSES[size]} ${PALETTE[colorIndex]} rounded-full flex items-center justify-center font-display font-bold text-white shrink-0 border border-white/20 select-none ${className}`}
    >
      {initials}
    </div>
  );
};
