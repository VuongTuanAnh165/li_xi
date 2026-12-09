import { z } from 'zod'
import { DEFAULT_ROOM_ID } from '../constants/lixi'

export const aiToneSchema = z.enum(['lay_loi', 'lich_su'])

export const lixiOptionSchema = z.object({
  amount: z.number().int().min(1000).max(100_000_000),
  weight: z.number().finite().positive().max(10_000),
})

export const lixiPresetSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(50),
  options: z.array(lixiOptionSchema).min(1).max(20),
})

export const roomSettingsSchema = z.object({
  enableFakeout: z.boolean(),
  aiTone: aiToneSchema,
})

export const adminLoginSchema = z.object({
  secretKey: z.string().min(1).max(256),
})

export const updateRoomSchema = z.object({
  roomId: z.string().trim().min(1).max(64).default(DEFAULT_ROOM_ID),
  title: z.string().trim().min(1).max(80).optional(),
  settings: roomSettingsSchema.optional(),
  presets: z.array(lixiPresetSchema).min(1).max(12).optional(),
})

export const createTurnSchema = z.object({
  roomId: z.string().trim().min(1).max(64).default(DEFAULT_ROOM_ID),
  playerName: z.string().trim().max(30).optional().default(''),
  secretHint: z.string().trim().max(200).optional().default(''),
  allowedOptions: z.array(lixiOptionSchema).min(1).max(20),
  presetName: z.string().trim().max(50).nullable().optional().default(null),
  aiTone: aiToneSchema.optional(),
  enableFakeout: z.boolean().optional(),
})

export const turnRefSchema = z.object({
  turnId: z.string().trim().min(4).max(64),
  roomId: z.string().trim().min(1).max(64).default(DEFAULT_ROOM_ID),
})

export const togglePaidSchema = z.object({
  turnId: z.string().trim().min(4).max(64),
  roomId: z.string().trim().min(1).max(64).default(DEFAULT_ROOM_ID),
  isPaid: z.boolean(),
})

export const archiveRoomSchema = z.object({
  roomId: z.string().trim().min(1).max(64).default(DEFAULT_ROOM_ID),
  nextTitle: z.string().trim().min(1).max(80).optional(),
})

export const joinTurnSchema = z.object({
  turnId: z.string().trim().min(4).max(64),
  sig: z.string().trim().min(1).max(128),
  claimToken: z.string().trim().min(6).max(128),
  playerName: z.string().trim().max(30).optional(),
})

export const turnActionSchema = z.object({
  turnId: z.string().trim().min(4).max(64),
  sig: z.string().trim().min(1).max(128),
  claimToken: z.string().trim().min(6).max(128),
})

export const aiWishOutputSchema = z.object({
  title: z.string().trim().min(1).max(80),
  wish: z.string().trim().min(1).max(400),
  prophecy: z.string().trim().min(1).max(300),
})
