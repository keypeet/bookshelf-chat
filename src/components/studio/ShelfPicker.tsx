'use client'

import { useState } from 'react'
import type { ShelfOut } from '@/lib/studio/api'

interface ShelfPickerProps {
  shelves: ShelfOut[]
  value: string[]
  onChange: (next: string[]) => void
  onCreateShelf?: (name: string) => Promise<ShelfOut | null>
  disabled?: boolean
}

// ตัวเลือกชั้นของหนังสือ 1 เล่ม: แสดงชิปชั้นที่เลือกอยู่ + เมนู <details> ค้น/สร้างชั้นใหม่
export default function ShelfPicker({ shelves, value, onChange, onCreateShelf, disabled = false }: ShelfPickerProps) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const chosen = shelves.filter((shelf) => value.includes(shelf.id))
  const needle = query.trim().toLowerCase()
  const matches = needle ? shelves.filter((shelf) => shelf.name.toLowerCase().includes(needle)) : shelves
  const canCreate =
    Boolean(onCreateShelf) && needle.length > 0 && !shelves.some((shelf) => shelf.name.trim().toLowerCase() === needle)

  function toggle(id: string) {
    if (disabled) return
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  }

  async function handleCreate() {
    if (!onCreateShelf || !query.trim() || creating || disabled) return
    setCreating(true)
    try {
      const created = await onCreateShelf(query.trim())
      if (created) {
        onChange(value.includes(created.id) ? value : [...value, created.id])
        setQuery('')
      }
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[13px] font-semibold text-ink-soft">วางบนชั้น</p>
      <div className="flex flex-wrap items-center gap-2">
        {chosen.map((shelf) => (
          <button
            key={shelf.id}
            type="button"
            disabled={disabled}
            onClick={() => toggle(shelf.id)}
            aria-label={`เอาออกจากชั้น${shelf.name}`}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-ink bg-[#fffdf8] px-3.5 text-[13px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-ink)] disabled:opacity-50"
          >
            <span>{shelf.name}</span>
            <span aria-hidden="true">×</span>
          </button>
        ))}

        <details className="relative">
          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center rounded-full border border-dashed border-hairline bg-[#fffdf8] px-3.5 text-[13px] font-semibold text-ink-soft hover:border-ink hover:text-ink">
            + เลือกชั้น
          </summary>
          <div className="absolute left-0 z-20 mt-2 w-72 max-w-[calc(100vw-40px)] rounded-xl border border-hairline bg-[#fffdf8] p-3 shadow-lg">
            <input
              type="search"
              placeholder="ค้นหรือพิมพ์ชื่อชั้นใหม่"
              aria-label="ค้นชั้น"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mb-2 min-h-9 w-full rounded-lg border border-hairline bg-paper-light px-2.5 text-[14px] text-ink outline-none focus:border-ink"
            />
            <ul className="max-h-52 space-y-1 overflow-y-auto text-[14px]">
              {matches.map((shelf) => (
                <li key={shelf.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-paper-light">
                    <input
                      type="checkbox"
                      checked={value.includes(shelf.id)}
                      disabled={disabled}
                      onChange={() => toggle(shelf.id)}
                    />
                    <span className="truncate text-ink">{shelf.name}</span>
                  </label>
                </li>
              ))}
              {matches.length === 0 && !canCreate ? <li className="px-1.5 py-1 text-[13px] text-ink-soft">ไม่พบชั้น</li> : null}
            </ul>
            {canCreate ? (
              <button
                type="button"
                disabled={creating || disabled}
                onClick={() => void handleCreate()}
                className="mt-2 w-full rounded-lg border border-dashed border-ink px-2.5 py-1.5 text-left text-[13px] font-semibold text-ink hover:bg-paper-light disabled:opacity-50"
              >
                {creating ? 'กำลังสร้างชั้น…' : `+ สร้างชั้น “${query.trim()}”`}
              </button>
            ) : null}
          </div>
        </details>
      </div>
      {chosen.length === 0 ? (
        <p className="mt-1.5 text-[13px] text-[#8a4a12]">ยังไม่อยู่บนชั้นไหน ผู้อ่านจะเจอเล่มนี้ได้จากสารบัญเท่านั้น</p>
      ) : null}
    </div>
  )
}
