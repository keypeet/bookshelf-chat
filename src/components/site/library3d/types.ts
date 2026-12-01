// ค่าคงที่และชนิดข้อมูลของห้องสมุด 3D (แยกจาก LibraryScene.ts เพื่อไม่ให้ดึง three เข้า bundle หลัก)
export const MAX_SPINES = 12

export interface LobbySpineBook {
  id: string
  shortTitle: string
  cover: string
  accent: string
  ink: string
  height: number
  thickness: number
}

export interface LobbyShelf {
  id: string
  name: string
  wood: string
  count: number
  books: LobbySpineBook[]
}

export interface LobbyResumeBook {
  slug: string
  title: string
  cover: string
}

const WOOD_PALETTE = ['#5b3a24', '#4a3324', '#664229', '#3f2c21', '#573b2c', '#4f3828']

export function woodForShelf(id: string): string {
  let hash = 0
  for (const ch of id) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0
  return WOOD_PALETTE[hash % WOOD_PALETTE.length]
}
