'use client'

// หน้าแรก Studio: หนังสือ + สถานะต่อเล่ม + ตัวกรองชั้น + ฟอร์มเพิ่ม/แก้
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { errorText, studioApi, type BookCard, type BookStatus, type ShelvesOut } from '@/lib/studio/api'
import BookForm from './BookForm'
import { btnPrimary, card, Notice, Pill, StudioNav, StudioTabs } from './ui'

function chatPill(ocr: number, chat: number) {
  if (ocr === 0) return <Pill tone="none">ยังไม่มีให้แปลง</Pill>
  if (chat === 0) return <Pill tone="none">ยังไม่ได้แปลง</Pill>
  if (chat >= ocr) return <Pill tone="ok">แปลงครบแล้ว</Pill>
  return <Pill tone="part">แปลงบางส่วน</Pill>
}

export default function StudioHome() {
  const [books, setBooks] = useState<BookCard[] | null>(null)
  const [shelvesData, setShelvesData] = useState<ShelvesOut | null>(null)
  const [statuses, setStatuses] = useState<Record<string, BookStatus>>({})
  const [editing, setEditing] = useState<string | null>(null) // slug หรือ '' = เพิ่มใหม่
  const [newVolume, setNewVolume] = useState<Record<string, number>>({})
  const [query, setQuery] = useState('')
  const [shelfFilter, setShelfFilter] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [list, shelves] = await Promise.all([studioApi.books(), studioApi.shelves()])
      setBooks(list)
      setShelvesData(shelves)
      setError(null)
      const entries = await Promise.all(list.map(async (b) => [b.slug, await studioApi.status(b.slug)] as const))
      setStatuses(Object.fromEntries(entries))
    } catch (err) {
      setError(errorText(err))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const shelfNameById = useMemo(
    () => new Map((shelvesData?.shelves ?? []).map((shelf) => [shelf.id, shelf.name])),
    [shelvesData],
  )

  const filteredBooks = useMemo(() => {
    if (!books) return null
    const needle = query.trim().toLowerCase()
    const placements = shelvesData?.placements ?? {}
    return books.filter((book) => {
      const matchesText =
        !needle ||
        book.title.toLowerCase().includes(needle) ||
        (book.author ?? '').toLowerCase().includes(needle) ||
        book.slug.toLowerCase().includes(needle)
      if (!matchesText) return false
      if (shelfFilter === 'all') return true
      const on = placements[book.slug] ?? []
      if (shelfFilter === '__none__') return on.length === 0
      return on.includes(shelfFilter)
    })
  }, [books, shelvesData, query, shelfFilter])

  const editingBook = editing ? (books?.find((b) => b.slug === editing) ?? null) : null
  const editingShelfIds = editing ? (shelvesData?.placements[editing] ?? []) : []

  return (
    <>
      <StudioNav />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-5 py-7 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] tracking-wider text-ink-soft">สตูดิโอ</p>
            <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">หนังสือ</h1>
          </div>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              setSaved(null)
              setEditing('')
            }}
          >
            + เพิ่มหนังสือ
          </button>
        </div>

        <StudioTabs current="books" />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section className={`${card} flex min-w-0 flex-col gap-3`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                placeholder="ค้นชื่อเรื่องหรือผู้เขียน"
                aria-label="ค้นหนังสือ"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-h-10 min-w-0 flex-1 basis-52 rounded-lg border border-hairline bg-[#fffdf8] px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
              <select
                aria-label="กรองตามชั้น"
                value={shelfFilter}
                onChange={(event) => setShelfFilter(event.target.value)}
                className="min-h-10 max-w-full rounded-lg border border-hairline bg-[#fffdf8] px-3 text-[14px] text-ink outline-none focus:border-ink"
              >
                <option value="all">ทุกชั้น</option>
                {(shelvesData?.shelves ?? []).map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
                <option value="__none__">ยังไม่อยู่บนชั้น</option>
              </select>
            </div>

            {error ? <Notice tone="error">{error}</Notice> : null}
            {books === null && !error ? <p className="text-[14px] text-ink-soft">กำลังโหลด…</p> : null}
            {books?.length === 0 ? <p className="text-[14px] text-ink-soft">ยังไม่มีหนังสือใน library/</p> : null}
            {books && books.length > 0 && filteredBooks?.length === 0 ? (
              <p className="rounded-xl border border-dashed border-hairline px-4 py-6 text-center text-[14px] text-ink-soft">
                ไม่พบหนังสือที่ตรงกับตัวกรอง
              </p>
            ) : null}

            <ul className="flex flex-col gap-3">
              {filteredBooks?.map((book) => {
                const status = statuses[book.slug]
                const next = newVolume[book.slug] ?? (status ? Math.max(0, ...status.volumes.map((v) => v.n)) + 1 : 1)
                const bookShelves = (shelvesData?.placements[book.slug] ?? [])
                  .map((id) => shelfNameById.get(id))
                  .filter((name): name is string => Boolean(name))
                return (
                  <li key={book.slug} className="rounded-xl border border-hairline bg-paper-light/40 p-3.5">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <p className="text-[16px] font-semibold text-ink">{book.title}</p>
                      <p className="text-[13px] text-ink-soft">
                        {book.author ?? '—'} · {book.slug}
                      </p>
                      <button
                        type="button"
                        className="ml-auto text-[13px] font-semibold text-accent hover:underline"
                        onClick={() => {
                          setSaved(null)
                          setEditing(book.slug)
                        }}
                      >
                        แก้ไข / ปก / ชั้น
                      </button>
                    </div>
                    <p className="mt-1 text-[12px] text-ink-soft">
                      ชั้น: {bookShelves.length > 0 ? bookShelves.join(' · ') : 'ยังไม่อยู่บนชั้น'}
                    </p>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full min-w-[520px] text-left text-[13px]">
                        <thead className="text-ink-soft">
                          <tr>
                            <th className="py-1 font-normal">เล่ม</th>
                            <th className="py-1 font-normal">หน้า / OCR</th>
                            <th className="py-1 font-normal">แปลงเป็นแชท</th>
                            <th className="py-1 font-normal">Publish</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {status?.volumes.map((v) => (
                            <tr key={v.n} className="border-t border-hairline">
                              <td className="py-2 text-ink">
                                เล่ม {v.n}
                                {v.title ? <span className="text-ink-soft"> · {v.title}</span> : null}
                              </td>
                              <td className="py-2 text-ink">
                                {v.ocrPages} / {v.pages || '?'} หน้า
                                {!v.hasSource ? <span className="block text-[12px] text-ink-soft">ยังไม่มี PDF</span> : null}
                              </td>
                              <td className="py-2">
                                {chatPill(v.ocrPages, v.chatPages)}
                                {v.ocrPages ? <span className="ml-1 text-ink-soft">{v.chatPages} / {v.ocrPages}</span> : null}
                              </td>
                              <td className="py-2 text-ink">{v.publishedChapters} ตอน</td>
                              <td className="py-2 text-right">
                                <Link className="font-semibold text-accent" href={`/studio/books/${book.slug}/v/${v.n}`}>
                                  ทำงาน →
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[13px] text-ink-soft">
                      เล่มใหม่
                      <input
                        type="number"
                        min={1}
                        className="min-h-9 w-16 rounded-lg border border-hairline bg-[#fffdf8] px-2 text-ink"
                        value={next}
                        onChange={(e) => setNewVolume({ ...newVolume, [book.slug]: Number(e.target.value) })}
                      />
                      <Link className="font-semibold text-accent" href={`/studio/books/${book.slug}/v/${next}`}>
                        เปิดเล่ม {next} →
                      </Link>
                      <Link className="ml-auto font-semibold text-accent" href={`/studio/books/${book.slug}/story`}>
                        ตัวละคร & เนื้อเรื่อง →
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="text-[12px] text-ink-soft">
              ข้อมูลนี้อ่านจาก library/ (ขึ้น git) · ภาพหน้า/PDF อยู่ workdir/ (ไม่ขึ้น git) · commit/push เป็นของคุณ
            </p>
          </section>

          <aside className="flex flex-col gap-4">
            {editing !== null ? (
              <>
                {saved ? <Notice tone="ok">{saved}</Notice> : null}
                <BookForm
                  key={`${editing}:${shelvesData ? 'ready' : 'loading'}`}
                  book={editingBook}
                  shelves={shelvesData?.shelves ?? []}
                  initialShelfIds={editingShelfIds}
                  onShelvesChange={setShelvesData}
                  onSaved={(card, message) => {
                    // ใส่เรื่องที่บันทึกลงรายการทันที ให้ฟอร์มที่สร้างใหม่ได้ค่าล่าสุด แล้วค่อยโหลดสถานะ
                    setBooks((list) =>
                      [...(list ?? []).filter((b) => b.slug !== card.slug), card].sort((a, b) => a.slug.localeCompare(b.slug)),
                    )
                    setSaved(message)
                    setEditing(card.slug)
                    void load()
                  }}
                />
              </>
            ) : (
              <section className={card}>
                <p className="text-[14px] text-ink-soft">กด “แก้ไข / ปก / ชั้น” ที่หนังสือ หรือ “+ เพิ่มหนังสือ” เพื่อเปิดฟอร์ม</p>
              </section>
            )}
          </aside>
        </div>
      </main>
    </>
  )
}
