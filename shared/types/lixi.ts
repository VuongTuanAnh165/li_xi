export type TurnStatus = 'ready' | 'scanning' | 'shaking' | 'revealed' | 'cancelled'

export type AiTone = 'lay_loi' | 'lich_su'

export type FakeType = 'downgrade' | 'upgrade' | null

export type PrizeTier = 'common' | 'rare' | 'legendary'

export type AiSource = 'gemini' | 'groq' | 'openrouter' | 'fallback'

export type DrawState = 'pending' | 'drawing' | 'drawn'

export interface LixiOption {
  amount: number
  weight: number
}

export interface LixiPreset {
  id: string
  name: string
  options: LixiOption[]
}

export interface RoomSettings {
  enableFakeout: boolean
  aiTone: AiTone
}

export interface LixiTurnResult {
  amount: number
  fakeAmount: number | null
  fakeType: FakeType
  tier: PrizeTier
  title: string
  wish: string
  prophecy: string
  aiSource: AiSource
}

export interface LeaderboardEntry {
  turnId: string
  playerName: string
  amount: number
  tier: PrizeTier
  title: string
  revealedAt: number
}

export interface AdminLedgerEntry {
  turnId: string
  playerName: string
  amount: number
  presetName: string | null
  secretHint: string
  isPaid: boolean
  paidAt: number | null
  revealedAt: number
}

export interface WalletSummary {
  totalCommitted: number
  totalPaid: number
  totalUnpaid: number
  turnCount: number
}

export interface LixiRoomPublic {
  roomId: string
  title: string
  activeTurnId: string | null
  activeTurnPath: string | null
  settings: RoomSettings
  leaderboard: LeaderboardEntry[]
  updatedAt: number
}

export interface LixiRoomPrivate {
  roomId: string
  presets: LixiPreset[]
  ledger: AdminLedgerEntry[]
  updatedAt: number
}

export interface LixiTurnPublic {
  turnId: string
  roomId: string
  playerName: string
  playerNameLocked: boolean
  status: TurnStatus
  result: LixiTurnResult | null
  createdAt: number
  updatedAt: number
}

export interface LixiTurnPrivate {
  turnId: string
  roomId: string
  allowedOptions: LixiOption[]
  secretHint: string
  aiTone: AiTone
  enableFakeout: boolean
  presetName: string | null
  claimToken: string | null
  drawState: DrawState
  drawnAmount: number | null
  drawnResult: LixiTurnResult | null
  isPaid: boolean
  paidAt: number | null
  createdAt: number
}

export interface LixiArchive {
  archiveId: string
  roomId: string
  title: string
  archivedAt: number
  totalAmount: number
  totalPaid: number
  turnCount: number
  leaderboard: LeaderboardEntry[]
  ledger: AdminLedgerEntry[]
}

export type VerifyAccessState =
  | 'open'
  | 'owner'
  | 'claimed_by_other'
  | 'revealed'
  | 'cancelled'

export interface VerifyTurnResponse {
  turn: LixiTurnPublic
  access: VerifyAccessState
  hasDrawn: boolean
}

export interface AdminStateResponse {
  room: LixiRoomPublic
  presets: LixiPreset[]
  ledger: AdminLedgerEntry[]
  wallet: WalletSummary
  activeTurn: LixiTurnPublic | null
  activeTurnQrUrl: string | null
}
