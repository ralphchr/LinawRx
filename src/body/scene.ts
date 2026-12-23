import {
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Material, Object3D } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export type BodyPart = 'heart' | 'kidneys' | 'vessels'
export interface BodyScene {
  highlight(part: BodyPart | null): void
  dispose(): void
}

// Designer-tunable look.
const SKIN_COLOR = '#bcd3f5'
const SKIN_OPACITY = 0.2
const ORGAN_COLOR = '#a9bdd9'
const ACTIVE_COLOR = '#1a4fd6'
const DIM_OPACITY = 0.35
const EASE_MS = 400

const PARTS: readonly BodyPart[] = ['heart', 'kidneys', 'vessels']
const neutral = new Color(ORGAN_COLOR)
const active = new Color(ACTIVE_COLOR)

const smooth = (v: number) => v * v * (3 - 2 * v)
const approach = (v: number, target: number, k: number) =>
  v < target ? Math.min(v + k, target) : Math.max(v - k, target)

function disposeMaterial(m: Material) {
  for (const v of Object.values(m)) if (v instanceof Texture) v.dispose()
  m.dispose()
}

// Swaps every mesh under root to `material`, freeing the glTF's own materials.
function useMaterial(root: Object3D, material: Material, renderOrder: number) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const old: Material[] = Array.isArray(o.material) ? o.material : [o.material]
    old.forEach(disposeMaterial)
    o.material = material
    o.renderOrder = renderOrder
  })
}

export async function mountBodyScene(container: HTMLElement): Promise<BodyScene> {
  // Throws when WebGL is unavailable; nothing exists yet to clean up.
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  const canvas = renderer.domElement
  const observer = new ResizeObserver(() => resize())
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = SRGBColorSpace
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'

  const scene = new Scene()
  const group = new Group()
  const camera = new PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(0, 0, 1)
  const key = new DirectionalLight(0xffffff, 2)
  key.position.set(1, 2, 3)
  camera.add(key) // lit from the viewer's side however the body is turned
  scene.add(group, camera, new HemisphereLight(0xffffff, 0x8899aa, 1.5))

  const skinMat = new MeshPhysicalMaterial({
    color: SKIN_COLOR,
    transparent: true,
    opacity: SKIN_OPACITY,
    depthWrite: false,
    roughness: 0.3,
  })
  const organMats = {} as Record<BodyPart, MeshStandardMaterial>
  const levels = {} as Record<BodyPart, { active: number; dim: number }>
  for (const part of PARTS) {
    organMats[part] = new MeshStandardMaterial({
      color: ORGAN_COLOR,
      transparent: true,
      roughness: 0.6,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetUnits: part === 'vessels' ? 6000 : 0,
    })
    levels[part] = { active: 0, dim: 0 }
  }

  const controls = new OrbitControls(camera, canvas)
  controls.enableZoom = false
  controls.enablePan = false
  controls.enableDamping = !reduced
  controls.minPolarAngle = Math.PI / 2 - 0.35
  controls.maxPolarAngle = Math.PI / 2 + 0.35
  canvas.style.touchAction = 'pan-y' // after the controls, which set it to 'none'

  let selected: BodyPart | null = null
  let radius = 1
  let raf = 0
  let last = 0
  let lost = false
  let disposed = false

  function requestRender() {
    if (raf || disposed || lost || document.hidden) return
    raf = requestAnimationFrame(frame)
  }

  function cancel() {
    cancelAnimationFrame(raf)
    raf = 0
    last = 0
  }

  // Returns true while any part is still easing.
  function step(dt: number) {
    const k = dt / EASE_MS
    let moving = false
    for (const part of PARTS) {
      const level = levels[part]
      const a = selected === part ? 1 : 0
      const d = selected !== null && selected !== part ? 1 : 0
      level.active = approach(level.active, a, k)
      level.dim = approach(level.dim, d, k)
      if (level.active !== a || level.dim !== d) moving = true
      const mat = organMats[part]
      mat.color.copy(neutral).lerp(active, smooth(level.active))
      mat.opacity = 1 - (1 - DIM_OPACITY) * smooth(level.dim)
    }
    return moving
  }

  function frame(now: number) {
    raf = 0
    const moving = step(last ? now - last : 0)
    last = moving ? now : 0
    controls.update() // dispatches 'change', which schedules the next frame while damping
    renderer.render(scene, camera)
    if (moving) requestRender()
  }

  function resize() {
    const w = container.clientWidth
    const h = container.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const vFov = (camera.fov * Math.PI) / 180
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect)
    // Fit the bounding sphere, so any rotation stays in frame.
    const d = (radius * 1.1) / Math.sin(Math.min(vFov, hFov) / 2)
    camera.position.setLength(d)
    camera.near = d * 0.1
    camera.far = d * 20
    camera.updateProjectionMatrix()
    controls.update()
    requestRender()
  }

  const onVisibility = () => (document.hidden ? cancel() : requestRender())
  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    cancel()
  }
  const onRestored = () => {
    lost = false
    requestRender()
  }

  function dispose() {
    if (disposed) return
    disposed = true
    cancel()
    document.removeEventListener('visibilitychange', onVisibility)
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    observer.disconnect()
    controls.removeEventListener('change', requestRender)
    controls.dispose()
    group.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose()
    })
    disposeMaterial(skinMat)
    for (const part of PARTS) disposeMaterial(organMats[part])
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  try {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const load = (name: string) => loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)
    const [skin, heart, kidneys, vessels] = await Promise.all([
      load('skin'),
      load('heart'),
      load('kidneys'),
      load('vessels'),
    ])

    const roots: Record<BodyPart, Object3D> = {
      heart: heart.scene,
      kidneys: kidneys.scene,
      vessels: vessels.scene,
    }
    useMaterial(skin.scene, skinMat, 1) // drawn after the organs it covers
    for (const part of PARTS) useMaterial(roots[part], organMats[part], 0)
    group.add(skin.scene, heart.scene, kidneys.scene, vessels.scene)

    // Frame the heart and kidneys. The skin and vessels run past the edges.
    group.updateMatrixWorld(true)
    const box = new Box3()
    for (const part of ['heart', 'kidneys'] as const) box.expandByObject(roots[part])
    if (box.isEmpty()) throw new Error('Body models contain no geometry')
    group.position.copy(box.getCenter(new Vector3())).negate()
    radius = (box.getSize(new Vector3()).length() / 2) * 1.25
  } catch (e) {
    dispose()
    throw e
  }

  container.appendChild(canvas)
  controls.addEventListener('change', requestRender)
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  observer.observe(container)
  resize()

  return {
    highlight(part) {
      selected = part
      // The heart and vessel models share the aorta. The selected one shows on top.
      for (const p of PARTS) organMats[p].polygonOffsetUnits = p === part ? -6000 : p === 'vessels' ? 6000 : 0
      if (reduced) step(Infinity)
      requestRender()
    },
    dispose,
  }
}
