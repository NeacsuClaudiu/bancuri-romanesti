// Parses the raw Romanian jokes archive into a structured JSON database.
// Input : ../../bancuri_romanesti.txt (or BANCURI_SRC env override)
// Output: public/data/jokes.json  { generatedAt, categories[], jokes[] }
//
// The archive is organized as:
//   ============================================================
//   <Category name> (<N> bancuri)
//   ============================================================
//   --- Banc 1 ---
//   <joke lines...>
//   --- Banc 2 ---
//   ...
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DATA_DIR = resolve(ROOT, 'src-data')

// Toate arhivele .txt din src-data/ sunt citite și îmbinate automat.
// Ca să adaugi bancuri noi: pune un fișier .txt nou în src-data/ și rulează `npm run parse`.
// (BANCURI_SRC poate forța o singură arhivă anume, pentru testare.)
let SOURCES = []
if (process.env.BANCURI_SRC && existsSync(process.env.BANCURI_SRC)) {
  SOURCES = [process.env.BANCURI_SRC]
} else if (existsSync(DATA_DIR)) {
  SOURCES = readdirSync(DATA_DIR)
    .filter((f) => f.toLowerCase().endsWith('.txt'))
    .sort()
    .map((f) => resolve(DATA_DIR, f))
}
// Fallback la arhiva originală dacă src-data/ e gol.
if (!SOURCES.length) {
  const legacy = ['D:/Descarcari/bancuri_romanesti.txt', resolve(ROOT, '..', '..', 'Descarcari', 'bancuri_romanesti.txt')]
  SOURCES = legacy.filter((p) => existsSync(p)).slice(0, 1)
}

if (!SOURCES.length) {
  console.error('❌ Nu găsesc nicio arhivă .txt în src-data/. Pune un fișier acolo și reîncearcă.')
  process.exit(1)
}

const OUT_DIR = resolve(ROOT, 'public', 'data')
const OUT = resolve(OUT_DIR, 'jokes.json')

// ---- Category display metadata ---------------------------------------------
// Maps raw archive names -> {id, name (with diacritics), emoji, gradient, color}
// Some raw categories are merged (e.g. "Animale 2" into "Animale").
const CATEGORY_META = {
  'Bancuri cu Alinuta': { id: 'alinuta', name: 'Alinuța', emoji: '👧', color: '#ff5db1' },
  'Bancuri cu Animale': { id: 'animale', name: 'Animale', emoji: '🐾', color: '#2dd4bf' },
  'Bancuri cu Animale 2': { id: 'animale', name: 'Animale', emoji: '🐾', color: '#2dd4bf' },
  'Bancuri cu Ardeleni': { id: 'ardeleni', name: 'Ardeleni', emoji: '🏔️', color: '#38bdf8' },
  'Bancuri din Armata': { id: 'armata', name: 'Armată', emoji: '🪖', color: '#84cc16' },
  'Bancuri cu Betivi': { id: 'betivi', name: 'Bețivi', emoji: '🍺', color: '#f59e0b' },
  'Bancuri cu Blonde': { id: 'blonde', name: 'Blonde', emoji: '👱‍♀️', color: '#f472b6' },
  'Bancuri cu Bula': { id: 'bula', name: 'Bulă', emoji: '😜', color: '#7c3aed' },
  'Bancuri cu Calculatoare': { id: 'it', name: 'IT & Calculatoare', emoji: '💻', color: '#06b6d4' },
  'Culmi': { id: 'culmi', name: 'Culmi', emoji: '🎯', color: '#ef4444' },
  'Bancuri cu Ion si Maria': { id: 'ion-maria', name: 'Ion și Maria', emoji: '💑', color: '#fb7185' },
  'Bancuri cu Ion si Maria 2': { id: 'ion-maria', name: 'Ion și Maria', emoji: '💑', color: '#fb7185' },
  'Bancuri Diverse': { id: 'diverse', name: 'Diverse', emoji: '🎲', color: '#8b5cf6' },
  'Bancuri Deochiate': { id: 'deochiate', name: 'Deochiate', emoji: '🔞', color: '#e11d48' },
  'Bancuri cu Moldoveni': { id: 'moldoveni', name: 'Moldoveni', emoji: '🌻', color: '#eab308' },
  'Bancuri cu Olteni': { id: 'olteni', name: 'Olteni', emoji: '🌶️', color: '#f97316' },
  'Bancuri Politice': { id: 'politica', name: 'Politică', emoji: '🏛️', color: '#64748b' },
  'Bancuri cu Politisti': { id: 'politisti', name: 'Polițiști', emoji: '👮', color: '#3b82f6' },
  'Bancuri cu Popi': { id: 'popi', name: 'Popi', emoji: '⛪', color: '#a855f7' },
}

function fallbackMeta(rawName) {
  const clean = rawName.replace(/\s*\(\d+\s*bancuri\)\s*$/i, '').trim()
  const id = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return { id: id || 'diverse', name: clean, emoji: '😄', color: '#7c3aed' }
}

// ---- Read & split by category ----------------------------------------------
// Îmbină toate arhivele. Categoriile cu același nume se contopesc automat
// (după id), iar dedup-ul de la final elimină bancurile care se repetă între arhive.
const raw = SOURCES.map((p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n'))
  .join('\n\n============================================================\n\n')
const lines = raw.split('\n')

const SEP = /^={5,}\s*$/
const HEADER = /^(.+?)\s*\((\d+)\s*bancuri\)\s*$/i
const BANC = /^---\s*Banc\s+\d+\s*---\s*$/i

// Walk the file, tracking the current category and collecting joke blocks.
const rawCategories = new Map() // id -> {meta, jokes: string[][]}
let currentMetaKey = null
let currentBlock = null // string[] accumulating a single joke

function flushBlock() {
  if (currentBlock && currentMetaKey) {
    const cat = rawCategories.get(currentMetaKey)
    if (cat) cat.jokes.push(currentBlock)
  }
  currentBlock = null
}

for (let i = 0; i < lines.length; i++) {
  const line = lines[i]

  // Detect a category header: a line matching HEADER that sits between separators.
  const headerMatch = line.match(HEADER)
  const prevSep = i > 0 && SEP.test(lines[i - 1])
  const nextSep = i < lines.length - 1 && SEP.test(lines[i + 1])
  if (headerMatch && (prevSep || nextSep) && !BANC.test(line)) {
    flushBlock()
    const rawName = line.trim()
    const meta = CATEGORY_META[headerMatch[1].trim()] || fallbackMeta(rawName)
    currentMetaKey = meta.id
    if (!rawCategories.has(meta.id)) {
      rawCategories.set(meta.id, { meta, jokes: [] })
    }
    continue
  }

  if (SEP.test(line)) continue

  if (BANC.test(line)) {
    flushBlock()
    currentBlock = []
    continue
  }

  if (currentBlock) currentBlock.push(line)
}
flushBlock()

// ---- Clean a joke block into text ------------------------------------------
function cleanJoke(blockLines) {
  // Trim leading/trailing empty lines.
  let arr = blockLines.slice()
  while (arr.length && arr[0].trim() === '') arr.shift()
  while (arr.length && arr[arr.length - 1].trim() === '') arr.pop()
  if (!arr.length) return null

  // Normalize whitespace per line, drop leading "I:"/"R:" markers (question/answer).
  arr = arr.map((l) => l.replace(/\s+$/g, '').replace(/^\s+/g, (m) => (m.length > 2 ? '  ' : m)))

  let hadQA = false
  const cleaned = arr.map((l) => {
    const t = l.trim()
    if (/^I\s*:/.test(t)) {
      hadQA = true
      return t.replace(/^I\s*:\s*/, '')
    }
    if (/^R\s*:/.test(t)) {
      hadQA = true
      return t.replace(/^R\s*:\s*/, '')
    }
    return l
  })

  const text = cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!text) return null
  return { text, isQA: hadQA }
}

// ---- Build final structures ------------------------------------------------
const categories = []
const jokes = []
let globalIndex = 0

// Preserve archive order for categories.
for (const { meta, jokes: blocks } of rawCategories.values()) {
  let catCount = 0
  for (const block of blocks) {
    const parsed = cleanJoke(block)
    if (!parsed) continue
    // Skip degenerate 1-2 char fragments.
    if (parsed.text.replace(/\s/g, '').length < 3) continue
    const id = `j${globalIndex}`
    jokes.push({
      id,
      c: meta.id, // category id
      t: parsed.text, // text
      q: parsed.isQA ? 1 : 0, // question/answer style flag
    })
    globalIndex++
    catCount++
  }
  categories.push({
    id: meta.id,
    name: meta.name,
    emoji: meta.emoji,
    color: meta.color,
    count: catCount,
  })
}

// De-duplicate. Cheia ignoră diacriticele, majusculele, punctuația și spațiile,
// deci prinde și „aceeași glumă scrisă puțin diferit", nu doar copiile identice.
function dedupKey(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // scoate diacriticele
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ') // punctuație / linii noi -> spațiu
    .replace(/\s+/g, ' ')
    .trim()
}

const seen = new Set()
const deduped = []
let removed = 0
for (const j of jokes) {
  const key = dedupKey(j.t)
  if (key.length < 3 || seen.has(key)) {
    removed++
    continue
  }
  seen.add(key)
  deduped.push(j)
}

// Categorii noi (2026-12-10) pentru bancurile care stăteau în „Diverse" sau în
// categoria greșită. Mutările sunt în src-data/categorii.json, cu aceeași cheie ca
// la corecturi (sha1 al textului original), deci se aplică înainte de corecturi.
const EXTRA_CATEGORIES = [
  { id: 'doctori', name: 'Doctori', emoji: '🩺', color: '#10b981' },
  { id: 'scoala', name: 'Școală', emoji: '🎒', color: '#6366f1' },
  { id: 'casnicie', name: 'Soț și soție', emoji: '💍', color: '#ec4899' },
  { id: 'copii', name: 'Copii', emoji: '🧒', color: '#22c55e' },
  { id: 'natiuni', name: 'Națiuni', emoji: '🌍', color: '#0ea5e9' },
  { id: 'rai-iad', name: 'Rai și iad', emoji: '😇', color: '#facc15' },
]
// „Diverse" și „Deochiate" stau la finalul listei; temele noi intră înaintea lor.
for (const id of ['diverse', 'deochiate']) {
  const i = categories.findIndex((c) => c.id === id)
  if (i >= 0) categories.push(...categories.splice(i, 1))
}
for (const c of EXTRA_CATEGORIES) {
  if (categories.some((x) => x.id === c.id)) continue
  const at = categories.findIndex((x) => x.id === 'diverse') // noile categorii stau înaintea lui „Diverse"
  categories.splice(at < 0 ? categories.length : at, 0, { ...c, count: 0 })
}
const CAT_FILE = resolve(DATA_DIR, 'categorii.json')
let moved = 0
let dropped = 0
if (existsSync(CAT_FILE)) {
  const moves = JSON.parse(readFileSync(CAT_FILE, 'utf8')).moves || {}
  const known = new Set(categories.map((c) => c.id))
  for (let i = deduped.length - 1; i >= 0; i--) {
    const j = deduped[i]
    const c = moves[createHash('sha1').update(j.t).digest('hex')]
    if (c === 'sterge') {
      // intrări care nu sunt bancuri (litere la întâmplare, fragmente)
      deduped.splice(i, 1)
      dropped++
    } else if (c && known.has(c) && c !== j.c) {
      j.c = c
      moved++
    }
  }
}

// Corecturi de limbă (diacritice + greșeli de scriere), făcute o dată pe toată arhiva
// (2026-12-09). Cheia e sha1 al textului original al bancului, deci se aplică doar
// bancului exact pentru care a fost scrisă; bancurile noi rămân neatinse.
// Originalele: src-data/original/. Generat din work-corectari/ (merge.mjs, merge-cat.mjs).
const FIX_FILE = resolve(DATA_DIR, 'corectari.json')
let fixed = 0
if (existsSync(FIX_FILE)) {
  const fixes = JSON.parse(readFileSync(FIX_FILE, 'utf8')).fixes || {}
  for (const j of deduped) {
    const f = fixes[createHash('sha1').update(j.t).digest('hex')]
    if (f != null) {
      j.t = f
      fixed++
    }
  }
}

// Recompute category counts after de-dup.
const countById = {}
for (const j of deduped) countById[j.c] = (countById[j.c] || 0) + 1
for (const c of categories) c.count = countById[c.id] || 0

const db = {
  generatedAt: new Date().toISOString(),
  total: deduped.length,
  categories: categories.filter((c) => c.count > 0),
  jokes: deduped,
}

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(OUT, JSON.stringify(db))

const sizeKb = (Buffer.byteLength(JSON.stringify(db)) / 1024).toFixed(0)
console.log(`✅ ${SOURCES.length} arhivă(e): ${SOURCES.map((p) => p.split(/[\\/]/).pop()).join(', ')}`)
console.log(`✅ ${jokes.length} bancuri citite, ${removed} duplicate eliminate`)
console.log(`✅ ${moved} bancuri mutate în altă categorie, ${dropped} intrări care nu sunt bancuri scoase (categorii.json)`)
console.log(`✅ ${fixed} bancuri cu corecturi de limbă aplicate (corectari.json)`)
console.log(`✅ ${db.total} bancuri unice în ${db.categories.length} categorii -> jokes.json (${sizeKb} KB)`)
console.log(
  'Categorii:\n' +
    db.categories.map((c) => `   ${c.emoji}  ${c.name.padEnd(20)} ${c.count}`).join('\n')
)
