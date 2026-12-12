import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Database,
  Layers,
  Menu,
  Play,
  Search,
  Sliders,
  X,
} from 'lucide-react';
import {
  SKILL_MATRIX_APPS,
  SKILL_MATRIX_DEPARTMENTS,
} from '../data/seedData';
import type {
  CollapsiblePanelTab,
  RoutineItem,
  SidebarMode,
  SkillDepartmentCluster,
  SkillItem,
  SkillMatrixSettings,
  ThemeMode,
  UserProfile,
} from '../types/os';
import { ThemeToggleButton } from './ThemeToggleButton';

interface SkillsMatrixScreenProps {
  profile: UserProfile;
  skills: SkillItem[];
  routines: RoutineItem[];
  matrixSettings: SkillMatrixSettings;
  isPanelOpen: boolean;
  activePanelTab: CollapsiblePanelTab;
  sidebarMode?: SidebarMode;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onTogglePanel: (tab?: CollapsiblePanelTab) => void;
  onToggleSidebar?: () => void;
  onBackToOs: () => void;
  onUpdateMatrixSettings: (next: SkillMatrixSettings) => void;
  onUpdateSkill: (
    skillId: string,
    patch: Partial<Pick<SkillItem, 'model' | 'effort' | 'requiresApproval' | 'ragNamespace'>>
  ) => void;
  onRunSkillInOs: (skill: SkillItem) => void;
}

type SelectionTarget =
  | { kind: 'core' }
  | { kind: 'department'; dept: SkillDepartmentCluster }
  | { kind: 'skill'; skill: SkillItem }
  | { kind: 'app'; app: (typeof SKILL_MATRIX_APPS)[number] };

export function SkillsMatrixScreen({
  profile,
  skills,
  routines,
  matrixSettings,
  sidebarMode,
  theme = 'dark',
  onToggleTheme,
  onTogglePanel,
  onBackToOs,
  onUpdateMatrixSettings,
  onUpdateSkill,
  onRunSkillInOs,
}: SkillsMatrixScreenProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [boxSize, setBoxSize] = useState({ width: 920, height: 760 });
  const [searchQuery, setSearchQuery] = useState('');
  const [selection, setSelection] = useState<SelectionTarget>({
    kind: 'skill',
    skill: skills[1] ?? skills[0],
  });
  const [showLegend, setShowLegend] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const settingsRef = useRef(matrixSettings);
  settingsRef.current = matrixSettings;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      // Use clientWidth/clientHeight so CSS zoom transform(scale) never skews layout coordinates
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBoxSize({ width: w, height: h });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const radiusBase = useMemo(() => {
    const minDim = Math.min(boxSize.width, boxSize.height);
    return Math.max(150, Math.min(335, minDim * 0.44));
  }, [boxSize]);

  // Pre-build deterministic dot arcs matching the concentric MEMORY + SKILLS visual from the reference
  const memoryDots = useMemo(() => {
    const dots: Array<{
      ring: number;
      angle: number;
      color: string;
      deptId: string;
      size: number;
    }> = [];

    SKILL_MATRIX_DEPARTMENTS.forEach((dept, dIdx) => {
      const baseAngle = (dept.angleDeg * Math.PI) / 180;
      const arcSpan = dIdx === 0 ? 1.25 : 1.05;
      const arcCount = 7;
      for (let r = 0; r < arcCount; r++) {
        const ringNorm = 0.34 + r * 0.048;
        const count = 14 + r * 3;
        for (let c = 0; c < count; c++) {
          const frac = count === 1 ? 0 : c / (count - 1) - 0.5;
          const angle = baseAngle + frac * arcSpan;
          dots.push({
            ring: ringNorm,
            angle,
            color: dept.color,
            deptId: dept.id,
            size: r === 0 ? 3.2 : 2.5,
          });
        }
      }
    });
    return dots;
  }, []);

  const skillCoreDots = useMemo(() => {
    const dots: Array<{ ring: number; angle: number; size: number }> = [];
    const rings = [0.155, 0.188, 0.222, 0.255];
    rings.forEach((ringNorm, rIdx) => {
      const count = 24 + rIdx * 10;
      for (let i = 0; i < count; i++) {
        dots.push({
          ring: ringNorm,
          angle: (i / count) * Math.PI * 2,
          size: rIdx === 1 ? 3 : 2.3,
        });
      }
    });
    return dots;
  }, []);

  // 30fps canvas loop rendering hex grid, link springs, MEMORY arcs, SKILLS core, and orbital tracks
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
    let lastFrame = 0;
    const FRAME_INTERVAL_MS = 33;

    const render = (now: number) => {
      if (!prefersReducedMotion && lastFrame !== 0 && now - lastFrame < FRAME_INTERVAL_MS) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastFrame = now;

      const s = settingsRef.current;
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;
      const spinAngle = elapsed * s.ringSpin * 0.45;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = boxSize.width;
      const h = boxSize.height;

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const memRadius = radiusBase * 0.72;

      // 1. Subtle deep violet MEMORY field glow (hex backdrop cached separately below)
      const fieldGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, memRadius);
      fieldGrad.addColorStop(0, 'rgba(234, 106, 42, 0.14)');
      fieldGrad.addColorStop(0.45, 'rgba(139, 92, 246, 0.09)');
      fieldGrad.addColorStop(1, 'rgba(6, 6, 7, 0)');
      ctx.fillStyle = fieldGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, memRadius, 0, Math.PI * 2);
      ctx.fill();

      // Lightweight radial sector guide spokes for hex lattice feel
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.08)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let ringStep = 1; ringStep <= 3; ringStep++) {
        const rr = (memRadius * ringStep) / 3.1;
        for (let side = 0; side < 6; side++) {
          const a1 = (side * Math.PI) / 3;
          const a2 = ((side + 1) * Math.PI) / 3;
          const x1 = cx + Math.cos(a1) * rr;
          const y1 = cy + Math.sin(a1) * rr;
          const x2 = cx + Math.cos(a2) * rr;
          const y2 = cy + Math.sin(a2) * rr;
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
      }
      ctx.stroke();

      // 2. Concentric Orbital Rings (APPLICATIONS blue, ROUTINES gold, SKILLS orange)
      const appR = radiusBase * 0.99;
      const routineR = radiusBase * 0.84;
      const skillR = radiusBase * 0.27;

      // Applications Blue Ring
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, appR, 0, Math.PI * 2);
      ctx.stroke();

      // Routines Gold Ring
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, routineR, 0, Math.PI * 2);
      ctx.stroke();

      // Skills Inner Orange Ring
      ctx.strokeStyle = 'rgba(234, 106, 42, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, skillR, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Link Springs web from core to MEMORY & APPLICATIONS
      const springAlpha = Math.max(0.04, Math.min(0.32, s.linkSprings * 4.5));
      ctx.strokeStyle = `rgba(216, 212, 204, ${springAlpha})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + spinAngle * 0.3;
        const innerR = skillR * 0.8;
        const outerR = s.expandedAll ? appR * 0.92 : memRadius * 0.94;
        ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
        ctx.lineTo(cx + Math.cos(a + 0.14) * outerR, cy + Math.sin(a + 0.14) * outerR);
      }
      ctx.stroke();

      // 4. Render MEMORY Concentric Dot Clusters (adapts to Layout mode!)
      const expandFactor = s.expandedAll ? 1.12 : 1.0;
      const scaleDot = 0.65 + s.nodeScale * 0.65;

      for (let i = 0; i < memoryDots.length; i++) {
        const d = memoryDots[i];
        let angle = d.angle + spinAngle * 0.4;
        let r = radiusBase * d.ring * expandFactor;

        if (s.layout === 'force') {
          r += Math.sin(elapsed * 0.9 + i * 0.35) * 9;
          angle += Math.cos(elapsed * 0.6 + i * 0.2) * 0.05;
        } else if (s.layout === 'hex') {
          // Quantize angle softly toward 6-fold hex sectors
          const sector = Math.round(angle / (Math.PI / 3)) * (Math.PI / 3);
          angle = angle * 0.65 + sector * 0.35;
        } else if (s.layout === 'circle') {
          r = radiusBase * 0.56 * expandFactor;
        }

        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const sz = d.size * scaleDot;
        ctx.fillStyle = d.color;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
      }

      // 5. Render SKILLS Core Burnt-Orange Concentric Rings
      for (let i = 0; i < skillCoreDots.length; i++) {
        const d = skillCoreDots[i];
        const angle = d.angle - spinAngle * 0.8;
        const r = radiusBase * d.ring;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const sz = d.size * scaleDot;
        ctx.fillStyle = '#EA6A2A';
        ctx.globalAlpha = 0.9;
        ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [boxSize, memoryDots, radiusBase, skillCoreDots]);

  const queryNorm = searchQuery.trim().toLowerCase();

  const handleSaveMatrixSettings = () => {
    onUpdateMatrixSettings(matrixSettings);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <div className="h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col animate-zoom-enter-matrix overflow-hidden">
      {/* Top Bar */}
      <header
        className={`py-3 pr-4 border-b border-white/10 bg-[#070709] flex flex-wrap items-center justify-between gap-3 shrink-0 z-20 ${
          sidebarMode === 'retracted' ? 'pl-12' : 'pl-4'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-[#EA6A2A] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
            <polyline points="3 7 12 12 21 7" />
            <line x1="12" y1="12" x2="12" y2="22" />
          </svg>
          <div className="min-w-0">
            <h1 className="font-[family-name:var(--font-display)] text-base sm:text-lg tracking-wide truncate">
              <span className="font-bold text-[#F2F0EC]">SALESCHAMP</span>{' '}
              <span className="font-normal text-[#9B968D]">SECOND BRAIN</span>
            </h1>
            <p className="text-[11px] text-[#7E7A72] truncate">
              {profile.name} | Multi-Agent Skills &amp; Memory Matrix
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleTheme && <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />}
          <button
            type="button"
            onClick={onBackToOs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-white/20 bg-[#0B0B0E] text-[#F2F0EC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to the OS
          </button>
          <button
            type="button"
            onClick={() => onTogglePanel('settings')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-white/20 bg-[#0B0B0E] text-[#D8D4CC] hover:border-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Menu className="w-3.5 h-3.5" aria-hidden="true" />
            Menu
          </button>
        </div>
      </header>

      {/* Main Content: Concentric Orbital Canvas + Right Floating Controls & Skill Inspector */}
      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[1fr_340px] min-h-0 relative">
        {/* Left/Center Concentric Orbital Brain Stage */}
        <section
          ref={stageRef}
          aria-label="SalesChamp Concentric Skills and Memory Matrix"
          className="relative flex-1 min-h-[520px] flex items-center justify-center overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />

          {/* Track Titles matching Reference Screenshot */}
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center"
            style={{ top: `${Math.max(10, boxSize.height / 2 - radiusBase * 1.01)}px` }}
          >
            <span className="text-[11px] font-mono tracking-[0.28em] text-[#38BDF8] uppercase bg-[#060607]/85 px-2">
              Applications
            </span>
          </div>
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center"
            style={{ top: `${Math.max(32, boxSize.height / 2 - radiusBase * 0.86)}px` }}
          >
            <span className="text-[11px] font-mono tracking-[0.26em] text-[#F59E0B] uppercase bg-[#060607]/85 px-2">
              Routines
            </span>
          </div>
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center"
            style={{ top: `${Math.max(54, boxSize.height / 2 - radiusBase * 0.72)}px` }}
          >
            <span className="text-[11px] font-mono tracking-[0.26em] text-[#A78BFA] uppercase bg-[#060607]/75 px-2">
              Memory
            </span>
          </div>
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center"
            style={{ top: `${Math.max(76, boxSize.height / 2 - radiusBase * 0.27)}px` }}
          >
            <span className="text-[10px] font-mono tracking-[0.24em] text-[#EA6A2A] uppercase bg-[#060607]/85 px-1.5">
              Skills
            </span>
          </div>

          {/* Outer Blue Ring: Interactive Enterprise Application Hex Nodes */}
          {SKILL_MATRIX_APPS.map((app, idx) => {
            const angle =
              ((idx + 0.5) / SKILL_MATRIX_APPS.length) * Math.PI * 2 - Math.PI * 0.5;
            const r = radiusBase * 0.99;
            const x = boxSize.width / 2 + Math.cos(angle) * r;
            const y = boxSize.height / 2 + Math.sin(angle) * r;
            const isMatch = !queryNorm || app.label.toLowerCase().includes(queryNorm);
            const isSel = selection.kind === 'app' && selection.app.id === app.id;
            const sizePx = Math.round(28 + matrixSettings.nodeScale * 10);

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => setSelection({ kind: 'app', app })}
                aria-label={`${app.label} (${app.category})`}
                style={{
                  width: `${sizePx}px`,
                  height: `${sizePx}px`,
                  left: `${x - sizePx / 2}px`,
                  top: `${y - sizePx / 2}px`,
                  opacity: isMatch ? 1 : 0.28,
                }}
                className={`absolute flex items-center justify-center font-mono text-[10px] font-semibold transition-transform hover:scale-115 cursor-pointer border ${
                  isSel
                    ? 'bg-[#38BDF8] text-[#060607] border-white shadow-[0_0_14px_rgba(56,189,248,0.6)] z-20'
                    : 'bg-[#09121A] text-[#7DD3FC] border-[#38BDF8]/55 hover:border-[#38BDF8]'
                }`}
              >
                {app.short}
                {matrixSettings.showNodeLabels && (
                  <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 text-[9px] text-[#7DD3FC] whitespace-nowrap bg-[#060607]/85 px-1">
                    {app.label}
                  </span>
                )}
              </button>
            );
          })}

          {/* Middle Gold Ring: Routines Orbital Dots */}
          {routines.map((rt, idx) => {
            const angle = (idx / routines.length) * Math.PI * 2 - Math.PI * 0.35;
            const r = radiusBase * 0.84;
            const x = boxSize.width / 2 + Math.cos(angle) * r;
            const y = boxSize.height / 2 + Math.sin(angle) * r;
            const linkedSkill = skills.find((sk) => sk.id === rt.skillId) ?? skills[0];

            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => setSelection({ kind: 'skill', skill: linkedSkill })}
                aria-label={`Routine ${rt.time}: ${rt.name}`}
                style={{
                  left: `${x - 9}px`,
                  top: `${y - 9}px`,
                }}
                className="absolute w-[18px] h-[18px] rounded-full bg-[#191308] border border-[#F59E0B]/75 hover:bg-[#F59E0B] hover:scale-125 transition-transform cursor-pointer"
              >
                {matrixSettings.showNodeLabels && (
                  <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-mono text-[#FBBF24] whitespace-nowrap bg-[#060607]/85 px-1">
                    {rt.time}
                  </span>
                )}
              </button>
            );
          })}

          {/* Department / Agent Cluster Hub Buttons inside MEMORY Field */}
          {SKILL_MATRIX_DEPARTMENTS.map((dept) => {
            const rad = (dept.angleDeg * Math.PI) / 180;
            const r = radiusBase * (matrixSettings.view === 'agents' ? 0.56 : 0.45);
            const x = boxSize.width / 2 + Math.cos(rad) * r;
            const y = boxSize.height / 2 + Math.sin(rad) * r;
            const isSelected = selection.kind === 'department' && selection.dept.id === dept.id;
            const isMatch =
              !queryNorm ||
              dept.name.toLowerCase().includes(queryNorm) ||
              dept.agentName.toLowerCase().includes(queryNorm);

            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelection({ kind: 'department', dept })}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                  opacity: isMatch ? 1 : 0.3,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer group ${
                  isSelected ? 'z-20' : 'z-10'
                }`}
              >
                <span
                  style={{
                    borderColor: dept.color,
                    backgroundColor: isSelected ? dept.color : '#0C0C10',
                    color: isSelected ? '#060607' : dept.color,
                  }}
                  className="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-115 shadow-lg"
                >
                  <Database className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#F2F0EC] bg-[#060607]/85 px-1.5 py-0.5 whitespace-nowrap">
                  {matrixSettings.view === 'agents' ? dept.agentName.split(' ')[0] : dept.name}
                </span>
                <span className="text-[9px] font-mono tabular-nums text-[#8E8B84]">
                  {dept.memoryCount.toLocaleString()} vecs
                </span>
              </button>
            );
          })}

          {/* Center Core Emblem: MANAGER.MD */}
          <button
            type="button"
            onClick={() => setSelection({ kind: 'core' })}
            aria-label="Inspect Manager Agent Orchestrator Core (MANAGER.MD)"
            className={`relative z-20 flex flex-col items-center justify-center w-20 h-20 rounded-full border transition-transform hover:scale-105 cursor-pointer ${
              selection.kind === 'core'
                ? 'bg-[#EA6A2A]/20 border-[#EA6A2A] shadow-[0_0_24px_rgba(234,106,42,0.45)]'
                : 'bg-[#09080A]/90 border-[#EA6A2A]/60'
            }`}
          >
            <BookOpen className="w-4 h-4 text-[#EA6A2A] mb-1" aria-hidden="true" />
            <span className="text-[10px] font-mono font-semibold tracking-wider text-[#F2F0EC]">
              MANAGER.MD
            </span>
          </button>

          {/* Bottom-Left Legend Toggle & Panel matching Reference Screenshot */}
          <div className="absolute left-4 bottom-4 z-20">
            {showLegend && (
              <div className="mb-2 w-64 bg-[#0B0B0D]/95 border border-white/15 p-3 space-y-2 text-[11px] shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="font-mono uppercase tracking-wider text-[#EAE7E1]">
                    Matrix Legend
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLegend(false)}
                    aria-label="Close legend"
                    className="text-[#8E8B84] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[#D8D4CC]">
                  <span className="w-2.5 h-2.5 bg-[#38BDF8] inline-block shrink-0" />
                  <span>Applications (CRM, MS Graph, Places, Chroma, PG)</span>
                </div>
                <div className="flex items-center gap-2 text-[#D8D4CC]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block shrink-0" />
                  <span>Routines (Scheduled Agent Sweeps)</span>
                </div>
                <div className="flex items-center gap-2 text-[#D8D4CC]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#A78BFA] inline-block shrink-0" />
                  <span>Memory (RAG Vector Clusters)</span>
                </div>
                <div className="flex items-center gap-2 text-[#D8D4CC]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EA6A2A] inline-block shrink-0" />
                  <span>Skills &amp; Manager Agent Core</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowLegend((prev) => !prev)}
              aria-expanded={showLegend}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#EA6A2A]/70 bg-[#0B0B0D]/90 text-[#F2F0EC] hover:bg-[#EA6A2A] hover:text-[#060607] transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Legend
            </button>
          </div>
        </section>

        {/* Right Floating Control Deck + Detailed Skill Settings Inspector */}
        <aside
          aria-label="Second Brain Controls and Skill Details"
          className="border-t lg:border-t-0 lg:border-l border-white/10 bg-[#08080A] p-3.5 flex flex-col gap-3 overflow-y-auto min-h-0"
        >
          {/* Graph Controls Card matching Reference Right Panel */}
          <div className="border border-white/12 bg-[#0B0B0E] p-3.5 space-y-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#7E7A72] absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="matrix-search" className="sr-only">
                Search skills, memory, or connected apps
              </label>
              <input
                id="matrix-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 7,130 vectors & skills..."
                className="w-full bg-[#060607] border border-white/15 pl-8 pr-3 py-1.5 text-xs text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
              />
            </div>

            {/* Layout Selector */}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mb-1.5">
                Layout
              </div>
              <div className="grid grid-cols-4 gap-1 bg-[#060607] p-1 border border-white/10">
                {(['force', 'circle', 'hex', 'rings'] as const).map((layoutOpt) => {
                  const active = matrixSettings.layout === layoutOpt;
                  return (
                    <button
                      key={layoutOpt}
                      type="button"
                      onClick={() =>
                        onUpdateMatrixSettings({ ...matrixSettings, layout: layoutOpt })
                      }
                      className={`py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F2F0EC] text-[#060607]'
                          : 'text-[#9B968D] hover:text-white'
                      }`}
                    >
                      {layoutOpt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* View Selector */}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mb-1.5">
                View
              </div>
              <div className="grid grid-cols-2 gap-1 bg-[#060607] p-1 border border-white/10">
                {(['departments', 'agents'] as const).map((viewOpt) => {
                  const active = matrixSettings.view === viewOpt;
                  return (
                    <button
                      key={viewOpt}
                      type="button"
                      onClick={() =>
                        onUpdateMatrixSettings({ ...matrixSettings, view: viewOpt })
                      }
                      className={`py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F2F0EC] text-[#060607]'
                          : 'text-[#9B968D] hover:text-white'
                      }`}
                    >
                      {viewOpt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ring Spin */}
            <div>
              <div className="flex justify-between text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mb-1">
                <span>Ring Spin</span>
                <span className="tabular-nums text-[#EAE7E1]">
                  {matrixSettings.ringSpin.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                aria-label="Ring spin speed"
                value={matrixSettings.ringSpin}
                onChange={(e) =>
                  onUpdateMatrixSettings({
                    ...matrixSettings,
                    ringSpin: Number(e.target.value),
                  })
                }
                className="w-full accent-[#EA6A2A]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#D8D4CC] cursor-pointer">
              <input
                type="checkbox"
                checked={matrixSettings.showNodeLabels}
                onChange={(e) =>
                  onUpdateMatrixSettings({
                    ...matrixSettings,
                    showNodeLabels: e.target.checked,
                  })
                }
                className="accent-[#EA6A2A] w-3.5 h-3.5"
              />
              <span>Node labels</span>
            </label>

            {/* Link Springs */}
            <div>
              <div className="flex justify-between text-[11px] font-mono text-[#9B968D] mb-1">
                <span>Link springs</span>
                <span className="tabular-nums text-[#EA6A2A]">
                  {matrixSettings.linkSprings.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.1}
                step={0.01}
                aria-label="Link springs tension"
                value={matrixSettings.linkSprings}
                onChange={(e) =>
                  onUpdateMatrixSettings({
                    ...matrixSettings,
                    linkSprings: Number(e.target.value),
                  })
                }
                className="w-full accent-[#EA6A2A]"
              />
            </div>

            {/* Circle / Hex size */}
            <div>
              <div className="flex justify-between text-[11px] font-mono text-[#9B968D] mb-1">
                <span>Circle / Hex size</span>
                <span className="tabular-nums text-[#EA6A2A]">
                  {matrixSettings.nodeScale.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.01}
                aria-label="Circle or hex node size"
                value={matrixSettings.nodeScale}
                onChange={(e) =>
                  onUpdateMatrixSettings({
                    ...matrixSettings,
                    nodeScale: Number(e.target.value),
                  })
                }
                className="w-full accent-[#EA6A2A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateMatrixSettings({ ...matrixSettings, expandedAll: true })
                }
                className="py-1.5 text-xs border border-white/15 bg-[#060607] text-[#EAE7E1] hover:border-[#EA6A2A] cursor-pointer"
              >
                Expand all
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateMatrixSettings({ ...matrixSettings, expandedAll: false })
                }
                className="py-1.5 text-xs border border-white/15 bg-[#060607] text-[#EAE7E1] hover:border-[#EA6A2A] cursor-pointer"
              >
                Collapse all
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveMatrixSettings}
              className="w-full py-2 text-xs font-medium border border-[#EA6A2A] text-[#EA6A2A] hover:bg-[#EA6A2A] hover:text-[#060607] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savedFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Settings Saved
                </>
              ) : (
                'Save settings'
              )}
            </button>
          </div>

          {/* Detailed Skill Deck & Selected Node Inspector */}
          <div className="border border-white/12 bg-[#0B0B0E] p-3.5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#EA6A2A]" aria-hidden="true" />
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
                  Skill Inspector
                </h2>
              </div>
              <span className="text-[10px] font-mono text-[#7E7A72] tabular-nums">
                {skills.length} skills
              </span>
            </div>

            {/* Skill Quick Tabs */}
            <div className="grid grid-cols-2 gap-1.5">
              {skills.map((sk) => {
                const active = selection.kind === 'skill' && selection.skill.id === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => setSelection({ kind: 'skill', skill: sk })}
                    className={`px-2 py-1.5 text-left border text-[11px] font-mono transition-colors cursor-pointer truncate ${
                      active
                        ? 'border-[#EA6A2A] bg-[#EA6A2A]/12 text-[#F2F0EC]'
                        : 'border-white/10 bg-[#060607] text-[#9B968D] hover:text-white'
                    }`}
                  >
                    {sk.command}
                  </button>
                );
              })}
            </div>

            {/* Contextual Detail Output */}
            {selection.kind === 'skill' && (() => {
              const liveSkill =
                skills.find((s) => s.id === selection.skill.id) ?? selection.skill;
              return (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="text-xs font-mono font-semibold text-[#EA6A2A]">
                      {liveSkill.command} · {liveSkill.department ?? 'SalesChamp'}
                    </div>
                    <p className="text-xs text-[#B8B4AC] mt-1 leading-relaxed">
                      {liveSkill.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="inspector-model"
                        className="block text-[10px] font-mono text-[#7E7A72] mb-1"
                      >
                        Model Router
                      </label>
                      <select
                        id="inspector-model"
                        value={liveSkill.model}
                        onChange={(e) =>
                          onUpdateSkill(liveSkill.id, { model: e.target.value })
                        }
                        className="w-full bg-[#060607] border border-white/15 px-2 py-1.5 text-[11px] font-mono text-[#F2F0EC]"
                      >
                        <option value="GPT-5">GPT-5</option>
                        <option value="GEMINI">GEMINI</option>
                        <option value="AZURE">AZURE</option>
                        <option value="LANGGRAPH">LANGGRAPH</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="inspector-effort"
                        className="block text-[10px] font-mono text-[#7E7A72] mb-1"
                      >
                        Effort
                      </label>
                      <select
                        id="inspector-effort"
                        value={liveSkill.effort}
                        onChange={(e) =>
                          onUpdateSkill(liveSkill.id, {
                            effort: e.target.value as SkillItem['effort'],
                          })
                        }
                        className="w-full bg-[#060607] border border-white/15 px-2 py-1.5 text-[11px] font-mono text-[#F2F0EC]"
                      >
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="XHIGH">XHIGH</option>
                      </select>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-[#8E8B84]">
                    RAG Namespace: <span className="text-[#EAE7E1]">{liveSkill.ragNamespace ?? 'enterprise_pricing_2026'}</span>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-[#D8D4CC] cursor-pointer">
                    <span>Require HITL approval gate</span>
                    <input
                      type="checkbox"
                      checked={liveSkill.requiresApproval ?? true}
                      onChange={(e) =>
                        onUpdateSkill(liveSkill.id, { requiresApproval: e.target.checked })
                      }
                      className="accent-[#EA6A2A] w-3.5 h-3.5"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => onRunSkillInOs(liveSkill)}
                    className="w-full py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Execute {liveSkill.command} in OS
                  </button>
                </div>
              );
            })()}

            {selection.kind === 'department' && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-[#F2F0EC]">
                  {selection.dept.name} · {selection.dept.agentName}
                </div>
                <p className="text-xs text-[#B8B4AC] leading-relaxed">
                  {selection.dept.summary}
                </p>
                <div className="text-[11px] font-mono text-[#8E8B84] tabular-nums">
                  {selection.dept.memoryCount.toLocaleString()} indexed RAG chunks ·{' '}
                  {selection.dept.memoryTags.join(', ')}
                </div>
              </div>
            )}

            {selection.kind === 'app' && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-[#7DD3FC]">
                  {selection.app.label} · {selection.app.category}
                </div>
                <p className="text-xs text-[#B8B4AC] leading-relaxed">
                  Authenticated enterprise connector wired into the SalesChamp shared services layer via OAuth 2.0 and JWT.
                </p>
              </div>
            )}

            {selection.kind === 'core' && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-mono font-semibold text-[#EA6A2A]">
                  MANAGER.MD · Orchestration Policy
                </div>
                <p className="text-xs text-[#B8B4AC] leading-relaxed">
                  Central Manager Agent coordinates the 7 specialised SalesChamp agents (Lead Discovery, Research, Proposal, Multi-CRM, Communication, Follow-up, Analytics) while enforcing Policy Gateway Human-in-the-Loop gates for proposals, customer emails, and CRM writes.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
