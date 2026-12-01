import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";

const REGION_POSITIONS = {
  frontend: [-0.72, 0.52, 0.52],
  backend: [-0.72, 0.54, -0.48],
  database: [-0.25, 0.62, -0.35],
  architecture: [-0.25, 0.66, 0.35],
  "problem-solving": [0.72, 0.52, 0.5],
  "code-analysis": [0.82, 0.61, 0.02],
  "debugging-testing": [0.64, 0.5, -0.45],
  "security-optimization": [0.18, 0.64, -0.28]
};

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createFoldedHemisphere(side) {
  const alongSegments = 88;
  const aroundSegments = 112;
  const positions = [];
  const indices = [];

  for (let along = 0; along <= alongSegments; along += 1) {
    const u = along / alongSegments;
    const crossSection = Math.sqrt(Math.max(0, 1 - u * u));
    for (let around = 0; around <= aroundSegments; around += 1) {
      const angle = (around / aroundSegments) * Math.PI * 2;
      const ringY = Math.cos(angle);
      const ringZ = Math.sin(angle);
      const foldA = Math.sin(angle * 10 + u * 19) * Math.sin(angle * 5 - u * 11);
      const foldB = Math.sin(angle * 17 - u * 8) * Math.cos(angle * 8 + u * 14);
      const foldedRadius = crossSection * (1 + foldA * 0.018 + foldB * 0.009);
      positions.push(
        side * (0.055 + u * 1.04 + foldA * 0.006),
        ringY * foldedRadius * 0.73,
        ringZ * foldedRadius * 0.91
      );
    }
  }

  for (let along = 0; along < alongSegments; along += 1) {
    for (let around = 0; around < aroundSegments; around += 1) {
      const a = along * (aroundSegments + 1) + around;
      const b = a + aroundSegments + 1;
      if (side > 0) indices.push(a, a + 1, b, a + 1, b + 1, b);
      else indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createCerebellum() {
  const geometry = new THREE.SphereGeometry(1, 64, 48);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    const { x, y, z } = point;
    const ridges = Math.sin(y * 30 + Math.sin(z * 5)) * 0.014 + Math.sin(y * 17 + x * 5) * 0.01;
    position.setXYZ(index, x * (1 + ridges), y * (1 + ridges), z * (1 + ridges));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function projectToSurface([x, y, z], lift = 0.035) {
  const along = Math.min(Math.max((Math.abs(x) - 0.055) / 1.04, 0), 0.995);
  const section = Math.sqrt(1 - along * along);
  const yRadius = section * 0.73;
  const zRadius = section * 0.91;
  const distance = Math.hypot(y / yRadius, z / zRadius) || 1;
  const surfaceY = y / distance;
  const surfaceZ = z / distance;
  const normalY = surfaceY / (yRadius * yRadius);
  const normalZ = surfaceZ / (zRadius * zRadius);
  const normalLength = Math.hypot(normalY, normalZ) || 1;
  return [x, surfaceY + normalY / normalLength * lift, surfaceZ + normalZ / normalLength * lift];
}

function skillPosition(skill) {
  const anchor = REGION_POSITIONS[skill.region] || REGION_POSITIONS["problem-solving"];
  const seed = [...skill.id].reduce((sum, character) => sum + character.charCodeAt(0), 131);
  const random = seededRandom(seed);
  const angle = random() * Math.PI * 2;
  const radius = 0.035 + random() * 0.075;
  return projectToSurface([
    anchor[0] + (random() - 0.5) * 0.04,
    anchor[1] + Math.cos(angle) * radius,
    anchor[2] + Math.sin(angle) * radius
  ], 0.045);
}

function CortexMaterial() {
  return (
    <meshPhysicalMaterial
      color="#89969d"
      roughness={0.88}
      metalness={0.02}
      clearcoat={0.08}
      clearcoatRoughness={0.72}
      side={THREE.DoubleSide}
    />
  );
}

function CorticalGrooves() {
  const grooves = useMemo(() => {
    const paths = [];
    for (const side of [-1, 1]) {
      for (const [grooveIndex, baseX] of [0.38, 0.68].entries()) {
        const phase = side * 0.8 + grooveIndex * 1.7;
        const points = Array.from({ length: 49 }, (_, index) => {
          const progress = index / 48;
          const x = side * (baseX + Math.sin(progress * Math.PI * 3 + phase) * 0.055 + Math.sin(progress * Math.PI * 7 + phase) * 0.018);
          const z = -0.53 + progress * 1.06 + Math.sin(progress * Math.PI * 4 + phase) * 0.025;
          const along = Math.min(Math.max((Math.abs(x) - 0.055) / 1.04, 0), 0.995);
          const section = Math.sqrt(1 - along * along);
          const zRadius = section * 0.91;
          const normalizedZ = Math.min(Math.abs(z / zRadius), 0.96);
          const y = section * 0.73 * Math.sqrt(1 - normalizedZ * normalizedZ);
          return [x, y + 0.004, z];
        });
        paths.push({ id: `${side}-${grooveIndex}`, points });
      }
    }
    return paths;
  }, []);

  return grooves.map((groove) => (
    <Line key={groove.id} points={groove.points} color="#48555d" lineWidth={0.85} transparent opacity={0.27} />
  ));
}

function BrainAnatomy() {
  const leftGeometry = useMemo(() => createFoldedHemisphere(-1), []);
  const rightGeometry = useMemo(() => createFoldedHemisphere(1), []);
  const cerebellum = useMemo(createCerebellum, []);
  const fissure = useMemo(() => Array.from({ length: 41 }, (_, index) => {
    const z = -0.75 + index * 0.0375;
    return [0, 0.73 * Math.sqrt(Math.max(0, 1 - (z / 0.91) ** 2)) + 0.012, z];
  }), []);
  return (
    <group>
      <mesh geometry={leftGeometry}>
        <CortexMaterial />
      </mesh>
      <mesh geometry={rightGeometry}>
        <CortexMaterial />
      </mesh>
      <CorticalGrooves />
      <mesh geometry={cerebellum} position={[0, -0.48, -0.61]} scale={[0.43, 0.26, 0.36]}>
        <meshPhysicalMaterial color="#69767e" roughness={0.9} metalness={0.01} />
      </mesh>
      <mesh position={[0, -0.79, -0.48]} rotation={[0.12, 0, 0]} scale={[0.17, 0.38, 0.16]}>
        <cylinderGeometry args={[0.7, 1, 1, 28, 12]} />
        <meshPhysicalMaterial color="#75828a" roughness={0.9} metalness={0.01} />
      </mesh>
      <Line points={fissure} color="#26323a" lineWidth={1.2} transparent opacity={0.82} />
    </group>
  );
}

function RegionMarkers({ regions, selectedRegionId, activeRegionIds, onSelectRegion }) {
  return regions.map((region) => {
    const position = projectToSurface(REGION_POSITIONS[region.id] || [0, 0, 0], 0.055);
    const active = activeRegionIds.has(region.id);
    const selected = selectedRegionId === region.id;
    return (
      <group key={region.id} position={position}>
        <mesh
          onClick={(event) => {
            event.stopPropagation();
            onSelectRegion(region.id);
          }}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = ""; }}
        >
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshBasicMaterial color={region.color} transparent opacity={0} colorWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[selected || active ? 0.038 : 0.027, 16, 16]} />
          <meshStandardMaterial
            color={region.color}
            emissive={region.color}
            emissiveIntensity={selected || active ? 0.32 : 0.08}
            roughness={0.48}
            toneMapped={false}
          />
        </mesh>
        {(selected || active) && (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.062, 0.0025, 4, 40]} />
            <meshBasicMaterial color={region.color} transparent opacity={0.72} />
          </mesh>
        )}
      </group>
    );
  });
}

function SkillNodes({ skills, regions, selectedRegionId, activeSkillIds, selectedSkillId, onSelectSkill }) {
  return skills.map((skill) => {
    const position = skillPosition(skill);
    const region = regions.find((item) => item.id === skill.region);
    const active = activeSkillIds.has(skill.id);
    const selected = selectedSkillId === skill.id;
    const inSelectedRegion = selectedRegionId === skill.region;
    return (
      <mesh
        key={skill.id}
        position={position}
        onClick={(event) => {
          event.stopPropagation();
          onSelectSkill(skill.id);
        }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}
      >
        <sphereGeometry args={[active || selected ? 0.039 : 0.027, 12, 12]} />
        <meshStandardMaterial
          color={region?.color || "#83f7f4"}
          emissive={region?.color || "#83f7f4"}
          emissiveIntensity={active || selected ? 0.48 : 0.12}
          roughness={0.55}
          transparent
          opacity={active || selected ? 1 : inSelectedRegion ? 0.88 : 0.34}
          toneMapped={false}
        />
      </mesh>
    );
  });
}

function NeuralSignals({ skills, regions, relationships, activeSkillIds, selectedSkillId, showRelationships }) {
  const points = useRef([]);
  const signals = useMemo(() => {
    const activeEdges = relationships.filter((edge) => activeSkillIds.has(edge.from) && activeSkillIds.has(edge.to));
    const selectedEdges = selectedSkillId
      ? relationships.filter((edge) => edge.from === selectedSkillId || edge.to === selectedSkillId)
      : [];
    const edgeMap = new Map([...selectedEdges, ...activeEdges].map((edge) => [
      `${edge.from}:${edge.to}:${edge.type}`,
      { ...edge, active: activeEdges.some((activeEdge) => activeEdge.from === edge.from && activeEdge.to === edge.to) }
    ]));
    return [...edgeMap.values()].slice(0, 12).map((edge) => {
      const from = skills.find((skill) => skill.id === edge.from);
      const to = skills.find((skill) => skill.id === edge.to);
      if (!from || !to) return null;
      const start = new THREE.Vector3(...skillPosition(from));
      const end = new THREE.Vector3(...skillPosition(to));
      const control = start.clone().add(end).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.07, 0));
      const region = regions.find((item) => item.id === from.region);
      return {
        id: `link-${edge.from}-${edge.to}`,
        active: edge.active,
        color: region?.color || "#83aaa8",
        curve: new THREE.QuadraticBezierCurve3(start, control, end)
      };
    }).filter(Boolean);
  }, [activeSkillIds, regions, relationships, selectedSkillId, skills]);

  useFrame(({ clock }) => {
    const activeSignals = signals.filter((signal) => signal.active);
    const phase = clock.elapsedTime * 0.85;
    points.current.forEach((point, index) => {
      if (!point || !activeSignals[index]) return;
      point.position.copy(activeSignals[index].curve.getPoint((phase + index * 0.19) % 1));
    });
  });

  if (!showRelationships || signals.length === 0) return null;
  const activeSignals = signals.filter((signal) => signal.active).slice(0, 5);
  return (
    <group>
      {signals.map((signal) => (
        <Line key={signal.id} points={signal.curve.getPoints(24)} color={signal.active ? "#e1bc77" : signal.color} transparent opacity={signal.active ? 0.84 : 0.48} lineWidth={signal.active ? 1.4 : 0.85} />
      ))}
      {activeSignals.map((signal, index) => (
        <mesh key={`pulse-${signal.id}`} ref={(element) => { points.current[index] = element; }}>
          <sphereGeometry args={[0.014, 10, 10]} />
          <meshBasicMaterial color="#f0d7a4" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function SceneContent(props) {
  return (
    <group>
      <BrainAnatomy />
      <RegionMarkers {...props} />
      <SkillNodes {...props} />
      <NeuralSignals {...props} />
    </group>
  );
}

export default function BrainScene(props) {
  const controls = useRef();
  useEffect(() => {
    controls.current?.reset();
  }, [props.viewResetKey]);

  return (
    <Canvas
      camera={{ position: [0.45, 3.4, 0.7], fov: 42 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onPointerMissed={() => props.onSelectSkill(null)}
    >
      <color attach="background" args={["#121a21"]} />
      <ambientLight intensity={1.15} />
      <directionalLight position={[3.5, 4, 4]} color="#e5e3d8" intensity={2.1} />
      <directionalLight position={[-3, 1, -2]} color="#90a5b0" intensity={0.72} />
      <SceneContent {...props} />
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.12}
        enablePan
        enableZoom
        minDistance={2.2}
        maxDistance={7}
        minPolarAngle={0.16}
        maxPolarAngle={Math.PI - 0.16}
      />
    </Canvas>
  );
}
