import type { LixiPreset, RoomSettings } from '../types/lixi'

export const DEFAULT_ROOM_ID = 'tet-2027'

export const DEFAULT_ROOM_TITLE = 'Lì Xì Khai Xuân Đinh Mùi 2027'

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  enableFakeout: true,
  aiTone: 'lay_loi',
}

export const QUICK_DENOMINATIONS = [
  10000,
  20000,
  50000,
  100000,
  200000,
  500000,
] as const

export const DEFAULT_PRESETS: LixiPreset[] = [
  {
    id: 'goi-nhi',
    name: 'Gói Nhí',
    options: [
      { amount: 10000, weight: 40 },
      { amount: 20000, weight: 45 },
      { amount: 50000, weight: 15 },
    ],
  },
  {
    id: 'goi-dong-nghiep',
    name: 'Gói Đồng Nghiệp',
    options: [
      { amount: 20000, weight: 25 },
      { amount: 50000, weight: 45 },
      { amount: 100000, weight: 25 },
      { amount: 200000, weight: 5 },
    ],
  },
  {
    id: 'goi-gia-dinh',
    name: 'Gói Gia Đình',
    options: [
      { amount: 50000, weight: 20 },
      { amount: 100000, weight: 45 },
      { amount: 200000, weight: 25 },
      { amount: 500000, weight: 10 },
    ],
  },
  {
    id: 'goi-vip',
    name: 'Gói VIP',
    options: [
      { amount: 100000, weight: 25 },
      { amount: 200000, weight: 45 },
      { amount: 500000, weight: 30 },
    ],
  },
]

export const TROLL_SCAN_LINES = [
  'Đang dò lịch sử trả nợ 2026...',
  'Đang quét chỉ số đẹp trai / xinh gái...',
  'Đang kiểm tra độ uy tín với Chủ Xị...',
  'Đang kết nối vệ tinh Thần Tài 2027...',
  'Phát hiện khí chất đại gia đang tụ lại...',
] as const

export const AI_BUDGET_MS = {
  total: 7500,
  gemini: 3500,
  groq: 2000,
  openrouter: 2000,
} as const

export const ADMIN_COOKIE_NAME = 'lixi_admin_session'
export const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 3 // 3 days
