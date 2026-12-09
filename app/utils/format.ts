import type { AdminLedgerEntry, WalletSummary } from '../../shared/types/lixi'

export function parseDenominationInput(raw: string | number | null | undefined): number | null {
  const digits = String(raw ?? '').replace(/[^\d]/g, '')
  if (!digits) return null
  const num = Number(digits)
  if (!Number.isFinite(num) || num < 1000 || num > 100_000_000) return null
  return Math.round(num)
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  const sign = safe < 0 ? '-' : ''
  const digits = Math.abs(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${digits}đ`
}

export function formatShortTime(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export function computeWalletSummary(ledger: AdminLedgerEntry[]): WalletSummary {
  let totalCommitted = 0
  let totalPaid = 0
  for (const item of ledger) {
    totalCommitted += item.amount
    if (item.isPaid) {
      totalPaid += item.amount
    }
  }
  return {
    totalCommitted,
    totalPaid,
    totalUnpaid: Math.max(0, totalCommitted - totalPaid),
    turnCount: ledger.length,
  }
}
