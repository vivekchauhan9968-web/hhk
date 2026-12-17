import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BulkQueueItem,
  Reel,
  ReelComment,
  sanitizeHandle,
  sanitizeHashtags,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/reel';
import { db, handleFirestoreError, OperationType } from './firebase';

export async function ensureUserProfiles(fbUser: FirebaseUser): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const privatePath = `userPrivate/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);
  const privateRef = doc(db, 'userPrivate', fbUser.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    return existingSnap.data() as UserProfile;
  }

  const rawHandle = fbUser.email?.split('@')[0] || fbUser.displayName || `user_${fbUser.uid.slice(0, 6)}`;
  const profile: UserProfile = {
    uid: fbUser.uid,
    handle: sanitizeHandle(rawHandle),
    displayName: (fbUser.displayName || 'Creator').trim().slice(0, VALIDATION_LIMITS.displayNameMax) || 'Creator',
    bio: 'Short-form creator on ReelPulse.',
    avatarUrl: (fbUser.photoURL || '').slice(0, VALIDATION_LIMITS.avatarUrlMax),
    followersCount: 0,
    followingCount: 0,
    likesCount: 0,
    visibility: 'public',
  };

  try {
    const batch = writeBatch(db);
    batch.set(userRef, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid: fbUser.uid,
      email: (fbUser.email || '').slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath},${privatePath}`);
  }

  return profile;
}

export async function updateUserProfileDetails(
  uid: string,
  updates: { handle: string; displayName: string; bio: string },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      handle: sanitizeHandle(updates.handle),
      displayName: updates.displayName.trim().slice(0, VALIDATION_LIMITS.displayNameMax) || 'Creator',
      bio: updates.bio.trim().slice(0, VALIDATION_LIMITS.bioMax),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicReels(maxCount = 40): Promise<Reel[]> {
  const path = 'reels';
  try {
    const q = query(
      collection(db, 'reels'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Reel);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyReels(uid: string, maxCount = 40): Promise<Reel[]> {
  const path = 'reels';
  try {
    const q = query(
      collection(db, 'reels'),
      where('authorId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Reel);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserInteractions(uid: string): Promise<{
  likedIds: Set<string>;
  bookmarkedIds: Set<string>;
  followingIds: Set<string>;
}> {
  try {
    const [likesSnap, bookmarksSnap, followingSnap] = await Promise.all([
      getDocs(query(collectionGroup(db, 'likes'), where('userId', '==', uid), limit(100))),
      getDocs(query(collectionGroup(db, 'bookmarks'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'users', uid, 'following'), where('followerId', '==', uid), limit(100))),
    ]);

    const likedIds = new Set<string>();
    likesSnap.forEach((d) => {
      const data = d.data() as { reelId?: string };
      if (data.reelId) likedIds.add(data.reelId);
    });

    const bookmarkedIds = new Set<string>();
    bookmarksSnap.forEach((d) => {
      const data = d.data() as { reelId?: string };
      if (data.reelId) bookmarkedIds.add(data.reelId);
    });

    const followingIds = new Set<string>();
    followingSnap.forEach((d) => {
      const data = d.data() as { targetUserId?: string };
      if (data.targetUserId) followingIds.add(data.targetUserId);
    });

    return { likedIds, bookmarkedIds, followingIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/interactions`);
  }
}

export async function fetchReelComments(reelId: string): Promise<ReelComment[]> {
  const path = `reels/${reelId}/comments`;
  try {
    const q = query(
      collection(db, 'reels', reelId, 'comments'),
      where('reelId', '==', reelId),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ReelComment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleReelLikeInFirestore(
  reelId: string,
  uid: string,
  currentlyLiked: boolean,
): Promise<void> {
  const path = `reels/${reelId}/likes/${uid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'reels', reelId, 'likes', uid);
    const reelRef = doc(db, 'reels', reelId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(reelRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId: uid,
        reelId,
        createdAt: serverTimestamp(),
      });
      batch.update(reelRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleReelBookmarkInFirestore(
  reelId: string,
  uid: string,
  currentlyBookmarked: boolean,
): Promise<void> {
  const path = `reels/${reelId}/bookmarks/${uid}`;
  try {
    const batch = writeBatch(db);
    const bookmarkRef = doc(db, 'reels', reelId, 'bookmarks', uid);
    const reelRef = doc(db, 'reels', reelId);
    if (currentlyBookmarked) {
      batch.delete(bookmarkRef);
      batch.update(reelRef, {
        bookmarksCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(bookmarkRef, {
        userId: uid,
        reelId,
        createdAt: serverTimestamp(),
      });
      batch.update(reelRef, {
        bookmarksCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addReelCommentInFirestore(
  reelId: string,
  profile: UserProfile,
  text: string,
): Promise<ReelComment> {
  const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reels/${reelId}/comments/${commentId}`;
  const cleanText = text.trim().slice(0, VALIDATION_LIMITS.commentMax);

  const commentPayload = {
    id: commentId,
    reelId,
    authorId: profile.uid,
    authorHandle: profile.handle,
    authorName: profile.displayName,
    authorAvatar: profile.avatarUrl,
    text: cleanText,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reels', reelId, 'comments', commentId), {
      ...commentPayload,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reels', reelId), {
      commentsCount: increment(1),
      lastCommentId: commentId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...commentPayload,
    createdAtLabel: 'Just now',
  };
}

export async function toggleFollowInFirestore(
  uid: string,
  target: { uid: string; handle: string; displayName: string },
  currentlyFollowing: boolean,
): Promise<void> {
  const path = `users/${uid}/following/${target.uid}`;
  try {
    const batch = writeBatch(db);
    const followRef = doc(db, 'users', uid, 'following', target.uid);
    const userRef = doc(db, 'users', uid);
    if (currentlyFollowing) {
      batch.delete(followRef);
      batch.update(userRef, {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followRef, {
        followerId: uid,
        targetUserId: target.uid,
        targetHandle: sanitizeHandle(target.handle),
        targetName: target.displayName.trim().slice(0, VALIDATION_LIMITS.displayNameMax) || 'Creator',
        createdAt: serverTimestamp(),
      });
      batch.update(userRef, {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishReelsBatchToFirestore(
  items: BulkQueueItem[],
  profile: UserProfile,
): Promise<Reel[]> {
  const published: Reel[] = [];
  const baseStamp = Date.now();
  const batch = writeBatch(db);

  items.forEach((item, index) => {
    const reelId = `reel_${baseStamp}_${index}_${Math.random().toString(36).slice(2, 6)}`;
    const hashtags = sanitizeHashtags(item.hashtagsText);
    const caption =
      item.caption.trim().slice(0, VALIDATION_LIMITS.captionMax) || `Reel clip ${index + 1}`;
    const durationSec = Math.max(
      VALIDATION_LIMITS.durationMin,
      Math.min(VALIDATION_LIMITS.durationMax, Math.round(item.durationSec || 15)),
    );

    const reelDoc: Reel = {
      id: reelId,
      authorId: profile.uid,
      authorHandle: sanitizeHandle(profile.handle),
      authorName:
        profile.displayName.trim().slice(0, VALIDATION_LIMITS.displayNameMax) || 'Creator',
      authorAvatar: (profile.avatarUrl || '').slice(0, VALIDATION_LIMITS.avatarUrlMax),
      caption,
      hashtags,
      soundTitle: item.soundTitle.trim().slice(0, VALIDATION_LIMITS.soundTitleMax) || 'Original Sound',
      soundArtist: item.soundArtist.trim().slice(0, VALIDATION_LIMITS.soundArtistMax) || 'Creator',
      durationSec,
      visualPreset: item.visualPreset,
      coverImage: item.coverImage.slice(0, 512),
      visibility: item.visibility,
      likesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      sharesCount: 0,
    };

    batch.set(doc(db, 'reels', reelId), {
      ...reelDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    published.push({
      ...reelDoc,
      category: 'Uploaded',
      localVideoUrl: item.localVideoUrl,
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reels/batch');
  }

  return published;
}

export async function deleteReelFromFirestore(reelId: string): Promise<void> {
  const path = `reels/${reelId}`;
  try {
    await deleteDoc(doc(db, 'reels', reelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
