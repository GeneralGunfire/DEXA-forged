import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * The hero scene. Six separate, independently owned systems drift apart on a dark floor. As the page scrolls they move
 * into a ring, connect to one gateway, and a doctor view rises above it. One clinic cannot be reached, and the view says so.
 * All geometry is solid and lit: no particles, no external models or textures.
 */

const SYSTEMS = ['Private hospitals', 'Provincial systems', 'Clinics', 'Medical schemes', 'Laboratories', 'Registries']
const DOWN = 2 // the system that cannot be reached
const HUB_Y = 1.1
const BG = '#050b1c'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

const START: [number, number, number][] = [[-9, 0.9, -3], [-5, 2.4, -8], [8, 1.2, -6], [10, 2.2, 2], [-10, 1.5, 5], [3, 0.8, -11]]
const START_YAW = [0.7, -0.4, 0.9, -0.8, 0.3, 1.2]
const RING_R = 4.6
const END = SYSTEMS.map((_, i) => {
  const a = (i / SYSTEMS.length) * Math.PI * 2 + Math.PI / 6
  return new THREE.Vector3(Math.cos(a) * RING_R, 0.55, Math.sin(a) * RING_R)
})

type Key = { p: number; pos: [number, number, number]; look: [number, number, number] }
const KEYS: Key[] = [
  { p: 0, pos: [10, 6.5, 14], look: [0, 1, 0] },
  { p: 0.3, pos: [-4, 6, 13], look: [0, 1, 0] },
  { p: 0.6, pos: [-7, 5.2, 9.5], look: [0, 1.2, 0] },
  { p: 0.85, pos: [0.6, 4.2, 8.2], look: [0, 2.2, 0] },
  { p: 1, pos: [0.2, 3.6, 7], look: [0, 2.4, 0] },
]

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"

function labelTexture(text: string, down: boolean) {
  return canvasTexture(512, 256, g => {
    g.fillStyle = '#eef3fc'
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = down ? '#94a3b8' : '#2563eb'
    g.beginPath(); g.arc(52, 128, 14, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#0a1e4b'
    g.font = `700 46px ${FONT}`
    g.textBaseline = 'middle'
    g.fillText(text, 84, down ? 106 : 128)
    if (down) { g.fillStyle = '#9a6a00'; g.font = `600 34px ${FONT}`; g.fillText('not reachable', 84, 160) }
  })
}

function hubTexture() {
  return canvasTexture(512, 512, g => {
    g.fillStyle = '#1d4ed8'
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = '#ffffff'
    g.font = `800 92px ${FONT}`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText('DEXA', 256, 240)
    g.fillStyle = '#bcd0fa'
    g.font = `500 44px ${FONT}`
    g.fillText('gateway', 256, 318)
  })
}

function panelTexture() {
  return canvasTexture(1024, 640, g => {
    const rr = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) => {
      g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill()
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke() }
    }
    g.fillStyle = '#0b1634'; g.fillRect(0, 0, 1024, 640)
    g.textBaseline = 'middle'
    g.fillStyle = '#eaf0ff'; g.font = `700 40px ${FONT}`; g.fillText('Doctor view', 48, 62)
    rr(800, 36, 176, 52, 26, '#16306b'); g.fillStyle = '#bcd0fa'; g.font = `600 24px ${FONT}`; g.fillText('Sample content', 820, 63)
    g.fillStyle = '#34d399'; g.font = `600 26px ${FONT}`; g.fillText('Consent active', 48, 120)
    const rows: [string, string, string, boolean][] = [
      ['Hospital', 'Admission, 3 days', 'Discharge summary received', true],
      ['Laboratory', 'Recent results', 'Two panels available', true],
      ['Pharmacy', 'Current medicines', 'Four items listed', true],
      ['Clinic', 'Not reachable right now', 'This view may be incomplete', false],
    ]
    rows.forEach(([src, a, b, ok], i) => {
      const y = 160 + i * 112
      rr(40, y, 944, 96, 16, ok ? '#101f45' : '#3a2c0a', ok ? '#1f3470' : '#b88a1c')
      rr(60, y + 24, 168, 48, 12, ok ? '#1d4ed8' : '#f5c243')
      g.fillStyle = ok ? '#ffffff' : '#3a2c0a'; g.font = `700 26px ${FONT}`; g.textAlign = 'center'; g.fillText(src, 144, y + 49); g.textAlign = 'left'
      g.fillStyle = '#eaf0ff'; g.font = `700 30px ${FONT}`; g.fillText(a, 256, y + 33)
      g.fillStyle = '#9fb2dc'; g.font = `500 24px ${FONT}`; g.fillText(b, 256, y + 68)
    })
  })
}

function Scene({ progress }: { progress: MutableRefObject<number> }) {
  const { camera, size } = useThree()
  const s = useRef(0)
  const blocks = useRef<(THREE.Group | null)[]>([])
  const tubes = useRef<(THREE.Mesh | null)[]>([])
  const panel = useRef<THREE.Group>(null)
  const stem = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)

  const assets = useMemo(() => ({
    blockGeo: new RoundedBoxGeometry(1.7, 0.95, 0.5, 4, 0.08),
    hubGeo: new RoundedBoxGeometry(1.6, 1.6, 1.6, 6, 0.18),
    frameGeo: new RoundedBoxGeometry(3.7, 2.35, 0.08, 3, 0.04),
    labels: SYSTEMS.map((t, i) => labelTexture(t, i === DOWN)),
    hub: hubTexture(),
    panel: panelTexture(),
  }), [])
  useEffect(() => () => {
    assets.blockGeo.dispose(); assets.hubGeo.dispose(); assets.frameGeo.dispose()
    assets.labels.forEach(t => t.dispose()); assets.hub.dispose(); assets.panel.dispose()
  }, [assets])

  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), look: new THREE.Vector3() }), [])

  useFrame((state, dt) => {
    s.current += (progress.current - s.current) * (1 - Math.exp(-dt * 6))
    const p = s.current
    const time = state.clock.elapsedTime
    const move = smooth(clamp((p - 0.2) / 0.4, 0, 1))
    const link = smooth(clamp((p - 0.46) / 0.2, 0, 1))
    const show = easeOut(clamp((p - 0.7) / 0.14, 0, 1))
    const hub = tmp.b.set(0, HUB_Y, 0)

    SYSTEMS.forEach((_, i) => {
      const g = blocks.current[i]
      if (!g) return
      const sx = START[i], e = END[i]
      const drift = (1 - move) * Math.sin(time * 0.6 + i * 1.7) * 0.25
      g.position.set(lerp(sx[0], e.x, move), lerp(sx[1], e.y, move) + drift, lerp(sx[2], e.z, move))
      const endYaw = Math.atan2(-e.x, -e.z)
      g.rotation.set((1 - move) * 0.18, lerp(START_YAW[i], endYaw, move), 0)

      const t = tubes.current[i]
      if (t) {
        const grow = i === DOWN ? link * 0.34 : link
        tmp.d.copy(hub).sub(g.position)
        const len = tmp.d.length()
        tmp.d.normalize()
        t.visible = grow > 0.001
        t.scale.set(1, Math.max(0.0001, len * grow), 1)
        t.position.copy(g.position).addScaledVector(tmp.d, (len * grow) / 2)
        t.quaternion.setFromUnitVectors(tmp.up, tmp.d)
      }
    })

    if (ring.current) ring.current.rotation.z += dt * 0.35
    if (panel.current) {
      panel.current.visible = show > 0.001
      panel.current.scale.setScalar(Math.max(0.001, show))
      panel.current.position.set(0, HUB_Y + 2.9 + Math.sin(time * 0.8) * 0.05, 0)
      panel.current.rotation.y = Math.atan2(camera.position.x, camera.position.z)
    }
    if (stem.current) {
      stem.current.visible = show > 0.001
      stem.current.scale.set(1, Math.max(0.001, show), 1)
    }

    // camera path
    let k = 0
    while (k < KEYS.length - 2 && p > KEYS[k + 1].p) k++
    const a = KEYS[k], b = KEYS[k + 1]
    const t = smooth(clamp((p - a.p) / (b.p - a.p), 0, 1))
    const aspect = size.width / size.height
    const pull = aspect < 1 ? 1 + (1 - aspect) * 0.9 : 1
    tmp.look.set(lerp(a.look[0], b.look[0], t), lerp(a.look[1], b.look[1], t), lerp(a.look[2], b.look[2], t))
    const px = lerp(a.pos[0], b.pos[0], t), py = lerp(a.pos[1], b.pos[1], t), pz = lerp(a.pos[2], b.pos[2], t)
    camera.position.set(
      tmp.look.x + (px - tmp.look.x) * pull + Math.sin(time * 0.3) * 0.12,
      tmp.look.y + (py - tmp.look.y) * pull,
      tmp.look.z + (pz - tmp.look.z) * pull,
    )
    camera.lookAt(tmp.look)
  })

  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 16, 42]} />
      <hemisphereLight args={['#9db8ff', '#0a1230', 0.7]} />
      <directionalLight position={[6, 12, 7]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0004} />
      <pointLight position={[-8, 4, -5]} intensity={90} color="#3b82f6" distance={30} />
      <pointLight position={[0, 5, 0]} intensity={30} color="#7aa2ff" distance={14} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 96]} />
        <meshStandardMaterial color="#0a1431" roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[RING_R - 0.04, RING_R + 0.04, 128]} />
        <meshBasicMaterial color="#1c2f66" />
      </mesh>

      {/* the gateway */}
      <group position={[0, HUB_Y, 0]}>
        <mesh geometry={assets.hubGeo} castShadow>
          <meshPhysicalMaterial color="#1d4ed8" roughness={0.28} metalness={0.25} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r, i) => (
          <mesh key={i} rotation={[0, r, 0]} position={[Math.sin(r) * 0.805, 0, Math.cos(r) * 0.805]}>
            <planeGeometry args={[1.3, 1.3]} />
            <meshBasicMaterial map={assets.hub} toneMapped={false} />
          </mesh>
        ))}
        <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.35, 0.04, 16, 96]} />
          <meshStandardMaterial color="#cfe0ff" emissive="#7aa2ff" emissiveIntensity={0.9} roughness={0.3} />
        </mesh>
      </group>

      {/* the systems */}
      {SYSTEMS.map((name, i) => (
        <group key={name} ref={el => { blocks.current[i] = el }}>
          <mesh geometry={assets.blockGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#dfe8f8" roughness={0.45} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0, 0.255]}>
            <planeGeometry args={[1.56, 0.78]} />
            <meshBasicMaterial map={assets.labels[i]} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* connections */}
      {SYSTEMS.map((name, i) => (
        <mesh key={name} ref={el => { tubes.current[i] = el }} visible={false}>
          <cylinderGeometry args={[0.05, 0.05, 1, 16]} />
          <meshStandardMaterial color={i === DOWN ? '#f5c243' : '#6ea0ff'} emissive={i === DOWN ? '#b88a1c' : '#3b82f6'} emissiveIntensity={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* the doctor view */}
      <mesh ref={stem} position={[0, HUB_Y + 1.25, 0]} visible={false}>
        <cylinderGeometry args={[0.05, 0.05, 0.9, 16]} />
        <meshStandardMaterial color="#6ea0ff" emissive="#3b82f6" emissiveIntensity={0.8} />
      </mesh>
      <group ref={panel} visible={false}>
        <mesh geometry={assets.frameGeo} castShadow>
          <meshStandardMaterial color="#16254f" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.6, 2.25]} />
          <meshBasicMaterial map={assets.panel} toneMapped={false} />
        </mesh>
      </group>
    </>
  )
}

export default function Scene3D({ progress, active }: { progress: MutableRefObject<number>; active: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: 38, near: 0.1, far: 90, position: [10, 6.5, 14] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      aria-hidden="true"
    >
      <Scene progress={progress} />
    </Canvas>
  )
}
