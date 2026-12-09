import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { doc, getFirestore, onSnapshot, type Firestore } from 'firebase/firestore'
import type { LixiRoomPublic, LixiTurnPublic } from '../../shared/types/lixi'

let cachedClientDb: Firestore | null = null

function getClientFirestore(): Firestore | null {
  if (typeof window === 'undefined') return null
  if (cachedClientDb) return cachedClientDb

  const config = useRuntimeConfig().public
  if (!config.firebaseApiKey || !config.firebaseProjectId) {
    return null
  }

  const app: FirebaseApp = getApps().length > 0
    ? getApps()[0]!
    : initializeApp({
        apiKey: config.firebaseApiKey,
        authDomain: config.firebaseAuthDomain,
        projectId: config.firebaseProjectId,
        storageBucket: config.firebaseStorageBucket,
        messagingSenderId: config.firebaseMessagingSenderId,
        appId: config.firebaseAppId,
      })

  cachedClientDb = getFirestore(app)
  return cachedClientDb
}

export function useFirebaseClient() {
  function subscribeRoom(
    roomId: string,
    onData: (room: LixiRoomPublic | null) => void,
    onError?: (err: Error) => void,
  ): () => void {
    const db = getClientFirestore()
    if (!db) return () => {}
    return onSnapshot(
      doc(db, 'lixi_rooms', roomId),
      (snap) => {
        onData(snap.exists() ? (snap.data() as LixiRoomPublic) : null)
      },
      (err) => {
        onError?.(err)
      },
    )
  }

  function subscribeTurn(
    turnId: string,
    onData: (turn: LixiTurnPublic | null) => void,
    onError?: (err: Error) => void,
  ): () => void {
    const db = getClientFirestore()
    if (!db || !turnId) return () => {}
    return onSnapshot(
      doc(db, 'lixi_turns_public', turnId),
      (snap) => {
        onData(snap.exists() ? (snap.data() as LixiTurnPublic) : null)
      },
      (err) => {
        onError?.(err)
      },
    )
  }

  return {
    subscribeRoom,
    subscribeTurn,
  }
}
