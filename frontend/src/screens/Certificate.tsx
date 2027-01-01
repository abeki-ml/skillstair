import { useEffect, useId, useMemo, useState } from 'react'
import { BadgeCheck, Check, Copy, Download, ExternalLink, ShieldAlert } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { send, useGet, useTitle, type Row } from '../api'
import { LoadError } from './Welcome'
import { Confetti } from './Learn'

/* ------------------------------------------------------------------------------------------------
   THE CERTIFICATE DRAWING
   Everything is drawn by code (SVG), in A4 landscape proportions (1123 x 794 units): a navy side panel with the logo and
   the QR code, and a cream page with a faint repeating "skillstair" behind the words. The text is real SVG text, so it stays
   sharp at every size and when it is printed to PDF (the PDF is vector, exactly like the screen).
   The page stays cream in dark mode on purpose: it is a "paper" object, like a real certificate.
   ------------------------------------------------------------------------------------------------ */

const W = 1123
const H = 794
const PANEL = 300 // width of the navy side panel
const LEFT = 364 // where the words start
const ROOM = W - LEFT - 64 // how wide a line of words may be
const NAVY = '#0B1533'
const SLATE = '#475467'
const BURNT = '#C2410C'
const SANS = "Inter, Arial, sans-serif"
const HEADING = "'Plus Jakarta Sans', Inter, Arial, sans-serif"
const FORMAL = "'Cormorant Garamond', Georgia, serif" // the learner's name
const SIGNATURE = "'Herr Von Muellerhoff', cursive"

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

// "2026-12-28" -> "28 December 2026"
function longDate(iso: string) {
  const day = new Date(iso + 'T12:00:00Z')
  return Number.isNaN(day.getTime()) ? iso : day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// How wide a piece of text is when drawn in this font (a hidden canvas measures it, nothing is shown)
function textWidth(text: string, font: string) {
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * parseFloat(font.split('px')[0].split(' ').pop() || '14') * 0.55
  pen.font = font
  return pen.measureText(text).width
}

// Puts words on as many lines as they need. "joiner" goes between two words on the same line.
function wrapWords(words: string[], font: string, joiner: string) {
  const lines: string[] = []
  for (const word of words) {
    const longer = lines.length ? lines[lines.length - 1] + joiner + word : word
    if (lines.length && textWidth(longer, font) <= ROOM) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

// The biggest size (up to "size") at which every line fits the free space
function fitSize(lines: string[], size: number, weight: number, family: string) {
  const widest = Math.max(...lines.map((line) => textWidth(line, `${weight} ${size}px ${family}`)))
  return widest > ROOM ? (size * ROOM) / widest : size
}

// The learner's name: large on one line. A very long name goes on two lines instead of becoming tiny.
function layoutName(name: string) {
  const oneLine = fitSize([name], 72, 600, FORMAL)
  if (oneLine >= 50 || !name.includes(' ')) return { lines: [name], size: oneLine }
  const words = name.split(/\s+/)
  // The break that makes the two lines most alike in width
  const widest = (lines: string[]) => Math.max(...lines.map((line) => textWidth(line, `600 50px ${FORMAL}`)))
  const choices = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
  const lines = choices.reduce((best, next) => (widest(next) < widest(best) ? next : best))
  return { lines, size: fitSize(lines, 50, 600, FORMAL) }
}

// Draws the certificate again once its fonts have arrived, so the widths are measured with the right letters
function useFonts(text: string) {
  const [, setLoaded] = useState(0)
  useEffect(() => {
    let stopped = false
    const fonts = [`600 72px ${FORMAL}`, `700 28px ${HEADING}`, `500 14px ${SANS}`, `400 50px ${SIGNATURE}`]
    Promise.all(fonts.map((font) => document.fonts?.load(font, text))).finally(() => { if (!stopped) setLoaded((n) => n + 1) })
    return () => { stopped = true }
  }, [text])
}

// The Skillstair building blocks in a 100 x 100 box, with the orange top step
function Blocks({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      {[[16, 64], [40, 64], [64, 64], [40, 40], [64, 40]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="20" height="20" rx="5" />)}
      <rect x="64" y="16" width="20" height="20" rx="5" fill="#F97316" />
    </g>
  )
}

// A small spaced heading above a part of the certificate
function Label({ y, children }: { y: number; children: string }) {
  return <text x={LEFT} y={y} fontFamily={SANS} fontWeight="700" fontSize="11.5" letterSpacing="2" fill={BURNT}>{children}</text>
}

// The certificate itself. "sample" is the landing page example only: it carries an EXAMPLE mark, because any visitor can type any name on it.
export function CertificateSheet({ name, track, date, id, skills = [], projects = [], sample, className = '' }: { name: string; track: string; date: string; id: string; skills: string[]; projects: string[]; sample?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '')
  useFonts([name, track, ...skills, ...projects].join(' '))
  const holder = name.trim() || 'Skillstair learner'
  const shownId = sample ? 'EXAMPLE' : id
  const address = sample ? window.location.origin : `${window.location.origin}/verify/${id}`
  const qr = useMemo(() => qrSquares(address), [address])
  const qrSize = 144
  const cell = qrSize / (qr?.length || 1)

  const named = layoutName(holder)
  const trackLine = `${track} track`
  // The skills are one short line that may continue onto a second (or third) line, in smaller letters when there are many
  let skillSize = 14.5
  let skillLines = wrapWords(skills, `500 ${skillSize}px ${SANS}`, '  ·  ')
  while (skillLines.length > 2 && skillSize > 12) {
    skillSize -= 0.5
    skillLines = wrapWords(skills, `500 ${skillSize}px ${SANS}`, '  ·  ')
  }
  skillLines = skillLines.slice(0, 3)
  const projectsTop = skills.length ? 446 + skillLines.length * 22 + 28 : 424

  const sentence = `Certificate of Completion. This certifies that ${holder} has successfully completed the ${track} track at Skillstair. `
    + `${skills.length ? `Skills: ${skills.join(', ')}. ` : ''}${projects.length ? `Approved projects: ${projects.join(', ')}. ` : ''}Completed on ${longDate(date)}. Certificate ID ${shownId}.`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={sentence} className={`block h-auto w-full select-text ${className}`} style={{ touchAction: 'pan-x pan-y pinch-zoom' }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        {/* The very faint repeating word behind the page */}
        <pattern id={`${uid}word`} width="150" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <text x="0" y="22" fontFamily={HEADING} fontWeight="700" fontSize="19" fill={NAVY} fillOpacity=".035">skillstair</text>
          <text x="75" y="54" fontFamily={HEADING} fontWeight="700" fontSize="19" fill={NAVY} fillOpacity=".035">skillstair</text>
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#FAFAF8" />
      <rect x={PANEL} width={W - PANEL} height={H} fill={`url(#${uid}word)`} aria-hidden="true" />
      {/* The navy side panel: logo at the top, QR code and ID at the bottom */}
      <rect width={PANEL} height={H} fill={NAVY} />
      <g transform="translate(46 58)" aria-hidden="true">
        <g transform="scale(.46)"><Blocks fill="#FFFFFF" /></g>
        <text x="50" y="35" fontFamily={HEADING} fontWeight="700" fontSize="34" letterSpacing="-1.2" fill="#FFFFFF">skillstair</text>
      </g>
      {qr && (
        <g transform={`translate(${PANEL / 2 - qrSize / 2} 500)`}>
          <rect x="-14" y="-14" width={qrSize + 28} height={qrSize + 28} rx="10" fill="#FFFFFF" />
          <path fill={NAVY} d={qr.map((row, y) => { let out = ''; let x = 0; while (x < row.length) { if (!row[x]) { x++; continue } let end = x; while (end < row.length && row[end]) end++; out += `M${(x * cell).toFixed(2)} ${(y * cell).toFixed(2)}h${((end - x) * cell).toFixed(2)}v${cell}h-${((end - x) * cell).toFixed(2)}z`; x = end } return out }).join('')} />
        </g>
      )}
      <text x={PANEL / 2} y="688" textAnchor="middle" fontFamily={SANS} fontSize="12" fill="#A3AEC6">Scan to verify</text>
      <text x={PANEL / 2} y="737" textAnchor="middle" fontFamily={SANS} fontWeight="700" fontSize="10.5" letterSpacing="2" fill="#FB923C">CERTIFICATE ID</text>
      <text x={PANEL / 2} y="758" textAnchor="middle" fontFamily={SANS} fontWeight="600" fontSize="13" letterSpacing=".6" fill="#FFFFFF">{shownId}</text>
      {/* Who and what */}
      <text x={LEFT} y="92" fontFamily={HEADING} fontWeight="700" fontSize="16" letterSpacing="4.5" fill={NAVY}>CERTIFICATE OF COMPLETION</text>
      <rect x={LEFT} y="110" width="48" height="4" fill="#F97316" />
      <text x={LEFT} y="170" fontFamily={SANS} fontSize="16" fill={SLATE}>This certifies that</text>
      {named.lines.map((line, i) => (
        <text key={i} x={LEFT} y={named.lines.length === 1 ? 246 : 222 + i * 48} fontFamily={FORMAL} fontWeight="600" fontSize={named.size} fill={NAVY}>{line}</text>
      ))}
      <path d={`M${LEFT} 290H${LEFT + ROOM}`} stroke="#CBD2E0" />
      <text x={LEFT} y="326" fontFamily={SANS} fontSize="16" fill={SLATE}>has successfully completed the Skillstair</text>
      <text x={LEFT} y="366" fontFamily={HEADING} fontWeight="700" fontSize={fitSize([trackLine], 28, 700, HEADING)} fill={NAVY}>{trackLine}</text>
      {/* What the track covered. A part with nothing in it is left out. */}
      {skills.length > 0 && (
        <g>
          <Label y={424}>SKILLS COVERED</Label>
          {skillLines.map((line, i) => <text key={i} x={LEFT} y={450 + i * 22} fontFamily={SANS} fontWeight="500" fontSize={fitSize([line], skillSize, 500, SANS)} fill={NAVY}>{line}</text>)}
        </g>
      )}
      {projects.length > 0 && (
        <g>
          <Label y={projectsTop}>APPROVED PROJECTS</Label>
          {projects.slice(0, 3).map((project, i) => <text key={i} x={LEFT} y={projectsTop + 26 + i * 23} fontFamily={SANS} fontWeight="500" fontSize={fitSize([project], 14.5, 500, SANS)} fill={NAVY}>{project}</text>)}
        </g>
      )}
      {/* The signature, the completion date and the address to check it */}
      <text x={LEFT} y="664" fontFamily={SIGNATURE} fontSize="50" fill="#1B2B5C">Faridat Akindele</text>
      <path d={`M${LEFT} 678H${LEFT + 250}M${LEFT + ROOM - 250} 678H${LEFT + ROOM}`} stroke={NAVY} />
      <text x={LEFT} y="700" fontFamily={SANS} fontWeight="700" fontSize="13" fill={NAVY}>Faridat Akindele</text>
      <text x={LEFT} y="718" fontFamily={SANS} fontSize="12.5" fill={SLATE}>Founder, Skillstair</text>
      <text x={LEFT + ROOM - 250} y="664" fontFamily={HEADING} fontWeight="600" fontSize="18" fill={NAVY}>{longDate(date)}</text>
      <text x={LEFT + ROOM - 250} y="700" fontFamily={SANS} fontSize="12.5" fill={SLATE}>Date of completion</text>
      <text x={LEFT} y="758" fontFamily={SANS} fontSize="11.5" fill={SLATE}>Verify this certificate at {sample ? window.location.host : `${window.location.host}/verify/${id}`}</text>
      {sample && <text transform={`rotate(-18 ${(W + PANEL) / 2} ${H / 2})`} x={(W + PANEL) / 2} y={H / 2 + 50} textAnchor="middle" fontFamily={SANS} fontWeight="800" fontSize="132" letterSpacing="10" fill={NAVY} fillOpacity=".07" aria-hidden="true">EXAMPLE</text>}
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
      <span className="font-heading text-[24px] font-semibold tracking-tighter">skillstair</span>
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
      <p className="text-base leading-normal text-muted">Anyone can check this certificate is real: <a href={verifyUrl} className="link [overflow-wrap:anywhere]">{verifyUrl}</a></p>
    </div>
  )
}

// Certificate: your progress towards it and the certificate itself (private), or the public check page (/verify/ID)
export default function Certificate() {
  const { id } = useParams()
  const { data, error, reload } = useGet(id ? `/api/verify/${id}` : '/api/certificate')
  const [problem, setProblem] = useState('')
  const [party, setParty] = useState(false) // true right after the learner gets the certificate: confetti, once
  useTitle(id ? 'Check a certificate' : 'Your certificate')

  // A public check of an ID we do not know
  if (id && error) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:py-14">
        <Logo />
        <section role="alert" className="card flex flex-col items-start gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-danger-tint text-danger-text"><ShieldAlert size={24} aria-hidden="true" /></span>
          <h1 className="h2">We couldn't find this certificate</h1>
          <p className="text-base leading-normal text-muted">There is no Skillstair certificate with the ID <b className="[overflow-wrap:anywhere] text-ink">{id.toUpperCase().slice(0, 40)}</b>. Check the ID, or scan the QR code on the certificate again. A real ID looks like SKL-7K3M-9QXD-4T2P.</p>
          <Link to="/" className="btn-outline">Go to Skillstair</Link>
        </section>
      </div>
    )
  }
  if (error) return <div className="page-narrow p-5"><LoadError text={error} retry={reload} /><Link to="/" className="link">Go to Skillstair</Link></div>
  if (!data) return <div className="flex flex-col gap-3 p-5" role="status" aria-label="Getting things ready..."><div className="h-9 w-1/2 rounded-xl skeleton" /><div className="aspect-[297/210] rounded-xl skeleton" /><div className="h-24 rounded-2xl skeleton" /></div>
  const cert = id ? { id: id.toUpperCase(), date: data.date } : data.certificate
  // Test mode has no real ID, so its certificate shows an empty one (the note under it says it is a preview)
  const printedId = cert?.preview ? 'SKL-XXXX-XXXX-XXXX' : cert?.id

  // Gets the certificate once every rule is met
  async function claim() {
    try {
      setProblem('')
      await send('POST', '/api/certificate')
      setParty(true)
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
            <div><dt className="eyebrow">Awarded to</dt><dd className="font-heading text-section font-semibold">{data.name}</dd></div>
            <div><dt className="eyebrow">Track</dt><dd className="font-heading text-section font-semibold">{data.track}</dd></div>
            <div><dt className="eyebrow">Issued on</dt><dd className="text-base">{longDate(data.date)}</dd></div>
            <div><dt className="eyebrow">Certificate ID</dt><dd className="text-base [overflow-wrap:anywhere]">{cert.id}</dd></div>
          </dl>
          <p className="text-sm leading-normal text-muted">Skillstair checked this ID against its own records. This page only shows what is printed on the certificate.</p>
        </section>
        <div className="certificate-print overflow-hidden rounded-md ring-1 ring-night/20">
          <CertificateSheet name={data.name} track={data.track} date={data.date} id={cert.id} skills={data.skills} projects={data.projects} />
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
      {party && cert && <Confetti />}
      <div className="print:hidden">
        <h1 className="h1">Your certificate</h1>
        {!cert && <p className="mt-1 text-muted">{data.earned ? 'You met all the rules. Get your certificate now.' : 'Meet all the rules and your certificate shows up here.'}</p>}
      </div>

      {cert && (
        <>
          <div className="certificate-print overflow-hidden rounded-md ring-1 ring-night/20">
            <CertificateSheet name={data.name} track={data.track} date={cert.date} id={printedId} skills={data.skills} projects={data.projects} />
          </div>
          <p className="-mt-2 text-center text-sm text-muted sm:hidden print:hidden">Pinch the certificate to zoom in, or turn your phone sideways.</p>
        </>
      )}
      {cert?.preview && <p className="text-base text-muted print:hidden">Test mode preview. It is not saved, so the check page cannot confirm it.</p>}
      {cert?.preview && <button type="button" onClick={() => printCertificate(data.name, printedId)} className="btn-outline print:hidden sm:self-start sm:px-6"><Download size={20} aria-hidden="true" />Download PDF</button>}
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
