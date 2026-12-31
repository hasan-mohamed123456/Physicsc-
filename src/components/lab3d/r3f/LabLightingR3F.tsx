import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';

interface LabLightingR3FProps {
  isSoftwareGl: boolean;
  theme?: 'light' | 'dark';
}

export const LabLightingR3F: React.FC<LabLightingR3FProps> = ({
  isSoftwareGl,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  return (
    <>
      <color attach="background" args={[isLight ? '#edf3fb' : '#061020']} />
      <fogExp2 attach="fog" args={[isLight ? '#edf3fb' : '#061020', isLight ? 0.012 : 0.016]} />

      <hemisphereLight
        args={isLight ? ['#ffffff', '#cbd5e1', 1.35] : ['#e0f2fe', '#0b1930', 1.05]}
      />

      <directionalLight
        position={[6.4, 12.8, 5.8]}
        intensity={isLight ? 2.15 : 2.25}
        color={isLight ? '#fffdf8' : '#fffaf2'}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7.8}
        shadow-camera-right={7.8}
        shadow-camera-top={6.8}
        shadow-camera-bottom={-6.8}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.00035}
        shadow-normalBias={0.022}
      />

      <directionalLight
        position={[-8.4, 6.6, -5.6]}
        intensity={isLight ? 0.85 : 0.98}
        color={isLight ? '#bfdbfe' : '#38bdf8'}
      />

      <directionalLight
        position={[0, 6.2, 9.2]}
        intensity={isLight ? 0.95 : 0.82}
        color={isLight ? '#f8fafc' : '#dbeafe'}
      />

      <pointLight
        position={[5.6, 4.2, -3.4]}
        intensity={isLight ? 0.55 : 0.8}
        distance={16}
        decay={2}
        color="#fde68a"
      />

      <pointLight
        position={[-5.4, 3.6, -2.8]}
        intensity={isLight ? 0.55 : 1.15}
        distance={16}
        decay={2}
        color={isLight ? '#93c5fd' : '#38bdf8'}
      />

      <Environment resolution={isSoftwareGl ? 64 : 256} frames={1}>
        <Lightformer
          form="rect"
          intensity={isLight ? 2.2 : 2.6}
          position={[0, 7.6, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[16, 6.2, 1]}
          color={isLight ? '#ffffff' : '#f0f9ff'}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 1.5 : 2.1}
          position={[-8.6, 3.6, -1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 4.8, 1]}
          color={isLight ? '#dbeafe' : '#7dd3fc'}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 1.3 : 1.6}
          position={[8.5, 4.2, 2.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 4.5, 1]}
          color={isLight ? '#f1f5f9' : '#e0e7ff'}
        />
        <Lightformer
          form="ring"
          intensity={isLight ? 0.9 : 1.6}
          position={[0, 4.6, -8.2]}
          rotation={[0, 0, 0]}
          scale={8.0}
          color={isLight ? '#60a5fa' : '#38bdf8'}
        />
      </Environment>
    </>
  );
};
