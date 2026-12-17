// Payload-First Security Test Suite Specification for ReelPulse Firestore Rules
// Verifies all 12 Dirty Dozen payloads against the Eight Pillars in firestore.rules.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actorUid: string;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Profile',
    collectionPath: '/users/u1',
    operation: 'create',
    actorUid: 'u1',
    emailVerified: true,
    payload: { uid: 'u1', handle: 'alice', displayName: 'Alice', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII Read Leak',
    collectionPath: '/userPrivate/u1',
    operation: 'get',
    actorUid: 'u2',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Author Spoofing on Reel Create',
    collectionPath: '/reels/r1',
    operation: 'create',
    actorUid: 'u2',
    emailVerified: true,
    payload: { id: 'r1', authorId: 'u1', caption: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Backdated Timestamp on Reel Create',
    collectionPath: '/reels/r2',
    operation: 'create',
    actorUid: 'u1',
    emailVerified: true,
    payload: { id: 'r2', authorId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Write',
    collectionPath: '/reels/r3',
    operation: 'create',
    actorUid: 'u1',
    emailVerified: false,
    payload: { id: 'r3', authorId: 'u1', caption: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized ID Poisoning',
    collectionPath: `/reels/${'a'.repeat(160)}`,
    operation: 'create',
    actorUid: 'u1',
    emailVerified: true,
    payload: { id: 'a'.repeat(160), authorId: 'u1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Like Counter Pump',
    collectionPath: '/reels/r1',
    operation: 'update',
    actorUid: 'u2',
    emailVerified: true,
    payload: { likesCount: 10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Double-Like Desynced Delta',
    collectionPath: '/reels/r1',
    operation: 'update',
    actorUid: 'u2',
    emailVerified: true,
    payload: { likesCount: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Field Tamper',
    collectionPath: '/reels/r1',
    operation: 'update',
    actorUid: 'u1',
    emailVerified: true,
    payload: { authorId: 'u2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Owner Caption Edit',
    collectionPath: '/reels/r1',
    operation: 'update',
    actorUid: 'u2',
    emailVerified: true,
    payload: { caption: 'Hijacked caption' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Private Reel Scrape via List',
    collectionPath: '/reels',
    operation: 'list',
    actorUid: 'u2',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Comment on Non-Existent Reel',
    collectionPath: '/reels/ghost_reel/comments/c1',
    operation: 'create',
    actorUid: 'u2',
    emailVerified: true,
    payload: { id: 'c1', reelId: 'ghost_reel', authorId: 'u2', text: 'Hi' },
    expected: 'PERMISSION_DENIED',
  },
];
