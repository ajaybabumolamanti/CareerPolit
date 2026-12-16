"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls, Sphere, Stars } from "@react-three/drei";
import * as THREE from "three";

function NeuralCareerCore() {
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const nodePositions = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const count = 14;
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 2.15;
      pts.push([
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi),
      ]);
    }
    return pts;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.25;
      coreRef.current.rotation.x = Math.sin(t * 0.35) * 0.15;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.3;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.4) * 0.1;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.22;
      ring2Ref.current.rotation.y = Math.PI / 4 + Math.cos(t * 0.3) * 0.1;
    }
  });

  return (
    <group>
      <Float speed={1.6} rotationIntensity={0.35} floatIntensity={0.6}>
        {/* Inner Glowing Core */}
        <Sphere ref={coreRef} args={[1.35, 36, 36]}>
          <meshStandardMaterial
            color="#3b82f6"
            emissive="#6366f1"
            emissiveIntensity={0.75}
            wireframe
            roughness={0.2}
            metalness={0.85}
          />
        </Sphere>

        {/* Translucent Energy Shell */}
        <Sphere args={[1.1, 32, 32]}>
          <meshStandardMaterial
            color="#0ea5e9"
            emissive="#7c3aed"
            emissiveIntensity={0.5}
            transparent
            opacity={0.32}
            roughness={0.1}
            metalness={0.9}
          />
        </Sphere>

        {/* Orbital Rings */}
        <mesh ref={ring1Ref}>
          <torusGeometry args={[2.15, 0.025, 16, 100]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} />
        </mesh>

        <mesh ref={ring2Ref}>
          <torusGeometry args={[2.55, 0.02, 16, 100]} />
          <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={1.1} />
        </mesh>

        {/* Orbiting Career Nodes */}
        {nodePositions.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[0.075, 14, 14]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#38bdf8" : "#c084fc"}
              emissive={idx % 2 === 0 ? "#38bdf8" : "#c084fc"}
              emissiveIntensity={1.4}
            />
          </mesh>
        ))}
      </Float>
    </group>
  );
}

export default function HeroScene3D() {
  return (
    <div className="relative h-[420px] w-full md:h-[500px]">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.2], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.6} />
        <pointLight position={[5, 5, 5]} intensity={2.2} color="#38bdf8" />
        <pointLight position={[-5, -4, -3]} intensity={1.8} color="#a855f7" />
        <Stars radius={45} depth={30} count={900} factor={2.5} saturation={0.4} fade speed={0.8} />
        <NeuralCareerCore />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.6} />
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <span className="rounded-full border border-sky-400/25 bg-slate-950/70 px-3 py-1 text-xs text-sky-300 backdrop-blur-md">
          Interactive 3D Career Intelligence Core — Drag to Orbit
        </span>
      </div>
    </div>
  );
}

