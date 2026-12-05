import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { STARTER_COSMETICS } from '../shared/catalog';
import {
  DEFAULT_AVATAR,
  FriendChallenge,
  GameId,
  GameReview,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketGameId,
  UserPublicProfile,
} from '../shared/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function createDefaultProfile(uid: string, displayName: string): UserPublicProfile {
  return {
    uid,
    displayName: displayName.slice(0, 40) || 'Arena Player',
    isPublicProfile: true,
    avatar: { ...DEFAULT_AVATAR },
    unlockedCosmetics: [...STARTER_COSMETICS].slice(0, 40),
    xp: 0,
    level: 1,
    coins: 120,
    matchesPlayed: 0,
    wins: 0,
    likesReceived: 0,
    mostPlayedGame: 'none',
    gameCounts: { vault_heist: 0, color_surge: 0, glyph_chain: 0 },
    highScores: { vault_heist: 0, color_surge: 0, glyph_chain: 0 },
    completedTaskIds: [],
    taskProgress: {
      matchesPlayed: 0,
      wins: 0,
      likesGiven: 0,
      chatMessages: 0,
      vaultCores: 0,
      surgeScore: 0,
      glyphScore: 0,
      squadWins: 0,
      challengesSent: 0,
    },
  };
}

export async function loadOrCreateProfile(
  user: User
): Promise<{ profile: UserPublicProfile; notificationsEnabled: boolean }> {
  const pubPath = `users_public/${user.uid}`;
  const privPath = `users_private/${user.uid}`;
  let profile: UserPublicProfile;
  let notificationsEnabled = false;

  try {
    const pubRef = doc(db, 'users_public', user.uid);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      const d = pubSnap.data();
      profile = {
        uid: d.uid,
        displayName: d.displayName,
        isPublicProfile: Boolean(d.isPublicProfile),
        avatar: d.avatar || { ...DEFAULT_AVATAR },
        unlockedCosmetics: Array.isArray(d.unlockedCosmetics) ? d.unlockedCosmetics : [...STARTER_COSMETICS],
        xp: Number(d.xp) || 0,
        level: Number(d.level) || 1,
        coins: Number(d.coins) || 0,
        matchesPlayed: Number(d.matchesPlayed) || 0,
        wins: Number(d.wins) || 0,
        likesReceived: Number(d.likesReceived) || 0,
        mostPlayedGame: d.mostPlayedGame || 'none',
        gameCounts: d.gameCounts || { vault_heist: 0, color_surge: 0, glyph_chain: 0 },
        highScores: d.highScores || { vault_heist: 0, color_surge: 0, glyph_chain: 0 },
        completedTaskIds: Array.isArray(d.completedTaskIds) ? d.completedTaskIds : [],
        taskProgress: d.taskProgress || createDefaultProfile(user.uid, '').taskProgress,
      };
    } else {
      profile = createDefaultProfile(user.uid, user.displayName || 'Arena Player');
      await setDoc(pubRef, {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pubPath);
  }

  try {
    const privRef = doc(db, 'users_private', user.uid);
    const privSnap = await getDoc(privRef);
    if (privSnap.exists()) {
      notificationsEnabled = Boolean(privSnap.data().notificationsEnabled);
    } else {
      await setDoc(privRef, {
        uid: user.uid,
        email: (user.email || '').slice(0, 160),
        notificationsEnabled: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privPath);
  }

  return { profile, notificationsEnabled };
}

export async function savePublicProfile(profile: UserPublicProfile): Promise<void> {
  const path = `users_public/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users_public', profile.uid), {
      displayName: profile.displayName.trim().slice(0, 40) || 'Arena Player',
      avatar: {
        chassis: String(profile.avatar.chassis).slice(0, 32),
        visor: String(profile.avatar.visor).slice(0, 32),
        crest: String(profile.avatar.crest).slice(0, 32),
        palette: String(profile.avatar.palette).slice(0, 32),
        aura: String(profile.avatar.aura).slice(0, 32),
      },
      unlockedCosmetics: profile.unlockedCosmetics.slice(0, 40),
      xp: Math.max(0, Math.min(10000000, Math.round(profile.xp))),
      level: Math.max(1, Math.min(500, Math.round(profile.level))),
      coins: Math.max(0, Math.min(10000000, Math.round(profile.coins))),
      matchesPlayed: Math.max(0, Math.round(profile.matchesPlayed)),
      wins: Math.max(0, Math.min(Math.round(profile.matchesPlayed), Math.round(profile.wins))),
      mostPlayedGame: profile.mostPlayedGame,
      gameCounts: profile.gameCounts,
      highScores: profile.highScores,
      completedTaskIds: profile.completedTaskIds.slice(0, 50),
      taskProgress: profile.taskProgress,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveNotificationPreference(
  uid: string,
  email: string,
  enabled: boolean
): Promise<void> {
  const path = `users_private/${uid}`;
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      email: email.slice(0, 160),
      notificationsEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(): Promise<UserPublicProfile[]> {
  const path = 'users_public';
  try {
    const q = query(collection(db, 'users_public'), where('isPublicProfile', '==', true), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserPublicProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyGivenLikes(uid: string): Promise<string[]> {
  const path = 'likes';
  try {
    const q = query(collection(db, 'likes'), where('fromUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().toUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function giveLikeAtomic(fromUid: string, toUid: string): Promise<void> {
  if (!fromUid || !toUid || fromUid === toUid) return;
  const likeId = `${fromUid}_${toUid}`;
  const path = `likes/${likeId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'likes', likeId), {
      fromUid,
      toUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users_public', toUid), {
      likesReceived: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchChallenges(uid: string): Promise<FriendChallenge[]> {
  const path = 'challenges';
  try {
    const publicQ = query(collection(db, 'challenges'), where('isPublic', '==', true), limit(25));
    const mineQ = query(collection(db, 'challenges'), where('creatorUid', '==', uid), limit(20));
    const acceptedQ = query(collection(db, 'challenges'), where('acceptedByUid', '==', uid), limit(20));
    const [pubSnap, mineSnap, accSnap] = await Promise.all([
      getDocs(publicQ),
      getDocs(mineQ),
      getDocs(acceptedQ),
    ]);
    const map = new Map<string, FriendChallenge>();
    [pubSnap, mineSnap, accSnap].forEach((s) => {
      s.docs.forEach((d) => map.set(d.id, d.data() as FriendChallenge));
    });
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createChallengeDoc(
  profile: UserPublicProfile,
  gameId: GameId,
  targetScore: number,
  taunt: string,
  isPublic: boolean
): Promise<FriendChallenge> {
  const id = `chal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'CH';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];

  const docData: FriendChallenge = {
    id,
    code,
    creatorUid: profile.uid,
    creatorName: profile.displayName.slice(0, 40),
    creatorAvatar: profile.avatar,
    gameId,
    targetScore: Math.max(50, Math.min(100000, Math.round(targetScore))),
    taunt: taunt.trim().slice(0, 140) || 'Beat my score if your squad can handle it.',
    status: 'open',
    acceptedByUid: '',
    acceptedByName: '',
    winnerUid: '',
    isPublic,
  };

  try {
    await setDoc(doc(db, 'challenges', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `challenges/${id}`);
  }
}

export async function acceptChallengeDoc(
  challengeId: string,
  profile: UserPublicProfile
): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      status: 'accepted',
      acceptedByUid: profile.uid,
      acceptedByName: profile.displayName.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeChallengeDoc(
  challengeId: string,
  winnerUid: string
): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      status: 'completed',
      winnerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMySupportTickets(uid: string): Promise<SupportTicket[]> {
  const path = 'support_tickets';
  try {
    const q = query(collection(db, 'support_tickets'), where('uid', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSupportTicketDoc(
  profile: UserPublicProfile,
  input: {
    category: SupportTicketCategory;
    gameId: SupportTicketGameId;
    subject: string;
    description: string;
  }
): Promise<SupportTicket> {
  const id = `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanSubject = input.subject.trim().slice(0, 80);
  const cleanDesc = input.description.trim().slice(0, 600);
  const ticket: SupportTicket = {
    id,
    uid: profile.uid,
    reporterName: profile.displayName.trim().slice(0, 40) || 'Arena Player',
    category: input.category,
    gameId: input.gameId,
    subject: cleanSubject.length >= 3 ? cleanSubject : cleanSubject.padEnd(3, '.'),
    description: cleanDesc.length >= 10 ? cleanDesc : cleanDesc.padEnd(10, '.'),
    status: 'open',
  };

  try {
    await setDoc(doc(db, 'support_tickets', id), {
      ...ticket,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...ticket, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_tickets/${id}`);
  }
}

export async function deleteSupportTicketDoc(ticketId: string): Promise<void> {
  const path = `support_tickets/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'support_tickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMyGameReviews(uid: string): Promise<GameReview[]> {
  const path = 'game_reviews';
  try {
    const q = query(collection(db, 'game_reviews'), where('uid', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GameReview);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitGameReviewDoc(
  profile: UserPublicProfile,
  gameId: GameId,
  rating: number,
  comment: string
): Promise<GameReview> {
  const id = `${profile.uid}_${gameId}`;
  const review: GameReview = {
    id,
    uid: profile.uid,
    reviewerName: profile.displayName.trim().slice(0, 40) || 'Arena Player',
    gameId,
    rating: Math.max(1, Math.min(5, Math.round(rating))),
    comment: comment.trim().slice(0, 400),
  };

  try {
    await setDoc(doc(db, 'game_reviews', id), {
      ...review,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...review, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `game_reviews/${id}`);
  }
}
