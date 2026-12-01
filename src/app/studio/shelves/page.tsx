import type { Metadata } from 'next'
import ShelvesManager from '@/components/studio/ShelvesManager'

export const metadata: Metadata = { title: 'จัดการชั้น · Studio · ชั้นหนังสือแชท' }

export default function StudioShelvesPage() {
  return <ShelvesManager />
}
