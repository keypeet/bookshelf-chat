'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { chapterHref } from '@/lib/routes'
import { getAllProgress } from '@/lib/storage'
import type { LibraryScene } from './LibraryScene'
import type { LobbyResumeBook, LobbyShelf } from './types'
import './lobby.css'

interface LibraryViewProps {
  shelves: LobbyShelf[]
  totalBooks: number
  resumeBooks: LobbyResumeBook[]
}

interface ResumeTarget {
  title: string
  cover: string
  href: string
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

// ห้องสมุด 3D (ย้ายจาก library.tsx ของร่าง) — three โหลดเฉพาะหน้านี้ผ่าน dynamic import
// เครื่องไม่มี WebGL → พาไปหน้าสารบัญ /browse
export default function LibraryView({ shelves, totalBooks, resumeBooks }: LibraryViewProps) {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<LibraryScene | null>(null)
  const [active, setActive] = useState(Math.min(1, Math.max(0, shelves.length - 1)))
  const [ready, setReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [resume, setResume] = useState<ResumeTarget | null>(null)

  const current = shelves[Math.min(active, Math.max(0, shelves.length - 1))]

  useEffect(() => {
    const progress = getAllProgress()
    const bySlug = new Map(resumeBooks.map((book) => [book.slug, book]))
    let latest: { slug: string; title: string; cover: string; chapterId: string; readAt: number } | null = null
    for (const [slug, entry] of Object.entries(progress)) {
      if (!entry.lastChapterId) continue
      const book = bySlug.get(slug)
      if (!book) continue
      if (!latest || entry.lastReadAt > latest.readAt) {
        latest = { slug, title: book.title, cover: book.cover, chapterId: entry.lastChapterId, readAt: entry.lastReadAt }
      }
    }
    if (latest) {
      setResume({
        title: latest.title,
        cover: latest.cover,
        href: chapterHref(latest.slug, latest.chapterId, true),
      })
    }
  }, [resumeBooks])

  useEffect(() => {
    if (shelves.length === 0) return
    let cancelled = false
    let scene: LibraryScene | null = null

    async function start() {
      if (!hasWebGL()) {
        router.replace('/browse')
        return
      }
      const { LibraryScene, serifStack } = await import('./LibraryScene')
      await document.fonts.load(`600 42px ${serifStack()}`, 'ชั้น').catch(() => undefined)
      await document.fonts.ready
      if (cancelled || !canvasRef.current) return

      const initial = Math.min(1, shelves.length - 1)
      setActive(initial)
      try {
        scene = new LibraryScene(canvasRef.current, shelves, initial, {
          onActive: setActive,
          onLeave: () => setLeaving(true),
          onEnter: (index) => router.push(`/shelf/${shelves[index].id}`),
          onReady: () => setReady(true),
        })
        sceneRef.current = scene
      } catch {
        router.replace('/browse')
      }
    }

    void start()
    return () => {
      cancelled = true
      scene?.dispose()
      sceneRef.current = null
    }
  }, [shelves, router])

  return (
    <main className={`lobby${ready ? ' is-ready' : ''}${leaving ? ' is-leaving' : ''}`}>
      <canvas
        ref={canvasRef}
        className="lobby__canvas"
        tabIndex={0}
        role="application"
        aria-label={`ห้องสมุดสามมิติ ${shelves.length} ชั้น ใช้ปุ่มลูกศรซ้ายขวาเลือกชั้น กด Enter เพื่อเข้า`}
      />

      <header className="lobby__bar">
        <span className="lobby__mark">ชั้นหนังสือแชท</span>
        <nav>
          {resume ? (
            <Link className="lobby__resume" href={resume.href} aria-label={`อ่านต่อ ${resume.title}`}>
              <i style={{ background: resume.cover }} aria-hidden="true" />
              <span>
                <small>อ่านต่อ</small>
                {resume.title}
              </span>
            </Link>
          ) : null}
          <Link href="/browse">สารบัญ</Link>
          <Link href="/studio">สตูดิโอ</Link>
        </nav>
      </header>

      {current ? (
        <section className="lobby__caption" key={current.id}>
          <p className="lobby__kicker">ห้องสมุด · {totalBooks.toLocaleString()} เล่ม</p>
          <h1>{current.name}</h1>
          <p className="lobby__note">{current.count.toLocaleString()} เล่ม</p>
          <button type="button" className="lobby__enter" onClick={() => sceneRef.current?.enter(active)}>
            <span>เดินเข้าไปที่ชั้นนี้</span>
            <span aria-hidden="true">→</span>
          </button>
        </section>
      ) : (
        <section className="lobby__caption">
          <h1>ยังไม่มีชั้น</h1>
          <p className="lobby__note">สร้างชั้นแรกได้ที่สตูดิโอ</p>
          <div className="mt-[22px] flex flex-wrap gap-3 pointer-events-auto">
            <Link className="lobby__enter !mt-0 no-underline" href="/studio">
              <span>ไปสตูดิโอ</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              className="inline-flex min-h-12 items-center rounded-full border border-[#f3e9d6]/40 px-5 text-[15px] font-semibold text-[#f3e9d6] no-underline hover:border-[#f3e9d6]"
              href="/browse"
            >
              ดูสารบัญ
            </Link>
          </div>
        </section>
      )}

      {shelves.length > 0 ? (
        <nav className="lobby__pager" aria-label="เลือกชั้น">
          <button
            type="button"
            aria-label="ชั้นก่อนหน้า"
            disabled={active === 0}
            onClick={() => sceneRef.current?.setActive(active - 1)}
          >
            ←
          </button>
          <span aria-live="polite">
            ชั้น <b>{active + 1}</b> / {shelves.length}
          </span>
          <button
            type="button"
            aria-label="ชั้นถัดไป"
            disabled={active === shelves.length - 1}
            onClick={() => sceneRef.current?.setActive(active + 1)}
          >
            →
          </button>
          <Link href="/browse">ดูทุกชั้นและค้นหา</Link>
        </nav>
      ) : null}

      <p className="lobby__hint" aria-hidden="true">
        ชี้ที่ตู้เพื่อเลือก · ลากหรือเลื่อนเพื่อหมุนห้อง · คลิกเพื่อเดินเข้าไป
      </p>

      <div className="lobby__veil" aria-hidden="true" />
    </main>
  )
}
