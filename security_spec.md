# Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` stores only public creator metadata (`handle`, `displayName`, `bio`, `avatarUrl`). Email addresses live exclusively in `/userPrivate/{userId}`, readable and writable only by `request.auth.uid == userId`.
2. **Identity Integrity**: Every `create` on `/reels/{reelId}`, `/reels/{reelId}/comments/{commentId}`, `/reels/{reelId}/likes/{userId}`, `/reels/{reelId}/bookmarks/{userId}`, and `/users/{userId}/following/{targetUserId}` must bind `authorId` / `userId` / `followerId` to `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `authorId` and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Atomic Engagement Counters**: Liking, unliking, bookmarking, unbookmarking, and commenting must update the parent reel's count atomically in the same batch, verified via `existsAfter` / `getAfter`.
5. **Strict Schema & Bounds**: All strings enforce `.size()` bounds; hashtags are capped at `<= 8`; document IDs match `^[a-zA-Z0-9_\-]+$`; shadow/extra keys are rejected by `hasOnly(...)`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ "uid": "u1", "handle": "alice", "displayName": "Alice", "isAdmin": true }` -> `PERMISSION_DENIED`
2. **PII Read Leak**: Authenticated user `u2` calls `get(/userPrivate/u1)` -> `PERMISSION_DENIED`
3. **Author Spoofing on Reel Create**: Authenticated user `u2` submits `/reels/r1` with `authorId: "u1"` -> `PERMISSION_DENIED`
4. **Backdated Timestamp on Reel Create**: Submitting `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`
5. **Unverified Email Write**: Account with `email_verified: false` attempts to publish a reel -> `PERMISSION_DENIED`
6. **Oversized ID Poisoning**: Document ID of 200 characters or invalid symbols (`../evil`) -> `PERMISSION_DENIED`
7. **Orphaned Like Counter Pump**: User `u2` updates `/reels/r1` `likesCount: +1` without creating `/reels/r1/likes/u2` in the same batch -> `PERMISSION_DENIED`
8. **Double-Like / Desynced Delta**: User `u2` updates `/reels/r1` `likesCount: +50` in a single batch -> `PERMISSION_DENIED`
9. **Immutable Field Tamper**: Owner updates `/reels/r1` attempting to mutate `authorId` or `createdAt` -> `PERMISSION_DENIED`
10. **Non-Owner Caption Edit**: User `u2` attempts to update `caption` on `u1`'s reel -> `PERMISSION_DENIED`
11. **Private Reel Scrape via List**: User `u2` queries `/reels` where `visibility == 'private'` belonging to `u1` -> `PERMISSION_DENIED`
12. **Comment on Non-Existent Reel**: User `u2` creates `/reels/ghost_reel/comments/c1` -> `PERMISSION_DENIED`
