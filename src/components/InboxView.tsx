import React, { useState } from 'react';
import { Bell, Heart, Layers, MessageCircle, UserPlus } from 'lucide-react';
import { InboxEvent } from '../types/reel';

interface InboxViewProps {
  events: InboxEvent[];
  onOpenReel: (reelId: string) => void;
}

const FILTERS: { id: 'all' | InboxEvent['type']; label: string }[] = [
  { id: 'all', label: 'All Activity' },
  { id: 'like', label: 'Likes' },
  { id: 'comment', label: 'Comments' },
  { id: 'follow', label: 'Follows' },
  { id: 'publish', label: 'Uploads' },
];

export const InboxView: React.FC<InboxViewProps> = ({ events, onOpenReel }) => {
  const [filter, setFilter] = useState<'all' | InboxEvent['type']>('all');

  const visible =
    filter === 'all' ? events : events.filter((e) => e.type === filter);

  const renderIcon = (type: InboxEvent['type']) => {
    switch (type) {
      case 'like':
        return <Heart className="w-4 h-4 text-[#fe2c55]" />;
      case 'comment':
        return <MessageCircle className="w-4 h-4 text-sky-400" />;
      case 'follow':
        return <UserPlus className="w-4 h-4 text-emerald-400" />;
      case 'publish':
        return <Layers className="w-4 h-4 text-amber-400" />;
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-8 max-w-3xl mx-auto space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-bold tracking-tight text-white">
          Inbox
        </h1>
        <p className="text-sm text-zinc-400">
          Likes, comments, new followers, and bulk publishing updates.
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              filter === f.id
                ? 'bg-white text-black'
                : 'bg-[#141418] text-zinc-300 border border-white/10 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#141418] overflow-hidden">
        {visible.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-sm text-zinc-400">No activity in this category yet.</p>
          </div>
        ) : (
          visible.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => ev.reelId && onOpenReel(ev.reelId)}
              className="w-full min-h-[64px] px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-white/5 transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                {renderIcon(ev.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-100 leading-snug">
                  <span className="font-semibold text-white">@{ev.actorHandle}</span>{' '}
                  {ev.message}
                </p>
              </div>
              <span className="text-xs text-zinc-500 font-mono-num shrink-0">
                {ev.timeLabel}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
