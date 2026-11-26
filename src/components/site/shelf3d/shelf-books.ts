import type { Book } from '@/lib/types'
import type { BookMotif, CatalogBook } from './types'

// สี/ลาย/ขนาดสันของแต่ละเล่มยังไม่มีในข้อมูลจริง — สุ่มแบบคงที่จาก slug (เล่มเดิมหน้าตาเดิมทุกครั้ง)
const PALETTE: [string, string, string][] = [
  ['#6f2130', '#d5a756', '#f4ead7'], ['#4d746d', '#e2b867', '#f3ecd9'], ['#162c55', '#c9a45c', '#efe6d2'],
  ['#d36e5d', '#2f3a4f', '#fbf1e2'], ['#626a49', '#d9b46a', '#f2ecd8'], ['#76a9c5', '#b5533c', '#10263a'],
  ['#365943', '#c7a45e', '#eee7d6'], ['#9a8ab8', '#f0b154', '#f5eedf'], ['#e8ddc6', '#a74735', '#2b2620'],
  ['#3b2f4a', '#d8a657', '#efe4d0'], ['#b8873a', '#3a2a1c', '#fff6e2'], ['#2f4d5c', '#e0b06a', '#eef0e6'],
]
const MOTIFS: BookMotif[] = [
  'lattice', 'corrosion', 'efficiency', 'network', 'boom', 'organization', 'schematic', 'flight', 'circuit',
  'orbit', 'branches', 'wave', 'runner', 'gather', 'maze', 'fracture', 'continuum', 'windows', 'steps',
]
const HEX = /^#[0-9a-f]{6}$/i

function hashOf(text: string): number {
  let hash = 0
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0
  return hash
}

export interface ShelfBookInput {
  book: Book
  chapterCount: number
  coverImage?: string
}

export function toShelfBook({ book, chapterCount, coverImage }: ShelfBookInput): CatalogBook {
  const hash = hashOf(book.slug)
  const [cover, accent, ink] = PALETTE[hash % PALETTE.length]
  return {
    id: book.slug,
    title: book.title,
    shortTitle: book.title,
    author: book.author ?? '',
    description: '',
    quote: '',
    quoteBy: '',
    format: chapterCount > 0 ? `แชท · ${chapterCount.toLocaleString()} ช่วง` : 'แชท',
    availability: chapterCount > 0 ? 'มีให้อ่าน' : 'ยังไม่มีบทให้อ่าน',
    url: `/book/${book.slug}`,
    cover: book.coverColor && HEX.test(book.coverColor) ? book.coverColor : cover,
    accent,
    ink,
    motif: MOTIFS[hash % MOTIFS.length],
    height: 2.02 + (hash % 23) / 100,
    thickness: 0.2 + (hash % 9) / 100,
    coverImage,
    readable: chapterCount > 0,
  }
}
