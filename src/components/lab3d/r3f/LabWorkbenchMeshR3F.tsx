import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { createLabMatTexture, createOakWoodTexture, createStudioFloorTexture } from '../labTextures';
import { BENCH_SLOTS, BenchSlot } from './workbenchCatalog';

interface LabWorkbenchMeshR3FProps {
  showDropSlots: boolean;
  armedToPlace: boolean;
  occupiedSlots: Set<number>;
  dropPreviewPoint?: [number, number] | null;
  theme?: 'light' | 'dark';
  onSelectSlot: (slot: BenchSlot) => void;
  onClickMatPoint?: (x: number, z: number) => void;
  onClearSelection: () => void;
}

export const LabWorkbenchMeshR3F: React.FC<LabWorkbenchMeshR3FProps> = ({
  showDropSlots,
  armedToPlace,
  occupiedSlots,
  dropPreviewPoint,
  theme = 'dark',
  onSelectSlot,
  onClickMatPoint,
  onClearSelection,
}) => {
  const isLight = theme === 'light';
  const { gl } = useThree();
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const isSoftwareGl = useMemo(() => {
    try {
      const ctx = gl.getContext();
      const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      if (!dbg) return false;
      const renderer = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|Software/i.test(renderer);
    } catch {
      return false;
    }
  }, [gl]);

  const { matTexture, oakTexture, floorTexture } = useMemo(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const mat = createLabMatTexture(theme);
    const oak = createOakWoodTexture(theme);
    const floor = createStudioFloorTexture(theme);
    mat.anisotropy = maxAniso;
    oak.anisotropy = maxAniso;
    floor.anisotropy = maxAniso;
    return { matTexture: mat, oakTexture: oak, floorTexture: floor };
  }, [gl, theme]);

  useEffect(() => {
    return () => {
      matTexture.dispose();
      oakTexture.dispose();
      floorTexture.dispose();
    };
  }, [matTexture, oakTexture, floorTexture]);

  return (
    <group>
      {/* Brushed dark-navy anodized laboratory slab */}
      <mesh
        position={[0, -0.22, 0]}
        receiveShadow
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          if (armedToPlace && onClickMatPoint) {
            onClickMatPoint(e.point.x, e.point.z);
          } else {
            onClearSelection();
          }
        }}
      >
        <boxGeometry args={[11.6, 0.42, 7.1]} />
        <meshStandardMaterial
          map={oakTexture}
          roughness={isLight ? 0.42 : 0.4}
          metalness={isLight ? 0.25 : 0.58}
        />
      </mesh>

      {/* Recessed structural sub-chassis */}
      <mesh position={[0, -0.49, 0]}>
        <boxGeometry args={[10.9, 0.12, 6.4]} />
        <meshStandardMaterial
          color={isLight ? '#b8c7dc' : '#060f1f'}
          roughness={0.46}
          metalness={isLight ? 0.35 : 0.68}
        />
      </mesh>

      {/* Precision edge bevel inlay */}
      <mesh position={[0, -0.432, 0]}>
        <boxGeometry args={[11.46, 0.038, 6.96]} />
        <meshStandardMaterial
          color={isLight ? '#2563eb' : '#38bdf8'}
          emissive={isLight ? '#1d4ed8' : '#2563eb'}
          emissiveIntensity={isLight ? 0.22 : 0.65}
          roughness={0.22}
          metalness={0.4}
        />
      </mesh>

      {/* Anti-static dark-navy ESD precision drafting mat */}
      <mesh
        position={[0, 0.002, 0.14]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (armedToPlace && onClickMatPoint) {
            onClickMatPoint(e.point.x, e.point.z);
          } else {
            onClearSelection();
          }
        }}
        onPointerOver={() => {
          if (armedToPlace && onClickMatPoint) document.body.style.cursor = 'copy';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <planeGeometry args={[10.6, 6.0]} />
        <meshStandardMaterial
          map={matTexture}
          roughness={0.78}
          metalness={0.08}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Sleek dark anodized navy perimeter trim rails */}
      {[
        { pos: [0, -0.01, 3.55] as [number, number, number], args: [11.72, 0.09, 0.1] as [number, number, number] },
        { pos: [0, -0.01, -3.55] as [number, number, number], args: [11.72, 0.09, 0.1] as [number, number, number] },
        { pos: [-5.81, -0.01, 0] as [number, number, number], args: [0.1, 0.09, 7.2] as [number, number, number] },
        { pos: [5.81, -0.01, 0] as [number, number, number], args: [0.1, 0.09, 7.2] as [number, number, number] },
      ].map((r, i) => (
        <mesh key={i} position={r.pos} castShadow receiveShadow>
          <boxGeometry args={r.args} />
          <meshStandardMaterial
            color={isLight ? '#64748b' : '#0d1d38'}
            metalness={isLight ? 0.52 : 0.78}
            roughness={isLight ? 0.34 : 0.26}
          />
        </mesh>
      ))}

      {/* Illuminated rail inner accents */}
      {[
        { pos: [0, 0.036, 3.5] as [number, number, number], args: [11.46, 0.008, 0.022] as [number, number, number] },
        { pos: [0, 0.036, -3.5] as [number, number, number], args: [11.46, 0.008, 0.022] as [number, number, number] },
        { pos: [-5.76, 0.036, 0] as [number, number, number], args: [0.022, 0.008, 6.96] as [number, number, number] },
        { pos: [5.76, 0.036, 0] as [number, number, number], args: [0.022, 0.008, 6.96] as [number, number, number] },
      ].map((strip, i) => (
        <mesh key={`accent-${i}`} position={strip.pos}>
          <boxGeometry args={strip.args} />
          <meshStandardMaterial
            color={isLight ? '#2563eb' : '#38bdf8'}
            emissive={isLight ? '#2563eb' : '#0ea5e9'}
            emissiveIntensity={isLight ? 0.32 : 0.85}
            roughness={0.2}
          />
        </mesh>
      ))}

      {/* Corner mounting plates with collars & hex bolts */}
      {[
        [-5.73, 0.036, -3.47],
        [5.73, 0.036, -3.47],
        [-5.73, 0.036, 3.47],
        [5.73, 0.036, 3.47],
      ].map(([cx, cy, cz], i) => (
        <group key={i} position={[cx, cy, cz]}>
          <mesh>
            <boxGeometry args={[0.3, 0.022, 0.3]} />
            <meshStandardMaterial
              color={isLight ? '#475569' : '#091529'}
              metalness={0.68}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.056, 0.056, 0.024, 6]} />
            <meshStandardMaterial
              color={isLight ? '#2563eb' : '#38bdf8'}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Rail calibration studs */}
      {[-3.6, -1.8, 0, 1.8, 3.6].flatMap((sx) =>
        [-3.55, 3.55].map((sz) => (
          <mesh key={`screw-${sx}-${sz}`} position={[sx, 0.038, sz]}>
            <cylinderGeometry args={[0.028, 0.028, 0.012, 8]} />
            <meshStandardMaterial color="#60a5fa" metalness={0.9} roughness={0.2} />
          </mesh>
        ))
      )}

      {/* Designer Rear Organizer Strip & Realistic Studio Props (clear of active circuit area) */}
      <group position={[0, 0.004, -3.19]}>
        {/* Anodized navy rear power bar with electric-blue trim */}
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.11, 0.34]} />
          <meshStandardMaterial color="#091529" roughness={0.36} metalness={0.72} />
        </mesh>
        <mesh position={[0, 0.112, 0.09]}>
          <boxGeometry args={[3.28, 0.012, 0.032]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#2563eb"
            emissiveIntensity={0.75}
            roughness={0.22}
            metalness={0.32}
          />
        </mesh>
        {/* Electric-blue power indicator LED */}
        <mesh position={[1.42, 0.116, -0.05]}>
          <sphereGeometry args={[0.024, 10, 10]} />
          <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.9} />
        </mesh>
        {/* Three subtle machined AC socket recesses */}
        {[-0.95, -0.25, 0.45].map((px, i) => (
          <mesh key={i} position={[px, 0.113, -0.03]}>
            <boxGeometry args={[0.36, 0.008, 0.16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
        ))}

        {/* Precision canary-yellow aluminum drafting ruler (rear-right) */}
        <mesh position={[3.35, 0.022, 0.02]} castShadow receiveShadow>
          <boxGeometry args={[2.25, 0.038, 0.22]} />
          <meshStandardMaterial color="#facc15" roughness={0.32} metalness={0.42} />
        </mesh>
        {Array.from({ length: 11 }).map((_, idx) => (
          <mesh key={idx} position={[2.4 + idx * 0.19, 0.043, 0.08]}>
            <boxGeometry args={[0.012, 0.004, idx % 2 === 0 ? 0.07 : 0.04]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
        ))}

        {/* Set of 3 stepped brass calibration weights (rear-left) */}
        <group position={[-3.15, 0, 0.02]}>
          <mesh position={[0, 0.018, 0]} receiveShadow>
            <boxGeometry args={[1.05, 0.036, 0.36]} />
            <meshStandardMaterial color="#14233c" roughness={0.46} metalness={0.48} />
          </mesh>
          {[
            { x: -0.32, r: 0.11, h: 0.18 },
            { x: 0, r: 0.09, h: 0.14 },
            { x: 0.28, r: 0.072, h: 0.11 },
          ].map((w, idx) => (
            <group key={idx} position={[w.x, 0.036, 0]}>
              <mesh position={[0, w.h / 2, 0]} castShadow>
                <cylinderGeometry args={[w.r, w.r * 1.04, w.h, 20]} />
                <meshStandardMaterial color="#d4a028" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0, w.h + 0.028, 0]} castShadow>
                <cylinderGeometry args={[w.r * 0.38, w.r * 0.3, 0.056, 16]} />
                <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.16} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Neat coiled red & electric-blue test lead spools (far rear-left) */}
        <group position={[-4.55, 0.05, 0.02]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.22, 0.035, 0]} castShadow>
            <torusGeometry args={[0.13, 0.028, 12, 24]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0.18, 0.035, 0]} castShadow>
            <torusGeometry args={[0.13, 0.028, 12, 24]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.38} />
          </mesh>
        </group>
      </group>

      {/* Dark-navy anodized steel legs with electric-blue collars */}
      {[
        [-5.15, -1.04, -2.9],
        [5.15, -1.04, -2.9],
        [-5.15, -1.04, 2.9],
        [5.15, -1.04, 2.9],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.19, 0.17, 0.12, 20]} />
            <meshStandardMaterial color="#2563eb" metalness={0.82} roughness={0.22} />
          </mesh>
          <mesh castShadow>
            <cylinderGeometry args={[0.14, 0.125, 1.36, 20]} />
            <meshStandardMaterial
              color={isLight ? '#94a3b8' : '#0b1930'}
              metalness={isLight ? 0.52 : 0.74}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[0, -0.68, 0]}>
            <cylinderGeometry args={[0.22, 0.25, 0.09, 20]} />
            <meshStandardMaterial color={isLight ? '#334155' : '#040a16'} roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Grounded ContactShadows across the ESD mat */}
      {!isSoftwareGl && (
        <ContactShadows
          position={[0, 0.008, 0.14]}
          opacity={isLight ? 0.24 : 0.44}
          scale={11.5}
          blur={1.9}
          far={2.6}
          resolution={512}
          color={isLight ? '#334155' : '#020617'}
          frames={1}
        />
      )}

      {/* Deep slate-navy studio floor */}
      <mesh position={[0, -1.75, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[76, 76]} />
        <meshStandardMaterial map={floorTexture} roughness={0.9} metalness={0.06} />
      </mesh>

      {/* Live electric-blue drop target ring during HTML5 palette drag-and-drop */}
      {dropPreviewPoint && (
        <group position={[dropPreviewPoint[0], 0.02, dropPreviewPoint[1]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.54, 36]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.95} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 36]} />
            <meshBasicMaterial color="#2563eb" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        </group>
      )}

      {/* Subtle electric-blue drop-zone pads on the dark navy mat */}
      {(showDropSlots || armedToPlace) &&
        BENCH_SLOTS.map((slot) => {
          const isOccupied = occupiedSlots.has(slot.index);
          const isHovered = hoveredSlot === slot.index;
          const canDrop = armedToPlace && !isOccupied;

          if (!armedToPlace && isOccupied) return null;

          const accentColor = canDrop
            ? isHovered
              ? '#7dd3fc'
              : '#38bdf8'
            : isOccupied
              ? '#334155'
              : '#1e40af';

          return (
            <group key={slot.index} position={[slot.x, 0.012, slot.z]}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredSlot(slot.index);
                  if (canDrop) document.body.style.cursor = 'copy';
                }}
                onPointerOut={() => {
                  setHoveredSlot((prev) => (prev === slot.index ? null : prev));
                  document.body.style.cursor = 'auto';
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (armedToPlace) onSelectSlot(slot);
                }}
              >
                <planeGeometry args={[1.64, 1.34]} />
                <meshBasicMaterial
                  color={isHovered && canDrop ? '#38bdf8' : canDrop ? '#2563eb' : '#1e3a8a'}
                  transparent
                  opacity={isHovered && canDrop ? 0.34 : canDrop ? 0.18 : 0.08}
                  depthWrite={false}
                />
              </mesh>
              {[
                { pos: [0, 0.004, 0.67] as [number, number, number], size: [1.64, 0.02] as [number, number] },
                { pos: [0, 0.004, -0.67] as [number, number, number], size: [1.64, 0.02] as [number, number] },
                { pos: [0.82, 0.004, 0] as [number, number, number], size: [0.02, 1.34] as [number, number] },
                { pos: [-0.82, 0.004, 0] as [number, number, number], size: [0.02, 1.34] as [number, number] },
              ].map((edge, idx) => (
                <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={edge.pos}>
                  <planeGeometry args={edge.size} />
                  <meshBasicMaterial
                    color={accentColor}
                    transparent
                    opacity={isHovered && canDrop ? 0.95 : canDrop ? 0.68 : 0.28}
                    depthWrite={false}
                  />
                </mesh>
              ))}
            </group>
          );
        })}
    </group>
  );
};
