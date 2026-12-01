#!/usr/bin/env node
// สร้างคลังหนังสือทดสอบจำนวนมาก (ค่าเริ่มต้น 1,000 เล่ม / 24 ชั้น) ลงโฟลเดอร์นอก repo เพื่อทดสอบประสิทธิภาพ
// ใช้: node scripts/make-large-library.mjs [--out <dir>] [--books 1000] [--shelves 24]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function argValue(flag, fallback) {
  const idx = process.argv.indexOf(flag)
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1]
  return fallback
}

const outDir = path.resolve(argValue('--out', path.join(os.tmpdir(), 'bookshelf-large-library')))
const bookCount = Math.max(1, Number.parseInt(argValue('--books', '1000'), 10) || 1000)
const shelfCount = Math.max(1, Number.parseInt(argValue('--shelves', '24'), 10) || 24)

const repoRoot = path.resolve(process.cwd())
const relativeToRepo = path.relative(repoRoot, outDir)
if (relativeToRepo === '' || (!relativeToRepo.startsWith('..') && !path.isAbsolute(relativeToRepo))) {
  console.error(`ปฏิเสธการสร้างข้อมูลทดสอบใน repo (${outDir}) — กรุณาระบุ --out นอกโฟลเดอร์โปรเจกต์`)
  process.exit(1)
}

const SHELF_NAMES = [
  'ผจญภัย', 'สืบสวนสอบสวน', 'วรรณกรรมคลาสสิก', 'แฟนตาซี', 'นิยายอิงประวัติศาสตร์', 'เรื่องสั้นร่วมสมัย',
  'วิทยาศาสตร์และอนาคต', 'ลึกลับเขย่าขวัญ', 'กำลังภายใน', 'สารคดีและบันทึกเดินทาง', 'รักโรแมนติก', 'ปรัชญาและข้อคิด',
  'ชีวิตประจำวัน', 'เหนือธรรมชาติ', 'นิยายแปลเอเชีย', 'นิยายแปลตะวันตก', 'เรื่องเล่าจากป่า', 'บทละครและบทสนทนา',
  'เยาวชน', 'ตลกขบขัน', 'จิตวิทยา', 'ประวัติบุคคล', 'บทกวี', 'หนังสือใหม่',
]
const COLORS = ['#6f2130', '#4d746d', '#162c55', '#d36e5d', '#626a49', '#365943', '#3b2f4a', '#2f4d5c']
const AUTHORS = ['ผู้เขียน ก.', 'ผู้เขียน ข.', 'ผู้เขียน ค.', 'ผู้เขียน ง.', 'ผู้เขียน จ.', 'ผู้เขียน ฉ.']

fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

const shelves = Array.from({ length: shelfCount }, (_, index) => {
  const n = index + 1
  const id = `shelf-${String(n).padStart(2, '0')}`
  const baseName = SHELF_NAMES[index % SHELF_NAMES.length]
  const name = index < SHELF_NAMES.length ? baseName : `${baseName} ${Math.floor(index / SHELF_NAMES.length) + 1}`
  return { id, name, order: n }
})

const placements = {}
const unplacedTail = Math.min(10, Math.floor(bookCount / 10))
const width = Math.max(4, String(bookCount).length)

const charactersJson = JSON.stringify(
  {
    a: { name: 'ตัวละคร เอ', short: 'เอ', color: '#2f6f4e', side: 'left' },
    b: { name: 'ตัวละคร บี', short: 'บี', color: '#3f5f8f', side: 'right' },
  },
  null,
  2,
)

for (let i = 1; i <= bookCount; i += 1) {
  const slug = `book-${String(i).padStart(width, '0')}`
  const title = `นิยายทดสอบ เล่มที่ ${i}`
  const author = AUTHORS[(i - 1) % AUTHORS.length]
  const coverColor = COLORS[(i - 1) % COLORS.length]

  const bookDir = path.join(outDir, slug)
  const chaptersDir = path.join(bookDir, 'chapters')
  fs.mkdirSync(chaptersDir, { recursive: true })

  fs.writeFileSync(
    path.join(bookDir, 'book.json'),
    JSON.stringify({ title, author, language: 'th', coverColor }, null, 2),
    'utf-8',
  )
  fs.writeFileSync(path.join(bookDir, 'characters.json'), charactersJson, 'utf-8')

  const entries = [1, 2].map((ch) => ({
    id: `v1-c${ch}`,
    volume: 1,
    volumeTitle: 'เล่ม 1',
    chapter: ch,
    bookChapter: 1,
    title: `บทที่ 1 · ช่วงที่ ${ch}`,
  }))
  fs.writeFileSync(
    path.join(bookDir, 'index.json'),
    JSON.stringify({ title, author, chapters: entries }, null, 2),
    'utf-8',
  )

  for (const entry of entries) {
    const chapter = {
      ...entry,
      sourcePages: [entry.chapter],
      blocks: [
        { type: 'narration', text: `เนื้อหาจำลองของ ${title} ช่วงที่ ${entry.chapter}` },
        { type: 'dialogue', speaker: 'a', text: `เริ่มต้นช่วงที่ ${entry.chapter} แล้วนะ` },
        { type: 'dialogue', speaker: 'b', text: 'รับทราบ เดินเรื่องต่อได้เลย' },
      ],
    }
    fs.writeFileSync(path.join(chaptersDir, `${entry.id}.json`), JSON.stringify(chapter), 'utf-8')
  }

  if (i <= bookCount - unplacedTail) {
    const primary = shelves[(i - 1) % shelfCount].id
    const list = [primary]
    if (shelfCount > 1 && i % 5 === 0) {
      const secondary = shelves[(i + 6) % shelfCount].id
      if (secondary !== primary) list.push(secondary)
    }
    placements[slug] = list
  }
}

fs.writeFileSync(
  path.join(outDir, 'shelves.json'),
  JSON.stringify({ shelves, placements }, null, 2),
  'utf-8',
)

console.log(`สร้างคลังทดสอบแล้ว: ${bookCount} เล่ม · ${shelfCount} ชั้น → ${outDir}`)
console.log(`ตรวจเนื้อหา: LIBRARY_DIR=${outDir} npm run check:content`)
console.log(`เปิดดู:       SITE_V2=1 LIBRARY_DIR=${outDir} npm run start`)
