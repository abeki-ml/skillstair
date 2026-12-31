import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BadgeCheck, Check, Copy, Download, ExternalLink, ShieldAlert } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, type Row } from '../api'
import { LoadError } from './Welcome'

/* ------------------------------------------------------------------------------------------------
   THE CERTIFICATE DRAWING
   Everything is drawn by code (SVG), in A4 landscape proportions (1123 x 794 units). The text is real SVG text,
   so it stays sharp at every size and when it is printed to PDF (the PDF is vector, exactly like the screen).
   The paper stays cream in dark mode on purpose: it is a "paper" object, like a real certificate.
   ------------------------------------------------------------------------------------------------ */

const W = 1123
const H = 794
const NAVY = '#0B1533'
const NAVY_LINE = '#1B2B5C' // Midnight Blue: the border, watermark and logo (the old name stayed)
const GOLD = '#A9822F'
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
const SCRIPT = "'Pinyon Script', 'Cormorant Garamond', Georgia, serif"
const SANS = "Inter, Arial, sans-serif"
const SIGNATURE = "'Herr Von Muellerhoff', 'Pinyon Script', cursive"
const INK = '#1B2B5C' // dark navy pen ink for the signature

/* ---------- A small QR code maker (byte mode, error correction M, versions 1 to 6: up to 106 characters) ---------- */

// [all codewords, error-correction codewords per block, number of blocks] for versions 1 to 6
const QR_SIZES = [[26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]]

// Multiplies two numbers in the QR maths (a field of 256 numbers)
function gfMultiply(a: number, b: number) {
  let result = 0
  for (let bit = 7; bit >= 0; bit--) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d)
    result ^= ((b >>> bit) & 1) * a
  }
  return result
}

// The error-correction bytes for one block of data bytes
function errorBytes(data: number[], count: number) {
  const divisor: number[] = new Array(count).fill(0)
  divisor[count - 1] = 1
  let root = 1
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) divisor[j] = gfMultiply(divisor[j], root) ^ (j + 1 < count ? divisor[j + 1] : 0)
    root = gfMultiply(root, 2)
  }
  const rest: number[] = new Array(count).fill(0)
  for (const byte of data) {
    const factor = byte ^ (rest.shift() as number)
    rest.push(0)
    divisor.forEach((coefficient, i) => (rest[i] ^= gfMultiply(coefficient, factor)))
  }
  return rest
}

// The black-and-white squares of a QR code for this text (true = black). Returns null when the text is too long.
function qrSquares(text: string): boolean[][] | null {
  const bytes = Array.from(new TextEncoder().encode(text))
  const version = QR_SIZES.findIndex(([total, ecc, blocks]) => bytes.length <= Math.floor(((total - ecc * blocks) * 8 - 12) / 8)) + 1
  if (!version) return null
  const [total, eccEach, blocks] = QR_SIZES[version - 1]
  const dataCount = total - eccEach * blocks
  // 1. The bits: mode (byte), length, the bytes, then the padding
  const bits: number[] = []
  const put = (value: number, length: number) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1) }
  put(4, 4)
  put(bytes.length, 8)
  bytes.forEach((byte) => put(byte, 8))
  put(0, Math.min(4, dataCount * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let pad = 0xec; data.length < dataCount; pad ^= 0xec ^ 0x11) data.push(pad)
  // 2. Split into blocks, add error correction, and weave the blocks together
  const each = dataCount / blocks
  const dataBlocks = Array.from({ length: blocks }, (_, b) => data.slice(b * each, (b + 1) * each))
  const eccBlocks = dataBlocks.map((block) => errorBytes(block, eccEach))
  const all: number[] = []
  for (let i = 0; i < each; i++) dataBlocks.forEach((block) => all.push(block[i]))
  for (let i = 0; i < eccEach; i++) eccBlocks.forEach((block) => all.push(block[i]))
  // 3. Draw: the fixed patterns first
  const size = 17 + 4 * version
  const grid: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false))
  const fixed: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = dark; fixed[y][x] = true } }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const distance = Math.max(Math.abs(dx), Math.abs(dy))
      set(cx + dx, cy + dy, distance !== 4 && distance !== 2)
    }
  }
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  if (version > 1) {
    const middle = size - 7
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(middle + dx, middle + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }
  // The format squares are reserved now and filled in after the best mask is chosen
  for (let i = 0; i < 9; i++) { fixed[8][i] = true; fixed[i][8] = true }
  for (let i = 0; i < 8; i++) { fixed[8][size - 1 - i] = true; fixed[size - 1 - i][8] = true }
  // 4. The data goes in a zigzag, from the bottom right
  let index = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step
        if (!fixed[y][x] && index < all.length * 8) {
          grid[y][x] = ((all[index >>> 3] >>> (7 - (index & 7))) & 1) === 1
          index++
        }
      }
    }
  }
  // 5. Try the 8 masks, keep the one with the fewest "hard to read" patterns
  const masks = [(x: number, y: number) => (x + y) % 2 === 0, (_x: number, y: number) => y % 2 === 0, (x: number) => x % 3 === 0, (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0]
  let best: boolean[][] = grid
  let bestScore = Infinity
  masks.forEach((rule, mask) => {
    const trial = grid.map((row, y) => row.map((dark, x) => (fixed[y][x] ? dark : dark !== rule(x, y))))
    const bitsOfFormat = formatBits(mask)
    const drawn = trial.map((row) => row.slice())
    for (let i = 0; i < 15; i++) {
      const dark = ((bitsOfFormat >>> i) & 1) === 1
      const [x1, y1] = i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8]
      const [x2, y2] = i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i]
      drawn[y1][x1] = dark
      drawn[y2][x2] = dark
    }
    drawn[size - 8][8] = true
    const score = penalty(drawn)
    if (score < bestScore) { bestScore = score; best = drawn }
  })
  return best
}

// The 15 format bits for error correction M and this mask (with their own error-correction code)
function formatBits(mask: number) {
  const data = mask
  let rest = data
  for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537)
  return ((data << 10) | rest) ^ 0x5412
}

// How hard a picture of squares is to read: long runs, blocks, finder-like patterns and unbalanced black/white (lower is better)
function penalty(grid: boolean[][]) {
  const size = grid.length
  let score = 0
  for (const lines of [grid, grid[0].map((_, x) => grid.map((row) => row[x]))]) {
    for (const line of lines) {
      let run = 1
      for (let i = 1; i <= size; i++) {
        if (i < size && line[i] === line[i - 1]) run++
        else { if (run >= 5) score += run - 2; run = 1 }
      }
      const text = line.map((dark) => (dark ? '1' : '0')).join('')
      score += 40 * ((text.match(/(?=10111010000|00001011101)/g) || []).length)
    }
  }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) if (grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) score += 3
  const dark = grid.flat().filter(Boolean).length
  return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10
}

/* ---------- The patterns (made by code, always the same) ---------- */

// Turns a list of points into the text of an SVG path
const line = (points: number[][]) => 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')

// A cheap random number maker with a fixed start, so the paper texture never changes between visits
function seeded(start: number) {
  let seed = start
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// All the fixed drawings of the certificate: the guilloche border, the corner rosettes, the watermark rosette, the paper fibres
let patterns: { border: string[]; rosettes: string; watermark: string[]; fibres: string; corners: string } | null = null
function makePatterns() {
  if (patterns) return patterns
  // The border: 5 interlocking waves on each side (each shifted by a fifth of a turn), in a band 36 wide
  const border: string[] = []
  const band = (length: number, across: (t: number, wave: number) => number[]) => {
    const waves = Math.round(length / 46)
    for (let wave = 0; wave < 5; wave++) {
      const points: number[][] = []
      for (let t = 0; t <= length; t += 3) points.push(across(t, (wave * 2 * Math.PI) / 5 + (t / length) * waves * 2 * Math.PI))
      border.push(line(points))
    }
  }
  band(W - 116, (t, angle) => [58 + t, 40 + 13 * Math.sin(angle)])
  band(W - 116, (t, angle) => [58 + t, H - 40 - 13 * Math.sin(angle)])
  band(H - 116, (t, angle) => [40 + 13 * Math.sin(angle), 58 + t])
  band(H - 116, (t, angle) => [W - 40 - 13 * Math.sin(angle), 58 + t])
  // A rose with 8 petals in each corner square
  const rose = (cx: number, cy: number, radius: number) => {
    const points: number[][] = []
    for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.04) points.push([cx + radius * Math.cos(4 * a) * Math.cos(a), cy + radius * Math.cos(4 * a) * Math.sin(a)])
    return line(points)
  }
  const rosettes = [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]].map(([x, y]) => rose(x, y, 15)).join('')
  // The big faint rosette in the middle of the paper: two spirograph curves and some circles
  const spiro = (outer: number, inner: number, pen: number, turns: number) => {
    const points: number[][] = []
    for (let t = 0; t <= Math.PI * 2 * turns; t += 0.03) points.push([W / 2 + (outer - inner) * Math.cos(t) + pen * Math.cos(((outer - inner) / inner) * t), H / 2 + (outer - inner) * Math.sin(t) - pen * Math.sin(((outer - inner) / inner) * t)])
    return line(points)
  }
  const watermark = [spiro(250, 70, 95, 7), spiro(200, 56, 70, 14), spiro(140, 40, 50, 7)]
  // The paper: short thin fibres, here and there
  const random = seeded(2026)
  let fibres = ''
  for (let i = 0; i < 260; i++) {
    const x = random() * W
    const y = random() * H
    const angle = random() * Math.PI * 2
    const length = 4 + random() * 14
    fibres += `M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(angle) * length).toFixed(1)} ${(Math.sin(angle) * length).toFixed(1)}`
  }
  // The gold fan ornament, drawn once for the top-left corner (the other corners are mirrored copies)
  let corners = ''
  for (const radius of [14, 22, 30, 38]) {
    const points: number[][] = []
    for (let a = 0; a <= Math.PI / 2 + 0.01; a += 0.05) points.push([82 + radius * Math.cos(a), 82 + radius * Math.sin(a)])
    corners += line(points)
  }
  patterns = { border, rosettes, watermark, fibres, corners }
  return patterns
}

// "2026-12-28" -> "28 December 2026"
function longDate(iso: string) {
  const day = new Date(iso + 'T12:00:00Z')
  return Number.isNaN(day.getTime()) ? iso : day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// The name is drawn as large as fits: after the font has loaded, the text is measured and shrunk if it is wider than the free space
function useFit(text: string, maxWidth: number, ref: React.RefObject<SVGTextElement | null>) {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    let stopped = false
    const measure = () => {
      const node = ref.current
      if (!node || stopped) return
      const width = node.getComputedTextLength()
      setScale(width > maxWidth ? maxWidth / width : 1)
    }
    measure()
    document.fonts?.load("82px 'Pinyon Script'", text).then(measure, measure)
    return () => { stopped = true }
  }, [text, maxWidth, ref])
  return scale
}

// The certificate itself. "sample" is the landing page preview: it carries a SAMPLE mark and the ID "SAMPLE".
export function CertificateSheet({ name, track, date, id, sample, className = '' }: { name: string; track: string; date: string; id: string; sample?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const art = makePatterns()
  const nameRef = useRef<SVGTextElement>(null)
  const nameScale = useFit(name, 720, nameRef)
  const verifyAddress = sample ? 'skillstair.app' : `${window.location.host}/verify/${id}`
  const qr = useMemo(() => qrSquares(sample ? 'https://skillstair.app' : `${window.location.origin}/verify/${id}`), [sample, id])
  const qrSize = 92
  const cell = qrSize / (qr?.length || 1)
  // The microtext on the border: the certificate's own ID, repeated (too small to read without zooming, like on a printed diploma)
  const micro = useMemo(() => (`SKILLSTAIR · ${sample ? 'SAMPLE' : id} · VERIFIED · `).repeat(Math.ceil(3400 / 30)), [id, sample])
  const sentence = `Certificate of Completion. This certifies that ${name} has successfully completed the ${track} track at Skillstair. Issued on ${longDate(date)}. Certificate ID ${id}.`
  const rect = `M70 66H${W - 70}V${H - 66}H70Z`
  // The seal: a gold scalloped edge
  const scallop: number[][] = []
  for (let a = 0; a <= Math.PI * 2 + 0.02; a += 0.03) scallop.push([Math.cos(a) * (60 + 3 * Math.cos(a * 30)), Math.sin(a) * (60 + 3 * Math.cos(a * 30))])
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={sentence} className={`block h-auto w-full select-text ${className}`} style={{ touchAction: 'pan-x pan-y pinch-zoom' }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id={`${uid}paper`} cx="50%" cy="45%" r="75%"><stop offset="0" stopColor="#FDFBF6" /><stop offset=".55" stopColor="#FBF8F1" /><stop offset="1" stopColor="#F5EFE0" /></radialGradient>
        <linearGradient id={`${uid}gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#DDB769" /><stop offset=".45" stopColor="#C9973C" /><stop offset="1" stopColor="#A47B2A" /></linearGradient>
        <linearGradient id={`${uid}navy`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B2B5C" /><stop offset="1" stopColor="#0B1533" /></linearGradient>
        <path id={`${uid}ring`} d="M-41 0a41 41 0 1 1 82 0a41 41 0 1 1 -82 0" />
        <path id={`${uid}micro`} d={rect} />
      </defs>
      {/* The paper and its fibres */}
      <rect width={W} height={H} fill={`url(#${uid}paper)`} />
      <path d={art.fibres} stroke="#8A6B2F" strokeOpacity=".16" strokeWidth=".5" fill="none" />
      {/* The faint rosette watermark */}
      <g fill="none" stroke={NAVY_LINE} strokeOpacity=".085" strokeWidth=".6">{art.watermark.map((d, i) => <path key={i} d={d} />)}<circle cx={W / 2} cy={H / 2} r="270" /><circle cx={W / 2} cy={H / 2} r="150" /></g>
      {/* The guilloche border */}
      <rect x="22" y="22" width={W - 44} height={H - 44} fill="none" stroke={NAVY} strokeWidth="2" />
      <rect x="58" y="58" width={W - 116} height={H - 116} fill="none" stroke={NAVY} strokeWidth="1.2" />
      <g fill="none" stroke={NAVY_LINE} strokeOpacity=".8" strokeWidth=".75">{art.border.map((d, i) => <path key={i} d={d} />)}<path d={art.rosettes} strokeWidth=".7" /></g>
      <rect x="66" y="66" width={W - 132} height={H - 132} fill="none" stroke={`url(#${uid}gold)`} strokeWidth="1.4" />
      <text fontFamily={SANS} fontSize="4.2" fontWeight="600" fill={NAVY_LINE} fillOpacity=".75" letterSpacing=".6" aria-hidden="true"><textPath href={`#${uid}micro`}>{micro}</textPath></text>
      {/* The four gold corner ornaments */}
      {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => (
        <g key={`${sx}${sy}`} transform={`translate(${sx < 0 ? W : 0} ${sy < 0 ? H : 0}) scale(${sx} ${sy})`} fill="none" stroke={`url(#${uid}gold)`} strokeWidth="1.3">
          <path d={art.corners} />
          <path d="M82 126l5 5l-5 5l-5 -5zM126 82l5 5l-5 5l-5 -5z" fill={GOLD} stroke="none" />
          <circle cx="82" cy="82" r="3" fill={GOLD} stroke="none" />
        </g>
      ))}
      {/* The header: logo, title, a small gold divider */}
      <g transform="translate(494 76)" aria-hidden="true">
        <g transform="scale(.34)" fill={NAVY_LINE}><rect x="16" y="64" width="20" height="20" rx="5" /><rect x="40" y="64" width="20" height="20" rx="5" /><rect x="64" y="64" width="20" height="20" rx="5" /><rect x="40" y="40" width="20" height="20" rx="5" /><rect x="64" y="40" width="20" height="20" rx="5" /><rect x="64" y="16" width="20" height="20" rx="5" fill={GOLD} /></g>
        <text x="40" y="27" fontFamily="'Plus Jakarta Sans', Arial, sans-serif" fontWeight="700" fontSize="30" letterSpacing="-1" fill={NAVY}>skillstair</text>
      </g>
      <text x={W / 2} y="190" textAnchor="middle" fontFamily={SERIF} fontWeight="600" fontSize="60" letterSpacing="3" fill={NAVY}>Certificate of Completion</text>
      <g stroke={`url(#${uid}gold)`} strokeWidth="1.4"><path d="M400 218H538M585 218H723" /><path d="M561.5 210l8 8l-8 8l-8 -8z" fill={GOLD} stroke="none" /></g>
      {/* The words */}
      <text x={W / 2} y="266" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight="500" fontSize="27" fill="#3B4660">This certifies that</text>
      <text ref={nameRef} transform={`translate(${W / 2} 352) scale(${nameScale})`} textAnchor="middle" fontFamily={SCRIPT} fontSize="82" fill={NAVY}>{name}</text>
      <path d="M300 374H823" stroke={`url(#${uid}gold)`} strokeWidth="1.2" />
      <text x={W / 2} y="420" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight="500" fontSize="27" fill="#3B4660">has successfully completed the</text>
      <text x={W / 2} y="474" textAnchor="middle" fontFamily={SERIF} fontWeight="600" fontSize="46" fill="#C2410C">{track}</text>
      <text x={W / 2} y="510" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight="500" fontSize="27" fill="#3B4660">track at Skillstair</text>
      <text x={W / 2} y="546" textAnchor="middle" fontFamily={SANS} fontWeight="600" fontSize="12.5" letterSpacing="2.4" fill="#475467">ISSUED ON {longDate(date).toUpperCase()}</text>
      {/* Bottom left: the QR code and the ID */}
      {qr && (
        <g transform={`translate(${222 - qrSize / 2} 580)`}>
          <rect x={-cell * 2} y={-cell * 2} width={qrSize + cell * 4} height={qrSize + cell * 4} fill="#FFFFFF" stroke="#D9CFB4" strokeWidth=".8" />
          <path fill={NAVY} d={qr.map((row, y) => { let out = ''; let x = 0; while (x < row.length) { if (!row[x]) { x++; continue } let end = x; while (end < row.length && row[end]) end++; out += `M${(x * cell).toFixed(2)} ${(y * cell).toFixed(2)}h${((end - x) * cell).toFixed(2)}v${cell}h-${((end - x) * cell).toFixed(2)}z`; x = end } return out }).join('')} />
        </g>
      )}
      <text x="222" y={580 + qrSize + 24} textAnchor="middle" fontFamily={SANS} fontWeight="700" fontSize="9.5" letterSpacing="1.8" fill={NAVY_LINE}>SCAN TO VERIFY</text>
      <text x="222" y={580 + qrSize + 39} textAnchor="middle" fontFamily={SANS} fontWeight="600" fontSize="11.5" letterSpacing=".6" fill={NAVY}>{sample ? 'SAMPLE' : id}</text>
      {/* Bottom middle: the seal */}
      <g transform={`translate(${W / 2} 630)`}>
        <path d="M-24 34l-20 42l20 -8l9 12l12 -46z" fill={`url(#${uid}navy)`} stroke={GOLD} strokeWidth="1" />
        <path d="M24 34l20 42l-20 -8l-9 12l-12 -46z" fill={`url(#${uid}navy)`} stroke={GOLD} strokeWidth="1" />
        <path d={line(scallop) + 'Z'} fill={`url(#${uid}gold)`} stroke="#8B6A22" strokeWidth=".8" />
        <circle r="53" fill="none" stroke="#8B6A22" strokeWidth=".8" strokeOpacity=".6" />
        <circle r="49" fill={`url(#${uid}navy)`} />
        <circle r="46" fill="none" stroke={`url(#${uid}gold)`} strokeWidth="1" />
        <circle r="27" fill="none" stroke={`url(#${uid}gold)`} strokeWidth=".8" />
        <text fontFamily={SANS} fontSize="6.4" fontWeight="700" fill="#E9D9A6"><textPath href={`#${uid}ring`} startOffset="0" textLength="250" lengthAdjust="spacing">SKILLSTAIR · VERIFIED · SKILLSTAIR · VERIFIED · </textPath></text>
        <g transform="translate(-21 -21) scale(.42)" fill="#FFFFFF"><rect x="16" y="64" width="20" height="20" rx="5" /><rect x="40" y="64" width="20" height="20" rx="5" /><rect x="64" y="64" width="20" height="20" rx="5" /><rect x="40" y="40" width="20" height="20" rx="5" /><rect x="64" y="40" width="20" height="20" rx="5" /><rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" /></g>
      </g>
      {/* Bottom right: the signature */}
      <text transform="rotate(-4 920 630)" x="920" y="631" textAnchor="middle" fontFamily={SIGNATURE} fontSize="48" fill={INK}>Faridat Akindele</text>
      <path d="M810 634H1030" stroke={NAVY} strokeWidth="1" />
      <text x="920" y="654" textAnchor="middle" fontFamily={SANS} fontWeight="700" fontSize="11.5" letterSpacing="2" fill={NAVY}>FARIDAT AKINDELE</text>
      <text x="920" y="674" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight="500" fontSize="19" fill="#3B4660">Founder, Skillstair</text>
      {/* The address to check it */}
      <text x={W / 2} y="720" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="10.5" letterSpacing=".4" fill="#475467">Check this certificate at {verifyAddress}</text>
      {sample && <text transform={`rotate(-18 ${W / 2} ${H / 2})`} x={W / 2} y={H / 2 + 52} textAnchor="middle" fontFamily={SANS} fontWeight="800" fontSize="190" letterSpacing="14" fill={NAVY_LINE} fillOpacity=".08" aria-hidden="true">SAMPLE</text>}
    </svg>
  )
}

/* ------------------------------------------------------------------------------------------------
   THE PAGES: /certificate (yours, private) and /verify/ID (anyone, public)
   ------------------------------------------------------------------------------------------------ */

// "2026-12-28" -> the year and the month number, for the LinkedIn link
function yearAndMonth(iso: string) {
  const [year, month] = iso.split('-')
  return { year, month: String(Number(month)) }
}

// The "Add to LinkedIn" address: LinkedIn's own add-a-certification link, filled in
function linkedinAddress(track: string, date: string, id: string, verifyUrl: string) {
  const { year, month } = yearAndMonth(date)
  const parts = { startTask: 'CERTIFICATION_NAME', name: `${track}: Certificate of Completion`, organizationName: 'Skillstair', issueYear: year, issueMonth: month, certUrl: verifyUrl, certId: id }
  return 'https://www.linkedin.com/profile/add?' + Object.entries(parts).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')
}

// Puts the sheet alone on the page and opens the print window, where "Save as PDF" makes a vector file named after the certificate.
// The page size (A4 landscape, no margin) is added only now, so printing the CV from the portfolio keeps its own page.
function printCertificate(name: string, id: string) {
  const title = document.title
  const pageSize = document.createElement('style')
  pageSize.textContent = '@page { size: A4 landscape; margin: 0 }'
  document.head.appendChild(pageSize)
  document.title = `Skillstair certificate ${id} ${name}`.trim()
  document.body.classList.add('print-certificate')
  const done = () => {
    document.body.classList.remove('print-certificate')
    pageSize.remove()
    document.title = title
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  window.print()
}

// The Skillstair logo (blocks and word) for the top of the verify page
function Logo() {
  return (
    <Link to="/" className="flex min-h-11 items-center gap-2.5" aria-label="Skillstair home">
      <svg viewBox="0 0 100 100" width="30" height="30" className="text-ink" aria-hidden="true">
        <g fill="currentColor"><rect x="16" y="64" width="20" height="20" rx="5" /><rect x="40" y="64" width="20" height="20" rx="5" /><rect x="64" y="64" width="20" height="20" rx="5" /><rect x="40" y="40" width="20" height="20" rx="5" /><rect x="64" y="40" width="20" height="20" rx="5" /></g>
        <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
      </svg>
      <span className="font-heading text-2xl font-semibold tracking-tighter">skillstair</span>
    </Link>
  )
}

// The three things a learner can do with the certificate: save the PDF, copy the link, add it to LinkedIn
function CertificateActions({ name, track, date, id }: { name: string; track: string; date: string; id: string }) {
  const [note, setNote] = useState('')
  const verifyUrl = `${window.location.origin}/verify/${id}`
  // Copies the verify link (with a fallback for browsers that do not allow the clipboard)
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(verifyUrl)
      setNote('Link copied. Anyone can open it to check your certificate.')
    } catch {
      const box = document.createElement('textarea')
      box.value = verifyUrl
      document.body.appendChild(box)
      box.select()
      const worked = document.execCommand('copy')
      box.remove()
      setNote(worked ? 'Link copied. Anyone can open it to check your certificate.' : `Copy this link: ${verifyUrl}`)
    }
  }
  return (
    <div className="flex flex-col gap-3 print:hidden">
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => printCertificate(name, id)} className="btn-main h-13"><Download size={20} aria-hidden="true" />Download PDF</button>
        <button type="button" onClick={copyLink} className="btn-outline"><Copy size={20} aria-hidden="true" />Copy verify link</button>
        <a href={linkedinAddress(track, date, id, verifyUrl)} target="_blank" rel="noopener noreferrer" className="btn-outline"><ExternalLink size={20} aria-hidden="true" />Add to LinkedIn</a>
      </div>
      <p role="status" className="min-h-6 text-sm text-muted">{note || 'In the window that opens, choose "Save as PDF". The file is sharp at any size.'}</p>
      <p className="text-base leading-normal text-muted">Anyone can check this certificate is real: <a href={verifyUrl} className="link break-all">{verifyUrl}</a></p>
    </div>
  )
}

// Certificate: your progress towards it and the certificate itself (private), or the public check page (/verify/ID)
export default function Certificate() {
  const { id } = useParams()
  const { data, error, reload } = useGet(id ? `/api/verify/${id}` : '/api/certificate')
  const [problem, setProblem] = useState('')
  useEffect(() => {
    document.title = id ? 'Check a certificate · Skillstair' : 'Your certificate · Skillstair'
  }, [id])

  // A public check of an ID we do not know
  if (id && error) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:py-14">
        <Logo />
        <section role="alert" className="card flex flex-col items-start gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-danger-tint text-danger-text"><ShieldAlert size={24} aria-hidden="true" /></span>
          <h1 className="h2">We couldn't find this certificate</h1>
          <p className="text-base leading-normal text-muted">There is no Skillstair certificate with the ID <b className="break-all text-ink">{id.toUpperCase().slice(0, 40)}</b>. Check the ID, or scan the QR code on the certificate again. A real ID looks like SKL-7K3M-9QXD-4T2P.</p>
          <Link to="/" className="btn-outline">Go to Skillstair</Link>
        </section>
      </div>
    )
  }
  if (error) return <div className="page-narrow p-5"><LoadError text={error} retry={reload} /><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!data) return <div className="flex flex-col gap-3 p-5" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="aspect-[297/210] rounded-xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
  const cert = id ? { id: id.toUpperCase(), date: data.date } : data.certificate

  // Gets the certificate once every rule is met
  async function claim() {
    try {
      setProblem('')
      await send('POST', '/api/certificate')
      reload()
    } catch (err) {
      setProblem((err as Error).message)
    }
  }

  // The public check page: who, what, when, and the certificate itself
  if (id) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-6 p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:py-12">
        <Logo />
        <section className="card flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white"><BadgeCheck size={28} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Verified by Skillstair</p>
              <h1 className="h2">This certificate is real</h1>
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="eyebrow">Awarded to</dt><dd className="font-heading text-xl font-semibold">{data.name}</dd></div>
            <div><dt className="eyebrow">Track</dt><dd className="font-heading text-xl font-semibold">{data.track}</dd></div>
            <div><dt className="eyebrow">Issued on</dt><dd className="text-lg">{longDate(data.date)}</dd></div>
            <div><dt className="eyebrow">Certificate ID</dt><dd className="text-lg break-all">{cert.id}</dd></div>
          </dl>
          <p className="text-sm leading-normal text-muted">Skillstair checked this ID against its own records. This page only shows the name, the track and the date.</p>
        </section>
        <div className="certificate-print overflow-hidden rounded-md ring-1 ring-night/20">
          <CertificateSheet name={data.name} track={data.track} date={data.date} id={cert.id} />
        </div>
        <p className="-mt-2 text-center text-sm text-muted sm:hidden print:hidden">Pinch the certificate to zoom in, or turn your phone sideways.</p>
        <button type="button" onClick={() => printCertificate(data.name, cert.id)} className="btn-outline print:hidden sm:self-start"><Download size={20} aria-hidden="true" />Save as PDF</button>
        <p className="text-center text-sm text-muted print:hidden">Want one of your own? <Link to="/signup" className="link">Start learning free</Link></p>
      </div>
    )
  }

  // The rules and how far the learner is with each
  const rules = (
    <section className="card print:hidden">
      <h2 className="mb-3 h3">How you earn it</h2>
      <ul className="divide-y divide-line">
        {data.checks.map((c: Row) => {
          const met = c.value !== null && c.value >= c.need
          return (
            <li key={c.label} className="flex items-center gap-3 py-3">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${met ? 'bg-brand text-white' : 'border border-line-dark'}`} aria-hidden="true">{met && <Check size={16} />}</span>
              <span className="flex-1">{c.label}<span className="sr-only">{met ? ', done' : ', not done yet'}</span></span>
              <span className="text-right text-sm text-muted">{c.count ? `${c.value} of ${c.need}` : `${c.value === null ? 'Not yet' : `${c.value}%`} · ${c.need}% needed`}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <div className="page-narrow lg:max-w-4xl">
      <div className="print:hidden">
        <h1 className="h1">Your certificate</h1>
        {!cert && <p className="mt-1 text-muted">{data.earned ? 'You met all the rules. Get your certificate now.' : 'Meet all the rules and your certificate shows up here.'}</p>}
      </div>

      {cert && (
        <>
          <div className="certificate-print overflow-hidden rounded-md ring-1 ring-night/20">
            <CertificateSheet name={data.name} track={data.track} date={cert.date} id={cert.id} />
          </div>
          <p className="-mt-2 text-center text-sm text-muted sm:hidden print:hidden">Pinch the certificate to zoom in, or turn your phone sideways.</p>
        </>
      )}
      {cert?.preview && <p className="text-base text-muted print:hidden">Test mode preview. It is not saved, so the check page cannot confirm it.</p>}
      {cert?.preview && <button type="button" onClick={() => printCertificate(data.name, cert.id)} className="btn-outline print:hidden sm:self-start sm:px-6"><Download size={20} aria-hidden="true" />Download PDF</button>}
      {cert && !cert.preview && <CertificateActions name={data.name} track={data.track} date={cert.date} id={cert.id} />}

      {rules}
      {problem && <p role="alert" className="rounded-xl bg-danger-tint p-3 text-sm font-semibold text-danger-text">{problem}</p>}
      {!cert && (data.earned
        ? <button type="button" onClick={claim} className="btn-main h-13">Get my certificate</button>
        : <Link to="/learn" className="btn-main h-13">Continue learning</Link>)}
      {cert && <Link to="/portfolio" className="link self-start print:hidden">See my portfolio</Link>}
    </div>
  )
}
