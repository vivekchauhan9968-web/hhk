import React from 'react';
import {
  Bookmark,
  Check,
  Heart,
  MessageCircle,
  Plus,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatCompactCount, Reel } from '../types/reel';
import { CreatorAvatar } from './CreatorAvatar';

interface ReelActionRailProps {
  reel: Reel;
  isLiked: boolean;
  isBookmarked: boolean;
  isFollowing: boolean;
  isOwnReel: boolean;
  isMuted: boolean;
  isPlaying: boolean;
  onLike: () => void;
  onComment: () => void;
  onBookmark: () => void;
  onShare: () => void;
  onFollow: () => void;
  onToggleMute: () => void;
  onAuthorClick: () => void;
}

export const ReelActionRail: React.FC<ReelActionRailProps> = ({
  reel,
  isLiked,
  isBookmarked,
  isFollowing,
  isOwnReel,
  isMuted,
  isPlaying,
  onLike,
  onComment,
  onBookmark,
  onShare,
  onFollow,
  onToggleMute,
  onAuthorClick,
}) => {
  return (
    <div className="flex flex-col items-center gap-3.5 select-none">
      {/* Creator Avatar + Follow badge */}
      <div className="relative mb-1">
        <button
          type="button"
          onClick={onAuthorClick}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label={`View @${reel.authorHandle} profile`}
        >
          <CreatorAvatar
            src={reel.authorAvatar}
            name={reel.authorName}
            size="md"
            className="ring-2 ring-white/90 shadow-lg"
          />
        </button>
        {!isOwnReel && (
          <button
            type="button"
            onClick={onFollow}
            aria-label={isFollowing ? `Unfollow @${reel.authorHandle}` : `Follow @${reel.authorHandle}`}
            className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center border border-[#09090b] shadow-md transition-transform active:scale-90 ${
              isFollowing
                ? 'bg-zinc-800 text-white'
                : 'bg-[#fe2c55] text-white'
            }`}
          >
            {isFollowing ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Like */}
      <button
        type="button"
        onClick={onLike}
        aria-label={isLiked ? 'Unlike reel' : 'Like reel'}
        aria-pressed={isLiked}
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fe2c55] rounded-xl"
      >
        <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center transition-transform duration-150 group-active:scale-125">
          <Heart
            className={`w-6 h-6 transition-colors duration-150 ${
              isLiked ? 'fill-[#fe2c55] text-[#fe2c55]' : 'text-white'
            }`}
          />
        </span>
        <span className="text-[11px] font-semibold font-mono-num drop-shadow-sm">
          {formatCompactCount(reel.likesCount)}
        </span>
      </button>

      {/* Comment */}
      <button
        type="button"
        onClick={onComment}
        aria-label="Open comments"
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl"
      >
        <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center transition-transform duration-150 group-active:scale-110">
          <MessageCircle className="w-6 h-6 text-white" />
        </span>
        <span className="text-[11px] font-semibold font-mono-num drop-shadow-sm">
          {formatCompactCount(reel.commentsCount)}
        </span>
      </button>

      {/* Bookmark */}
      <button
        type="button"
        onClick={onBookmark}
        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark reel'}
        aria-pressed={isBookmarked}
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl"
      >
        <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center transition-transform duration-150 group-active:scale-110">
          <Bookmark
            className={`w-6 h-6 transition-colors duration-150 ${
              isBookmarked ? 'fill-amber-400 text-amber-400' : 'text-white'
            }`}
          />
        </span>
        <span className="text-[11px] font-semibold font-mono-num drop-shadow-sm">
          {formatCompactCount(reel.bookmarksCount)}
        </span>
      </button>

      {/* Share */}
      <button
        type="button"
        onClick={onShare}
        aria-label="Share reel"
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl"
      >
        <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center transition-transform duration-150 group-active:scale-110">
          <Share2 className="w-5 h-5 text-white" />
        </span>
        <span className="text-[11px] font-semibold font-mono-num drop-shadow-sm">
          {formatCompactCount(reel.sharesCount)}
        </span>
      </button>

      {/* Spinning Sound Disc / Mute Toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center relative mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full"
      >
        <div
          className={`w-10 h-10 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 border border-white/25 flex items-center justify-center shadow-lg ${
            isPlaying && !isMuted ? 'animate-vinyl' : ''
          }`}
        >
          <div className="w-4 h-4 rounded-full bg-[#fe2c55]/90 flex items-center justify-center">
            {isMuted ? (
              <VolumeX className="w-2.5 h-2.5 text-white" />
            ) : (
              <Volume2 className="w-2.5 h-2.5 text-white" />
            )}
          </div>
        </div>
      </button>
    </div>
  );
};
