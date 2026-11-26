import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import SiteReader from '@/components/site/SiteReader'
import { resolveCharacter } from '@/lib/characters'
import { getBooksForRequest, getChaptersForRequest, getCharacters, getIndexForRequest } from '@/lib/content'
import { isSiteV2 } from '@/lib/site-v2'

interface ReadPageProps {
  params: Promise<{ book: string; id: string }>
}

export async function generateMetadata({ params }: ReadPageProps): Promise<Metadata> {
  if (!isSiteV2()) return {}
  const { book, id } = await params
  const title = (await getBooksForRequest()).find((item) => item.slug === book)?.title
  const entry = (await getIndexForRequest(book)).chapters.find((item) => item.id === id)
  return title && entry ? { title: `${entry.title} · ${title}` } : {}
}

// หน้าอ่านทีละช่วงของเว็บใหม่ — logic เดียวกับ /b/[book]/[id] แต่อ่านตอน request
export default async function ReadPage({ params }: ReadPageProps) {
  if (!isSiteV2()) notFound()
  const { book, id } = await params
  const info = (await getBooksForRequest()).find((item) => item.slug === book)
  if (!info) notFound()

  const index = await getIndexForRequest(book)
  // ไฟล์ตอนค้างที่ไม่อยู่ใน index.json → ไม่มีตำแหน่งในสารบัญ ถือว่าไม่มีตอนนี้
  const entry = index.chapters.find((item) => item.id === id)
  if (!entry) notFound()
  const [chapter] = await getChaptersForRequest(book, [id])
  if (!chapter) notFound()

  const characters = getCharacters(book)
  const speakerKeys = new Set<string>()
  for (const block of chapter.blocks) {
    if (block.type === 'dialogue' || block.type === 'thought') speakerKeys.add(block.speaker)
  }
  const resolvedSpeakers = Object.fromEntries(
    Array.from(speakerKeys, (key) => [key, resolveCharacter(book, key, characters)]),
  )

  return (
    <SiteReader
      book={book}
      bookTitle={index.title || info.title}
      chapter={entry}
      chapters={index.chapters}
      blocks={chapter.blocks}
      resolvedSpeakers={resolvedSpeakers}
    />
  )
}
