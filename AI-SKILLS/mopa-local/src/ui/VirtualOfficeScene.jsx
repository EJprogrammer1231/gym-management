import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

const STATUS_COLORS = {
  idle: "#84948a",
  queued: "#dfbb77",
  working: "#8fc6aa",
  collaborating: "#86b6c4",
  blocked: "#c6816f",
  interrupted: "#c6816f",
  paused: "#a99c7e"
};

function ResponsiveCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    if (!camera.isPerspectiveCamera || !size.width || !size.height) return;
    const horizontalFieldOfView = 50 * (Math.PI / 180);
    const aspect = size.width / size.height;
    camera.fov = 2 * Math.atan(Math.tan(horizontalFieldOfView / 2) / aspect) * (180 / Math.PI);
    camera.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  return null;
}

function OfficeFrame() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
        <planeGeometry args={[20, 17]} />
        <meshStandardMaterial color="#1b262a" roughness={0.92} />
      </mesh>
      <gridHelper args={[20, 20, "#46575a", "#2c393d"]} position={[0, 0, 0]} />
      <mesh position={[0, 0.32, -8.25]}>
        <boxGeometry args={[19.5, 0.64, 0.22]} />
        <meshStandardMaterial color="#334144" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.32, 8.25]}>
        <boxGeometry args={[19.5, 0.64, 0.22]} />
        <meshStandardMaterial color="#334144" roughness={0.85} />
      </mesh>
      <mesh position={[-9.65, 0.32, 0]}>
        <boxGeometry args={[0.22, 0.64, 16.7]} />
        <meshStandardMaterial color="#334144" roughness={0.85} />
      </mesh>
      <mesh position={[9.65, 0.32, 0]}>
        <boxGeometry args={[0.22, 0.64, 16.7]} />
        <meshStandardMaterial color="#334144" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.52, -7.98]}>
        <torusGeometry args={[0.84, 0.055, 10, 32]} />
        <meshStandardMaterial color="#7ca69c" emissive="#41635c" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, 1.52, -7.99]}>
        <planeGeometry args={[1.52, 1.52]} />
        <meshBasicMaterial color="#243b3a" transparent opacity={0.54} />
      </mesh>
    </>
  );
}

function ConferenceArea({ active }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[2.05, 48]} />
        <meshStandardMaterial color={active ? "#648174" : "#42504c"} transparent opacity={active ? 0.25 : 0.18} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.14, 32]} />
        <meshStandardMaterial color={active ? "#859b8c" : "#66736e"} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.12, 0.16, 0.58, 12]} />
        <meshStandardMaterial color="#414d4b" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
        const x = Math.cos(angle) * 1.75;
        const z = Math.sin(angle) * 1.75;
        return (
          <group key={index} position={[x, 0, z]} rotation={[0, -angle, 0]}>
            <mesh position={[0, 0.43, 0]}>
              <boxGeometry args={[0.48, 0.12, 0.46]} />
              <meshStandardMaterial color="#4b5957" roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.83, -0.2]}>
              <boxGeometry args={[0.48, 0.65, 0.12]} />
              <meshStandardMaterial color="#4b5957" roughness={0.84} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function workstationPosition(index, count) {
  const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  const x = Math.cos(angle) * 5.45;
  const z = Math.sin(angle) * 4.1;
  const rotation = angle + Math.PI / 2;
  return {
    x,
    z,
    rotation,
    workerX: x + Math.sin(rotation) * 1.18,
    workerZ: z + Math.cos(rotation) * 1.18
  };
}

function DeskStation({ region, agent, index, regionCount, selected, onSelect }) {
  const station = workstationPosition(index, regionCount);
  const statusColor = STATUS_COLORS[agent?.status] || STATUS_COLORS.idle;
  const select = (event) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    if (agent) onSelect(agent.id);
  };

  return (
    <group>
      <group position={[station.x, 0, station.z]} rotation={[0, station.rotation, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} onClick={select}>
          <planeGeometry args={[3.5, 2.5]} />
          <meshStandardMaterial color={region.color} transparent opacity={selected ? 0.16 : 0.07} />
        </mesh>
        {selected && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
            <ringGeometry args={[1.55, 1.59, 40]} />
            <meshBasicMaterial color={region.color} transparent opacity={0.82} />
          </mesh>
        )}
        <mesh position={[0, 0.8, -0.42]}>
          <boxGeometry args={[2.25, 0.13, 1.05]} />
          <meshStandardMaterial color="#586360" roughness={0.78} />
        </mesh>
        {[-0.93, 0.93].map((leg) => (
          <mesh key={leg} position={[leg, 0.4, -0.42]}>
            <boxGeometry args={[0.09, 0.78, 0.09]} />
            <meshStandardMaterial color="#404b49" roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 1.22, -0.73]}>
          <boxGeometry args={[0.88, 0.57, 0.09]} />
          <meshStandardMaterial color="#394743" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.22, -0.675]}>
          <boxGeometry args={[0.75, 0.43, 0.012]} />
          <meshBasicMaterial color={agent?.status === "working" ? "#385447" : "#273735"} />
        </mesh>
        <mesh position={[0, 0.91, -0.72]}>
          <boxGeometry args={[0.26, 0.055, 0.24]} />
          <meshStandardMaterial color="#46534e" />
        </mesh>
      </group>
      {agent && (
        <WorkerAvatar
          agent={agent}
          region={region}
          station={station}
          selected={selected}
          onSelect={onSelect}
        />
      )}
    </group>
  );
}

function WorkerAvatar({ agent, region, station, selected, onSelect }) {
  const avatarRef = useRef(null);
  const interaction = agent.currentInteraction;
  const statusColor = STATUS_COLORS[agent.status] || STATUS_COLORS.idle;
  const select = (event) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onSelect(agent.id);
  };

  useFrame((_, delta) => {
    if (!avatarRef.current) return;
    const participantIds = interaction?.participantAgentIds || [];
    const participantIndex = participantIds.indexOf(agent.id);
    const meetingAngle = (participantIndex / Math.max(participantIds.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const targetX = participantIndex >= 0 ? Math.cos(meetingAngle) * 1.65 : station.workerX;
    const targetZ = participantIndex >= 0 ? Math.sin(meetingAngle) * 1.65 : station.workerZ;
    const factor = 1 - Math.exp(-delta * 2.8);
    avatarRef.current.position.x += (targetX - avatarRef.current.position.x) * factor;
    avatarRef.current.position.z += (targetZ - avatarRef.current.position.z) * factor;

    const targetRotation = participantIndex >= 0
      ? Math.atan2(-targetX, -targetZ)
      : station.rotation;
    const rotationDelta = Math.atan2(
      Math.sin(targetRotation - avatarRef.current.rotation.y),
      Math.cos(targetRotation - avatarRef.current.rotation.y)
    );
    avatarRef.current.rotation.y += rotationDelta * factor;
  });

  return (
    <group
      ref={avatarRef}
      position={[station.workerX, 0, station.workerZ]}
      rotation={[0, station.rotation, 0]}
      onClick={select}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
          <ringGeometry args={[0.42, 0.46, 28]} />
          <meshBasicMaterial color={region.color} transparent opacity={0.9} />
        </mesh>
      )}
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.25, 0.29, 0.13, 16]} />
        <meshStandardMaterial color="#3e4d4a" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.96, 0]}>
        <boxGeometry args={[0.42, 0.57, 0.3]} />
        <meshStandardMaterial color={region.color} roughness={0.67} />
      </mesh>
      <mesh position={[-0.29, 0.96, 0]} rotation={[0, 0, -0.22]}>
        <boxGeometry args={[0.13, 0.43, 0.16]} />
        <meshStandardMaterial color={region.color} roughness={0.67} />
      </mesh>
      <mesh position={[0.29, 0.96, 0]} rotation={[0, 0, 0.22]}>
        <boxGeometry args={[0.13, 0.43, 0.16]} />
        <meshStandardMaterial color={region.color} roughness={0.67} />
      </mesh>
      <mesh position={[0, 1.47, 0]}>
        <sphereGeometry args={[0.25, 18, 14]} />
        <meshStandardMaterial color="#b4c1bd" roughness={0.55} />
      </mesh>
      <mesh position={[-0.085, 1.48, -0.225]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#203331" />
      </mesh>
      <mesh position={[0.085, 1.48, -0.225]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color="#203331" />
      </mesh>
      {agent.status !== "idle" && (
        <mesh position={[0, 1.98, 0]}>
          <sphereGeometry args={[0.085, 12, 8]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.18} />
        </mesh>
      )}
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[1.3, 1.8, 0.7]} />
        <meshBasicMaterial transparent opacity={0} colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function OfficeContents({ regions, agents, interactions, selectedAgentId, onSelectAgent }) {
  const agentByRegion = new Map(agents.map((agent) => [agent.region.id, agent]));
  const activeInteractions = interactions.filter((interaction) => interaction.status === "in_progress");
  const activeAgentIds = new Set(activeInteractions.flatMap((interaction) => interaction.participantAgentIds));
  const agentsWithInteraction = agents.map((agent) => ({
    ...agent,
    currentInteraction: activeInteractions.find((interaction) =>
      interaction.participantAgentIds.includes(agent.id)
    ) || null
  }));
  const agentWithInteractionByRegion = new Map(agentsWithInteraction.map((agent) => [agent.region.id, agent]));

  return (
    <>
      <color attach="background" args={["#121a1e"]} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[5, 12, 7]} intensity={1.8} />
      <OfficeFrame />
      <ConferenceArea active={activeInteractions.length > 0} />
      {regions.map((region, index) => {
        const agent = agentWithInteractionByRegion.get(region.id) || agentByRegion.get(region.id);
        return (
          <DeskStation
            key={region.id}
            region={region}
            agent={activeAgentIds.has(agent?.id) ? agent : agentByRegion.get(region.id)}
            index={index}
            regionCount={regions.length}
            selected={agent?.id === selectedAgentId}
            onSelect={onSelectAgent}
          />
        );
      })}
    </>
  );
}

export default function VirtualOfficeScene({
  regions,
  agents,
  interactions,
  selectedAgentId,
  viewResetKey,
  onSelectAgent
}) {
  const controlsRef = useRef(null);

  useEffect(() => {
    if (viewResetKey > 0) controlsRef.current?.reset();
  }, [viewResetKey]);

  return (
    <Canvas camera={{ position: [12.5, 13, 16], fov: 43 }} dpr={[1, 1.5]} gl={{ antialias: true }}>
      <ResponsiveCamera />
      <OfficeContents
        regions={regions}
        agents={agents}
        interactions={interactions}
        selectedAgentId={selectedAgentId}
        onSelectAgent={onSelectAgent}
      />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[0, 0.45, 0]}
        enableDamping
        dampingFactor={0.08}
        enablePan
        minDistance={8}
        maxDistance={36}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.08}
      />
    </Canvas>
  );
}
