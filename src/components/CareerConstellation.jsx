// src/components/CareerConstellation.jsx
// Interactive 3D "career map" — each career is a floating node in space,
// sized/colored by fit score, orbit-controlled camera, click to inspect.
// Built with react-three-fiber (React 18-compatible: r3f v8 / drei v9).

import { useRef, useMemo, useState, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, Line } from '@react-three/drei'
import * as THREE from 'three'
import { CAREERS, computeCareerFit } from '../data/careerData'
import { getExploredCareers, markCareerExplored } from '../lib/careerExploration'

const STREAM_COLORS = {
  stem: '#4F6EF7',
  arts: '#EC4899',
  commerce: '#F97316',
  humanities: '#16A34A',
}

// Deterministic pseudo-random layout so nodes don't jump around on re-render
function seededPosition(seed, radius) {
  const a = Math.sin(seed * 12.9898) * 43758.5453
  const b = Math.sin(seed * 78.233) * 12543.789
  const c = Math.sin(seed * 37.719) * 96321.123
  const rand = (x) => x - Math.floor(x)
  const theta = rand(a) * Math.PI * 2
  const phi = Math.acos(2 * rand(b) - 1)
  const r = radius * (0.55 + rand(c) * 0.45)
  return [
    r * Math.sin(phi) * Math.cos(theta),
    r * Math.sin(phi) * Math.sin(theta) * 0.6, // flatten vertically a bit
    r * Math.cos(phi),
  ]
}

function CareerNode({ name, career, fit, position, color, isBest, explored, onSelect, hovered, setHovered }) {
  const meshRef = useRef()
  const isHovered = hovered === name
  const scale = 0.55 + (fit.score / 100) * 0.55

  useFrame((state) => {
    if (!meshRef.current) return
    meshRef.current.rotation.y += 0.003
    const t = state.clock.getElapsedTime()
    meshRef.current.position.y = position[1] + Math.sin(t * 0.6 + position[0]) * 0.15
    const targetScale = (isHovered ? 1.35 : 1) * scale
    meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15)
  })

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={(e) => { e.stopPropagation(); onSelect(name) }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(name) }}
        onPointerOut={() => setHovered(null)}
      >
        <sphereGeometry args={[0.42, 32, 32]} />
        {/* Explored nodes dim slightly — a map you're gradually filling in,
            not just a static fit-score display. */}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isHovered ? 0.9 : isBest ? 0.5 : explored ? 0.15 : 0.25}
          roughness={0.35}
          metalness={0.4}
          opacity={explored && !isHovered ? 0.72 : 1}
          transparent
        />
      </mesh>
      <Html distanceFactor={9} position={[0, 0.65, 0]} center style={{ pointerEvents: 'none' }}>
        <div style={{
          fontFamily: 'Inter', fontSize: isHovered ? 13 : 11, fontWeight: isHovered ? 700 : 500,
          color: 'white', whiteSpace: 'nowrap', textShadow: '0 1px 4px rgba(0,0,0,0.8)',
          transition: 'font-size .15s', opacity: isHovered ? 1 : 0.85,
          display: 'flex', alignItems: 'center', gap: 4,
        }}>
          {career.emoji} {name}{isHovered ? ` · ${fit.score}%` : ''}
          {explored && <span style={{ fontSize: 9, opacity: 0.75 }}>✓</span>}
        </div>
      </Html>
    </group>
  )
}

function Scene({ userProfile, onSelect, explored, markExplored }) {
  const [hovered, setHovered] = useState(null)

  function handleSelect(name) {
    markExplored(name)
    onSelect(name)
  }

  const nodes = useMemo(() => {
    const entries = Object.entries(CAREERS).map(([name, c], i) => {
      const fit = computeCareerFit(userProfile, c)
      return { name, career: c, fit, position: seededPosition(i + 1, 5.5), color: STREAM_COLORS[c.stream] || '#7C3AED' }
    })
    const best = entries.reduce((a, b) => (b.fit.score > a.fit.score ? b : a), entries[0])
    return entries.map(e => ({ ...e, isBest: e.name === best?.name }))
  }, [userProfile])

  return (
    <>
      <ambientLight intensity={0.5} />
      <pointLight position={[8, 8, 8]} intensity={1.1} color="#ffffff" />
      <pointLight position={[-8, -4, -6]} intensity={0.6} color="#7C3AED" />

      {/* faint connecting lines from center to each node for a "map" feel */}
      {nodes.map(n => (
        <Line key={`line-${n.name}`} points={[[0, 0, 0], n.position]} color={n.color} transparent opacity={0.12} lineWidth={1} />
      ))}

      {nodes.map(n => (
        <CareerNode
          key={n.name}
          name={n.name}
          career={n.career}
          fit={n.fit}
          position={n.position}
          color={n.color}
          isBest={n.isBest}
          explored={explored.has(n.name)}
          onSelect={handleSelect}
          hovered={hovered}
          setHovered={setHovered}
        />
      ))}

      <OrbitControls
        enablePan={false}
        minDistance={4}
        maxDistance={14}
        autoRotate
        autoRotateSpeed={0.5}
      />
    </>
  )
}

export default function CareerConstellation({ userProfile, onSelect, height = 460 }) {
  const [explored, setExplored] = useState(() => new Set(getExploredCareers()))
  const total = Object.keys(CAREERS).length

  function markExplored(name) {
    if (markCareerExplored(name)) {
      setExplored(prev => new Set(prev).add(name))
    }
  }

  return (
    <div style={{ width: '100%', height, borderRadius: 16, overflow: 'hidden', background: 'radial-gradient(ellipse at center, #131829 0%, #0a0d16 100%)', position: 'relative' }}>
      <Canvas camera={{ position: [0, 1.5, 9], fov: 50 }} dpr={[1, 1.75]}>
        <Suspense fallback={null}>
          <Scene userProfile={userProfile} onSelect={onSelect} explored={explored} markExplored={markExplored} />
        </Suspense>
      </Canvas>
      <div style={{
        position: 'absolute', bottom: 10, left: 12, fontFamily: 'Inter', fontSize: 10.5,
        color: 'rgba(255,255,255,0.55)', pointerEvents: 'none',
      }}>
        Drag to rotate · scroll to zoom · bigger, brighter nodes = better fit
      </div>
      <div style={{
        position: 'absolute', top: 10, right: 12, fontFamily: 'Inter', fontSize: 11, fontWeight: 600,
        color: 'rgba(255,255,255,0.85)', background: 'rgba(0,0,0,0.35)', borderRadius: 999,
        padding: '4px 12px', pointerEvents: 'none', backdropFilter: 'blur(4px)',
      }}>
        🌌 {explored.size}/{total} explored
      </div>
    </div>
  )
}
