import React, { useMemo, useState } from 'react';
import { Heart, Music2, Play, Search, X } from 'lucide-react';
import { SOUND_PRESETS } from '../lib/seedReels';
import { formatCompactCount, Reel } from '../types/reel';

interface DiscoverViewProps {
  reels: Reel[];
  initialSearch?: string;
  onSelectReel: (reelId: string) => void;
}

const CATEGORIES = ['All', 'Street', 'Craft', 'Music', 'Outdoors', 'Uploaded'] as const;

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  reels,
  initialSearch = '',
  onSelectReel,
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '');
    return reels.filter((reel) => {
      if (activeCategory !== 'All' && reel.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        reel.caption.toLowerCase().includes(q) ||
        reel.authorHandle.toLowerCase().includes(q) ||
        reel.soundTitle.toLowerCase().includes(q) ||
        reel.hashtags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [reels, search, activeCategory]);

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-8 max-w-6xl mx-auto space-y-6">
      {/* Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search creators, sounds, or #hashtags..."
            aria-label="Search reels"
            className="w-full min-h-[44px] rounded-xl bg-[#141418] border border-white/10 pl-10 pr-10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === cat
                ? 'bg-white text-black'
                : 'bg-[#141418] text-zinc-300 border border-white/10 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Trending Sounds Strip */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-display font-semibold text-white">Trending Sounds</h2>
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
          {SOUND_PRESETS.map((snd) => (
            <button
              key={snd.id}
              type="button"
              onClick={() => setSearch(snd.title)}
              className="min-h-[44px] flex items-center gap-2.5 rounded-xl bg-[#141418] hover:bg-white/10 border border-white/10 px-3.5 py-2 text-left shrink-0 transition-colors"
            >
              <Music2 className="w-4 h-4 text-[#fe2c55] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white whitespace-nowrap">{snd.title}</p>
                <p className="text-[11px] text-zinc-400 whitespace-nowrap">
                  {snd.artist} · {snd.bpm} BPM
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 9:16 Poster Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-white">
            Explore Reels
          </h2>
          <span className="text-xs text-zinc-400 font-mono-num">
            {filtered.length} clips
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#141418] p-10 text-center space-y-2">
            <p className="text-sm font-medium text-white">No reels matched your search</p>
            <p className="text-xs text-zinc-400">Try clearing the filter or searching another hashtag.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filtered.map((reel) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => onSelectReel(reel.id)}
                className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] border border-white/10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fe2c55]"
              >
                {reel.localVideoUrl ? (
                  <video
                    src={reel.localVideoUrl}
                    muted
                    playsInline
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : reel.coverImage ? (
                  <img
                    src={reel.coverImage}
                    alt={reel.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-[#fe2c55]/25 to-zinc-950 flex items-center justify-center">
                    <Play className="w-8 h-8 text-white/70" />
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3 flex flex-col justify-end gap-1">
                  <p className="text-xs font-medium text-white line-clamp-2 leading-snug">
                    {reel.caption}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span className="truncate">@{reel.authorHandle}</span>
                    <span className="flex items-center gap-1 font-mono-num shrink-0">
                      <Heart className="w-3 h-3 fill-white/80 text-white/80" />
                      {formatCompactCount(reel.likesCount)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
