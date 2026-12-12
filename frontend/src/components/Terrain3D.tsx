import React, { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, useTexture } from "@react-three/drei";
import * as THREE from "three";

interface TerrainProps {
  colorUrl: string;
  heightmapUrl: string;
  minElev: number;
  maxElev: number;
}

const TerrainMesh = ({ colorUrl, heightmapUrl, minElev, maxElev }: TerrainProps) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const [colorMap, heightMap] = useTexture([colorUrl, heightmapUrl]);

  const elevationRange = maxElev - minElev;
  const displacementScale = Math.max(0.5, (elevationRange / 1000) * 1.2);

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2.5, 0, 0]} position={[0, -0.5, 0]}>
      <planeGeometry args={[5, 5, 256, 256]} />
      <meshStandardMaterial
        map={colorMap}
        displacementMap={heightMap}
        displacementScale={displacementScale}
        roughness={0.85}
        metalness={0.05}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

export default function Terrain3D({ colorUrl, heightmapUrl, minElev, maxElev }: TerrainProps) {
  if (!colorUrl || !heightmapUrl) return null;

  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing bg-[#f5f7fa]">
      <Canvas camera={{ position: [0, 2.2, 5], fov: 48 }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[5, 6, 3]} intensity={1.35} castShadow />
        <directionalLight position={[-4, 4, -2]} intensity={0.4} color="#dbeafe" />

        <React.Suspense
          fallback={
            <mesh>
              <boxGeometry args={[1, 1, 1]} />
              <meshBasicMaterial color="#cbd5e1" wireframe />
            </mesh>
          }
        >
          <TerrainMesh
            colorUrl={colorUrl}
            heightmapUrl={heightmapUrl}
            minElev={minElev}
            maxElev={maxElev}
          />
        </React.Suspense>

        <OrbitControls
          enableZoom={true}
          enablePan={true}
          minDistance={2}
          maxDistance={10}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>
    </div>
  );
}
