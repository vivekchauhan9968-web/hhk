import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Music2,
  Play,
  RotateCcw,
  Search,
  Smartphone,
  Square,
  Trash2,
  UserCheck,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SOUND_PRESETS } from '../lib/seedReels';
import { soundEngine } from '../lib/soundEngine';
import {
  Reel,
  UserProfile,
  VALIDATION_LIMITS,
  VisualPreset,
} from '../types/reel';
import { PWAInstallButton } from './PWAInstallButton';

interface DeveloperConsoleViewProps {
  currentUser: UserProfile | null;
  authReady: boolean;
  reels: Reel[];
  likedCount: number;
  bookmarkedCount: number;
  followingCount: number;
  localCommentsCount: number;
  onOpenInUserFeed: (reelId: string) => void;
  onDeleteReel: (reelId: string) => Promise<void>;
  onClearLocalInteractions: () => void;
  onSwitchToUserMode: () => void;
  onLockDeveloperMode: () => void;
  onChangePasscode: () => void;
}

type ConsoleSection = 'data' | 'state' | 'tools' | 'mobile';
type SourceFilter = 'all' | 'cloud' | 'starter' | 'local';

export const DeveloperConsoleView: React.FC<DeveloperConsoleViewProps> = ({
  currentUser,
  authReady,
  reels,
  likedCount,
  bookmarkedCount,
  followingCount,
  localCommentsCount,
  onOpenInUserFeed,
  onDeleteReel,
  onClearLocalInteractions,
  onSwitchToUserMode,
  onLockDeveloperMode,
  onChangePasscode,
}) => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, isAndroid } = usePWAInstall();
  const [swRegistered, setSwRegistered] = useState(false);

  const [section, setSection] = useState<ConsoleSection>('data');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedReelId, setSelectedReelId] = useState<string | null>(
    reels[0]?.id || null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [playingPreset, setPlayingPreset] = useState<VisualPreset | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        setSwRegistered(regs.length > 0);
      });
    }
    return () => {
      soundEngine.stop();
    };
  }, []);

  const getReelSource = (reel: Reel): 'starter' | 'local' | 'cloud' => {
    if (reel.isStarter) return 'starter';
    if (reel.id.startsWith('local_')) return 'local';
    return 'cloud';
  };

  const filteredReels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reels.filter((reel) => {
      const source = getReelSource(reel);
      if (sourceFilter !== 'all' && source !== sourceFilter) return false;
      if (!q) return true;
      return (
        reel.id.toLowerCase().includes(q) ||
        reel.authorHandle.toLowerCase().includes(q) ||
        reel.caption.toLowerCase().includes(q) ||
        reel.visualPreset.toLowerCase().includes(q)
      );
    });
  }, [reels, sourceFilter, query]);

  const selectedReel = useMemo(
    () => reels.find((r) => r.id === selectedReelId) || filteredReels[0] || null,
    [reels, selectedReelId, filteredReels],
  );

  const countsBySource = useMemo(() => {
    let cloud = 0;
    let starter = 0;
    let local = 0;
    reels.forEach((r) => {
      const s = getReelSource(r);
      if (s === 'cloud') cloud += 1;
      else if (s === 'starter') starter += 1;
      else local += 1;
    });
    return { total: reels.length, cloud, starter, local };
  }, [reels]);

  const handleCopyJson = async (reel: Reel) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(reel, null, 2));
      setCopiedId(reel.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === reel.id ? null : prev));
      }, 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSnippet(key);
      window.setTimeout(() => {
        setCopiedSnippet((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // clipboard blocked
    }
  };

  const capacitorConfigSource = `const config = {
  appId: 'app.reelpulse.mobile',
  appName: 'ReelPulse',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  android: {
    backgroundColor: '#09090b',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#09090b',
    contentInset: 'automatic',
  },
};

export default config;
`;

  const handleDownloadCapacitorConfig = () => {
    const blob = new Blob([capacitorConfigSource], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capacitor.config.ts';
    a.click();
    URL.revokeObjectURL(url);
  };

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url.run.app';
  const androidCapacitorCmds = `npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

  const androidBubblewrapCmds = `npm install -g @bubblewrap/cli
bubblewrap init --manifest ${appOrigin}/manifest.webmanifest
bubblewrap build`;

  const iosCapacitorCmds = `npm run build
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios`;

  const handleToggleSoundPreview = (preset: VisualPreset) => {
    if (playingPreset === preset) {
      soundEngine.stop();
      setPlayingPreset(null);
      return;
    }
    soundEngine.start(preset);
    setPlayingPreset(preset);
  };

  const handleDelete = async (reelId: string) => {
    if (deletingId) return;
    setDeletingId(reelId);
    try {
      await onDeleteReel(reelId);
      if (selectedReelId === reelId) {
        setSelectedReelId(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-bold tracking-tight text-white">
            Developer Console
          </h1>
          <p className="text-sm text-zinc-400">
            Inspect active reel records, auth and local storage state, audio presets, and schema limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLockDeveloperMode}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5 text-[#fe2c55]" />
            <span>Lock</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToUserMode}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#fe2c55]" />
            <span>Open User Mode</span>
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/10 w-full sm:w-fit overflow-x-auto no-scrollbar">
        {[
          { id: 'data' as ConsoleSection, label: 'Reels Data', icon: Database },
          { id: 'state' as ConsoleSection, label: 'Auth & Storage', icon: UserCheck },
          { id: 'tools' as ConsoleSection, label: 'Audio & Schema', icon: Code2 },
          { id: 'mobile' as ConsoleSection, label: 'Mobile & APK', icon: Smartphone },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section 1: Reels Data Inspector */}
      {section === 'data' && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Loaded', value: countsBySource.total },
              { label: 'Cloud Firestore', value: countsBySource.cloud },
              { label: 'Starter Seed', value: countsBySource.starter },
              { label: 'Local Session', value: countsBySource.local },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-[#141418] px-4 py-3.5"
              >
                <p className="text-xl font-display font-bold font-mono-num text-white">
                  {stat.value}
                </p>
                <p className="text-xs text-zinc-400">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Search & Source Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by reel ID, @handle, preset, or caption..."
                aria-label="Filter reel records"
                className="w-full min-h-[44px] rounded-xl bg-[#141418] border border-white/10 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/10 shrink-0">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'cloud', label: 'Cloud' },
                  { id: 'starter', label: 'Starter' },
                  { id: 'local', label: 'Local' },
                ] as { id: SourceFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSourceFilter(f.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    sourceFilter === f.id
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Split Table + JSON Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#141418] overflow-hidden divide-y divide-white/10">
              {filteredReels.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-400">
                  No reel documents match the current filter.
                </div>
              ) : (
                filteredReels.map((reel) => {
                  const source = getReelSource(reel);
                  const isSelected = selectedReel?.id === reel.id;
                  const canDelete =
                    source === 'local' ||
                    (source === 'cloud' && currentUser?.uid === reel.authorId);
                  return (
                    <div
                      key={reel.id}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isSelected ? 'bg-white/5' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedReelId(reel.id)}
                        className="flex-1 min-w-0 text-left space-y-1 focus-visible:outline-none"
                      >
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span className="font-mono-num text-zinc-200 truncate">
                            {reel.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize whitespace-nowrap">{source}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize whitespace-nowrap">{reel.visibility}</span>
                        </div>
                        <p className="text-sm text-white truncate">{reel.caption}</p>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono-num">
                          <span>@{reel.authorHandle}</span>
                          <span aria-hidden="true">·</span>
                          <span>{reel.likesCount} likes</span>
                          <span aria-hidden="true">·</span>
                          <span>{reel.commentsCount} comments</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenInUserFeed(reel.id)}
                          aria-label={`Open ${reel.id} in user feed`}
                          className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 whitespace-nowrap transition-colors"
                        >
                          View
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === reel.id}
                            onClick={() => void handleDelete(reel.id)}
                            aria-label={`Delete ${reel.id}`}
                            className="min-h-[38px] min-w-[38px] rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-white/5 flex items-center justify-center transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Raw Document Inspector */}
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#141418] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  {selectedReel ? `Payload · ${selectedReel.id}` : 'Payload Inspector'}
                </span>
                {selectedReel && (
                  <button
                    type="button"
                    onClick={() => void handleCopyJson(selectedReel)}
                    className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedId === selectedReel.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <pre className="p-4 text-xs font-mono-num text-zinc-300 overflow-x-auto max-h-[460px] leading-relaxed">
                {selectedReel
                  ? JSON.stringify(selectedReel, null, 2)
                  : 'Select a reel row to inspect its live document shape.'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Auth, Config & Local Storage State */}
      {section === 'state' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
            <div className="px-5 py-4">
              <h2 className="text-sm font-display font-semibold text-white">
                Environment &amp; Auth State
              </h2>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Network</span>
              <span className="font-mono-num text-white">
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">PWA Status</span>
              <span className="font-mono-num text-white">
                {isInstalled ? 'Installed' : isInstallable ? 'Installable' : 'Browser'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Auth Session</span>
              <span className="font-mono-num text-white truncate">
                {!authReady
                  ? 'Initializing'
                  : currentUser
                  ? `@${currentUser.handle} (${currentUser.uid})`
                  : 'Guest Mode'}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Firebase Project</span>
              <span className="font-mono-num text-zinc-200 truncate">
                {firebaseConfig.projectId}
              </span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Firestore Database</span>
              <span className="font-mono-num text-zinc-200 truncate">
                {firebaseConfig.firestoreDatabaseId}
              </span>
            </div>
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="text-zinc-200 font-medium">Developer Passcode</p>
                <p className="text-xs text-zinc-400">Required when entering Developer Mode.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onChangePasscode}
                  className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Change</span>
                </button>
                <button
                  type="button"
                  onClick={onLockDeveloperMode}
                  className="min-h-[38px] px-3 rounded-xl bg-[#fe2c55]/15 hover:bg-[#fe2c55]/25 border border-[#fe2c55]/30 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-[#fe2c55]" />
                  <span>Lock Now</span>
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
            <div className="px-5 py-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-display font-semibold text-white">
                Local Interaction Cache
              </h2>
              <button
                type="button"
                onClick={onClearLocalInteractions}
                className="min-h-[38px] px-3.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs font-semibold text-zinc-200 hover:text-rose-200 flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Local Cache</span>
              </button>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Liked Reel IDs</span>
              <span className="font-mono-num text-white">{likedCount}</span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Bookmarked Reel IDs</span>
              <span className="font-mono-num text-white">{bookmarkedCount}</span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Following Creator IDs</span>
              <span className="font-mono-num text-white">{followingCount}</span>
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-zinc-400">Local Comments Stored</span>
              <span className="font-mono-num text-white">{localCommentsCount}</span>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Audio Engine & Validation Schema */}
      {section === 'tools' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
            <div className="px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-display font-semibold text-white">
                  Procedural Sound Engine
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Audition WebAudio synthesizer grooves used by studio clips.
                </p>
              </div>
              {playingPreset && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.stop();
                    setPlayingPreset(null);
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-[#fe2c55] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-white" />
                  <span>Stop</span>
                </button>
              )}
            </div>

            {SOUND_PRESETS.map((snd) => {
              const isPlaying = playingPreset === snd.preset;
              return (
                <div
                  key={snd.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Music2
                      className={`w-4 h-4 shrink-0 ${
                        isPlaying ? 'text-[#fe2c55]' : 'text-zinc-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {snd.title}
                      </p>
                      <p className="text-xs text-zinc-400 font-mono-num truncate">
                        {snd.preset} · {snd.bpm} BPM · {snd.artist}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSoundPreview(snd.preset)}
                    className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      isPlaying
                        ? 'bg-[#fe2c55] border-[#fe2c55] text-white'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="w-3 h-3 fill-white" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>Test</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
            <div className="px-5 py-4">
              <h2 className="text-sm font-display font-semibold text-white">
                Firestore Validation Limits
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Active client bounds synchronized with Firestore security rules.
              </p>
            </div>
            {[
              { key: 'Document ID', value: `1–${VALIDATION_LIMITS.idMax} chars (${VALIDATION_LIMITS.idPattern.source})` },
              { key: 'Creator Handle', value: `${VALIDATION_LIMITS.handleMin}–${VALIDATION_LIMITS.handleMax} chars (${VALIDATION_LIMITS.handlePattern.source})` },
              { key: 'Display Name', value: `${VALIDATION_LIMITS.displayNameMin}–${VALIDATION_LIMITS.displayNameMax} chars` },
              { key: 'Profile Bio', value: `0–${VALIDATION_LIMITS.bioMax} chars` },
              { key: 'Reel Caption', value: `${VALIDATION_LIMITS.captionMin}–${VALIDATION_LIMITS.captionMax} chars` },
              { key: 'Hashtags', value: `Max ${VALIDATION_LIMITS.hashtagsMaxCount} tags · <= ${VALIDATION_LIMITS.hashtagMaxLen} chars each` },
              { key: 'Comment Length', value: `${VALIDATION_LIMITS.commentMin}–${VALIDATION_LIMITS.commentMax} chars` },
              { key: 'Duration', value: `${VALIDATION_LIMITS.durationMin}–${VALIDATION_LIMITS.durationMax} sec` },
            ].map((row) => (
              <div
                key={row.key}
                className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
              >
                <span className="text-zinc-400 whitespace-nowrap">{row.key}</span>
                <span className="font-mono-num text-zinc-200 text-right truncate">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 4: Android APK, Mobile WebAPK & iOS Packaging */}
      {section === 'mobile' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-display font-semibold text-white">
                    Live Mobile &amp; PWA Readiness
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Real browser installability &amp; packaging status on this device.
                  </p>
                </div>
                <PWAInstallButton compact />
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-zinc-400">Detected Platform</span>
                <span className="font-mono-num text-white">
                  {isAndroid ? 'Android' : isIOS ? 'iOS' : 'Desktop Browser'}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-zinc-400">Service Worker</span>
                <span className="font-mono-num text-white">
                  {swRegistered ? 'Active' : 'Supported (Pending Registration)'}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-zinc-400">Standalone Mode</span>
                <span className="font-mono-num text-white">
                  {isInstalled ? 'Running Standalone' : isInstallable ? 'Install Prompt Ready' : 'Browser Tab'}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-zinc-400">Icon Assets</span>
                <span className="font-mono-num text-zinc-200">
                  192px · 512px · Maskable · iOS 180px
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10">
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-display font-semibold text-white">
                    Capacitor Native Config
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Pre-configured <span className="font-mono-num text-zinc-200">capacitor.config.ts</span> included in project root.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCapacitorConfig}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Config</span>
                </button>
              </div>
              <pre className="p-4 text-xs font-mono-num text-zinc-300 overflow-x-auto leading-relaxed">
                {capacitorConfigSource}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'apk-capacitor',
                title: 'Android APK (Capacitor + Gradle)',
                subtitle: 'Outputs app-debug.apk locally from your built web bundle.',
                code: androidCapacitorCmds,
              },
              {
                id: 'apk-twa',
                title: 'Android APK / AAB (Bubblewrap TWA)',
                subtitle: 'Wraps this live HTTPS PWA manifest into a signed Play Store APK.',
                code: androidBubblewrapCmds,
              },
              {
                id: 'ios-capacitor',
                title: 'iOS App (Capacitor + Xcode)',
                subtitle: 'Generates the Xcode workspace for iPhone & TestFlight builds.',
                code: iosCapacitorCmds,
              },
            ].map((guide) => (
              <div
                key={guide.id}
                className="rounded-2xl border border-white/10 bg-[#141418] divide-y divide-white/10 flex flex-col"
              >
                <div className="px-4 py-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-display font-semibold text-white">
                      {guide.title}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{guide.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(guide.id, guide.code)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedSnippet === guide.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono-num text-zinc-300 overflow-x-auto leading-relaxed flex-1">
                  {guide.code}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
