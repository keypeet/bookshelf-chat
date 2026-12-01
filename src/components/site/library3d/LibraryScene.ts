import * as THREE from 'three'
import { MAX_SPINES, type LobbyShelf, type LobbySpineBook } from './types'

type LobbyCallbacks = {
  onActive: (index: number) => void
  /** The dolly-in has started; the page fades out while it runs. */
  onLeave: () => void
  onEnter: (index: number) => void
  onReady: () => void
}

// Bookcase dimensions (metres)
const CASE_W = 2.4
const CASE_H = 3.6
const CASE_D = 0.42
const PLINTH = 0.18
const ROWS = 5
const ROW_H = (CASE_H - 0.15 - PLINTH) / ROWS
const FEATURE_ROW = 2 // eye level: the shelf's own books sit here
const ARC_RADIUS = 6.2
const ARC_STEP = 0.4
// Scale rules: the hall turns like a carousel, only cases near the centre exist,
// and the light count is fixed no matter how many shelves the library has.
const WINDOW = 3
const KEEP = 6

const FILLER_COLORS = [0x5a3b2e, 0x3d4a3f, 0x2f3a4f, 0x6b5a43, 0x4a2d33, 0x6e5f4c, 0x3a3230, 0x556052, 0x6a4a3a, 0x77694f]

// next/font renames families, so read the real stack from its CSS variable (client only)
export function serifStack(): string {
  const stack = getComputedStyle(document.documentElement).getPropertyValue('--font-noto-serif-thai').trim()
  return stack ? `${stack}, "Iowan Old Style", Georgia, serif` : '"Noto Serif Thai", "Iowan Old Style", Georgia, serif'
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function spineTexture(book: LobbySpineBook, fontFamily: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = book.cover
  ctx.fillRect(0, 0, 96, 512)
  ctx.fillStyle = book.accent
  ctx.fillRect(12, 18, 72, 3)
  ctx.fillRect(12, 491, 72, 3)
  ctx.translate(48, 256)
  ctx.rotate(Math.PI / 2)
  ctx.fillStyle = book.ink
  ctx.font = `600 46px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(book.shortTitle, 0, 0, 440)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function signTexture(text: string, fontFamily: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 108
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e9cf96'
  ctx.font = `500 58px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 384, 58, 720)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function floorTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const rand = mulberry32(7)
  for (let i = 0; i < 8; i += 1) {
    const shade = 46 + Math.floor(rand() * 16)
    ctx.fillStyle = `rgb(${shade + 22}, ${shade}, ${shade - 14})`
    ctx.fillRect(i * 64, 0, 64, 512)
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.fillRect(i * 64, 0, 2, 512)
    ctx.fillRect(i * 64, Math.floor(rand() * 512), 64, 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(10, 10)
  return texture
}

type Bay = {
  group: THREE.Group
  books: THREE.Group | null
  hit: THREE.Mesh | null
  owned: { dispose: () => void }[]
  glow: number
}

/** The library hall: a turning arc of bookcases, one lit bay per shelf. */
export class LibraryScene {
  private readonly canvas: HTMLCanvasElement
  private readonly data: LobbyShelf[]
  private readonly callbacks: LobbyCallbacks
  private readonly fontFamily: string
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60)
  private readonly raycaster = new THREE.Raycaster()
  private readonly bays = new Map<number, Bay>()
  private readonly box = new THREE.BoxGeometry(1, 1, 1)
  private readonly fillerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82 })
  private readonly darkMaterial = new THREE.MeshStandardMaterial({ color: 0x1d1410, roughness: 0.9 })
  private readonly pagesMaterial = new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: 0.9 })
  private readonly stripMaterial = new THREE.MeshBasicMaterial({ color: 0xffdca6 })
  private readonly hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
  private readonly woodMaterials = new Map<string, THREE.MeshStandardMaterial>()
  private readonly spot = new THREE.SpotLight(0xffd3a1, 80, 9, 0.5, 0.55, 1.6)
  private readonly shelfLight = new THREE.PointLight(0xffd9a0, 0.9, 2.4, 2)
  private readonly resizeObserver: ResizeObserver
  private readonly reducedMotion: boolean
  private readonly pointer = new THREE.Vector2()
  private readonly camPos = new THREE.Vector3()
  private readonly camTarget = new THREE.Vector3()
  private dust: THREE.Points | null = null
  private active: number
  private centerGoal: number
  private center: number
  private entering: number | null = null
  private startedAt = performance.now()
  private lastFrame = performance.now()
  private lastWheel = 0
  private frame = 0
  private portrait = false
  private downAt: { x: number; y: number } | null = null
  private disposed = false

  constructor(canvas: HTMLCanvasElement, data: LobbyShelf[], initial: number, callbacks: LobbyCallbacks) {
    this.canvas = canvas
    this.data = data
    this.callbacks = callbacks
    this.fontFamily = serifStack()
    this.active = initial
    this.centerGoal = initial
    this.center = initial
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap

    this.scene.background = new THREE.Color(0x120d0a)
    this.scene.fog = new THREE.Fog(0x120d0a, 9, 22)

    this.buildRoom()
    this.buildDust()
    this.syncBays()

    this.resizeObserver = new ResizeObserver(this.handleResize)
    this.resizeObserver.observe(canvas)
    this.handleResize()
    this.goalPose(this.camPos, this.camTarget)

    canvas.addEventListener('pointermove', this.handlePointerMove)
    canvas.addEventListener('pointerdown', this.handlePointerDown)
    canvas.addEventListener('pointerup', this.handlePointerUp)
    canvas.addEventListener('pointerleave', this.handlePointerLeave)
    canvas.addEventListener('keydown', this.handleKey)
    canvas.addEventListener('wheel', this.handleWheel, { passive: true })

    this.callbacks.onReady()
    this.animate()
  }

  /** Select a shelf and turn the hall so it faces the visitor. */
  setActive(index: number) {
    this.select(index, true)
  }

  /** Dolly into the bay, then hand over to the shelf page. */
  enter(index: number) {
    if (this.entering !== null) return
    this.select(index, false)
    this.entering = index
    this.callbacks.onLeave()
    window.setTimeout(
      () => {
        if (!this.disposed) this.callbacks.onEnter(index)
      },
      this.reducedMotion ? 0 : 950,
    )
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointermove', this.handlePointerMove)
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown)
    this.canvas.removeEventListener('pointerup', this.handlePointerUp)
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave)
    this.canvas.removeEventListener('keydown', this.handleKey)
    this.canvas.removeEventListener('wheel', this.handleWheel)
    for (const index of [...this.bays.keys()]) this.dropBay(index)
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      mesh.geometry?.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const material of materials) {
        ;(material as THREE.MeshStandardMaterial).map?.dispose()
        material.dispose()
      }
    })
    this.box.dispose()
    for (const material of [this.fillerMaterial, this.darkMaterial, this.pagesMaterial, this.stripMaterial, this.hitMaterial]) {
      material.dispose()
    }
    for (const material of this.woodMaterials.values()) material.dispose()
    this.renderer.dispose()
  }

  private select(index: number, turn: boolean) {
    if (this.entering !== null) return
    const next = Math.max(0, Math.min(this.data.length - 1, index))
    if (turn || this.portrait) this.centerGoal = next
    if (next === this.active) return
    this.active = next
    this.callbacks.onActive(next)
  }

  private buildRoom() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.42, metalness: 0.05 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 48),
      new THREE.MeshStandardMaterial({ color: 0x5c2630, roughness: 0.95 }),
    )
    rug.rotation.x = -Math.PI / 2
    rug.position.set(0, 0.006, 3.4)
    rug.receiveShadow = true
    this.scene.add(rug)
    const rugRing = new THREE.Mesh(
      new THREE.RingGeometry(2.25, 2.32, 64),
      new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.9 }),
    )
    rugRing.rotation.x = -Math.PI / 2
    rugRing.position.set(0, 0.008, 3.4)
    this.scene.add(rugRing)

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(ARC_RADIUS + 0.5, ARC_RADIUS + 0.5, 9, 48, 1, true, Math.PI * 0.5, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x2a1f19, roughness: 1, side: THREE.BackSide }),
    )
    wall.position.set(0, 4.5, ARC_RADIUS)
    this.scene.add(wall)

    this.scene.add(new THREE.HemisphereLight(0xffe2bd, 0x140d09, 0.6))
    const moon = new THREE.DirectionalLight(0x9fb4d8, 0.35)
    moon.position.set(-4, 6, 6)
    this.scene.add(moon)
    // one soft wash for the whole arc, one moving key light for the selected bay
    const wash = new THREE.SpotLight(0xffd3a1, 70, 16, 1.05, 0.8, 1.4)
    wash.position.set(0, 6.5, 6.5)
    wash.target.position.set(0, 1.6, 0)
    this.scene.add(wash, wash.target)

    this.spot.castShadow = true
    this.spot.shadow.mapSize.set(1024, 1024)
    this.spot.shadow.bias = -0.0004
    this.scene.add(this.spot, this.spot.target, this.shelfLight)
  }

  private wood(color: string) {
    let material = this.woodMaterials.get(color)
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
      this.woodMaterials.set(color, material)
    }
    return material
  }

  /** Slot -1 and slot `length` are unlit end cases so the arc never stops abruptly. */
  private buildBay(slot: number): Bay {
    const entry = slot >= 0 && slot < this.data.length ? this.data[slot] : null
    const group = new THREE.Group()
    const owned: Bay['owned'] = []
    const wood = this.wood(entry ? entry.wood : '#4a3324')
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material = wood) => {
      const mesh = new THREE.Mesh(this.box, material)
      mesh.scale.set(w, h, d)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
      return mesh
    }
    part(0.07, CASE_H, CASE_D, -CASE_W / 2 + 0.035, CASE_H / 2, 0)
    part(0.07, CASE_H, CASE_D, CASE_W / 2 - 0.035, CASE_H / 2, 0)
    part(CASE_W, CASE_H, 0.02, 0, CASE_H / 2, -CASE_D / 2 + 0.01, this.darkMaterial)
    part(CASE_W, PLINTH, CASE_D, 0, PLINTH / 2, 0)
    part(CASE_W + 0.14, 0.15, CASE_D + 0.1, 0, CASE_H - 0.075, 0.02)
    for (let row = 1; row < ROWS; row += 1) {
      part(CASE_W - 0.14, 0.04, CASE_D - 0.04, 0, PLINTH + row * ROW_H, 0)
    }

    // background books: one instanced mesh per case, seeded by slot so a case always looks the same
    const rand = mulberry32(1000 + slot * 97)
    const fillers = new THREE.InstancedMesh(this.box, this.fillerMaterial, ROWS * 44)
    fillers.castShadow = true
    fillers.receiveShadow = true
    const matrix = new THREE.Matrix4()
    const quaternion = new THREE.Quaternion()
    const color = new THREE.Color()
    let count = 0
    for (let row = 0; row < ROWS; row += 1) {
      if (entry && row === FEATURE_ROW) continue
      const base = PLINTH + row * ROW_H + (row === 0 ? 0 : 0.02)
      let x = -CASE_W / 2 + 0.1
      while (x < CASE_W / 2 - 0.16) {
        if (rand() < 0.07) {
          x += 0.08 + rand() * 0.2
          continue
        }
        const t = 0.035 + rand() * 0.055
        const h = 0.36 + rand() * 0.2
        const lean = rand() < 0.06 ? (rand() - 0.5) * 0.3 : 0
        quaternion.setFromEuler(new THREE.Euler(0, 0, lean))
        matrix.compose(
          new THREE.Vector3(x + t / 2, base + h / 2, 0.02 - rand() * 0.04),
          quaternion,
          new THREE.Vector3(t, h, 0.27),
        )
        fillers.setMatrixAt(count, matrix)
        color.setHex(FILLER_COLORS[Math.floor(rand() * FILLER_COLORS.length)])
        color.offsetHSL(0, -0.05, (rand() - 0.5) * 0.08)
        fillers.setColorAt(count, color)
        count += 1
        x += t + 0.004
      }
    }
    fillers.count = count
    group.add(fillers)
    owned.push(fillers)

    let books: THREE.Group | null = null
    let hit: THREE.Mesh | null = null
    if (entry) {
      // the shelf's own books, spine out, centred on the eye-level row
      books = new THREE.Group()
      const base = PLINTH + FEATURE_ROW * ROW_H + 0.02
      const shown = entry.books.slice(0, MAX_SPINES)
      const sizes = shown.map((book) => ({ t: book.thickness * 0.58, h: book.height * 0.25 }))
      const span = sizes.reduce((sum, size) => sum + size.t + 0.012, 0)
      let x = -span / 2
      shown.forEach((book, index) => {
        const { t, h } = sizes[index]
        const cover = new THREE.MeshStandardMaterial({ color: book.cover, roughness: 0.55 })
        const texture = spineTexture(book, this.fontFamily)
        const spine = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5 })
        const mesh = new THREE.Mesh(this.box, [cover, cover, this.pagesMaterial, this.pagesMaterial, spine, cover])
        mesh.scale.set(t, h, 0.29)
        mesh.position.set(x + t / 2, base + h / 2, 0.03)
        mesh.castShadow = true
        books!.add(mesh)
        owned.push(cover, spine, texture)
        x += t + 0.012
      })
      group.add(books)

      const strip = new THREE.Mesh(this.box, this.stripMaterial)
      strip.scale.set(CASE_W - 0.3, 0.012, 0.02)
      strip.position.set(0, PLINTH + (FEATURE_ROW + 1) * ROW_H - 0.03, CASE_D / 2 - 0.05)
      group.add(strip)

      part(CASE_W, 0.36, 0.06, 0, CASE_H + 0.18, CASE_D / 2 - 0.03)
      const signMap = signTexture(entry.name, this.fontFamily)
      const signGeometry = new THREE.PlaneGeometry(CASE_W - 0.2, (CASE_W - 0.2) * (108 / 768))
      const signMaterial = new THREE.MeshBasicMaterial({ map: signMap, transparent: true })
      const sign = new THREE.Mesh(signGeometry, signMaterial)
      sign.position.set(0, CASE_H + 0.18, CASE_D / 2 + 0.005)
      group.add(sign)
      owned.push(signMap, signGeometry, signMaterial)

      hit = new THREE.Mesh(this.box, this.hitMaterial)
      hit.scale.set(CASE_W, CASE_H + 0.4, CASE_D + 0.2)
      hit.position.set(0, CASE_H / 2 + 0.2, 0)
      hit.userData.index = slot
      group.add(hit)
    }

    this.scene.add(group)
    return { group, books, hit, owned, glow: 0 }
  }

  private dropBay(slot: number) {
    const bay = this.bays.get(slot)
    if (!bay) return
    this.scene.remove(bay.group)
    for (const item of bay.owned) item.dispose()
    this.bays.delete(slot)
  }

  /** Create the cases near the centre, release the ones left far behind. */
  private syncBays() {
    const middle = Math.round(this.center)
    for (let slot = middle - WINDOW; slot <= middle + WINDOW; slot += 1) {
      if (slot < -1 || slot > this.data.length) continue
      if (!this.bays.has(slot)) this.bays.set(slot, this.buildBay(slot))
    }
    for (const slot of [...this.bays.keys()]) {
      if (Math.abs(slot - middle) > KEEP) this.dropBay(slot)
    }
  }

  private place(slot: number, position: THREE.Vector3, normal: THREE.Vector3) {
    const theta = (slot - this.center) * ARC_STEP
    position.set(ARC_RADIUS * Math.sin(theta), 0, ARC_RADIUS - ARC_RADIUS * Math.cos(theta))
    normal.set(-Math.sin(theta), 0, Math.cos(theta))
    return theta
  }

  private buildDust() {
    const rand = mulberry32(99)
    const points = new Float32Array(240 * 3)
    for (let i = 0; i < 240; i += 1) {
      points[i * 3] = (rand() - 0.5) * 11
      points[i * 3 + 1] = 0.3 + rand() * 4
      points[i * 3 + 2] = 0.6 + rand() * 5
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
    this.dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: 0xffdfb0, size: 0.022, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    this.scene.add(this.dust)
  }

  /** Where the camera wants to be for the current state. */
  private goalPose(position: THREE.Vector3, target: THREE.Vector3) {
    const bayPos = new THREE.Vector3()
    const bayNormal = new THREE.Vector3()
    this.place(this.entering ?? this.active, bayPos, bayNormal)
    if (this.entering !== null) {
      position.copy(bayPos).addScaledVector(bayNormal, 2.2).setY(1.82)
      target.copy(bayPos).setY(1.8)
    } else if (this.portrait) {
      position.set(0, 2.1, 8.6)
      target.set(0, 1.15, 0)
    } else {
      position.set(bayPos.x * 0.2 + this.pointer.x * 0.45, 1.85 + this.pointer.y * 0.18, 8.1)
      target.set(bayPos.x * 0.4, 1.9, 0.4)
    }
  }

  private readonly handleResize = () => {
    const width = this.canvas.clientWidth || 1
    const height = this.canvas.clientHeight || 1
    this.renderer.setSize(width, height, false)
    this.portrait = width / height < 0.85
    if (this.portrait) this.centerGoal = this.active
    this.camera.aspect = width / height
    this.camera.fov = this.portrait ? 46 : 38
    this.camera.updateProjectionMatrix()
  }

  private pick(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    this.raycaster.setFromCamera(ndc, this.camera)
    const targets: THREE.Mesh[] = []
    for (const bay of this.bays.values()) if (bay.hit && bay.group.visible) targets.push(bay.hit)
    const hit = this.raycaster.intersectObjects(targets, false)[0]
    return { ndc, index: hit ? (hit.object.userData.index as number) : null }
  }

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const { ndc, index } = this.pick(event)
    this.pointer.copy(ndc)
    this.canvas.style.cursor = index === null ? 'default' : 'pointer'
    // hovering lights a case without turning the hall, so the case stays under the cursor
    if (index !== null && this.downAt === null) this.select(index, false)
  }

  private readonly handlePointerLeave = () => {
    this.pointer.set(0, 0)
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    this.downAt = { x: event.clientX, y: event.clientY }
  }

  private readonly handlePointerUp = (event: PointerEvent) => {
    const down = this.downAt
    this.downAt = null
    if (!down) return
    const dx = event.clientX - down.x
    if (Math.abs(dx) > 40) {
      this.select(Math.round(this.centerGoal) + (dx < 0 ? 1 : -1), true)
      return
    }
    const { index } = this.pick(event)
    if (index === null) return
    if (event.pointerType === 'mouse' || index === this.active) this.enter(index)
    else this.select(index, true)
  }

  private readonly handleWheel = (event: WheelEvent) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const now = performance.now()
    if (Math.abs(delta) < 8 || now - this.lastWheel < 320) return
    this.lastWheel = now
    this.select(Math.round(this.centerGoal) + (delta > 0 ? 1 : -1), true)
  }

  private readonly handleKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') this.select(this.active + 1, true)
    else if (event.key === 'ArrowLeft') this.select(this.active - 1, true)
    else if (event.key === 'Enter' || event.key === ' ') this.enter(this.active)
    else return
    event.preventDefault()
  }

  private readonly animate = () => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.animate)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000)
    this.lastFrame = now

    const turn = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 4.2)
    this.center += (this.centerGoal - this.center) * turn
    this.syncBays()

    const position = new THREE.Vector3()
    const normal = new THREE.Vector3()
    for (const [slot, bay] of this.bays) {
      const theta = this.place(slot, position, normal)
      bay.group.visible = Math.abs(theta) < 1.5
      bay.group.position.copy(position)
      bay.group.rotation.y = -theta
      const want = slot === this.active ? 1 : 0
      bay.glow += (want - bay.glow) * (1 - Math.exp(-dt * 6))
      if (bay.books) bay.books.position.z = bay.glow * 0.07
    }

    // key light and shelf light follow the selected bay
    this.place(this.active, position, normal)
    const lightRate = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 7)
    const spotGoal = position.clone().addScaledVector(normal, 2.6).setY(5.2)
    this.spot.position.lerp(spotGoal, lightRate)
    this.spot.target.position.lerp(position.clone().setY(1.7), lightRate)
    const shelfGoal = position.clone().addScaledVector(normal, 0.22).setY(PLINTH + (FEATURE_ROW + 1) * ROW_H - 0.1)
    this.shelfLight.position.lerp(shelfGoal, lightRate)

    const goalPos = new THREE.Vector3()
    const goalTarget = new THREE.Vector3()
    this.goalPose(goalPos, goalTarget)

    // Opening move: drift in from further back and higher
    const intro = this.reducedMotion ? 1 : Math.min(1, (now - this.startedAt) / 2600)
    const eased = 1 - Math.pow(1 - intro, 3)
    goalPos.z += (1 - eased) * 4.2
    goalPos.y += (1 - eased) * 0.9

    const rate = this.reducedMotion ? 1 : 1 - Math.exp(-dt * (this.entering !== null ? 3.4 : 2.6))
    if (intro < 0.02) {
      this.camPos.copy(goalPos)
      this.camTarget.copy(goalTarget)
    } else {
      this.camPos.lerp(goalPos, rate)
      this.camTarget.lerp(goalTarget, rate)
    }
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camTarget)

    if (this.dust && !this.reducedMotion) {
      const attribute = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < attribute.count; i += 1) {
        const y = attribute.getY(i) + dt * 0.035
        attribute.setY(i, y > 4.4 ? 0.3 : y)
      }
      attribute.needsUpdate = true
    }

    this.renderer.render(this.scene, this.camera)
  }
}
