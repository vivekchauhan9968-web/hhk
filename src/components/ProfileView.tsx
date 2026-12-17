import React, { useState } from 'react';
import {
  Bookmark,
  Edit3,
  Film,
  Heart,
  Lock,
  LogOut,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatCompactCount, Reel, UserProfile, VALIDATION_LIMITS } from '../types/reel';
import { CreatorAvatar } from './CreatorAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  currentUser: UserProfile | null;
  myReels: Reel[];
  likedReels: Reel[];
  bookmarkedReels: Reel[];
  followingCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateProfile: (updates: { handle: string; displayName: string; bio: string }) => Promise<void>;
  onSelectReel: (reelId: string) => void;
  onDeleteReel: (reelId: string) => Promise<void>;
  onCreateReel: () => void;
  onOpenCreatorMode?: () => void;
  onOpenDeveloperMode?: () => void;
}

type ProfileTab = 'videos' | 'liked' | 'saved';

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  myReels,
  likedReels,
  bookmarkedReels,
  followingCount,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onSelectReel,
  onDeleteReel,
  onCreateReel,
  onOpenCreatorMode,
  onOpenDeveloperMode,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('videos');
  const [editing, setEditing] = useState(false);
  const [handleInput, setHandleInput] = useState(currentUser?.handle || '');
  const [nameInput, setNameInput] = useState(currentUser?.displayName || '');
  const [bioInput, setBioInput] = useState(currentUser?.bio || '');
  const [saving, setSaving] = useState(false);

  const openEditor = () => {
    if (!currentUser) return;
    setHandleInput(currentUser.handle);
    setNameInput(currentUser.displayName);
    setBioInput(currentUser.bio);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || saving) return;
    setSaving(true);
    try {
      await onUpdateProfile({
        handle: handleInput,
        displayName: nameInput,
        bio: bioInput,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const activeList =
    activeTab === 'videos'
      ? myReels
      : activeTab === 'liked'
      ? likedReels
      : bookmarkedReels;

  const totalLikes = myReels.reduce((sum, r) => sum + r.likesCount, 0);

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8 max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-white/10 bg-[#141418] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <CreatorAvatar
              src={currentUser?.avatarUrl}
              name={currentUser?.displayName || 'Guest Creator'}
              size="xl"
            />
            <div className="min-w-0 space-y-1">
              <h1 className="text-xl font-display font-bold text-white truncate">
                {currentUser ? currentUser.displayName : 'Guest Viewer'}
              </h1>
              <p className="text-sm text-zinc-400 truncate">
                {currentUser ? `@${currentUser.handle}` : 'Sign in to publish and sync reels across devices'}
              </p>
              {currentUser?.bio && (
                <p className="text-xs text-zinc-300 max-w-md pt-0.5">{currentUser.bio}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onCreateReel}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Video</span>
            </button>
            {onOpenCreatorMode && (
              <button
                type="button"
                onClick={onOpenCreatorMode}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Film className="w-3.5 h-3.5 text-[#fe2c55]" />
                <span>Creator Mode</span>
              </button>
            )}
            <PWAInstallButton compact />
            {onOpenDeveloperMode && (
              <button
                type="button"
                onClick={onOpenDeveloperMode}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-[#fe2c55]" />
                <span>Developer Mode</span>
              </button>
            )}
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={openEditor}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-transparent hover:bg-white/5 border border-white/10 text-xs font-medium text-zinc-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>

        {/* Tabular Stats */}
        <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 text-center sm:text-left">
          <div>
            <p className="text-lg font-display font-bold font-mono-num text-white">
              {formatCompactCount(followingCount)}
            </p>
            <p className="text-xs text-zinc-400">Following</p>
          </div>
          <div>
            <p className="text-lg font-display font-bold font-mono-num text-white">
              {formatCompactCount(currentUser?.followersCount || 0)}
            </p>
            <p className="text-xs text-zinc-400">Followers</p>
          </div>
          <div>
            <p className="text-lg font-display font-bold font-mono-num text-white">
              {formatCompactCount(totalLikes)}
            </p>
            <p className="text-xs text-zinc-400">Likes</p>
          </div>
        </div>

        {/* Inline Edit Profile Drawer */}
        {editing && currentUser && (
          <form onSubmit={(e) => void handleSave(e)} className="border-t border-white/10 pt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-zinc-400">Display Name</span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.displayNameMax}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-[#fe2c55]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-zinc-400">Handle</span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.handleMax}
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-[#fe2c55]"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="text-xs text-zinc-400">Bio</span>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.bioMax}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-[#fe2c55]"
              />
            </label>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-medium text-zinc-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#fe2c55] text-xs font-semibold text-white hover:bg-[#e6234a] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/10 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('videos')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'videos' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span>Videos ({myReels.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('liked')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'liked' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>Liked ({likedReels.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'saved' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>Saved ({bookmarkedReels.length})</span>
        </button>
      </div>

      {/* Grid */}
      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141418] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-white">
            {activeTab === 'videos'
              ? 'No published videos yet'
              : activeTab === 'liked'
              ? 'No liked reels yet'
              : 'No saved reels yet'}
          </p>
          {activeTab === 'videos' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onCreateReel}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-xs font-semibold text-white transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Video</span>
              </button>
              {onOpenCreatorMode && (
                <button
                  type="button"
                  onClick={onOpenCreatorMode}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition-colors inline-flex items-center gap-2"
                >
                  <Film className="w-4 h-4 text-[#fe2c55]" />
                  <span>Open Creator Mode</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {activeList.map((reel) => (
            <div
              key={reel.id}
              className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] border border-white/10"
            >
              <button
                type="button"
                onClick={() => onSelectReel(reel.id)}
                className="w-full h-full text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fe2c55]"
              >
                {reel.localVideoUrl ? (
                  <video
                    src={reel.localVideoUrl}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : reel.coverImage ? (
                  <img
                    src={reel.coverImage}
                    alt={reel.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-[#fe2c55]/25 to-zinc-950 flex items-center justify-center">
                    <Play className="w-7 h-7 text-white/70" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 to-transparent p-2.5 flex flex-col justify-end">
                  <p className="text-[11px] font-medium text-white line-clamp-2">{reel.caption}</p>
                </div>
              </button>

              {activeTab === 'videos' && currentUser && reel.authorId === currentUser.uid && !reel.isStarter && (
                <button
                  type="button"
                  onClick={() => void onDeleteReel(reel.id)}
                  aria-label="Delete reel"
                  className="absolute top-2 right-2 min-h-[36px] min-w-[36px] rounded-full bg-black/65 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
