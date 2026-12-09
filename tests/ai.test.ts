import { describe, expect, it } from 'vitest'
import { FALLBACK_WISHES, pickFallbackWish } from '../server/data/fallbackWishes'
import { generateLixiCopy, type AiProviderConfig } from '../server/utils/ai'
import { aiWishOutputSchema } from '../shared/schemas/lixi'

const TEST_CONFIG: AiProviderConfig = {
  geminiApiKey: 'test-gemini-key',
  geminiModel: 'gemini-2.5-flash',
  groqApiKey: 'test-groq-key',
  openrouterApiKey: 'test-or-key',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('server/data/fallbackWishes & server/utils/ai', () => {
  it('test_fallback_bank_has_30_entries_covering_all_tiers_and_tones', () => {
    expect(FALLBACK_WISHES).toHaveLength(30)

    const tiers = ['common', 'rare', 'legendary'] as const
    const tones = ['lay_loi', 'lich_su'] as const
    for (const tier of tiers) {
      for (const aiTone of tones) {
        const subset = FALLBACK_WISHES.filter((w) => w.tier === tier && w.aiTone === aiTone)
        expect(subset).toHaveLength(5)
        for (const entry of subset) {
          expect(aiWishOutputSchema.safeParse(entry).success).toBe(true)
          expect(entry.prophecy).toContain('2027')
        }
      }
    }

    const picked = pickFallbackWish('legendary', 'lay_loi', () => 0.4)
    expect(aiWishOutputSchema.safeParse(picked).success).toBe(true)
  })

  it('test_tier1_gemini_success_returns_gemini_source', async () => {
    const calls: string[] = []
    const fetchImpl: typeof fetch = async (url) => {
      calls.push(String(url))
      return jsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'Chiến Thần Săn Thưởng',
                    wish: 'Lộc lá rủng rỉnh mở bát năm mới cực khét!',
                    prophecy: 'Đinh Mùi 2027 lương thưởng x3, deadline né xa.',
                  }),
                },
              ],
            },
          },
        ],
      })
    }

    const res = await generateLixiCopy(
      { playerName: 'Minh', amount: 200000, tier: 'legendary', aiTone: 'lay_loi', secretHint: 'Hay OT' },
      { config: TEST_CONFIG, fetchImpl },
    )

    expect(res.aiSource).toBe('gemini')
    expect(res.title).toBe('Chiến Thần Săn Thưởng')
    expect(calls).toHaveLength(1)
    expect(calls[0]).toContain('generativelanguage.googleapis.com')
  })

  it('test_cascades_gemini_429_to_groq_success', async () => {
    const calls: string[] = []
    const fetchImpl: typeof fetch = async (url) => {
      const u = String(url)
      calls.push(u)
      if (u.includes('googleapis.com')) {
        return jsonResponse({ error: { message: 'Quota exceeded' } }, 429)
      }
      return jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Thánh Hưởng Lộc',
                wish: 'Nhận nhẹ chiếc lì xì mở hàng cực cháy!',
                prophecy: 'Năm 2027 Đinh Mùi tiền về đầy ví, hết cảnh cuối tháng ăn mì.',
              }),
            },
          },
        ],
      })
    }

    const res = await generateLixiCopy(
      { playerName: 'Lan', amount: 50000, tier: 'rare', aiTone: 'lay_loi', secretHint: '' },
      { config: TEST_CONFIG, fetchImpl },
    )

    expect(res.aiSource).toBe('groq')
    expect(res.title).toBe('Thánh Hưởng Lộc')
    expect(calls).toHaveLength(2)
    expect(calls[1]).toContain('api.groq.com')
  })

  it('test_cascades_gemini_and_groq_failure_to_openrouter_success', async () => {
    const calls: string[] = []
    const fetchImpl: typeof fetch = async (url) => {
      const u = String(url)
      calls.push(u)
      if (u.includes('googleapis.com')) {
        return jsonResponse({ error: 'down' }, 500)
      }
      if (u.includes('groq.com')) {
        throw new Error('network error')
      }
      return jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Quý Nhân Khai Xuân',
                wish: 'Chúc bạn năm mới an khang, công việc hanh thông!',
                prophecy: 'Đinh Mùi 2027 sự nghiệp thăng tiến, tài lộc dồi dào.',
              }),
            },
          },
        ],
      })
    }

    const res = await generateLixiCopy(
      { playerName: 'Bác Hùng', amount: 100000, tier: 'rare', aiTone: 'lich_su', secretHint: '' },
      { config: TEST_CONFIG, fetchImpl },
    )

    expect(res.aiSource).toBe('openrouter')
    expect(res.title).toBe('Quý Nhân Khai Xuân')
    expect(calls).toHaveLength(3)
    expect(calls[2]).toContain('openrouter.ai')
  })

  it('test_all_providers_fail_or_return_invalid_json_falls_back_to_local_bank', async () => {
    const fetchImpl: typeof fetch = async () => {
      return jsonResponse({
        candidates: [{ content: { parts: [{ text: 'not valid json {{{' }] } }],
        choices: [{ message: { content: '{"title": "missing fields"}' } }],
      })
    }

    const res = await generateLixiCopy(
      { playerName: 'Tùng', amount: 10000, tier: 'common', aiTone: 'lay_loi', secretHint: '' },
      { config: TEST_CONFIG, fetchImpl, rng: () => 0 },
    )

    expect(res.aiSource).toBe('fallback')
    expect(aiWishOutputSchema.safeParse(res).success).toBe(true)
  })

  it('test_respects_total_7500ms_deadline_and_never_hangs', async () => {
    const fetchImpl: typeof fetch = (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal
        if (signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'))
          return
        }
        signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })

    const started = Date.now()
    const res = await generateLixiCopy(
      { playerName: 'An', amount: 20000, tier: 'common', aiTone: 'lich_su', secretHint: '' },
      {
        config: TEST_CONFIG,
        fetchImpl,
        budgetMs: { total: 120, gemini: 60, groq: 40, openrouter: 40 },
      },
    )
    const elapsed = Date.now() - started

    expect(elapsed).toBeLessThan(1000)
    expect(res.aiSource).toBe('fallback')
    expect(aiWishOutputSchema.safeParse(res).success).toBe(true)
  })
})
