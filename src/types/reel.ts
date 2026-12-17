export type VisualPreset =
  | 'tokyo-rain'
  | 'espresso-craft'
  | 'skate-golden'
  | 'synth-studio'
  | 'alpine-trail'
  | 'pottery-wheel'
  | 'noir-motion'
  | 'amber-pulse'
  | 'cobalt-drift';

export type AppMode = 'user' | 'creator' | 'developer';
export type UserTab = 'feed' | 'discover' | 'inbox' | 'profile';
export type DeveloperTab = 'studio' | 'dev-console';
export type AppTab = UserTab | DeveloperTab;
export type FeedFilter = 'for-you' | 'following';

export const VALIDATION_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  handleMin: 2,
  handleMax: 32,
  handlePattern: /^[a-z0-9_.]+$/,
  displayNameMin: 1,
  displayNameMax: 48,
  bioMax: 160,
  avatarUrlMax: 512,
  captionMin: 1,
  captionMax: 220,
  hashtagMaxLen: 32,
  hashtagsMaxCount: 8,
  soundTitleMax: 80,
  soundArtistMax: 60,
  commentMin: 1,
  commentMax: 280,
  durationMin: 1,
  durationMax: 180,
} as const;

export interface UserProfile {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  followersCount: number;
  followingCount: number;
  likesCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reel {
  id: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  authorAvatar: string;
  caption: string;
  hashtags: string[];
  soundTitle: string;
  soundArtist: string;
  durationSec: number;
  visualPreset: VisualPreset;
  coverImage: string;
  visibility: 'public' | 'private';
  likesCount: number;
  commentsCount: number;
  bookmarksCount: number;
  sharesCount: number;
  lastCommentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  // Local runtime-only fields (never persisted to Firestore)
  isStarter?: boolean;
  category?: 'Street' | 'Craft' | 'Music' | 'Outdoors' | 'Uploaded';
  localVideoUrl?: string;
}

export interface ReelComment {
  id: string;
  reelId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAt?: unknown;
  createdAtLabel?: string;
}

export interface InboxEvent {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'publish';
  actorHandle: string;
  message: string;
  reelId?: string;
  timeLabel: string;
}

export interface BulkQueueItem {
  queueId: string;
  fileName: string;
  localVideoUrl?: string;
  caption: string;
  hashtagsText: string;
  soundTitle: string;
  soundArtist: string;
  durationSec: number;
  visualPreset: VisualPreset;
  coverImage: string;
  visibility: 'public' | 'private';
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, VALIDATION_LIMITS.handleMax);
  return cleaned.length >= VALIDATION_LIMITS.handleMin ? cleaned : 'creator_rp';
}

export function sanitizeHashtags(raw: string): string[] {
  const parts = raw
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, VALIDATION_LIMITS.hashtagMaxLen))
    .filter((t) => t.length > 0);
  return Array.from(new Set(parts)).slice(0, VALIDATION_LIMITS.hashtagsMaxCount);
}

export function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.max(0, Math.floor(n)));
}
