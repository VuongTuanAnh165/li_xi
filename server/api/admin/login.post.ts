import { createError, defineEventHandler, readBody } from 'h3'
import { adminLoginSchema } from '../../../shared/schemas/lixi'
import { setAdminCookie, verifyAdminSecret } from '../../utils/auth'
import { getServerSecrets } from '../../utils/env'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = adminLoginSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Vui lòng nhập mã bí mật Chủ Xị' })
  }

  const { adminSecretKey, hmacSecretKey } = getServerSecrets(event)
  if (!adminSecretKey || !hmacSecretKey) {
    throw createError({ statusCode: 500, statusMessage: 'Server missing ADMIN_SECRET_KEY or HMAC_SECRET_KEY' })
  }

  if (!verifyAdminSecret(parsed.data.secretKey, adminSecretKey)) {
    throw createError({ statusCode: 401, statusMessage: 'Sai mã bí mật Chủ Xị rồi!' })
  }

  setAdminCookie(event, hmacSecretKey)
  return { ok: true }
})
