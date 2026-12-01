// ชิ้นส่วนเล็ก ๆ ที่หน้า Studio ใช้ร่วมกัน — เปลือกโทนกระดาษของ SITE_V2
import Link from 'next/link'

export const btn =
  'inline-flex min-h-10 items-center justify-center gap-1 rounded-full px-4 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-50'
export const btnPrimary = `${btn} bg-ink text-paper-light hover:opacity-90`
export const btnGhost = `${btn} border border-hairline bg-card text-fg hover:border-ink`
export const input =
  'min-h-10 w-full rounded-lg border border-hairline bg-[#fffdf8] px-3 text-[15px] text-ink outline-none focus:border-ink'
export const card = 'rounded-2xl border border-hairline bg-[#fffdf8] p-4'

const TOP_NAV = [
  { href: '/', label: 'ห้องสมุด' },
  { href: '/browse', label: 'สารบัญ' },
  { href: '/studio', label: 'สตูดิโอ' },
] as const

export function StudioNav({ crumbs = [] }: { crumbs?: { label: string; href?: string }[] }) {
  return (
    <header className="border-b border-hairline">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link href="/" className="font-serif text-[22px] font-medium text-ink no-underline">
          ชั้นหนังสือแชท
        </Link>
        <nav className="flex gap-[18px]" aria-label="นำทางหลัก">
          {TOP_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === '/studio' ? 'page' : undefined}
              className="border-b border-transparent text-sm font-semibold text-ink no-underline aria-[current=page]:border-current"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {crumbs.length > 0 ? (
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-x-2 gap-y-1 border-t border-hairline/70 px-5 py-2.5 text-[13px] text-ink-soft sm:px-8">
          <Link href="/studio" className="font-semibold text-ink-soft no-underline hover:text-ink">
            สตูดิโอ
          </Link>
          {crumbs.map((crumb) => (
            <span key={crumb.label} className="flex items-center gap-2">
              <span aria-hidden>/</span>
              {crumb.href ? (
                <Link href={crumb.href} className="no-underline hover:text-ink">
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-medium text-ink">{crumb.label}</span>
              )}
            </span>
          ))}
        </div>
      ) : null}
    </header>
  )
}

const STUDIO_TABS = [
  { key: 'books', href: '/studio', label: 'หนังสือ' },
  { key: 'shelves', href: '/studio/shelves', label: 'ชั้น' },
  { key: 'ai', href: '/studio/settings', label: 'AI และการเชื่อมต่อ' },
] as const

export function StudioTabs({ current }: { current: 'books' | 'shelves' | 'ai' }) {
  return (
    <nav className="flex gap-6 border-b border-hairline" aria-label="ส่วนของสตูดิโอ">
      {STUDIO_TABS.map((tab) => {
        const active = tab.key === current
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px border-b-2 pb-2.5 pt-1 text-[15px] font-semibold no-underline ${
              active ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'ok'; children: React.ReactNode }) {
  const style =
    tone === 'error'
      ? 'border-red-300 bg-red-50 text-red-900'
      : tone === 'ok'
        ? 'border-accent/40 bg-bubble-me text-ink'
        : 'border-hairline bg-paper-light text-ink-soft'
  return <p className={`rounded-lg border px-3 py-2 text-[14px] ${style}`}>{children}</p>
}

export function Pill({ tone, children }: { tone: 'ok' | 'part' | 'none' | 'bad'; children: React.ReactNode }) {
  const style = {
    ok: 'bg-[#e1f0e7] text-[#1f5039]',
    part: 'bg-[#fbeed6] text-[#7a4a00]',
    none: 'bg-[#ece6dc] text-[#4a443c]',
    bad: 'bg-[#f8e0dd] text-[#8a1f14]',
  }[tone]
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${style}`}>{children}</span>
}

export function Stepper({
  label,
  value,
  min = 1,
  max = 9999,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (value: number) => void
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)))
  return (
    <label className="flex flex-col gap-1 text-[13px] text-fg2">
      {label}
      <span className="flex items-center gap-1">
        <button type="button" className={`${btnGhost} w-10 px-0`} onClick={() => set(value - 1)} aria-label={`ลด ${label}`}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          className={`${input} w-20 text-center`}
          value={value}
          min={min}
          max={max}
          onChange={(e) => set(Number(e.target.value))}
        />
        <button type="button" className={`${btnGhost} w-10 px-0`} onClick={() => set(value + 1)} aria-label={`เพิ่ม ${label}`}>
          +
        </button>
      </span>
    </label>
  )
}
