import { createError, defineEventHandler, readBody } from 'h3'
import { adminLoginSchema } from '../../../shared/schemas/lixi'
import { setAdminCookie, verifyAdminSecret } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = adminLoginSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Vui lòng nhập mã bí mật Chủ Xị' })
  }

  const config = useRuntimeConfig(event)
  if (!config.adminSecretKey || !config.hmacSecretKey) {
    throw createError({ statusCode: 500, statusMessage: 'Server missing ADMIN_SECRET_KEY or HMAC_SECRET_KEY' })
  }

  if (!verifyAdminSecret(parsed.data.secretKey, config.adminSecretKey)) {
    throw createError({ statusCode: 401, statusMessage: 'Sai mã bí mật Chủ Xị rồi!' })
  }

  setAdminCookie(event, config.hmacSecretKey)
  return { ok: true }
})
