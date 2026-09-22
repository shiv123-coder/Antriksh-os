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
  
  // Load textures
  const [colorMap, heightMap] = useTexture([colorUrl, heightmapUrl]);
  
  // SRTM is generally around 0 to 3000 meters depending on region.
  // We want to scale it so mountains look realistic (not too flat, not spiked).
  // A reasonable displacement scale based on typical webgl scenes is 0.5 to 2.
  const elevationRange = maxElev - minElev;
  const displacementScale = Math.max(0.5, (elevationRange / 1000) * 1.2);

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2.5, 0, 0]} position={[0, -0.5, 0]}>
      {/* 256x256 segments for high-resolution vertex displacement */}
      <planeGeometry args={[5, 5, 256, 256]} />
      <meshStandardMaterial
        map={colorMap}
        displacementMap={heightMap}
        displacementScale={displacementScale}
        roughness={0.8}
        metalness={0.1}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

export default function Terrain3D({ colorUrl, heightmapUrl, minElev, maxElev }: TerrainProps) {
  if (!colorUrl || !heightmapUrl) return null;

  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
        {/* Beautiful atmospheric lighting */}
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[5, 5, 2]}
          intensity={1.5}
          castShadow
        />
        <directionalLight position={[-5, 5, -2]} intensity={0.5} color="#4f46e5" />
        
        {/* The Terrain Mesh */}
        <React.Suspense fallback={
          <mesh>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color="gray" wireframe />
          </mesh>
        }>
          <TerrainMesh 
            colorUrl={colorUrl} 
            heightmapUrl={heightmapUrl} 
            minElev={minElev} 
            maxElev={maxElev} 
          />
        </React.Suspense>
        
        {/* Interactive Controls */}
        <OrbitControls
          enableZoom={true}
          enablePan={true}
          minDistance={2}
          maxDistance={10}
          maxPolarAngle={Math.PI / 2} // Prevent looking directly from below
        />
      </Canvas>
    </div>
  );
}
