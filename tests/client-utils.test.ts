import { describe, expect, it } from 'vitest'
import { computeWalletSummary, formatVnd, parseDenominationInput } from '../app/utils/format'
import { wrapVietnameseText } from '../app/utils/resultCardCanvas'
import { isRestrictedWebView } from '../app/composables/useShake'
import { useSound } from '../app/composables/useSound'

describe('app/utils & composables helpers', () => {
  it('test_formatVnd_formats_vietnamese_currency_cleanly', () => {
    expect(formatVnd(0)).toBe('0đ')
    expect(formatVnd(1000)).toBe('1.000đ')
    expect(formatVnd(20000)).toBe('20.000đ')
    expect(formatVnd(500000)).toBe('500.000đ')
  })

  it('test_computeWalletSummary_sums_committed_paid_unpaid_accurately', () => {
    const summary = computeWalletSummary([
      {
        turnId: 't1',
        playerName: 'An',
        amount: 50000,
        presetName: null,
        secretHint: '',
        isPaid: true,
        paidAt: 1000,
        revealedAt: 900,
      },
      {
        turnId: 't2',
        playerName: 'Bình',
        amount: 200000,
        presetName: 'VIP',
        secretHint: '',
        isPaid: false,
        paidAt: null,
        revealedAt: 950,
      },
    ])

    expect(summary).toEqual({
      totalCommitted: 250000,
      totalPaid: 50000,
      totalUnpaid: 200000,
      turnCount: 2,
    })
  })

  it('test_wrapVietnameseText_wraps_long_wishes_without_splitting_words', () => {
    const text = 'Chúc mừng năm mới Đinh Mùi 2027 tiền vào như nước sông Đà tiền ra nhỏ giọt như cà phê phin!'
    const lines = wrapVietnameseText(text, 26)
    expect(lines.length).toBeGreaterThan(2)
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(26)
    }
    expect(lines.join(' ')).toBe(text)
  })

  it('test_detectInAppBrowser_identifies_zalo_and_messenger_user_agents', () => {
    expect(isRestrictedWebView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Zalo/24.01')).toBe(true)
    expect(isRestrictedWebView('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 [FBAN/MessengerForAndroid]')).toBe(true)
    expect(isRestrictedWebView('Mozilla/5.0 (Linux; Android 14) FBAV/450.0.0')).toBe(true)
    expect(isRestrictedWebView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false)
    expect(isRestrictedWebView('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/122.0.0.0 Mobile Safari/537.36')).toBe(false)
  })

  it('test_parseDenominationInput_handles_number_and_formatted_string', () => {
    expect(parseDenominationInput(150000)).toBe(150000)
    expect(parseDenominationInput('150.000đ')).toBe(150000)
    expect(parseDenominationInput(500)).toBeNull()
    expect(parseDenominationInput('')).toBeNull()
  })

  it('test_useSound_shares_singleton_state_across_calls', () => {
    const pageSound = useSound()
    const childSound = useSound()
    if (pageSound.isMuted.value) pageSound.toggleMute()

    pageSound.toggleMute()
    expect(childSound.isMuted.value).toBe(true)

    childSound.toggleMute()
    expect(pageSound.isMuted.value).toBe(false)
  })
})
