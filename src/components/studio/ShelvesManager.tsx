'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { errorText, studioApi, type ShelvesOut } from '@/lib/studio/api'
import { btnGhost, btnPrimary, card, input, Notice, StudioNav, StudioTabs } from './ui'

const PAGE_SIZE = 30

export default function ShelvesManager() {
  const [data, setData] = useState<ShelvesOut | null>(null)
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applyData = useCallback((next: ShelvesOut) => {
    setData(next)
    setDraftNames(Object.fromEntries(next.shelves.map((shelf) => [shelf.id, shelf.name])))
    setError(null)
  }, [])

  const load = useCallback(async () => {
    try {
      applyData(await studioApi.shelves())
    } catch (err) {
      setError(errorText(err))
    }
  }, [applyData])

  useEffect(() => {
    void load()
  }, [load])

  const shelves = useMemo(() => data?.shelves ?? [], [data])
  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const ids of Object.values(data?.placements ?? {})) {
      for (const sid of ids) map[sid] = (map[sid] ?? 0) + 1
    }
    return map
  }, [data])

  const needle = query.trim().toLowerCase()
  const filtered = useMemo(
    () => (needle ? shelves.filter((shelf) => shelf.name.toLowerCase().includes(needle)) : shelves),
    [shelves, needle],
  )
  const visible = filtered.slice(0, limit)
  const duplicate = shelves.some((shelf) => shelf.name.trim().toLowerCase() === name.trim().toLowerCase())

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    const clean = name.trim()
    if (!clean || duplicate || busy) return
    setBusy(true)
    setError(null)
    try {
      const created = await studioApi.createShelf(clean)
      applyData({ shelves: created.shelves, placements: created.placements })
      setName('')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleMove(index: number, delta: -1 | 1) {
    const nextIndex = index + delta
    if (busy || nextIndex < 0 || nextIndex >= shelves.length) return
    const ids = shelves.map((s) => s.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(nextIndex, 0, moved)
    setBusy(true)
    setError(null)
    try {
      applyData(await studioApi.reorderShelves(ids))
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(id: string) {
    const clean = (draftNames[id] ?? '').trim()
    if (!clean || busy) return
    setBusy(true)
    setError(null)
    try {
      applyData(await studioApi.updateShelf(id, clean))
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      applyData(await studioApi.deleteShelf(id))
      setConfirming(null)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <StudioNav />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-5 py-7 sm:px-8">
        <div>
          <p className="text-[13px] tracking-wider text-ink-soft">สตูดิโอ</p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">ชั้น</h1>
        </div>

        <StudioTabs current="shelves" />

        {error ? <Notice tone="error">{error}</Notice> : null}

        <form onSubmit={handleCreate} className={`${card} flex flex-wrap items-end gap-3`}>
          <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[13px] font-semibold text-ink-soft">
            <span>ชื่อชั้นใหม่</span>
            <input
              className={input}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="เช่น นิยายสืบสวน"
            />
          </label>
          <button type="submit" className={btnPrimary} disabled={busy || !name.trim() || duplicate}>
            เพิ่มชั้น
          </button>
          {duplicate && name.trim() ? (
            <p className="basis-full text-[13px] text-[#8a4a12]">มีชั้นชื่อนี้อยู่แล้ว</p>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder="ค้นชื่อชั้น"
            aria-label="ค้นชั้น"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setLimit(PAGE_SIZE)
            }}
            className="min-h-10 min-w-0 flex-1 basis-60 rounded-lg border border-hairline bg-[#fffdf8] px-3 text-[15px] text-ink outline-none focus:border-ink"
          />
          <p className="text-[13px] text-ink-soft">
            {shelves.length.toLocaleString()} ชั้น · ลำดับนี้คือลำดับตู้ในห้องสมุด
          </p>
        </div>

        {data === null && !error ? <p className="text-[14px] text-ink-soft">กำลังโหลด…</p> : null}

        {data !== null && shelves.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-hairline px-4 py-8 text-center text-[14px] text-ink-soft">
            ยังไม่มีชั้น เพิ่มชั้นแรกจากฟอร์มด้านบน
          </p>
        ) : null}

        {data !== null && shelves.length > 0 && filtered.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-hairline px-4 py-8 text-center text-[14px] text-ink-soft">
            ไม่พบชั้นที่ตรงกับคำค้น
          </p>
        ) : null}

        <ul className="flex flex-col gap-2.5">
          {visible.map((shelf) => {
            const position = shelves.findIndex((item) => item.id === shelf.id)
            const count = counts[shelf.id] ?? 0
            const draftName = draftNames[shelf.id] ?? shelf.name
            const dirty = draftName.trim() !== '' && draftName.trim() !== shelf.name
            return (
              <li
                key={shelf.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-hairline bg-[#fffdf8] px-4 py-3"
              >
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`เลื่อนชั้น${shelf.name}ขึ้น`}
                    disabled={busy || position === 0 || Boolean(needle)}
                    onClick={() => void handleMove(position, -1)}
                    className={`${btnGhost} h-9 w-9 px-0`}
                  >
                    ↑
                  </button>
                  <b className="w-7 text-center text-[14px] tabular-nums text-ink">{position + 1}</b>
                  <button
                    type="button"
                    aria-label={`เลื่อนชั้น${shelf.name}ลง`}
                    disabled={busy || position === shelves.length - 1 || Boolean(needle)}
                    onClick={() => void handleMove(position, 1)}
                    className={`${btnGhost} h-9 w-9 px-0`}
                  >
                    ↓
                  </button>
                </span>

                <div className="flex min-w-[200px] flex-1 items-center gap-2">
                  <input
                    aria-label="ชื่อชั้น"
                    value={draftName}
                    onChange={(event) => setDraftNames((prev) => ({ ...prev, [shelf.id]: event.target.value }))}
                    className={input}
                  />
                  {dirty ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRename(shelf.id)}
                      className={btnPrimary}
                    >
                      บันทึก
                    </button>
                  ) : null}
                </div>

                <Link
                  href={`/browse?shelf=${encodeURIComponent(shelf.id)}`}
                  className="text-[14px] font-semibold text-accent no-underline hover:underline"
                >
                  {count.toLocaleString()} เล่ม
                </Link>

                {confirming === shelf.id ? (
                  <span className="flex flex-wrap items-center gap-2 text-[13px] text-ink">
                    <span>ลบชั้นนี้? หนังสือ {count.toLocaleString()} เล่มยังอยู่ในห้องสมุด</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(shelf.id)}
                      className="inline-flex min-h-9 items-center rounded-full bg-[#a02c1c] px-3.5 text-[13px] font-semibold text-white disabled:opacity-50"
                    >
                      ลบ
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirming(null)}
                      className={btnGhost}
                    >
                      ยกเลิก
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirming(shelf.id)}
                    aria-label={`ลบชั้น${shelf.name}`}
                    className="inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-semibold text-ink-soft hover:text-[#a02c1c] disabled:opacity-50"
                  >
                    ลบ
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        {filtered.length > visible.length ? (
          <button
            type="button"
            onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
            className={`${btnGhost} mx-auto`}
          >
            แสดงเพิ่ม ({(filtered.length - visible.length).toLocaleString()} ชั้น)
          </button>
        ) : null}
      </main>
    </>
  )
}
