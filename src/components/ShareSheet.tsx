import React, { useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import { Reel } from '../types/reel';

interface ShareSheetProps {
  reel: Reel | null;
  onClose: () => void;
  onShareRecorded: (reelId: string) => void;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  reel,
  onClose,
  onShareRecorded,
}) => {
  const [copied, setCopied] = useState(false);

  if (!reel) return null;

  const shareUrl = `${window.location.origin}/?reel=${encodeURIComponent(reel.id)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onShareRecorded(reel.id);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `ReelPulse · @${reel.authorHandle}`,
          text: reel.caption,
          url: shareUrl,
        });
        onShareRecorded(reel.id);
        onClose();
      } catch {
        // User cancelled share
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Share reel"
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#141418] border border-white/10 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center -mt-2 mb-1">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-base font-display font-semibold text-white">Share Reel</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400 line-clamp-2">
          @{reel.authorHandle} · {reel.caption}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-medium text-white transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Link' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-sm font-semibold text-white transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Sheet</span>
          </button>
        </div>
      </div>
    </div>
  );
};
