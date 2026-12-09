import { createError, defineEventHandler, readBody } from 'h3'
import { togglePaidSchema } from '../../../shared/schemas/lixi'
import { requireAdmin } from '../../utils/auth'
import { getFirestoreAdmin } from '../../utils/firebaseAdmin'
import {
  createFirestoreLixiStore,
  summarizeWallet,
  toggleTurnPaid,
} from '../../utils/turnService'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)
  const parsed = togglePaidSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Dữ liệu cập nhật không hợp lệ' })
  }

  const store = createFirestoreLixiStore(getFirestoreAdmin())
  const ledger = await toggleTurnPaid(store, parsed.data)
  return {
    ok: true,
    turnId: parsed.data.turnId,
    isPaid: parsed.data.isPaid,
    wallet: summarizeWallet(ledger),
    ledger,
  }
})
