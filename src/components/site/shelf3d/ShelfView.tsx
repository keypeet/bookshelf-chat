'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ShelfEngine, ShelfMode } from './ShelfEngine'
import { siteConfig } from './site-config'
import type { CatalogBook } from './types'
import './shelf.css'

export interface ShelfRange {
  label: string
  prev: string | null
  next: string | null
}

interface ShelfViewProps {
  books: CatalogBook[]
  shelfName: string
  range: ShelfRange | null
  listHref: string
}

function ArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <span aria-hidden="true" className={`arrow-icon arrow-icon--${direction}`}>
      <span />
    </span>
  )
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

// ชั้น 3D หนึ่งช่วง (ย้ายจาก ProgressLibrary.tsx ของร่าง) — three โหลดเฉพาะหน้านี้ผ่าน dynamic import
// เครื่องไม่มี WebGL → พาไปหน้ารายการของชั้นเดียวกัน
export default function ShelfView({ books: catalog, shelfName, range, listHref }: ShelfViewProps) {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<ShelfEngine | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [mode, setMode] = useState<ShelfMode>('browse')
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('กำลังจัดชั้น')

  const activeBook = catalog[activeIndex] ?? catalog[0]
  const selectedBook = useMemo(
    () => (selectedIndex === null ? null : catalog[selectedIndex]),
    [selectedIndex, catalog],
  )
  const isFocused = mode !== 'browse'

  useEffect(() => {
    let cancelled = false
    let engine: ShelfEngine | null = null

    async function start() {
      if (!hasWebGL()) {
        router.replace(listHref)
        return
      }
      const [{ ShelfEngine }, { serif, sans }] = await Promise.all([
        import('./ShelfEngine'),
        import('./cover-art'),
      ])
      // ปกวาดด้วย canvas — ต้องโหลดฟอนต์ก่อน ไม่งั้นได้ฟอนต์สำรอง
      await Promise.allSettled([document.fonts.load(`500 40px ${serif}`), document.fonts.load(`600 25px ${sans}`)])
      await document.fonts.ready
      if (cancelled || !canvasRef.current) return

      try {
        engine = new ShelfEngine(canvasRef.current, catalog, {
          onActiveIndex: setActiveIndex,
          onMode: (nextMode, index) => {
            setMode(nextMode)
            setSelectedIndex(index)
          },
          onStatus: setStatus,
          onReady: () => setReady(true),
        })
        engineRef.current = engine
      } catch {
        router.replace(listHref)
      }
    }

    void start()
    return () => {
      cancelled = true
      engine?.dispose()
      engineRef.current = null
    }
  }, [catalog, listHref, router])

  return (
    <main className={`press-experience ${ready ? 'is-ready' : ''} ${isFocused ? 'is-focused' : 'is-browsing'}`}>
      <canvas
        ref={canvasRef}
        className="shelf-canvas"
        role="application"
        tabIndex={0}
        aria-label={`ชั้นหนังสือสามมิติ ${catalog.length} เล่ม ลากหรือใช้ปุ่มลูกศรเพื่อเลื่อน กด Enter เพื่อดึงเล่มที่เลือกมาดู`}
      />

      <header className="site-header">
        <div className="wordmark">
          <Link className="wordmark__link" href="/">
            ← ห้องสมุด
          </Link>
          <span className="wordmark__divider" />
          <span>ชั้น{shelfName}</span>
        </div>
        <div className="header-actions">
          <Link className="header-link" href="/studio">
            สตูดิโอ
          </Link>
          <Link className="header-link" href={listHref}>
            ดูเป็นรายการ
          </Link>
          {range ? (
            <div className="stretch-nav">
              {range.prev ? (
                <Link href={range.prev} aria-label="ช่วงก่อนหน้า">
                  ←
                </Link>
              ) : (
                <span aria-hidden="true">←</span>
              )}
              <span>{range.label}</span>
              {range.next ? (
                <Link href={range.next} aria-label="ช่วงถัดไป">
                  →
                </Link>
              ) : (
                <span aria-hidden="true">→</span>
              )}
            </div>
          ) : (
            <div className="edition-mark">
              <span>{catalog.length} เล่ม</span>
              <span>บนชั้นนี้</span>
            </div>
          )}
        </div>
      </header>

      <section className="browse-caption" aria-hidden={isFocused}>
        <p className="eyebrow">
          <span>{String(activeIndex + 1).padStart(2, '0')}</span>
          <span className="eyebrow__line" />
          <span>{String(catalog.length).padStart(2, '0')}</span>
        </p>
        <h1>{activeBook.shortTitle}</h1>
        <p className="browse-caption__author">{activeBook.author}</p>
        <button
          type="button"
          className="inspect-button"
          disabled={isFocused}
          onClick={() => engineRef.current?.focusBook(activeIndex)}
          aria-label={`ดู ${activeBook.title} ใกล้ ๆ`}
        >
          <span>ดึงเล่มมาดู</span>
          <span aria-hidden="true">↗</span>
        </button>
      </section>

      <button
        type="button"
        className="shelf-arrow shelf-arrow--left"
        aria-label="เล่มก่อนหน้า"
        disabled={isFocused || activeIndex === 0}
        onClick={() => engineRef.current?.browseBy(-1)}
      >
        <ArrowIcon direction="left" />
      </button>
      <button
        type="button"
        className="shelf-arrow shelf-arrow--right"
        aria-label="เล่มถัดไป"
        disabled={isFocused || activeIndex === catalog.length - 1}
        onClick={() => engineRef.current?.browseBy(1)}
      >
        <ArrowIcon direction="right" />
      </button>

      <nav className="shelf-index" aria-label="ตำแหน่งบนชั้น">
        <div className="shelf-index__ticks">
          {catalog.map((book, index) => (
            <button
              key={book.id}
              type="button"
              className={index === activeIndex ? 'is-active' : ''}
              aria-label={`เลื่อนไปที่ ${book.title}`}
              aria-current={index === activeIndex ? 'true' : undefined}
              disabled={isFocused}
              onClick={() => engineRef.current?.browseTo(index)}
            >
              <span />
            </button>
          ))}
        </div>
        <div className="input-hint" aria-hidden="true">
          <span>ลาก</span>
          <i />
          <span>เลื่อน</span>
          <i />
          <span>ปุ่มลูกศร</span>
        </div>
      </nav>

      <aside
        className="book-details"
        aria-hidden={!isFocused}
        aria-label={selectedBook ? `รายละเอียด ${selectedBook.title}` : 'รายละเอียดหนังสือ'}
      >
        {selectedBook && selectedIndex !== null ? (
          <div className="book-details__inner">
            <button type="button" className="back-button" onClick={() => engineRef.current?.returnToShelf()}>
              <ArrowIcon direction="left" />
              <span>กลับไปที่ชั้น</span>
            </button>

            <div className="book-details__position">
              <span>{String(selectedIndex + 1).padStart(2, '0')}</span>
              <span>{String(catalog.length).padStart(2, '0')}</span>
            </div>

            <div className="book-details__copy">
              <p className="eyebrow">{siteConfig.editionEyebrow}</p>
              <h2>{selectedBook.title}</h2>
              {selectedBook.author ? <p className="book-details__author">{selectedBook.author}</p> : null}
              {selectedBook.description ? (
                <p className="book-details__description">{selectedBook.description}</p>
              ) : null}
              {selectedBook.quote ? (
                <blockquote>
                  <p>“{selectedBook.quote}”</p>
                  <cite>{selectedBook.quoteBy}</cite>
                </blockquote>
              ) : null}

              <dl>
                <div>
                  <dt>รูปแบบ</dt>
                  <dd>{selectedBook.format}</dd>
                </div>
                <div>
                  <dt>สถานะ</dt>
                  <dd>{selectedBook.availability}</dd>
                </div>
              </dl>

              <Link className="official-link" href={selectedBook.url}>
                <span>{selectedBook.linkLabel ?? siteConfig.bookLinkLabel}</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </div>

            <div className="focus-controls" aria-label="วิธีดูเล่ม">
              <span>ลากเพื่อหมุน</span>
              <span>เลื่อนเพื่อซูม</span>
              <button type="button" onClick={() => engineRef.current?.resetFocusView()}>
                คืนมุมมอง
              </button>
            </div>
          </div>
        ) : null}
      </aside>

      <div className="experience-status" role="status" aria-live="polite">
        <span className="experience-status__dot" />
        <span>{status}</span>
      </div>

      <div className="loading-screen" aria-hidden={ready}>
        <div className="loading-screen__mark">
          <span />
          <span />
          <span />
        </div>
        <p>กำลังประกอบ {catalog.length} เล่ม</p>
      </div>

      <p className="independent-note">{siteConfig.independentNote}</p>

      <div className="sr-only" aria-live="polite">
        {isFocused && selectedBook
          ? `กำลังดู ${selectedBook.title} โดย ${selectedBook.author}`
          : `เลือก ${activeBook.title} โดย ${activeBook.author}`}
      </div>
    </main>
  )
}
