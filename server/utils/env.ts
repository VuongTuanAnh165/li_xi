import type { H3Event } from 'h3'

export interface ServerSecrets {
  geminiApiKey: string
  geminiModel: string
  groqApiKey: string
  openrouterApiKey: string
  firebaseProjectId: string
  firebaseClientEmail: string
  firebasePrivateKey: string
  hmacSecretKey: string
  adminSecretKey: string
  siteUrl: string
}

export interface RuntimeConfigLike {
  geminiApiKey?: string
  geminiModel?: string
  groqApiKey?: string
  openrouterApiKey?: string
  firebaseClientEmail?: string
  firebasePrivateKey?: string
  hmacSecretKey?: string
  adminSecretKey?: string
  public?: {
    siteUrl?: string
    firebaseProjectId?: string
  }
}

export function resolveServerSecrets(
  cfg: RuntimeConfigLike,
  env: Record<string, string | undefined> = process.env,
): ServerSecrets {
  const rawPrivateKey = cfg.firebasePrivateKey || env.FIREBASE_PRIVATE_KEY || ''
  return {
    geminiApiKey: cfg.geminiApiKey || env.GEMINI_API_KEY || '',
    geminiModel: cfg.geminiModel || env.GEMINI_MODEL || 'gemini-2.5-flash',
    groqApiKey: cfg.groqApiKey || env.GROQ_API_KEY || '',
    openrouterApiKey: cfg.openrouterApiKey || env.OPENROUTER_API_KEY || '',
    firebaseProjectId: cfg.public?.firebaseProjectId || env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    firebaseClientEmail: cfg.firebaseClientEmail || env.FIREBASE_CLIENT_EMAIL || '',
    firebasePrivateKey: rawPrivateKey.replace(/\\n/g, '\n'),
    hmacSecretKey: cfg.hmacSecretKey || env.HMAC_SECRET_KEY || '',
    adminSecretKey: cfg.adminSecretKey || env.ADMIN_SECRET_KEY || '',
    siteUrl: cfg.public?.siteUrl || env.NUXT_PUBLIC_SITE_URL || '',
  }
}

export function getServerSecrets(event?: H3Event): ServerSecrets {
  const cfg = (event ? useRuntimeConfig(event) : useRuntimeConfig()) as RuntimeConfigLike
  return resolveServerSecrets(cfg, process.env)
}
