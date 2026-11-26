'use client'

import { useCallback } from 'react'
import Link from 'next/link'
import ChapterBody from '@/components/chat/ChapterBody'
import { useFontSizeAnchor } from '@/hooks/useFontSizeAnchor'
import { useReadingProgress } from '@/hooks/useReadingProgress'
import { useSettings } from '@/hooks/useSettings'
import type { ResolvedCharacter } from '@/lib/characters'
import { bookHref, chapterHref } from '@/lib/routes'
import type { Block, IndexEntry } from '@/lib/types'

interface SiteReaderProps {
  book: string
  bookTitle: string
  chapter: IndexEntry
  chapters: IndexEntry[]
  blocks: Block[]
  resolvedSpeakers: Record<string, ResolvedCharacter>
}

// หน้าอ่านตามร่าง (SITE_V2): แถบบน = กลับหน้าเล่ม · สารบัญช่วง · ขนาดตัวอักษร · แถบความคืบหน้าในเล่ม
// เนื้อหาใช้ ChapterBody เดิม; progress/ขนาดตัวอักษรเก็บผ่าน hooks + storage.ts เดิม (คีย์เดียวกับหน้า /b/)
export default function SiteReader({ book, bookTitle, chapter, chapters, blocks, resolvedSpeakers }: SiteReaderProps) {
  const { settings, update } = useSettings()
  const { captureAnchor, restoreAnchor } = useFontSizeAnchor()
  useReadingProgress(book, chapter.id)

  const position = chapters.findIndex((entry) => entry.id === chapter.id)
  const prev = position > 0 ? chapters[position - 1] : undefined
  const next = position >= 0 ? chapters[position + 1] : undefined
  const large = settings.fontSize === 'lg' || settings.fontSize === 'xl'

  const toggleSize = useCallback(() => {
    captureAnchor()
    update({ fontSize: large ? 'md' : 'lg' })
    restoreAnchor()
  }, [captureAnchor, restoreAnchor, update, large])

  return (
    <div className="paper-reader min-h-dvh bg-paper text-ink">
      <header className="sticky top-0 z-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-hairline bg-paper/95 px-4 py-2.5 backdrop-blur sm:grid-cols-[1fr_auto_1fr] sm:px-7">
        <Link
          href={bookHref(book, true)}
          aria-label={`กลับไปหน้าเล่ม ${bookTitle}`}
          className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink no-underline"
        >
          <span aria-hidden="true">←</span>
          <span className="hidden truncate sm:inline">{bookTitle}</span>
        </Link>
        <details className="group relative min-w-0 justify-self-center" key={chapter.id}>
          <summary className="cursor-pointer list-none truncate rounded-full px-3.5 py-1.5 text-sm font-semibold hover:bg-paper-deep group-open:bg-paper-deep [&::-webkit-details-marker]:hidden">
            {chapter.title} <span className="text-ink-soft">▾</span>
          </summary>
          <ol className="absolute left-1/2 top-[calc(100%+8px)] max-h-[60vh] w-[min(320px,calc(100vw-32px))] -translate-x-1/2 list-none overflow-y-auto rounded-2xl border border-hairline bg-paper-light p-1.5 shadow-lg">
            {chapters.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={chapterHref(book, entry.id, true)}
                  aria-current={entry.id === chapter.id ? 'page' : undefined}
                  className="block rounded-xl px-3 py-2 text-sm text-ink no-underline hover:bg-paper-deep aria-[current=page]:bg-paper-deep"
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ol>
        </details>
        <button
          type="button"
          onClick={toggleSize}
          aria-label="สลับขนาดตัวอักษร"
          className="justify-self-end rounded-full border border-hairline px-3 py-1.5 text-sm font-semibold"
        >
          {large ? 'ก−' : 'ก+'}
        </button>
        <div
          role="progressbar"
          aria-label="ความคืบหน้าในเล่ม"
          aria-valuemin={0}
          aria-valuemax={chapters.length}
          aria-valuenow={position + 1}
          className="absolute inset-x-0 -bottom-px h-0.5"
        >
          <span
            className="block h-full bg-[#b5533c] transition-[width] duration-300"
            style={{ width: `${((position + 1) / Math.max(chapters.length, 1)) * 100}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-[min(40rem,calc(100%-32px))] pb-20 pt-7">
        <h1 className="sr-only">{chapter.title}</h1>
        <ChapterBody blocks={blocks} resolvedSpeakers={resolvedSpeakers} />

        <nav className="mt-9 flex items-stretch justify-between gap-4">
          {prev ? (
            <Link href={chapterHref(book, prev.id, true)} className="self-center text-sm font-semibold text-ink-soft no-underline">
              ← ช่วงก่อนหน้า
            </Link>
          ) : (
            <span />
          )}
          <Link
            href={next ? chapterHref(book, next.id, true) : bookHref(book, true)}
            className="flex max-w-[70%] flex-col items-end rounded-2xl bg-ink px-5 py-3 text-right text-paper no-underline"
          >
            <small className="text-xs opacity-70">{next ? 'ช่วงถัดไป' : 'จบเท่าที่มีแล้ว'}</small>
            <strong className="text-[17px]">{next ? next.title : 'กลับหน้าเล่ม'}</strong>
          </Link>
        </nav>
      </main>
    </div>
  )
}
