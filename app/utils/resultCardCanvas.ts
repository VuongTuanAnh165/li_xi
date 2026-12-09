import type { PrizeTier } from '../../shared/types/lixi'
import { formatVnd } from './format'

export interface ResultCardRenderInput {
  playerName: string
  amount: number
  tier: PrizeTier
  title: string
  wish: string
  prophecy: string
  eventTitle?: string
}

export function wrapVietnameseText(text: string, maxCharsPerLine: number): string[] {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (!clean) return []
  const words = clean.split(' ')
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    if (!current) {
      current = word
      continue
    }
    if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = `${current} ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function renderResultCardDataUrl(data: ResultCardRenderInput): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas rendering is browser-only')
  }

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {})
  }

  const width = 1080
  const height = 1920
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Failed to create 2D context')
  }

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height)
  bg.addColorStop(0, '#2A0404')
  bg.addColorStop(0.42, '#7D0312')
  bg.addColorStop(0.75, '#4A040A')
  bg.addColorStop(1, '#1A0505')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Soft gold radial aura behind amount
  const glow = ctx.createRadialGradient(width / 2, 740, 40, width / 2, 740, 440)
  glow.addColorStop(0, 'rgba(255, 215, 0, 0.28)')
  glow.addColorStop(0.6, 'rgba(217, 4, 41, 0.14)')
  glow.addColorStop(1, 'rgba(26, 5, 5, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 260, width, 960)

  // Outer gold frame
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.72)'
  ctx.lineWidth = 6
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 48)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 215, 0, 0.28)'
  ctx.lineWidth = 2
  drawRoundedRect(ctx, 68, 68, width - 136, height - 136, 36)
  ctx.stroke()

  // Header tag
  ctx.textAlign = 'center'
  ctx.fillStyle = '#F4A261'
  ctx.font = '700 32px "Be Vietnam Pro", sans-serif'
  ctx.fillText((data.eventTitle || 'LÌ XÌ GHẾ NÓNG ĐINH MÙI 2027').toUpperCase(), width / 2, 168)

  // Tier pill
  const tierLabel = data.tier === 'legendary'
    ? '★ ĐỘC ĐẮC GHẾ NÓNG ★'
    : data.tier === 'rare'
      ? '✦ LỘC SANG KHAI XUÂN ✦'
      : '❀ LỘC MAY ĐẦU NĂM ❀'
  ctx.fillStyle = 'rgba(255, 215, 0, 0.14)'
  drawRoundedRect(ctx, width / 2 - 250, 216, 500, 64, 32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = '#FFD700'
  ctx.font = '800 28px "Be Vietnam Pro", sans-serif'
  ctx.fillText(tierLabel, width / 2, 258)

  // Player Name
  ctx.fillStyle = '#FFF8E7'
  ctx.font = '800 58px "Be Vietnam Pro", sans-serif'
  ctx.fillText((data.playerName || 'Ẩn danh').slice(0, 26), width / 2, 392)

  // Title Badge
  ctx.fillStyle = '#FFD700'
  ctx.font = '700 44px "Playfair Display", "Be Vietnam Pro", serif'
  ctx.fillText(`“${data.title}”`, width / 2, 476)

  // Big Amount
  const amountGrad = ctx.createLinearGradient(0, 620, 0, 810)
  amountGrad.addColorStop(0, '#FFF3B0')
  amountGrad.addColorStop(0.5, '#FFD700')
  amountGrad.addColorStop(1, '#F4A261')
  ctx.fillStyle = amountGrad
  ctx.font = '800 132px "Be Vietnam Pro", sans-serif'
  ctx.fillText(formatVnd(data.amount), width / 2, 748)

  // Divider
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(180, 848)
  ctx.lineTo(width - 180, 848)
  ctx.stroke()

  // Wish Card Box
  ctx.fillStyle = 'rgba(26, 5, 5, 0.52)'
  drawRoundedRect(ctx, 108, 910, width - 216, 360, 32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.25)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#F4A261'
  ctx.font = '700 26px "Be Vietnam Pro", sans-serif'
  ctx.fillText('LỜI PHÁN TỪ THẦN TÀI', width / 2, 976)

  ctx.fillStyle = '#FFF8E7'
  ctx.font = '600 38px "Be Vietnam Pro", sans-serif'
  const wishLines = wrapVietnameseText(data.wish, 34).slice(0, 4)
  wishLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 1054 + idx * 54)
  })

  // Prophecy Box
  ctx.fillStyle = 'rgba(217, 4, 41, 0.22)'
  drawRoundedRect(ctx, 108, 1324, width - 216, 340, 32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#FFD700'
  ctx.font = '800 28px "Be Vietnam Pro", sans-serif'
  ctx.fillText('🔮 TIÊN TRI ĐINH MÙI 2027', width / 2, 1396)

  ctx.fillStyle = '#FFE8B6'
  ctx.font = '600 36px "Be Vietnam Pro", sans-serif'
  const prophecyLines = wrapVietnameseText(data.prophecy, 34).slice(0, 4)
  prophecyLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 1474 + idx * 52)
  })

  // Footer
  ctx.fillStyle = 'rgba(255, 248, 231, 0.55)'
  ctx.font = '500 26px "Be Vietnam Pro", sans-serif'
  ctx.fillText('Tết Đinh Mùi 2027 • Chụp hoặc nhấn giữ để lưu lộc', width / 2, 1796)

  return canvas.toDataURL('image/png')
}
