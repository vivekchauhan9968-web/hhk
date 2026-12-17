import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Compass,
  Film,
  Home,
  Inbox,
  Layers,
  Lock,
  Plus,
  Upload,
  User,
} from 'lucide-react';
import { BulkStudioView } from './components/BulkStudioView';
import { CommentsSheet } from './components/CommentsSheet';
import { CreateReelModal } from './components/CreateReelModal';
import { CreatorAvatar } from './components/CreatorAvatar';
import { DeveloperConsoleView } from './components/DeveloperConsoleView';
import {
  DeveloperPasscodeModal,
  PasscodeModalMode,
} from './components/DeveloperPasscodeModal';
import { DiscoverView } from './components/DiscoverView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InboxView } from './components/InboxView';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReelVideoPlayer } from './components/ReelVideoPlayer';
import { ShareSheet } from './components/ShareSheet';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  hasStoredDevPasscode,
  isDevSessionUnlocked,
  lockDevSession,
} from './lib/devPasscode';
import { auth, googleProvider } from './lib/firebase';
import {
  addReelCommentInFirestore,
  deleteReelFromFirestore,
  ensureUserProfiles,
  fetchMyReels,
  fetchPublicReels,
  fetchReelComments,
  fetchUserInteractions,
  publishReelsBatchToFirestore,
  toggleFollowInFirestore,
  toggleReelBookmarkInFirestore,
  toggleReelLikeInFirestore,
  updateUserProfileDetails,
} from './lib/reelService';
import {
  INITIAL_INBOX_EVENTS,
  STARTER_COMMENTS,
  STARTER_REELS,
} from './lib/seedReels';
import { soundEngine } from './lib/soundEngine';
import {
  AppMode,
  AppTab,
  BulkQueueItem,
  DeveloperTab,
  FeedFilter,
  InboxEvent,
  Reel,
  ReelComment,
  UserProfile,
  UserTab,
} from './types/reel';

const LOCAL_INTERACTIONS_KEY = 'reelpulse_local_interactions_v1';
const APP_MODE_KEY = 'reelpulse_app_mode_v1';

interface LocalStoreState {
  likedIds: string[];
  bookmarkedIds: string[];
  followingIds: string[];
  starterComments: Record<string, ReelComment[]>;
}

function loadLocalStore(): LocalStoreState {
  try {
    const raw = localStorage.getItem(LOCAL_INTERACTIONS_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalStoreState;
    }
  } catch {
    // ignore storage failures
  }
  return {
    likedIds: [],
    bookmarkedIds: [],
    followingIds: [],
    starterComments: {},
  };
}

function saveLocalStore(state: LocalStoreState) {
  try {
    localStorage.setItem(LOCAL_INTERACTIONS_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function ReelPulseApp() {
  const isOnline = useOnlineStatus();
  const feedContainerRef = useRef<HTMLDivElement | null>(null);

  const [appMode, setAppMode] = useState<AppMode>('user');
  const [userTab, setUserTab] = useState<UserTab>('feed');
  const [devTab, setDevTab] = useState<DeveloperTab>('dev-console');
  const [passcodeModalMode, setPasscodeModalMode] = useState<PasscodeModalMode | null>(null);
  const [pendingDevTab, setPendingDevTab] = useState<DeveloperTab>('dev-console');
  const activeTab: AppTab =
    appMode === 'creator' ? 'studio' : appMode === 'user' ? userTab : devTab;

  const [feedFilter, setFeedFilter] = useState<FeedFilter>('for-you');
  const [discoverTag, setDiscoverTag] = useState('');

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [firestoreReels, setFirestoreReels] = useState<Reel[]>([]);
  const [myFirestoreReels, setMyFirestoreReels] = useState<Reel[]>([]);
  const [localPublishedReels, setLocalPublishedReels] = useState<Reel[]>([]);

  const [activeReelIndex, setActiveReelIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set(loadLocalStore().likedIds));
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set(loadLocalStore().bookmarkedIds),
  );
  const [followingIds, setFollowingIds] = useState<Set<string>>(
    () => new Set(loadLocalStore().followingIds),
  );
  const [localCommentsMap, setLocalCommentsMap] = useState<Record<string, ReelComment[]>>(
    () => loadLocalStore().starterComments,
  );

  const [activeCommentsReelId, setActiveCommentsReelId] = useState<string | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [firestoreCommentsMap, setFirestoreCommentsMap] = useState<Record<string, ReelComment[]>>(
    {},
  );
  const [shareReel, setShareReel] = useState<Reel | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [pendingJumpReelId, setPendingJumpReelId] = useState<string | null>(null);
  const [inboxEvents, setInboxEvents] = useState<InboxEvent[]>(INITIAL_INBOX_EVENTS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Ensure Developer Mode starts locked on page load
  useEffect(() => {
    lockDevSession();
  }, []);

  // Load public reels on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const publicReels = await fetchPublicReels(40);
        if (active) {
          setFirestoreReels(publicReels);
        }
      } catch {
        // Starter reels remain available if offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setMyFirestoreReels([]);
        setAuthReady(true);
        return;
      }

      void (async () => {
        try {
          const [profile, interactions, ownReels] = await Promise.all([
            ensureUserProfiles(fbUser),
            fetchUserInteractions(fbUser.uid),
            fetchMyReels(fbUser.uid),
          ]);
          setCurrentUser(profile);
          setMyFirestoreReels(ownReels);
          setLikedIds((prev) => new Set([...prev, ...interactions.likedIds]));
          setBookmarkedIds((prev) => new Set([...prev, ...interactions.bookmarkedIds]));
          setFollowingIds((prev) => new Set([...prev, ...interactions.followingIds]));
        } catch {
          showToast('Signed in, but could not load full cloud profile.');
        } finally {
          setAuthReady(true);
        }
      })();
    });
    return unsub;
  }, [showToast]);

  // Stop procedural audio when switching away from Feed tab or entering Developer Mode
  useEffect(() => {
    if (appMode !== 'user' || userTab !== 'feed') {
      soundEngine.stop();
    }
  }, [appMode, userTab]);

  const enterDeveloperModeDirectly = useCallback((targetTab?: DeveloperTab) => {
    setAppMode('developer');
    try {
      localStorage.setItem(APP_MODE_KEY, 'developer');
    } catch {
      // ignore storage failures
    }
    if (targetTab) {
      setDevTab(targetTab);
    }
  }, []);

  const switchMode = useCallback(
    (nextMode: AppMode, targetTab?: AppTab) => {
      if (nextMode === 'developer') {
        const desiredTab: DeveloperTab =
          targetTab === 'dev-console' || targetTab === 'studio'
            ? targetTab
            : devTab;
        if (!isDevSessionUnlocked()) {
          setPendingDevTab(desiredTab);
          setPasscodeModalMode(hasStoredDevPasscode() ? 'unlock' : 'setup');
          return;
        }
        enterDeveloperModeDirectly(desiredTab);
        return;
      }

      lockDevSession();
      if (nextMode === 'creator') {
        setAppMode('creator');
        try {
          localStorage.setItem(APP_MODE_KEY, 'creator');
        } catch {
          // ignore storage failures
        }
        return;
      }

      setAppMode('user');
      try {
        localStorage.setItem(APP_MODE_KEY, 'user');
      } catch {
        // ignore storage failures
      }
      if (targetTab && ['feed', 'discover', 'inbox', 'profile'].includes(targetTab)) {
        setUserTab(targetTab as UserTab);
      }
    },
    [devTab, enterDeveloperModeDirectly],
  );

  const handleLockDeveloperMode = useCallback(() => {
    lockDevSession();
    setAppMode('user');
    setUserTab('feed');
    try {
      localStorage.setItem(APP_MODE_KEY, 'user');
    } catch {
      // ignore storage failures
    }
    showToast('Developer Mode locked.');
  }, [showToast]);

  // Merge all reels cleanly: Local session uploads + Firestore public reels + Starter reels
  const allReels = useMemo(() => {
    const byId = new Map<string, Reel>();
    localPublishedReels.forEach((r) => byId.set(r.id, r));
    firestoreReels.forEach((r) => {
      if (!byId.has(r.id)) byId.set(r.id, r);
    });
    STARTER_REELS.forEach((r) => {
      if (!byId.has(r.id)) byId.set(r.id, r);
    });
    return Array.from(byId.values());
  }, [localPublishedReels, firestoreReels]);

  const feedReels = useMemo(() => {
    if (feedFilter === 'following') {
      return allReels.filter((r) => followingIds.has(r.authorId));
    }
    return allReels;
  }, [allReels, feedFilter, followingIds]);

  const activeReel = feedReels[activeReelIndex] || feedReels[0] || null;

  // Persist guest interaction state locally
  useEffect(() => {
    saveLocalStore({
      likedIds: Array.from(likedIds),
      bookmarkedIds: Array.from(bookmarkedIds),
      followingIds: Array.from(followingIds),
      starterComments: localCommentsMap,
    });
  }, [likedIds, bookmarkedIds, followingIds, localCommentsMap]);

  // Load comments when a reel's comment panel/sheet is opened or active reel changes on desktop
  const loadCommentsForReel = useCallback(
    async (reel: Reel) => {
      if (reel.isStarter) return;
      setCommentsLoading(true);
      try {
        const list = await fetchReelComments(reel.id);
        setFirestoreCommentsMap((prev) => ({ ...prev, [reel.id]: list }));
      } catch {
        // fallback cleanly
      } finally {
        setCommentsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (activeCommentsReelId) {
      const target = allReels.find((r) => r.id === activeCommentsReelId);
      if (target && !target.isStarter) {
        void loadCommentsForReel(target);
      }
    }
  }, [activeCommentsReelId, allReels, loadCommentsForReel]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google.');
    } catch {
      showToast('Sign-in was cancelled or blocked by popup settings.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out.');
  };

  const scrollToReelIndex = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(feedReels.length - 1, index));
      setActiveReelIndex(clamped);
      const container = feedContainerRef.current;
      if (container) {
        container.scrollTo({
          top: clamped * container.clientHeight,
          behavior: 'smooth',
        });
      }
    },
    [feedReels.length],
  );

  const jumpToReelById = useCallback(
    (reelId: string) => {
      setFeedFilter('for-you');
      switchMode('user', 'feed');
      setPendingJumpReelId(reelId);
    },
    [switchMode],
  );

  // Deterministically scroll feed once the newly published/selected reel is committed and feed mounts
  useEffect(() => {
    if (!pendingJumpReelId || appMode !== 'user' || userTab !== 'feed') return;
    const idx = feedReels.findIndex((r) => r.id === pendingJumpReelId);
    if (idx < 0) return;

    setActiveReelIndex(idx);
    const rafId = window.requestAnimationFrame(() => {
      const container = feedContainerRef.current;
      if (container) {
        container.scrollTo({
          top: idx * container.clientHeight,
          behavior: idx === 0 ? 'auto' : 'smooth',
        });
      }
      setPendingJumpReelId(null);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [pendingJumpReelId, appMode, userTab, feedReels]);

  // Keyboard navigation on desktop
  useEffect(() => {
    if (activeTab !== 'feed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToReelIndex(activeReelIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToReelIndex(activeReelIndex - 1);
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, activeReelIndex, scrollToReelIndex]);

  const updateReelCounter = (
    reelId: string,
    field: 'likesCount' | 'bookmarksCount' | 'commentsCount' | 'sharesCount',
    delta: number,
  ) => {
    const patch = (r: Reel) =>
      r.id === reelId ? { ...r, [field]: Math.max(0, r[field] + delta) } : r;
    setFirestoreReels((prev) => prev.map(patch));
    setLocalPublishedReels((prev) => prev.map(patch));
    setMyFirestoreReels((prev) => prev.map(patch));
    const starter = STARTER_REELS.find((r) => r.id === reelId);
    if (starter) {
      starter[field] = Math.max(0, starter[field] + delta);
    }
  };

  const handleToggleLike = async (reel: Reel, forceLike = false) => {
    const currentlyLiked = likedIds.has(reel.id);
    if (forceLike && currentlyLiked) return;

    const nextLiked = !currentlyLiked;
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (nextLiked) next.add(reel.id);
      else next.delete(reel.id);
      return next;
    });
    updateReelCounter(reel.id, 'likesCount', nextLiked ? 1 : -1);

    if (!reel.isStarter && currentUser && !reel.id.startsWith('local_')) {
      try {
        await toggleReelLikeInFirestore(reel.id, currentUser.uid, currentlyLiked);
      } catch {
        // Revert optimistic toggle if permission fails
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (currentlyLiked) next.add(reel.id);
          else next.delete(reel.id);
          return next;
        });
        updateReelCounter(reel.id, 'likesCount', currentlyLiked ? 1 : -1);
      }
    }
  };

  const handleToggleBookmark = async (reel: Reel) => {
    const currentlyBookmarked = bookmarkedIds.has(reel.id);
    const nextBookmarked = !currentlyBookmarked;
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (nextBookmarked) next.add(reel.id);
      else next.delete(reel.id);
      return next;
    });
    updateReelCounter(reel.id, 'bookmarksCount', nextBookmarked ? 1 : -1);

    if (!reel.isStarter && currentUser && !reel.id.startsWith('local_')) {
      try {
        await toggleReelBookmarkInFirestore(reel.id, currentUser.uid, currentlyBookmarked);
      } catch {
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          if (currentlyBookmarked) next.add(reel.id);
          else next.delete(reel.id);
          return next;
        });
        updateReelCounter(reel.id, 'bookmarksCount', currentlyBookmarked ? 1 : -1);
      }
    }
  };

  const handleToggleFollow = async (reel: Reel) => {
    const currentlyFollowing = followingIds.has(reel.authorId);
    const nextFollowing = !currentlyFollowing;
    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (nextFollowing) next.add(reel.authorId);
      else next.delete(reel.authorId);
      return next;
    });

    showToast(nextFollowing ? `Following @${reel.authorHandle}` : `Unfollowed @${reel.authorHandle}`);

    if (!reel.isStarter && currentUser && !reel.authorId.startsWith('creator_')) {
      try {
        await toggleFollowInFirestore(
          currentUser.uid,
          {
            uid: reel.authorId,
            handle: reel.authorHandle,
            displayName: reel.authorName,
          },
          currentlyFollowing,
        );
      } catch {
        // revert silently
      }
    }
  };

  const handleSubmitComment = async (reel: Reel, text: string) => {
    if (reel.isStarter || !currentUser || reel.id.startsWith('local_')) {
      const localComment: ReelComment = {
        id: `lc_${Date.now()}`,
        reelId: reel.id,
        authorId: currentUser?.uid || 'guest',
        authorHandle: currentUser?.handle || 'guest_viewer',
        authorName: currentUser?.displayName || 'Guest Viewer',
        authorAvatar: currentUser?.avatarUrl || '',
        text,
        createdAtLabel: 'Just now',
      };
      setLocalCommentsMap((prev) => ({
        ...prev,
        [reel.id]: [localComment, ...(prev[reel.id] || [])],
      }));
      updateReelCounter(reel.id, 'commentsCount', 1);
      return;
    }

    const created = await addReelCommentInFirestore(reel.id, currentUser, text);
    setFirestoreCommentsMap((prev) => ({
      ...prev,
      [reel.id]: [created, ...(prev[reel.id] || [])],
    }));
    updateReelCounter(reel.id, 'commentsCount', 1);
  };

  const handlePublishBatch = async (items: BulkQueueItem[]) => {
    if (currentUser) {
      const published = await publishReelsBatchToFirestore(items, currentUser);
      setFirestoreReels((prev) => [...published, ...prev]);
      setMyFirestoreReels((prev) => [...published, ...prev]);
      setLocalPublishedReels((prev) => [
        ...published.filter((p) => p.localVideoUrl),
        ...prev,
      ]);
      setInboxEvents((prev) => [
        {
          id: `ev_${Date.now()}`,
          type: 'publish',
          actorHandle: currentUser.handle,
          message: `batch-published ${published.length} ${published.length === 1 ? 'reel' : 'reels'} to cloud feed.`,
          reelId: published[0]?.id,
          timeLabel: 'Now',
        },
        ...prev,
      ]);
      showToast(`Published ${published.length} reels to cloud feed.`);
      if (published[0]) {
        jumpToReelById(published[0].id);
      }
      return;
    }

    // Guest local session batch publish
    const localReels: Reel[] = items.map((item, i) => ({
      id: `local_${Date.now()}_${i}`,
      authorId: 'local_guest',
      authorHandle: 'studio.guest',
      authorName: 'Studio Guest',
      authorAvatar: '',
      caption: item.caption || `Clip ${i + 1}`,
      hashtags: item.hashtagsText
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#+/, '').toLowerCase())
        .filter(Boolean)
        .slice(0, 8),
      soundTitle: item.soundTitle,
      soundArtist: item.soundArtist,
      durationSec: item.durationSec,
      visualPreset: item.visualPreset,
      coverImage: item.coverImage,
      visibility: item.visibility,
      likesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      sharesCount: 0,
      category: 'Uploaded',
      localVideoUrl: item.localVideoUrl,
    }));

    setLocalPublishedReels((prev) => [...localReels, ...prev]);
    setInboxEvents((prev) => [
      {
        id: `ev_${Date.now()}`,
        type: 'publish',
        actorHandle: 'studio.guest',
        message: `added ${localReels.length} ${localReels.length === 1 ? 'reel' : 'reels'} to your session feed.`,
        reelId: localReels[0]?.id,
        timeLabel: 'Now',
      },
      ...prev,
    ]);
    showToast(`Added ${localReels.length} reels to feed.`);
    if (localReels[0]) {
      jumpToReelById(localReels[0].id);
    }
  };

  const handleDeleteReel = async (reelId: string) => {
    if (!reelId.startsWith('local_')) {
      await deleteReelFromFirestore(reelId);
    }
    setFirestoreReels((prev) => prev.filter((r) => r.id !== reelId));
    setMyFirestoreReels((prev) => prev.filter((r) => r.id !== reelId));
    setLocalPublishedReels((prev) => prev.filter((r) => r.id !== reelId));
    showToast('Reel deleted.');
  };

  const handleClearLocalInteractions = () => {
    setLikedIds(new Set());
    setBookmarkedIds(new Set());
    setFollowingIds(new Set());
    setLocalCommentsMap({});
    try {
      localStorage.removeItem(LOCAL_INTERACTIONS_KEY);
    } catch {
      // ignore storage failures
    }
    showToast('Local interaction cache cleared.');
  };

  const getCommentsForReel = (reel: Reel): ReelComment[] => {
    if (reel.isStarter) {
      return [
        ...(localCommentsMap[reel.id] || []),
        ...(STARTER_COMMENTS[reel.id] || []),
      ];
    }
    return firestoreCommentsMap[reel.id] || localCommentsMap[reel.id] || [];
  };

  const myReelsList = useMemo(() => {
    const combined = [...localPublishedReels, ...myFirestoreReels];
    const seen = new Set<string>();
    return combined.filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
  }, [localPublishedReels, myFirestoreReels]);

  const likedReelsList = useMemo(
    () => allReels.filter((r) => likedIds.has(r.id)),
    [allReels, likedIds],
  );
  const bookmarkedReelsList = useMemo(
    () => allReels.filter((r) => bookmarkedIds.has(r.id)),
    [allReels, bookmarkedIds],
  );

  const commentsSheetReel = activeCommentsReelId
    ? allReels.find((r) => r.id === activeCommentsReelId) || null
    : null;

  return (
    <div className="h-[100dvh] w-full bg-[#09090b] text-[#fafafa] flex flex-col lg:flex-row overflow-hidden">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 flex-col justify-between border-r border-white/10 bg-[#0c0c10] p-5 shrink-0">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => switchMode('user', 'feed')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none"
          >
            <div className="w-8 h-8 rounded-xl bg-[#fe2c55] flex items-center justify-center shadow-lg shadow-[#fe2c55]/25">
              <div className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[9px] border-l-white translate-x-0.5" />
            </div>
            <span className="text-xl font-display font-extrabold tracking-tight text-white whitespace-nowrap">
              ReelPulse
            </span>
          </button>

          {/* Mode Switcher: User Mode | Creator Mode | Developer Mode */}
          <div
            role="group"
            aria-label="Workspace mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#09090b] border border-white/10"
          >
            <button
              type="button"
              onClick={() => switchMode('user')}
              className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                appMode === 'user'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              User
            </button>
            <button
              type="button"
              onClick={() => switchMode('creator')}
              className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                appMode === 'creator'
                  ? 'bg-[#fe2c55] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Creator
            </button>
            <button
              type="button"
              onClick={() => switchMode('developer', 'dev-console')}
              className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                appMode === 'developer'
                  ? 'bg-[#fe2c55] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {appMode !== 'developer' && <Lock className="w-3 h-3" />}
              <span>Dev</span>
            </button>
          </div>

          <nav
            className="space-y-1.5"
            aria-label={
              appMode === 'user'
                ? 'User navigation'
                : appMode === 'creator'
                ? 'Creator navigation'
                : 'Developer navigation'
            }
          >
            {appMode === 'user' ? (
              [
                { id: 'feed' as UserTab, label: 'For You', icon: Home },
                { id: 'discover' as UserTab, label: 'Discover', icon: Compass },
                { id: 'inbox' as UserTab, label: 'Inbox', icon: Inbox },
                { id: 'profile' as UserTab, label: 'Profile', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = userTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setUserTab(item.id)}
                    className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#fe2c55]' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })
            ) : appMode === 'creator' ? (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('creator')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white/10 text-white flex items-center gap-3 text-sm font-semibold whitespace-nowrap"
                >
                  <Film className="w-5 h-5 text-[#fe2c55]" />
                  <span>Creator Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('user', 'feed')}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <Home className="w-5 h-5" />
                  <span>Back to Feed</span>
                </button>
              </>
            ) : (
              [
                { id: 'dev-console' as DeveloperTab, label: 'Dev Console', icon: Code2 },
                { id: 'studio' as DeveloperTab, label: 'Bulk Studio', icon: Layers },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = devTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDevTab(item.id)}
                    className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#fe2c55]' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })
            )}

            {appMode !== 'developer' && (
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-white flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap mt-2 shadow-lg shadow-[#fe2c55]/20"
              >
                <Upload className="w-5 h-5" />
                <span>Upload Video</span>
              </button>
            )}
            {appMode === 'developer' && (
              <button
                type="button"
                onClick={handleLockDeveloperMode}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap mt-2"
              >
                <Lock className="w-4 h-4" />
                <span>Lock Developer Mode</span>
              </button>
            )}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10">
          <PWAInstallButton />
          {authReady && (
            currentUser ? (
              <button
                type="button"
                onClick={() => switchMode('user', 'profile')}
                className="w-full min-h-[48px] p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-3 text-left transition-colors"
              >
                <CreatorAvatar
                  src={currentUser.avatarUrl}
                  name={currentUser.displayName}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentUser.displayName}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    @{currentUser.handle}
                  </p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="w-full min-h-[44px] rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-xs font-semibold text-white transition-colors"
              >
                Sign in with Google
              </button>
            )
          )}
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 min-w-0 h-full relative flex flex-col overflow-hidden">
        {/* Mobile Top Mode & Upload Strip (shown on non-feed views so Creator Mode & Upload stay visible everywhere) */}
        {activeTab !== 'feed' && (
          <div className="pt-safe lg:hidden flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#0c0c10] shrink-0">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#09090b] border border-white/10">
              <button
                type="button"
                onClick={() => switchMode('user')}
                className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  appMode === 'user' ? 'bg-white text-black' : 'text-zinc-400'
                }`}
              >
                User
              </button>
              <button
                type="button"
                onClick={() => switchMode('creator')}
                className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  appMode === 'creator' ? 'bg-[#fe2c55] text-white' : 'text-zinc-400'
                }`}
              >
                Creator Mode
              </button>
              <button
                type="button"
                onClick={() => switchMode('developer', 'dev-console')}
                className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap flex items-center gap-1 ${
                  appMode === 'developer' ? 'bg-[#fe2c55] text-white' : 'text-zinc-400'
                }`}
              >
                {appMode !== 'developer' && <Lock className="w-3 h-3" />}
                <span>Dev</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="min-h-[34px] px-3 rounded-lg bg-[#fe2c55] text-[11px] font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 relative overflow-hidden">
        {activeTab === 'feed' && (
          <div className="h-full w-full flex items-center justify-center lg:gap-6 lg:px-6 lg:py-5">
            {/* Vertical Video Viewport */}
            <div className="relative h-full w-full lg:h-[min(860px,calc(100dvh-2.5rem))] lg:w-auto lg:aspect-[9/16] lg:rounded-3xl lg:border lg:border-white/10 overflow-hidden bg-black shadow-2xl">
              {/* Top Floating Feed Switcher (Creator Mode | For You / Following | Dev) */}
              <div className="pt-safe absolute top-3 inset-x-0 z-30 flex items-center justify-between gap-2 px-3 pointer-events-none">
                <button
                  type="button"
                  onClick={() => switchMode('creator')}
                  aria-label="Open Creator Mode"
                  className="lg:hidden pointer-events-auto min-h-[36px] px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Film className="w-3.5 h-3.5 text-[#fe2c55]" />
                  <span>Creator</span>
                </button>
                <div className="pointer-events-auto mx-auto flex items-center gap-4 px-4 py-1.5 rounded-full bg-black/35 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedFilter('following');
                      setActiveReelIndex(0);
                    }}
                    className={`text-sm font-display font-semibold transition-colors whitespace-nowrap ${
                      feedFilter === 'following'
                        ? 'text-white underline underline-offset-4 decoration-2 decoration-[#fe2c55]'
                        : 'text-zinc-300/80 hover:text-white'
                    }`}
                  >
                    Following
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedFilter('for-you');
                      setActiveReelIndex(0);
                    }}
                    className={`text-sm font-display font-semibold transition-colors whitespace-nowrap ${
                      feedFilter === 'for-you'
                        ? 'text-white underline underline-offset-4 decoration-2 decoration-[#fe2c55]'
                        : 'text-zinc-300/80 hover:text-white'
                    }`}
                  >
                    For You
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => switchMode('developer', 'dev-console')}
                  aria-label="Unlock Developer Mode"
                  className="lg:hidden pointer-events-auto min-h-[36px] px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-100 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3 h-3 text-[#fe2c55]" />
                  <span>Dev</span>
                </button>
              </div>

              {feedReels.length === 0 ? (
                <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                  <p className="text-base font-display font-semibold text-white">
                    You are not following any creators yet
                  </p>
                  <p className="text-sm text-zinc-400 max-w-xs">
                    Tap the + badge on any creator in For You to build your Following stream.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFeedFilter('for-you')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#fe2c55] text-sm font-semibold text-white"
                  >
                    Back to For You
                  </button>
                </div>
              ) : (
                <div
                  ref={feedContainerRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const h = el.clientHeight || 1;
                    const idx = Math.round(el.scrollTop / h);
                    if (idx !== activeReelIndex && idx >= 0 && idx < feedReels.length) {
                      setActiveReelIndex(idx);
                    }
                  }}
                  className="snap-feed h-full w-full overflow-y-scroll pb-16 lg:pb-0"
                >
                  {feedReels.map((reel, idx) => (
                    <div key={reel.id} className="snap-item h-full w-full shrink-0">
                      <ReelVideoPlayer
                        reel={reel}
                        isActive={activeTab === 'feed' && idx === activeReelIndex}
                        isMuted={isMuted}
                        isLiked={likedIds.has(reel.id)}
                        isBookmarked={bookmarkedIds.has(reel.id)}
                        isFollowing={followingIds.has(reel.authorId)}
                        isOwnReel={currentUser?.uid === reel.authorId}
                        onLike={() => void handleToggleLike(reel, false)}
                        onDoubleTapLike={() => void handleToggleLike(reel, true)}
                        onComment={() => setActiveCommentsReelId(reel.id)}
                        onBookmark={() => void handleToggleBookmark(reel)}
                        onShare={() => setShareReel(reel)}
                        onFollow={() => void handleToggleFollow(reel)}
                        onToggleMute={() => setIsMuted((m) => !m)}
                        onAuthorClick={() => {
                          setDiscoverTag(reel.authorHandle);
                          setUserTab('discover');
                        }}
                        onHashtagClick={(tag) => {
                          setDiscoverTag(tag);
                          setUserTab('discover');
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop Next / Previous Controls */}
            {feedReels.length > 1 && (
              <div className="hidden lg:flex flex-col gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={activeReelIndex === 0}
                  onClick={() => scrollToReelIndex(activeReelIndex - 1)}
                  aria-label="Previous reel"
                  className="min-h-[44px] min-w-[44px] rounded-full bg-[#141418] hover:bg-white/10 disabled:opacity-30 border border-white/10 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={activeReelIndex >= feedReels.length - 1}
                  onClick={() => scrollToReelIndex(activeReelIndex + 1)}
                  aria-label="Next reel"
                  className="min-h-[44px] min-w-[44px] rounded-full bg-[#141418] hover:bg-white/10 disabled:opacity-30 border border-white/10 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Desktop Live Comments Dock */}
            {activeReel && (
              <div className="hidden xl:block w-96 h-[min(860px,calc(100dvh-2.5rem))] shrink-0">
                <CommentsSheet
                  reel={activeReel}
                  comments={getCommentsForReel(activeReel)}
                  loading={commentsLoading}
                  currentUser={currentUser}
                  inlinePanel
                  onClose={() => setActiveCommentsReelId(null)}
                  onSubmitComment={(text) => handleSubmitComment(activeReel, text)}
                  onSignInRequest={() => void handleSignIn()}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'discover' && (
          <DiscoverView
            key={discoverTag}
            reels={allReels}
            initialSearch={discoverTag}
            onSelectReel={jumpToReelById}
          />
        )}

        {activeTab === 'studio' && (
          <BulkStudioView
            currentUser={currentUser}
            onPublishBatch={handlePublishBatch}
            onSignInRequest={() => void handleSignIn()}
            onSwitchToUserMode={() => switchMode('user', 'feed')}
            onLockDeveloperMode={appMode === 'developer' ? handleLockDeveloperMode : undefined}
          />
        )}

        {activeTab === 'dev-console' && (
          <DeveloperConsoleView
            currentUser={currentUser}
            authReady={authReady}
            reels={allReels}
            likedCount={likedIds.size}
            bookmarkedCount={bookmarkedIds.size}
            followingCount={followingIds.size}
            localCommentsCount={Object.values(localCommentsMap).reduce(
              (sum, list) => sum + list.length,
              0,
            )}
            onOpenInUserFeed={jumpToReelById}
            onDeleteReel={handleDeleteReel}
            onClearLocalInteractions={handleClearLocalInteractions}
            onSwitchToUserMode={() => switchMode('user', 'feed')}
            onLockDeveloperMode={handleLockDeveloperMode}
            onChangePasscode={() => setPasscodeModalMode('change')}
          />
        )}

        {activeTab === 'inbox' && (
          <InboxView events={inboxEvents} onOpenReel={jumpToReelById} />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            myReels={myReelsList}
            likedReels={likedReelsList}
            bookmarkedReels={bookmarkedReelsList}
            followingCount={followingIds.size}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onUpdateProfile={async (updates) => {
              if (!currentUser) return;
              await updateUserProfileDetails(currentUser.uid, updates);
              setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev));
              showToast('Profile updated.');
            }}
            onSelectReel={jumpToReelById}
            onDeleteReel={handleDeleteReel}
            onCreateReel={() => setIsCreateModalOpen(true)}
            onOpenCreatorMode={() => switchMode('creator')}
            onOpenDeveloperMode={() => switchMode('developer', 'dev-console')}
          />
        )}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (Fixed, Thumb Zone, <= 64px height) */}
      <nav
        aria-label={
          appMode === 'user'
            ? 'Mobile user navigation'
            : appMode === 'creator'
            ? 'Mobile creator navigation'
            : 'Mobile developer navigation'
        }
        className={`pb-safe lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 bg-[#09090b]/92 backdrop-blur-md border-t border-white/10 grid items-center px-1 ${
          appMode === 'user' ? 'grid-cols-5' : 'grid-cols-3'
        }`}
      >
        {appMode === 'user' ? (
          <>
            <button
              type="button"
              onClick={() => setUserTab('feed')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                userTab === 'feed' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Home className={`w-5 h-5 ${userTab === 'feed' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Home</span>
            </button>

            <button
              type="button"
              onClick={() => setUserTab('discover')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                userTab === 'discover' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Compass className={`w-5 h-5 ${userTab === 'discover' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Discover</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              aria-label="Upload or create video"
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white"
            >
              <div className="w-10 h-6 rounded-lg bg-[#fe2c55] hover:bg-[#e6234a] flex items-center justify-center text-white shadow-md shadow-[#fe2c55]/30">
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span className="text-[10px] font-semibold tracking-tight">Upload</span>
            </button>

            <button
              type="button"
              onClick={() => setUserTab('inbox')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                userTab === 'inbox' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Inbox className={`w-5 h-5 ${userTab === 'inbox' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Inbox</span>
            </button>

            <button
              type="button"
              onClick={() => setUserTab('profile')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                userTab === 'profile' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <User className={`w-5 h-5 ${userTab === 'profile' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Profile</span>
            </button>
          </>
        ) : appMode === 'creator' ? (
          <>
            <button
              type="button"
              onClick={() => switchMode('creator')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white"
            >
              <Film className="w-5 h-5 text-[#fe2c55]" />
              <span className="text-[10px] font-medium tracking-tight">Creator</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white"
            >
              <div className="w-10 h-6 rounded-lg bg-[#fe2c55] flex items-center justify-center text-white">
                <Upload className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold tracking-tight">Upload</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('user', 'feed')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-zinc-300"
            >
              <Home className="w-5 h-5 text-white" />
              <span className="text-[10px] font-medium tracking-tight">Feed</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setDevTab('dev-console')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                devTab === 'dev-console' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Code2 className={`w-5 h-5 ${devTab === 'dev-console' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Dev Console</span>
            </button>

            <button
              type="button"
              onClick={() => setDevTab('studio')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                devTab === 'studio' ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Layers className={`w-5 h-5 ${devTab === 'studio' ? 'text-[#fe2c55]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">Bulk Studio</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('user', 'feed')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-zinc-300"
            >
              <Home className="w-5 h-5 text-white" />
              <span className="text-[10px] font-medium tracking-tight">User Mode</span>
            </button>
          </>
        )}
      </nav>

      {/* Mobile / Overlay Comments Drawer */}
      {commentsSheetReel && (
        <CommentsSheet
          reel={commentsSheetReel}
          comments={getCommentsForReel(commentsSheetReel)}
          loading={commentsLoading}
          currentUser={currentUser}
          onClose={() => setActiveCommentsReelId(null)}
          onSubmitComment={(text) => handleSubmitComment(commentsSheetReel, text)}
          onSignInRequest={() => void handleSignIn()}
        />
      )}

      {/* Share Sheet */}
      <ShareSheet
        reel={shareReel}
        onClose={() => setShareReel(null)}
        onShareRecorded={(reelId) => updateReelCounter(reelId, 'sharesCount', 1)}
      />

      {/* User Mode Create / Add Video Modal */}
      <CreateReelModal
        isOpen={isCreateModalOpen}
        currentUser={currentUser}
        onClose={() => setIsCreateModalOpen(false)}
        onPublishBatch={handlePublishBatch}
        onSignInRequest={() => void handleSignIn()}
        onOpenCreatorMode={() => switchMode('creator')}
      />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-full bg-amber-500 px-4 py-1.5 text-xs font-semibold text-black shadow-lg">
          Offline Mode — Cached playback active
        </div>
      )}

      {/* Developer Mode Passcode Dialog */}
      <DeveloperPasscodeModal
        mode={passcodeModalMode}
        onClose={() => setPasscodeModalMode(null)}
        onSuccess={(completedMode) => {
          setPasscodeModalMode(null);
          if (completedMode === 'change') {
            showToast('Developer passcode updated.');
            return;
          }
          enterDeveloperModeDirectly(pendingDevTab);
          showToast(
            completedMode === 'setup'
              ? 'Developer passcode set and unlocked.'
              : 'Developer Mode unlocked.',
          );
        }}
      />

      {/* Action Toast */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-full bg-zinc-900/95 border border-white/15 px-4 py-2 text-xs font-medium text-white shadow-xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ReelPulseApp />
    </ErrorBoundary>
  );
}
