import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import {
  DEFAULT_PRESETS,
  DEFAULT_ROOM_ID,
  DEFAULT_ROOM_SETTINGS,
  DEFAULT_ROOM_TITLE,
} from '../../shared/constants/lixi'
import type { LixiRoomPrivate, LixiRoomPublic } from '../../shared/types/lixi'
import { getServerSecrets } from './env'

let cachedDb: Firestore | null = null

export function getFirestoreAdmin(): Firestore {
  if (cachedDb) return cachedDb

  const secrets = getServerSecrets()
  const projectId = secrets.firebaseProjectId
  const clientEmail = secrets.firebaseClientEmail
  const privateKey = secrets.firebasePrivateKey

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Firebase Admin credentials are not fully configured')
  }

  const app = getApps().length > 0
    ? getApps()[0]!
    : initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      })

  cachedDb = getFirestore(app)
  return cachedDb
}

export async function ensureRoomExists(
  roomId: string = DEFAULT_ROOM_ID,
  db: Firestore = getFirestoreAdmin(),
): Promise<{ room: LixiRoomPublic; roomPrivate: LixiRoomPrivate }> {
  const roomRef = db.collection('lixi_rooms').doc(roomId)
  const privateRef = db.collection('lixi_rooms_private').doc(roomId)

  const [roomSnap, privateSnap] = await Promise.all([
    roomRef.get(),
    privateRef.get(),
  ])

  const now = Date.now()
  let room: LixiRoomPublic
  let roomPrivate: LixiRoomPrivate

  if (!roomSnap.exists) {
    room = {
      roomId,
      title: DEFAULT_ROOM_TITLE,
      activeTurnId: null,
      activeTurnPath: null,
      settings: { ...DEFAULT_ROOM_SETTINGS },
      leaderboard: [],
      updatedAt: now,
    }
    await roomRef.set(room)
  } else {
    room = roomSnap.data() as LixiRoomPublic
  }

  if (!privateSnap.exists) {
    roomPrivate = {
      roomId,
      presets: DEFAULT_PRESETS.map((p) => ({
        ...p,
        options: p.options.map((o) => ({ ...o })),
      })),
      ledger: [],
      updatedAt: now,
    }
    await privateRef.set(roomPrivate)
  } else {
    roomPrivate = privateSnap.data() as LixiRoomPrivate
  }

  return { room, roomPrivate }
}
