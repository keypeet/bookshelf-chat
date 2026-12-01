import type { Metadata } from 'next'
import ModelPanel from '@/components/studio/ModelPanel'
import { Notice, StudioNav, StudioTabs } from '@/components/studio/ui'

export const metadata: Metadata = { title: 'AI และการเชื่อมต่อ · Studio · ชั้นหนังสือแชท' }

export default function StudioSettingsPage() {
  return (
    <>
      <StudioNav />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-5 py-7 sm:px-8">
        <div>
          <p className="text-[13px] tracking-wider text-ink-soft">สตูดิโอ</p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">AI และการเชื่อมต่อ</h1>
        </div>

        <StudioTabs current="ai" />

        <Notice tone="info">
          การจับคู่เครื่อง bridge และตั้งค่าผู้ให้บริการ AI แบบเต็มจะเพิ่มในแผนย่อยถัดไป (04) — ด้านล่างนี้คือรายการโมเดล CLI
          ในเครื่องที่ใช้งานได้ตอนนี้
        </Notice>

        <ModelPanel />
      </main>
    </>
  )
}
