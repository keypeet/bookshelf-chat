import { notFound } from 'next/navigation'

// Studio ใช้ในเครื่องเท่านั้น — build/dev ที่ไม่มี STUDIO=1 ทุกหน้าใต้ /studio เป็น 404
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  if (process.env.STUDIO !== '1') notFound()
  return (
    <div className="paper-reader flex min-h-dvh flex-1 flex-col bg-paper bg-[radial-gradient(900px_420px_at_70%_-10%,rgba(255,255,255,0.72),transparent_62%)] text-ink">
      {children}
    </div>
  )
}
