import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, MessageSquare } from 'lucide-react';
import type { ThemeMode, WorkflowNode, WorkflowRun } from '../types/os';
import {
  RING_START_ANGLE,
  STEP_DURATION_MS,
  computeOrbitalTimelineState,
} from '../utils/orbitalProgress';
import { NodeIcon } from './NodeIcon';

interface OrbitalWorkflowCanvasProps {
  nodes: WorkflowNode[];
  selectedNodeId: string | null;
  activeRun: WorkflowRun;
  isAutoStepping: boolean;
  theme?: ThemeMode;
  onSelectNode: (nodeId: string) => void;
  onToggleRunPlay: () => void;
  onApproveCheckpoint: () => void;
  onOpenFeedback: (nodeId: string) => void;
  onOpenSkillsMatrix: () => void;
}

interface Particle {
  theta: number;
  phi: number;
  radius: number;
  speed: number;
  size: number;
  color: string;
}

const PARTICLE_COLORS_DARK = [
  '#EA6A2A',
  '#F59E0B',
  '#38BDF8',
  '#34D399',
  '#F472B6',
  '#A78BFA',
  '#FDE68A',
  '#E5E7EB',
];

const PARTICLE_COLORS_LIGHT = [
  '#EA6A2A',
  '#D97706',
  '#0284C7',
  '#059669',
  '#DB2777',
  '#7C3AED',
  '#4B5563',
  '#18181B',
];

// Deterministic icosahedron vertices & edges for the central geodesic wireframe
const PHI = (1 + Math.sqrt(5)) / 2;
const RAW_VERTS: Array<[number, number, number]> = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
];
const VERTS = RAW_VERTS.map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len] as [number, number, number];
});

const ICOSA_FACES: Array<[number, number, number]> = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

// Subdivide each icosahedron face once into a geodesic dome wireframe
function buildGeodesicEdges(): Array<[number, number]> {
  const verts = [...VERTS];
  const midpointCache = new Map<string, number>();

  const getMid = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    const cached = midpointCache.get(key);
    if (cached !== undefined) return cached;
    const va = verts[a];
    const vb = verts[b];
    const mx = (va[0] + vb[0]) / 2;
    const my = (va[1] + vb[1]) / 2;
    const mz = (va[2] + vb[2]) / 2;
    const len = Math.hypot(mx, my, mz);
    const idx = verts.length;
    verts.push([mx / len, my / len, mz / len]);
    midpointCache.set(key, idx);
    return idx;
  };

  const edgeSet = new Set<string>();
  const edges: Array<[number, number]> = [];
  const addEdge = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!edgeSet.has(key)) {
      edgeSet.add(key);
      edges.push([a, b]);
    }
  };

  for (const [a, b, c] of ICOSA_FACES) {
    const ab = getMid(a, b);
    const bc = getMid(b, c);
    const ca = getMid(c, a);
    const subFaces: Array<[number, number, number]> = [
      [a, ab, ca],
      [b, bc, ab],
      [c, ca, bc],
      [ab, bc, ca],
    ];
    for (const [f1, f2, f3] of subFaces) {
      addEdge(f1, f2);
      addEdge(f2, f3);
      addEdge(f3, f1);
    }
  }

  return edges;
}

const GEODESIC_VERTS: Array<[number, number, number]> = (() => {
  const verts = [...VERTS];
  const midpointCache = new Map<string, number>();
  const getMid = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    const cached = midpointCache.get(key);
    if (cached !== undefined) return cached;
    const va = verts[a];
    const vb = verts[b];
    const mx = (va[0] + vb[0]) / 2;
    const my = (va[1] + vb[1]) / 2;
    const mz = (va[2] + vb[2]) / 2;
    const len = Math.hypot(mx, my, mz);
    const idx = verts.length;
    verts.push([mx / len, my / len, mz / len]);
    midpointCache.set(key, idx);
    return idx;
  };
  for (const [a, b, c] of ICOSA_FACES) {
    getMid(a, b);
    getMid(b, c);
    getMid(c, a);
  }
  return verts;
})();

const GEODESIC_EDGES = buildGeodesicEdges();

export function OrbitalWorkflowCanvas({
  nodes,
  selectedNodeId,
  activeRun,
  isAutoStepping,
  theme = 'dark',
  onSelectNode,
  onToggleRunPlay,
  onApproveCheckpoint,
  onOpenFeedback,
  onOpenSkillsMatrix,
}: OrbitalWorkflowCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [boxSize, setBoxSize] = useState({ width: 560, height: 560 });

  // Track active step & highlighted node IDs for real-time canvas beams
  const currentStep = activeRun.steps[activeRun.currentStepIndex];
  const activeRunNodeIds = useMemo(
    () => new Set(activeRun.steps.map((s) => s.nodeId)),
    [activeRun.steps]
  );

  // Measure orbital stage layout dimensions (unaffected by CSS zoom transforms)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width > 0 && height > 0) {
        setBoxSize((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height }
        );
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ringRadius = useMemo(() => {
    const minDim = Math.min(boxSize.width, boxSize.height);
    return Math.max(132, Math.min(266, minDim * 0.44));
  }, [boxSize]);

  const nodeSize = ringRadius < 170 ? 28 : 36;

  // Pre-seed neural particles deterministically
  const particles = useMemo<Particle[]>(() => {
    const list: Particle[] = [];
    for (let i = 0; i < 320; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const r3 = s3 - Math.floor(s3);

      list.push({
        theta: r1 * Math.PI * 2,
        phi: Math.acos(2 * r2 - 1),
        radius: 0.15 + Math.pow(r3, 0.72) * 0.85,
        speed: 0.2 + r1 * 0.55,
        size: 1.6 + r2 * 2.0,
        color: PARTICLE_COLORS_DARK[i % PARTICLE_COLORS_DARK.length],
      });
    }
    return list;
  }, []);

  // Track per-step elapsed time so the current task arc fills smoothly over time
  const stepStartTimeRef = useRef<number>(performance.now());
  const pausedElapsedRef = useRef<number>(0);
  const [hudElapsedMs, setHudElapsedMs] = useState<number>(0);

  useEffect(() => {
    stepStartTimeRef.current = performance.now();
    pausedElapsedRef.current = 0;
    setHudElapsedMs(0);
  }, [activeRun.id, activeRun.currentStepIndex, activeRun.status]);

  useEffect(() => {
    if (activeRun.status !== 'running') return;
    if (isAutoStepping) {
      stepStartTimeRef.current = performance.now() - pausedElapsedRef.current;
      const interval = window.setInterval(() => {
        const elapsed = performance.now() - stepStartTimeRef.current;
        pausedElapsedRef.current = elapsed;
        setHudElapsedMs(elapsed);
      }, 90);
      return () => window.clearInterval(interval);
    }
    pausedElapsedRef.current = performance.now() - stepStartTimeRef.current;
    setHudElapsedMs(pausedElapsedRef.current);
  }, [isAutoStepping, activeRun.status, activeRun.currentStepIndex]);

  const hudTimeline = useMemo(
    () =>
      computeOrbitalTimelineState(
        activeRun,
        nodes,
        hudElapsedMs,
        isAutoStepping,
        STEP_DURATION_MS
      ),
    [activeRun, nodes, hudElapsedMs, isAutoStepping]
  );

  // Store dynamic props in refs so canvas animation loop never tears down
  const stateRef = useRef({
    nodes,
    selectedNodeId,
    activeRun,
    isAutoStepping,
    ringRadius,
    nodeSize,
    theme,
  });
  stateRef.current = {
    nodes,
    selectedNodeId,
    activeRun,
    isAutoStepping,
    ringRadius,
    nodeSize,
    theme,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTime = performance.now();
    let lastRenderTime = 0;
    const FRAME_INTERVAL_MS = 33; // ~30fps keeps software rendering silky and responsive

    const renderFrame = (now: number) => {
      if (!prefersReducedMotion && lastRenderTime !== 0 && now - lastRenderTime < FRAME_INTERVAL_MS) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastRenderTime = now;

      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = boxSize.width;
      const height = boxSize.height;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const {
        ringRadius: rRing,
        nodeSize: nSize,
        nodes: curNodes,
        activeRun: curRun,
        isAutoStepping: curAutoStepping,
        selectedNodeId: selId,
        theme: curTheme,
      } = stateRef.current;
      const isLight = curTheme === 'light';

      const elapsedInStepMs =
        curRun.status === 'running' && curAutoStepping
          ? Math.max(0, now - stepStartTimeRef.current)
          : pausedElapsedRef.current;

      const timeline = computeOrbitalTimelineState(
        curRun,
        curNodes,
        elapsedInStepMs,
        curAutoStepping,
        STEP_DURATION_MS
      );

      // Concentric radii: outer nodes (rRing), primary agent timeline (rTimeline), lighter sub-agents (rSubAgents)
      const rTimeline = Math.max(88, rRing - nSize * 0.72);
      const rSubAgents = Math.max(72, rTimeline - 13);

      // 1. Subtle radial void glow in core
      const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, rSubAgents * 0.92);
      coreGlow.addColorStop(0, isLight ? 'rgba(234, 106, 42, 0.13)' : 'rgba(234, 106, 42, 0.14)');
      coreGlow.addColorStop(0.4, isLight ? 'rgba(246, 181, 142, 0.08)' : 'rgba(246, 181, 142, 0.05)');
      coreGlow.addColorStop(1, isLight ? 'rgba(244, 242, 236, 0)' : 'rgba(6, 6, 7, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, rSubAgents * 0.95, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer subtle constellation track connecting the 32 workflow nodes
      ctx.strokeStyle = isLight ? 'rgba(24, 22, 20, 0.10)' : 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rRing, 0, Math.PI * 2);
      ctx.stroke();

      // 3. PRIMARY AGENT OPERATION TIMELINE RING (rTimeline)
      const primaryTrackWidth = 7.5;

      // 3a. Unfilled full clock track
      ctx.strokeStyle = isLight ? 'rgba(24, 22, 20, 0.10)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = primaryTrackWidth;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(cx, cy, rTimeline, 0, Math.PI * 2);
      ctx.stroke();

      // 3b. Completed tasks arc (rich solid burnt orange)
      if (timeline.completedSteps > 0) {
        ctx.strokeStyle = '#EA6A2A';
        ctx.lineWidth = primaryTrackWidth;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(cx, cy, rTimeline, RING_START_ANGLE, timeline.completedEndAngle);
        ctx.stroke();
      }

      // 3c. Current task slice: reserved translucent slot + partially filled arc filling over time
      const isRunComplete =
        curRun.status === 'completed' || timeline.completedSteps >= timeline.totalSteps;
      if (!isRunComplete) {
        // Reserved unfilled portion of the current task slot
        ctx.strokeStyle = isLight ? 'rgba(234, 106, 42, 0.20)' : 'rgba(234, 106, 42, 0.22)';
        ctx.lineWidth = primaryTrackWidth;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(cx, cy, rTimeline, timeline.activeSliceStartAngle, timeline.activeSliceEndAngle);
        ctx.stroke();

        // Partially filled progressing arc for the current task (fills over time)
        const pulseGlow =
          curRun.status === 'paused_for_review' && !prefersReducedMotion
            ? 0.85 + Math.sin(elapsed * 3.2) * 0.15
            : 1;

        ctx.save();
        ctx.strokeStyle = isLight ? '#F07A3B' : '#F27D3E';
        ctx.globalAlpha = pulseGlow;
        ctx.lineWidth = primaryTrackWidth;
        ctx.lineCap = 'butt';
        ctx.shadowColor = 'rgba(234, 106, 42, 0.55)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, rTimeline, timeline.activeSliceStartAngle, timeline.activeFillEndAngle);
        ctx.stroke();
        ctx.restore();

        // Crisp leading-edge playhead dot on the filling front of the current task
        const tipX = cx + Math.cos(timeline.activeFillEndAngle) * rTimeline;
        const tipY = cy + Math.sin(timeline.activeFillEndAngle) * rTimeline;
        ctx.save();
        ctx.fillStyle = isLight ? '#C94E14' : '#FFD0B0';
        ctx.shadowColor = 'rgba(234, 106, 42, 0.85)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3d. Chronograph-style step boundary tick marks around the primary operation ring
      const tickColor = isLight ? '#F4F2EC' : '#060607';
      ctx.strokeStyle = tickColor;
      ctx.lineWidth = 2;
      for (let i = 0; i < timeline.totalSteps; i++) {
        const tickAngle = RING_START_ANGLE + (i / timeline.totalSteps) * Math.PI * 2;
        const innerR = rTimeline - primaryTrackWidth * 0.62;
        const outerR = rTimeline + primaryTrackWidth * 0.62;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(tickAngle) * innerR, cy + Math.sin(tickAngle) * innerR);
        ctx.lineTo(cx + Math.cos(tickAngle) * outerR, cy + Math.sin(tickAngle) * outerR);
        ctx.stroke();
      }

      // 4. SUB-AGENTS LIGHTER-COLOR INNER RING (rSubAgents)
      const subTrackWidth = 4.5;
      const subPendingStroke = isLight
        ? 'rgba(234, 106, 42, 0.14)'
        : 'rgba(246, 181, 142, 0.14)';
      const subCompletedStroke = isLight ? '#F0A478' : '#F6B58E';
      const subActiveReservedStroke = isLight
        ? 'rgba(240, 164, 120, 0.28)'
        : 'rgba(252, 214, 190, 0.24)';
      const subActiveFillStroke = isLight ? '#F6BE9C' : '#FCD6BE';

      for (const seg of timeline.subAgentSegments) {
        const span = seg.endAngle - seg.startAngle;
        if (seg.status === 'completed') {
          ctx.strokeStyle = subCompletedStroke;
          ctx.lineWidth = subTrackWidth;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy, rSubAgents, seg.startAngle, seg.endAngle);
          ctx.stroke();
        } else if (seg.status === 'active') {
          // Unfilled lighter slot for active sub-agent
          ctx.strokeStyle = subActiveReservedStroke;
          ctx.lineWidth = subTrackWidth;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy, rSubAgents, seg.startAngle, seg.endAngle);
          ctx.stroke();

          // Partially filled lighter sub-agent progress arc (advances over time)
          const subFillEnd = seg.startAngle + span * seg.fillFraction;
          ctx.save();
          ctx.strokeStyle = subActiveFillStroke;
          ctx.lineWidth = subTrackWidth;
          ctx.lineCap = 'round';
          ctx.shadowColor = isLight
            ? 'rgba(240, 164, 120, 0.45)'
            : 'rgba(252, 214, 190, 0.45)';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(cx, cy, rSubAgents, seg.startAngle, subFillEnd);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = subPendingStroke;
          ctx.lineWidth = subTrackWidth - 0.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy, rSubAgents, seg.startAngle, seg.endAngle);
          ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';

      // 5. Draw active workflow neural beams from core to run steps
      const stepNodeIds = curRun.steps.map((s) => s.nodeId);
      const total = curNodes.length;
      const nodePositions = new Map<string, { x: number; y: number }>();

      curNodes.forEach((n, idx) => {
        const angle = (idx / total) * Math.PI * 2 - Math.PI * 0.95;
        nodePositions.set(n.id, {
          x: cx + Math.cos(angle) * rRing,
          y: cy + Math.sin(angle) * rRing,
        });
      });

      for (let i = 0; i < stepNodeIds.length; i++) {
        const step = curRun.steps[i];
        const pos = nodePositions.get(step.nodeId);
        if (!pos) continue;

        const isCurrent = i === curRun.currentStepIndex && !isRunComplete;
        const isCompleted = step.status === 'completed';

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(pos.x, pos.y);
        if (isCurrent) {
          ctx.strokeStyle = 'rgba(234, 106, 42, 0.62)';
          ctx.lineWidth = 1.6;
        } else if (isCompleted) {
          // Lighter color beam for completed sub-agent operations
          ctx.strokeStyle = isLight
            ? 'rgba(240, 164, 120, 0.42)'
            : 'rgba(246, 181, 142, 0.34)';
          ctx.lineWidth = 1.05;
        } else {
          ctx.strokeStyle = isLight ? 'rgba(24, 22, 20, 0.11)' : 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 0.8;
        }
        ctx.stroke();

        // Moving energy pulse along active step beam
        if (isCurrent && !prefersReducedMotion) {
          const pulseT = (elapsed * 0.9) % 1;
          const px = cx + (pos.x - cx) * pulseT;
          const py = cy + (pos.y - cy) * pulseT;
          ctx.fillStyle = '#EA6A2A';
          ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
        }
      }

      // Beam to manually selected node
      if (selId && nodePositions.has(selId)) {
        const selPos = nodePositions.get(selId)!;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(selPos.x, selPos.y);
        ctx.strokeStyle = isLight ? 'rgba(24, 22, 20, 0.35)' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 6. 3D Rotating Geodesic Polyhedron Wireframe (scaled neatly inside sub-agent ring)
      const polyRadius = rSubAgents * 0.78;
      const rotY = elapsed * (curRun.status === 'running' ? 0.24 : 0.11);
      const rotX = 0.42 + Math.sin(elapsed * 0.18) * 0.12;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projectedVerts = GEODESIC_VERTS.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        const depth = 1 / (2.7 - z2 * 0.55);
        return {
          x: cx + x1 * polyRadius * depth * 2.1,
          y: cy + y2 * polyRadius * depth * 2.1,
          z: z2,
        };
      });

      ctx.strokeStyle = isLight ? 'rgba(36, 33, 28, 0.20)' : 'rgba(220, 215, 205, 0.13)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (const [a, b] of GEODESIC_EDGES) {
        const pa = projectedVerts[a];
        const pb = projectedVerts[b];
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();

      // 7. Central Multi-Color Neural Particle Core (fast fillRect)
      const clusterRadius = rSubAgents * 0.36;
      const activeBoost = curRun.status === 'running' ? 1.45 : 1.0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = p.theta + elapsed * p.speed * activeBoost * 0.45;
        const px3 = p.radius * Math.sin(p.phi) * Math.cos(t);
        const py3 = p.radius * Math.cos(p.phi);
        const pz3 = p.radius * Math.sin(p.phi) * Math.sin(t);

        const rx = px3 * cosY - pz3 * sinY;
        const rz = px3 * sinY + pz3 * cosY;
        const ry = py3 * cosX - rz * sinX;

        const screenX = cx + rx * clusterRadius;
        const screenY = cy + ry * clusterRadius;
        const depthAlpha = Math.max(0.28, Math.min(0.95, 0.58 + rz * 0.35));

        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = isLight
          ? PARTICLE_COLORS_LIGHT[i % PARTICLE_COLORS_LIGHT.length]
          : p.color;
        ctx.fillRect(screenX - p.size * 0.5, screenY - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [boxSize, particles]);

  const activeNodeId = currentStep?.nodeId ?? null;
  const completedCount = hudTimeline.completedSteps;
  const activeTaskPercent = Math.round(hudTimeline.currentTaskFillFraction * 100);
  const haloRadius = nodeSize / 2 + 4;
  const haloCircumference = 2 * Math.PI * haloRadius;
  const haloDashOffset = haloCircumference * (1 - hudTimeline.currentTaskFillFraction);

  return (
    <div className="flex flex-col flex-1 min-h-0 items-center justify-between px-3 pb-3">
      {/* Orbital Ring + Geodesic Canvas Stage */}
      <div
        ref={containerRef}
        data-testid="orbital-workflow-stage"
        data-progress-percent={hudTimeline.overallPercent}
        data-current-task-fill={activeTaskPercent}
        className="relative flex-1 w-full min-h-[360px] flex items-center justify-center"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        />

        {/* Interactive Central Rotating Cluster Hit Target -> Zooms into Skills Matrix */}
        <button
          type="button"
          data-testid="central-cluster-trigger"
          onClick={onOpenSkillsMatrix}
          aria-label="Open detailed Skills and Second Brain matrix"
          style={{
            width: `${Math.round(ringRadius * 0.62)}px`,
            height: `${Math.round(ringRadius * 0.62)}px`,
          }}
          className="group absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-transparent hover:border-[#EA6A2A]/45 hover:bg-[#EA6A2A]/[0.04] transition-all duration-200 flex items-end justify-center pb-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA6A2A] cursor-pointer z-10"
        >
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity text-[10px] font-mono uppercase tracking-[0.16em] text-[#EA6A2A] bg-[#060607]/90 px-2 py-0.5 border border-[#EA6A2A]/40 whitespace-nowrap">
            Explore Skills Matrix
          </span>
        </button>

        {/* Radial Interactive Workflow Node Buttons */}
        {nodes.map((node, index) => {
          const angle = (index / nodes.length) * Math.PI * 2 - Math.PI * 0.95;
          const x = boxSize.width / 2 + Math.cos(angle) * ringRadius;
          const y = boxSize.height / 2 + Math.sin(angle) * ringRadius;

          const isSelected = node.id === selectedNodeId;
          const isCurrentStep =
            node.id === activeNodeId && activeRun.status !== 'completed';
          const isInRun = activeRunNodeIds.has(node.id);
          const isSubAgentStep = isInRun && !isCurrentStep;
          const hasUnresolved = node.feedback.some((f) => !f.resolved && f.verdict !== 'approve');
          const isPrimaryActive =
            isCurrentStep || (node.status === 'awaiting_review' && activeRun.status === 'paused_for_review');

          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectNode(node.id)}
              aria-label={`Node ${node.order}: ${node.title} (${node.status.replace('_', ' ')})`}
              aria-pressed={isSelected}
              style={{
                width: `${nodeSize}px`,
                height: `${nodeSize}px`,
                left: `${x - nodeSize / 2}px`,
                top: `${y - nodeSize / 2}px`,
              }}
              className={`group absolute rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA6A2A] cursor-pointer ${
                isPrimaryActive
                  ? 'bg-[#EA6A2A] text-[#060607] border border-[#FFB084] shadow-[0_0_18px_rgba(234,106,42,0.55)] scale-105 z-20'
                  : isSelected
                  ? `bg-[#1D1C1A] ${theme === 'light' ? 'text-[#181614]' : 'text-white'} border-2 border-[#EA6A2A] scale-110 z-20`
                  : isSubAgentStep
                  ? theme === 'light'
                    ? 'bg-[#FCE8DC] text-[#A44515] border border-[#E89B6E] hover:border-[#EA6A2A] hover:scale-110 z-10'
                    : 'bg-[#1D1511] text-[#FCD6BE] border border-[#F6B58E]/70 hover:border-[#FCD6BE] hover:scale-110 z-10'
                  : hasUnresolved
                  ? 'bg-[#151210] text-[#F59E0B] border border-[#F59E0B]/60 hover:border-[#EA6A2A] hover:scale-110'
                  : node.status === 'approved'
                  ? 'bg-[#0C0C0E] text-[#E6E3DC] border border-white/25 hover:border-[#EA6A2A] hover:scale-110'
                  : 'bg-[#0A0A0C]/90 text-[#B8B4AC] border border-white/20 hover:border-[#EA6A2A] hover:text-white hover:scale-110'
              }`}
            >
              {/* Live Partial-Fill Progress Halo around the Active Agent Task Node */}
              {isPrimaryActive && (
                <svg
                  aria-hidden="true"
                  width={nodeSize + 12}
                  height={nodeSize + 12}
                  viewBox={`0 0 ${nodeSize + 12} ${nodeSize + 12}`}
                  className="pointer-events-none absolute -inset-1.5 -rotate-90"
                >
                  <circle
                    cx={(nodeSize + 12) / 2}
                    cy={(nodeSize + 12) / 2}
                    r={haloRadius}
                    fill="none"
                    stroke={theme === 'light' ? 'rgba(234,106,42,0.22)' : 'rgba(255,176,132,0.24)'}
                    strokeWidth="2.4"
                  />
                  <circle
                    cx={(nodeSize + 12) / 2}
                    cy={(nodeSize + 12) / 2}
                    r={haloRadius}
                    fill="none"
                    stroke={theme === 'light' ? '#EA6A2A' : '#FFB084'}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeDasharray={haloCircumference}
                    strokeDashoffset={haloDashOffset}
                  />
                </svg>
              )}

              <NodeIcon
                icon={node.icon}
                className={ringRadius < 170 ? 'w-3.5 h-3.5' : 'w-4 h-4'}
              />

              {/* Tiny numeric index badge tucked below node */}
              {node.badge && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 px-1 rounded text-[8px] font-mono tabular-nums leading-tight ${
                    isSubAgentStep
                      ? theme === 'light'
                        ? 'bg-[#FCE8DC] border border-[#E89B6E] text-[#9A4216]'
                        : 'bg-[#1A130F] border border-[#F6B58E]/50 text-[#F6B58E]'
                      : 'bg-[#060607] border border-white/15 text-[#A9A49B]'
                  }`}
                >
                  {node.badge}
                </span>
              )}

              {/* Feedback count micro-dot when collaborative comments exist */}
              {node.feedback.length > 0 && !isPrimaryActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#EA6A2A] ring-2 ring-[#060607]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Compact Real-Time Workflow Execution & Live Progress Legend Bar */}
      <div
        data-testid="live-run-hud"
        className="w-full max-w-[620px] border border-white/10 bg-[#0B0B0D]/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-mono font-semibold text-[#EA6A2A] whitespace-nowrap">
              {activeRun.skillName}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span
              data-testid="orbital-progress-percent"
              className="font-mono text-[11px] font-semibold tabular-nums text-[#F2F0EC] whitespace-nowrap"
            >
              {hudTimeline.overallPercent}%
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono text-[11px] tabular-nums text-[#D8D4CC] whitespace-nowrap">
              {completedCount}/{activeRun.steps.length} steps
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#9B968D] whitespace-nowrap">
              <span className="inline-block w-2.5 h-1 bg-[#EA6A2A]" aria-hidden="true" />
              Agent
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#9B968D] whitespace-nowrap">
              <span
                className="inline-block w-2.5 h-1"
                style={{ backgroundColor: theme === 'light' ? '#F0A478' : '#F6B58E' }}
                aria-hidden="true"
              />
              {hudTimeline.activeSubAgentLabel}
            </span>
          </div>
          <p className="text-xs text-[#9B968D] truncate mt-0.5">
            {activeRun.status === 'paused_for_review'
              ? `Task ${completedCount + 1}/${activeRun.steps.length} (${activeTaskPercent}% filled) · ${
                  currentStep?.summary ?? 'Awaiting review sign-off'
                }`
              : activeRun.status === 'completed'
              ? `Completed all ${activeRun.steps.length} workflow tasks (100%)`
              : `Task ${completedCount + 1}/${activeRun.steps.length} (${activeTaskPercent}% filled) · ${
                  currentStep?.summary ?? 'Running orbital agent sequence...'
                }`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeRun.status === 'paused_for_review' ? (
            <button
              type="button"
              onClick={onApproveCheckpoint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Approve &amp; Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleRunPlay}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap"
            >
              {isAutoStepping && activeRun.status === 'running' ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeRun.status === 'completed' ? 'Replay' : 'Resume'}
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenFeedback(currentStep?.nodeId ?? nodes[18]?.id ?? nodes[0].id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Review
          </button>
        </div>
      </div>
    </div>
  );
}
