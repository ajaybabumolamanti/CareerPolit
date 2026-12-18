"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls, Sphere } from "@react-three/drei";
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
      <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.5}>
        <Sphere ref={coreRef} args={[1.32, 32, 32]}>
          <meshStandardMaterial
            color="#15803D"
            emissive="#14532D"
            emissiveIntensity={0.35}
            wireframe
            roughness={0.25}
            metalness={0.55}
          />
        </Sphere>

        <Sphere args={[1.05, 32, 32]}>
          <meshStandardMaterial
            color="#22C55E"
            emissive="#15803D"
            emissiveIntensity={0.25}
            transparent
            opacity={0.28}
            roughness={0.15}
            metalness={0.4}
          />
        </Sphere>

        <mesh ref={ring1Ref}>
          <torusGeometry args={[2.15, 0.03, 16, 100]} />
          <meshStandardMaterial color="#15803D" emissive="#15803D" emissiveIntensity={0.35} />
        </mesh>

        <mesh ref={ring2Ref}>
          <torusGeometry args={[2.52, 0.022, 16, 100]} />
          <meshStandardMaterial color="#16A34A" emissive="#22C55E" emissiveIntensity={0.3} />
        </mesh>

        {nodePositions.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[0.08, 14, 14]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#15803D" : "#14532D"}
              emissive={idx % 2 === 0 ? "#22C55E" : "#15803D"}
              emissiveIntensity={0.45}
            />
          </mesh>
        ))}
      </Float>
    </group>
  );
}

export default function HeroScene3D() {
  return (
    <div className="relative h-[380px] w-full rounded-2xl bg-gradient-to-br from-[#F0FDF4] via-white to-[#DCFCE7]/60 md:h-[460px]">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.2], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.1} />
        <pointLight position={[5, 5, 5]} intensity={1.6} color="#22C55E" />
        <pointLight position={[-5, -4, -3]} intensity={1.2} color="#15803D" />
        <NeuralCareerCore />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.6} />
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <span className="rounded-full border border-[#E2E8F0] bg-white/90 px-3.5 py-1 text-xs font-medium text-[#14532D] shadow-sm backdrop-blur-md">
          Interactive 3D Career Intelligence Core — Drag to Orbit
        </span>
      </div>
    </div>
  );
}
