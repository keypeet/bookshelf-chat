import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import ShelfView from '@/components/site/shelf3d/ShelfView'
import { toShelfBook } from '@/components/site/shelf3d/shelf-books'
import SiteBar from '@/components/site/SiteBar'
import { resolveBookAsset } from '@/lib/book-assets'
import { getBooksForRequest, getBooksOnShelfForRequest, getIndexForRequest, getShelvesForRequest } from '@/lib/content'
import { isSiteV2 } from '@/lib/site-v2'

// ชั้น 3D แสดงทีละช่วง ชั้นใหญ่แค่ไหนหน้าก็เบาเท่าเดิม
const STRETCH = 18

interface ShelfPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ p?: string | string[] }>
}

// "all" = ทุกเล่ม แม้ shelves.json ไม่มีชั้นชื่อนี้ (ตรงกับตัวกรอง "ทุกชั้น" ของ /browse)
async function findShelf(id: string) {
  const shelf = (await getShelvesForRequest()).find((item) => item.id === id)
  if (shelf) return { name: shelf.name, books: await getBooksOnShelfForRequest(id) }
  if (id === 'all') return { name: 'ทั้งหมด', books: await getBooksForRequest() }
  return null
}

export async function generateMetadata({ params }: ShelfPageProps): Promise<Metadata> {
  if (!isSiteV2()) return {}
  const shelf = await findShelf((await params).id)
  return shelf ? { title: `ชั้น${shelf.name} · ชั้นหนังสือแชท` } : {}
}

export default async function ShelfPage({ params, searchParams }: ShelfPageProps) {
  if (!isSiteV2()) notFound()
  const { id } = await params
  const shelf = await findShelf(id)
  if (!shelf) notFound()

  if (shelf.books.length === 0) {
    return (
      <div className="min-h-dvh bg-paper text-ink">
        <SiteBar />
        <main className="mx-auto w-[min(880px,calc(100%-40px))] py-10">
          <h1 className="font-serif text-3xl font-medium">ชั้น{shelf.name}ยังว่าง</h1>
          <p className="mt-3 text-ink-soft">วางหนังสือบนชั้นนี้ได้จากหน้าหนังสือในสตูดิโอ</p>
          <p className="mt-6">
            <Link href="/browse" className="font-semibold text-ink no-underline">
              ไปที่สารบัญ
            </Link>
          </p>
        </main>
      </div>
    )
  }

  const rawPage = (await searchParams).p
  const stretches = Math.ceil(shelf.books.length / STRETCH)
  const stretch = Math.min(stretches, Math.max(1, Number(Array.isArray(rawPage) ? rawPage[0] : rawPage) || 1))
  const onStretch = shelf.books.slice((stretch - 1) * STRETCH, stretch * STRETCH)
  const books = await Promise.all(
    onStretch.map(async (book) => ({
      book,
      chapterCount: (await getIndexForRequest(book.slug)).chapters.length,
      coverImage:
        book.cover === 'cover.webp' && resolveBookAsset(book.slug, 'cover.webp') ? `/books/${book.slug}/cover.webp` : undefined,
    })),
  )

  const first = (stretch - 1) * STRETCH + 1
  return (
    <ShelfView
      key={`${id}:${stretch}`}
      books={books.map(toShelfBook)}
      shelfName={shelf.name}
      range={
        stretches > 1
          ? {
              label: `เล่ม ${first}–${first + onStretch.length - 1} จาก ${shelf.books.length.toLocaleString()}`,
              prev: stretch > 1 ? `/shelf/${id}?p=${stretch - 1}` : null,
              next: stretch < stretches ? `/shelf/${id}?p=${stretch + 1}` : null,
            }
          : null
      }
      listHref={`/browse?shelf=${id}`}
    />
  )
}
