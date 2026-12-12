import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  BarChart3,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  FileText,
  GripVertical,
  Info,
  LayoutGrid,
  LogOut,
  Mail,
  MessageSquare,
  Orbit,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Settings2,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  EmailItem,
  EmailMixSegment,
  PipelineDealMetric,
  RoutineItem,
  SidebarMode,
  SkillHealthStatus,
  SkillItem,
  ThemeMode,
  UserProfile,
  WorkflowNode,
  WorkflowRun,
} from '../types/os';
import {
  buildQuarterMatrix,
  formatClockParts,
  resolveSkillHealthStatus,
} from '../utils/workflowEngine';
import {
  COLLAPSED_HEADER_HEIGHT,
  applyCornerResize,
  buildDefaultDockedLayout,
  getWidgetColumn,
  isSideWidget,
  moveWidgetToSideColumn,
  sanitizePersistedLayout,
  toggleWidgetCollapsed,
  type DashboardWidgetId,
  type DockColumnId,
  type DockedDashboardLayout,
  type ResizeCorner,
  type SideColumnId,
} from '../utils/dashboardLayout';
import { OrbitalWorkflowCanvas } from './OrbitalWorkflowCanvas';
import { WorkflowPipelineView } from './WorkflowPipelineView';
import { ThemeToggleButton } from './ThemeToggleButton';

export type { DashboardWidgetId };

const STORAGE_KEY_LAYOUT = 'saleschamp_dashboard_layout_v2';

const SKILL_HEALTH_META: Record<
  SkillHealthStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    cardErrorClass: string;
  }
> = {
  active: {
    label: 'Active',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-300',
    dotClass: 'bg-emerald-400',
    cardErrorClass: '',
  },
  idle: {
    label: 'Idle',
    badgeClass: 'border-white/12 bg-white/[0.03] text-[#8E8B84]',
    dotClass: 'bg-[#6F6B63]',
    cardErrorClass: '',
  },
  error: {
    label: 'Error',
    badgeClass: 'border-rose-500/35 bg-rose-500/[0.08] text-rose-300',
    dotClass: 'bg-rose-400',
    cardErrorClass:
      'border-rose-500/30 bg-[#120B0C] hover:bg-[#190E11] hover:border-rose-400/60 hover:shadow-[0_0_20px_-6px_rgba(244,63,94,0.35)]',
  },
};

const WIDGET_TITLES: Record<DashboardWidgetId, string> = {
  calendar: 'Calendar',
  analytics: 'Executive Analytics',
  workflow: 'Agentic Workflow Ring',
  inbox: 'Engagement Inbox',
  skills: 'Skills Deck',
  routines: 'Routines',
};

interface ActiveDragState {
  id: DashboardWidgetId;
  originColumn: SideColumnId;
  startX: number;
  startY: number;
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
  cardWidth: number;
  hasMoved: boolean;
  targetColumn: SideColumnId | null;
  targetIndex: number;
}

interface DashboardSectionWindowProps {
  id: DashboardWidgetId;
  column: DockColumnId;
  title: string;
  icon: ReactNode;
  headerActions?: ReactNode;
  height: number;
  collapsed: boolean;
  canDragToSideColumn: boolean;
  isDesktopDocked: boolean;
  isBeingDragged: boolean;
  isBeingResized: boolean;
  onToggleCollapse: (id: DashboardWidgetId) => void;
  onStartDrag: (id: DashboardWidgetId, e: ReactPointerEvent<HTMLDivElement>) => void;
  onStartResize: (
    id: DashboardWidgetId,
    corner: ResizeCorner,
    e: ReactPointerEvent<HTMLDivElement>
  ) => void;
  children: ReactNode;
}

function DashboardSectionWindow({
  id,
  column,
  title,
  icon,
  headerActions,
  height,
  collapsed,
  canDragToSideColumn,
  isDesktopDocked,
  isBeingDragged,
  isBeingResized,
  onToggleCollapse,
  onStartDrag,
  onStartResize,
  children,
}: DashboardSectionWindowProps) {
  const effectiveHeight = collapsed ? COLLAPSED_HEADER_HEIGHT : height;

  return (
    <section
      data-testid={`dashboard-widget-${id}`}
      data-widget-id={id}
      data-column={column}
      data-collapsed={collapsed ? 'true' : 'false'}
      style={
        isDesktopDocked
          ? {
              height: `${effectiveHeight}px`,
            }
          : collapsed
          ? { height: `${COLLAPSED_HEADER_HEIGHT}px` }
          : undefined
      }
      className={`relative w-full border bg-[#070708] flex flex-col overflow-hidden shrink-0 ${
        isBeingResized ? '' : 'transition-[height,opacity,border-color] duration-200 ease-out'
      } ${
        isBeingDragged
          ? 'opacity-35 border-dashed border-[#EA6A2A]/70 select-none'
          : isBeingResized
          ? 'border-[#EA6A2A] shadow-[0_12px_32px_-12px_rgba(234,106,42,0.35)] select-none'
          : 'border-white/10 hover:border-white/20'
      }`}
    >
      {/* Section Header with Drag Grip (Left/Right columns only) + Collapse Up/Down Arrow */}
      <div
        data-testid={`widget-drag-handle-${id}`}
        onPointerDown={(e) => {
          if (!canDragToSideColumn || !isDesktopDocked) return;
          if ((e.target as HTMLElement).closest('button, input, select, a')) return;
          onStartDrag(id, e);
        }}
        title={
          canDragToSideColumn && isDesktopDocked
            ? 'Drag header to move between Left and Right columns'
            : undefined
        }
        className={`h-10 px-2.5 border-b border-white/10 bg-[#0A0A0C] flex items-center justify-between gap-1.5 shrink-0 ${
          canDragToSideColumn && isDesktopDocked ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {canDragToSideColumn && isDesktopDocked && (
            <GripVertical className="w-3.5 h-3.5 text-[#6E6A62] shrink-0" aria-hidden="true" />
          )}
          <span className="text-[#9B968D] shrink-0">{icon}</span>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EAE7E1] truncate">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!collapsed && headerActions}
          <button
            type="button"
            data-testid={`widget-collapse-${id}`}
            onClick={() => onToggleCollapse(id)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand ${title} section` : `Collapse ${title} section`}
            title={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            className="w-6 h-6 flex items-center justify-center border border-white/12 text-[#9B968D] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Body */}
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden relative flex flex-col">
          {children}
        </div>
      )}

      {/* 4 Dynamic Corner Resize Handles (Desktop Docked Mode) */}
      {isDesktopDocked && !collapsed && (
        <>
          <div
            data-testid={`widget-resize-nw-${id}`}
            onPointerDown={(e) => onStartResize(id, 'nw', e)}
            title="Resize from top-left corner"
            className="absolute top-0 left-0 w-3 h-3 cursor-nwse-resize z-20 hover:bg-[#EA6A2A]/45 transition-colors"
          />
          <div
            data-testid={`widget-resize-ne-${id}`}
            onPointerDown={(e) => onStartResize(id, 'ne', e)}
            title="Resize from top-right corner"
            className="absolute top-0 right-0 w-3 h-3 cursor-nesw-resize z-20 hover:bg-[#EA6A2A]/45 transition-colors"
          />
          <div
            data-testid={`widget-resize-sw-${id}`}
            onPointerDown={(e) => onStartResize(id, 'sw', e)}
            title="Resize from bottom-left corner"
            className="absolute bottom-0 left-0 w-3 h-3 cursor-nesw-resize z-20 hover:bg-[#EA6A2A]/45 transition-colors"
          />
          <div
            data-testid={`widget-resize-se-${id}`}
            onPointerDown={(e) => onStartResize(id, 'se', e)}
            title="Drag corner to resize"
            className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-20 group/resize flex items-end justify-end p-0.5"
          >
            <svg
              viewBox="0 0 10 10"
              className="w-2.5 h-2.5 text-[#7E7A72] group-hover/resize:text-[#EA6A2A] transition-colors"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              aria-hidden="true"
            >
              <line x1="9" y1="3" x2="3" y2="9" />
              <line x1="9" y1="7" x2="7" y2="9" />
            </svg>
          </div>
        </>
      )}
    </section>
  );
}

interface ModularDashboardWorkspaceProps {
  now: Date;
  profile: UserProfile;
  theme: ThemeMode;
  sidebarMode: SidebarMode;
  zoomTransition: 'idle' | 'exiting-os' | 'returning-os';
  centerView: 'orbital' | 'pipeline';
  nodes: WorkflowNode[];
  selectedNodeId: string | null;
  activeRun: WorkflowRun;
  isAutoStepping: boolean;
  activeCheckpointNodeId: string;
  pipelineDeals: PipelineDealMetric[];
  emails: EmailItem[];
  emailMix: EmailMixSegment[];
  skills: SkillItem[];
  routines: RoutineItem[];
  onToggleTheme: () => void;
  onSignOut: () => void;
  onToggleCenterView: () => void;
  onSelectNode: (id: string) => void;
  onOpenSearch: () => void;
  onOpenReport: () => void;
  onToggleRunPlay: () => void;
  onApproveCheckpoint: () => void;
  onOpenSkillsMatrix: () => void;
  onOpenCalendarModal: () => void;
  onSelectEmail: (email: EmailItem) => void;
  onRunSkill: (skill: SkillItem) => void;
  onBatchRunSkills: (skills: SkillItem[]) => void;
  onBatchDeleteSkills: (skillIds: string[]) => void;
  onInspectSkill: (skill: SkillItem) => void;
  onOpenAddSkill: () => void;
  onTriggerRoutine: (routine: RoutineItem) => void;
}

export function ModularDashboardWorkspace({
  now,
  profile,
  theme,
  sidebarMode,
  zoomTransition,
  centerView,
  nodes,
  selectedNodeId,
  activeRun,
  isAutoStepping,
  activeCheckpointNodeId,
  pipelineDeals,
  emails,
  emailMix,
  skills,
  routines,
  onToggleTheme,
  onSignOut,
  onToggleCenterView,
  onSelectNode,
  onOpenSearch,
  onOpenReport,
  onToggleRunPlay,
  onApproveCheckpoint,
  onOpenSkillsMatrix,
  onOpenCalendarModal,
  onSelectEmail,
  onRunSkill,
  onBatchRunSkills,
  onBatchDeleteSkills,
  onInspectSkill,
  onOpenAddSkill,
  onTriggerRoutine,
}: ModularDashboardWorkspaceProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const leftColRef = useRef<HTMLDivElement | null>(null);
  const rightColRef = useRef<HTMLDivElement | null>(null);

  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 1212, h: 820 });
  const [isDesktopDocked, setIsDesktopDocked] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [hasCustomLayout, setHasCustomLayout] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY_LAYOUT));
    } catch {
      return false;
    }
  });

  const [layout, setLayout] = useState<DockedDashboardLayout>(() => {
    const defaults = buildDefaultDockedLayout(1212, 820);
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LAYOUT);
      if (saved) {
        return sanitizePersistedLayout(JSON.parse(saved), defaults);
      }
    } catch {
      // Ignore storage errors
    }
    return defaults;
  });

  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const dragStateRef = useRef<ActiveDragState | null>(null);

  const [resizingId, setResizingId] = useState<DashboardWidgetId | null>(null);
  const resizeRef = useRef<{
    id: DashboardWidgetId;
    column: DockColumnId;
    corner: ResizeCorner;
    startX: number;
    startY: number;
    origLayout: DockedDashboardLayout;
  } | null>(null);

  // Measure canvas container for crisp default fit and responsive boundaries
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const desktop = window.innerWidth >= 1024;
      setIsDesktopDocked(desktop);
      if (rect.width > 0) {
        setCanvasSize({ w: rect.width, h: Math.max(740, window.innerHeight - rect.top) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Re-fit default layout automatically on viewport/sidebar changes if user hasn't customized
  useEffect(() => {
    if (!hasCustomLayout && isDesktopDocked && canvasSize.w >= 960) {
      setLayout(buildDefaultDockedLayout(canvasSize.w, canvasSize.h));
    }
  }, [canvasSize.w, canvasSize.h, hasCustomLayout, isDesktopDocked]);

  // Persist custom layout
  useEffect(() => {
    if (!hasCustomLayout) return;
    try {
      localStorage.setItem(STORAGE_KEY_LAYOUT, JSON.stringify(layout));
    } catch {
      // Ignore storage errors
    }
  }, [layout, hasCustomLayout]);

  // Compute strict Left/Right drop target from pointer coordinates (never center or anywhere else)
  const resolveSideDropTarget = (
    clientX: number,
    clientY: number,
    draggedId: DashboardWidgetId
  ): { targetColumn: SideColumnId | null; targetIndex: number } => {
    const leftRect = leftColRef.current?.getBoundingClientRect();
    const rightRect = rightColRef.current?.getBoundingClientRect();
    const edgeGrace = 36;

    let targetColumn: SideColumnId | null = null;
    let columnEl: HTMLDivElement | null = null;

    if (leftRect && clientX >= leftRect.left - edgeGrace && clientX <= leftRect.right + edgeGrace) {
      targetColumn = 'left';
      columnEl = leftColRef.current;
    } else if (
      rightRect &&
      clientX >= rightRect.left - edgeGrace &&
      clientX <= rightRect.right + edgeGrace
    ) {
      targetColumn = 'right';
      columnEl = rightColRef.current;
    }

    if (!targetColumn || !columnEl) {
      return { targetColumn: null, targetIndex: 0 };
    }

    const siblings = Array.from(
      columnEl.querySelectorAll<HTMLElement>('[data-widget-id]')
    ).filter((el) => el.dataset.widgetId !== draggedId);

    let targetIndex = siblings.length;
    for (let i = 0; i < siblings.length; i++) {
      const rect = siblings[i].getBoundingClientRect();
      const midpointY = rect.top + rect.height / 2;
      if (clientY < midpointY) {
        targetIndex = i;
        break;
      }
    }

    return { targetColumn, targetIndex };
  };

  // Pointer drag (left/right columns ONLY) & 4-corner resize lifecycle
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const activeDrag = dragStateRef.current;
      if (activeDrag) {
        const dx = e.clientX - activeDrag.startX;
        const dy = e.clientY - activeDrag.startY;
        const hasMoved = activeDrag.hasMoved || Math.hypot(dx, dy) > 4;

        const { targetColumn, targetIndex } = hasMoved
          ? resolveSideDropTarget(e.clientX, e.clientY, activeDrag.id)
          : { targetColumn: activeDrag.originColumn, targetIndex: activeDrag.targetIndex };

        const nextState: ActiveDragState = {
          ...activeDrag,
          pointerX: e.clientX,
          pointerY: e.clientY,
          hasMoved,
          targetColumn,
          targetIndex,
        };
        dragStateRef.current = nextState;
        setDragState(nextState);
        return;
      }

      const activeResize = resizeRef.current;
      if (activeResize) {
        const dx = e.clientX - activeResize.startX;
        const dy = e.clientY - activeResize.startY;
        setLayout(
          applyCornerResize(
            activeResize.origLayout,
            activeResize.id,
            activeResize.column,
            activeResize.corner,
            dx,
            dy,
            canvasSize.w
          )
        );
      }
    };

    const handlePointerUp = () => {
      const activeDrag = dragStateRef.current;
      if (activeDrag) {
        if (activeDrag.hasMoved && activeDrag.targetColumn) {
          const dropCol = activeDrag.targetColumn;
          const dropIdx = activeDrag.targetIndex;
          const draggedId = activeDrag.id;
          setHasCustomLayout(true);
          setLayout((prev) => moveWidgetToSideColumn(prev, draggedId, dropCol, dropIdx));
        }
        dragStateRef.current = null;
        setDragState(null);
      }

      if (resizeRef.current) {
        resizeRef.current = null;
        setResizingId(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [canvasSize.w]);

  const handleStartDrag = (id: DashboardWidgetId, e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDesktopDocked || !isSideWidget(id)) return;
    e.preventDefault();
    const cardEl = (e.currentTarget as HTMLElement).closest('section');
    const cardRect = cardEl?.getBoundingClientRect();
    const originColumn = getWidgetColumn(layout, id) === 'left' ? 'left' : 'right';
    const originList = originColumn === 'left' ? layout.leftIds : layout.rightIds;
    const originIndex = Math.max(0, originList.indexOf(id));

    const nextDrag: ActiveDragState = {
      id,
      originColumn,
      startX: e.clientX,
      startY: e.clientY,
      pointerX: e.clientX,
      pointerY: e.clientY,
      offsetX: cardRect ? e.clientX - cardRect.left : 24,
      offsetY: cardRect ? e.clientY - cardRect.top : 18,
      cardWidth: cardRect ? Math.round(cardRect.width) : 290,
      hasMoved: false,
      targetColumn: originColumn,
      targetIndex: originIndex,
    };

    dragStateRef.current = nextDrag;
    setDragState(nextDrag);
  };

  const handleStartResize = (
    id: DashboardWidgetId,
    corner: ResizeCorner,
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (!isDesktopDocked) return;
    e.preventDefault();
    e.stopPropagation();
    setHasCustomLayout(true);
    setResizingId(id);
    resizeRef.current = {
      id,
      column: getWidgetColumn(layout, id),
      corner,
      startX: e.clientX,
      startY: e.clientY,
      origLayout: {
        ...layout,
        leftIds: [...layout.leftIds],
        rightIds: [...layout.rightIds],
        heights: { ...layout.heights },
        collapsed: { ...layout.collapsed },
      },
    };
  };

  const handleToggleCollapse = (id: DashboardWidgetId) => {
    setHasCustomLayout(true);
    setLayout((prev) => toggleWidgetCollapsed(prev, id));
  };

  const handleResetLayout = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_LAYOUT);
    } catch {
      // Ignore storage errors
    }
    setHasCustomLayout(false);
    setLayout(buildDefaultDockedLayout(canvasSize.w, canvasSize.h));
  };

  // Calendar widget computed state
  const clock = useMemo(() => formatClockParts(now), [now]);
  const quarterRows = useMemo(() => buildQuarterMatrix(clock.weekNumber), [clock.weekNumber]);
  const secondDeg = clock.seconds * 6;
  const minuteDeg = clock.minutes * 6 + clock.seconds * 0.1;
  const hourDeg = ((clock.hours24 % 12) + clock.minutes / 60) * 30;

  const formatOffsetTime = (offsetHours: number) => {
    const shifted = new Date(now.getTime() + offsetHours * 3600 * 1000);
    const h = shifted.getUTCHours();
    const m = shifted.getUTCMinutes();
    const period = h >= 12 ? 'pm' : 'am';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    return {
      time: `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`,
      day: days[shifted.getUTCDay()],
    };
  };
  const ptTime = formatOffsetTime(-8);
  const etTime = formatOffsetTime(-5);
  const londonTime = formatOffsetTime(0);

  // Executive Analytics widget computed state
  const [selectedDeal, setSelectedDeal] = useState<PipelineDealMetric>(
    pipelineDeals.find((d) => d.highlighted) ?? pipelineDeals[0]
  );
  const dealSlots = useMemo(
    () =>
      Array.from({ length: 28 }, (_, idx) => {
        const deal = pipelineDeals[idx];
        return {
          index: idx,
          deal: deal ?? null,
          published: deal ? deal.published : false,
          highlighted: Boolean(deal?.highlighted),
        };
      }),
    [pipelineDeals]
  );
  const weightedForecastTotal = useMemo(
    () =>
      pipelineDeals.reduce(
        (sum, deal) => sum + Math.round(deal.numericValue * deal.stageProbability),
        0
      ),
    [pipelineDeals]
  );
  const syncedOpportunitiesCount = useMemo(
    () => pipelineDeals.filter((deal) => deal.published).length,
    [pipelineDeals]
  );

  // Skills Deck selection state
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const validSelectedIds = selectedSkillIds.filter((id) =>
    skills.some((skill) => skill.id === id)
  );
  const allSelected = skills.length > 0 && validSelectedIds.length === skills.length;

  const toggleSkillSelection = (skillId: string) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) setSelectedSkillIds([]);
    else setSelectedSkillIds(skills.map((s) => s.id));
  };

  const handleBatchRun = () => {
    const selected = skills.filter((s) => validSelectedIds.includes(s.id));
    if (selected.length === 0) return;
    onBatchRunSkills(selected);
    setSelectedSkillIds([]);
  };

  const handleBatchDelete = () => {
    if (validSelectedIds.length === 0) return;
    onBatchDeleteSkills(validSelectedIds);
    setSelectedSkillIds([]);
  };

  const totalMix = emailMix.reduce((acc, seg) => acc + seg.count, 0) || 1;
  const firedCount = routines.filter((r) => r.status === 'FIRED').length;

  const renderWidgetById = (id: DashboardWidgetId, column: DockColumnId): ReactNode => {
    const isBeingDragged = Boolean(dragState?.hasMoved && dragState.id === id);
    const isBeingResized = resizingId === id;

    switch (id) {
      case 'calendar':
        return (
          <DashboardSectionWindow
            key="calendar"
            id="calendar"
            column={column}
            title="Calendar"
            icon={<CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />}
            headerActions={
              <button
                type="button"
                onClick={onOpenCalendarModal}
                className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Cal
              </button>
            }
            height={layout.heights.calendar}
            collapsed={layout.collapsed.calendar}
            canDragToSideColumn={true}
            isDesktopDocked={isDesktopDocked}
            isBeingDragged={isBeingDragged}
            isBeingResized={isBeingResized}
            onToggleCollapse={handleToggleCollapse}
            onStartDrag={handleStartDrag}
            onStartResize={handleStartResize}
          >
            <div className="p-3.5 space-y-2.5">
              {/* Analog Dial + Burnt Orange Live Digital Clock */}
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 64 64" className="w-11 h-11 shrink-0" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r="29"
                    className="fill-[#0B0B0D] stroke-white/20"
                    strokeWidth="1.5"
                  />
                  {[0, 90, 180, 270].map((deg) => (
                    <line
                      key={deg}
                      x1="32"
                      y1="6"
                      x2="32"
                      y2="10"
                      className="stroke-white/35"
                      strokeWidth="1.5"
                      transform={`rotate(${deg} 32 32)`}
                    />
                  ))}
                  <line
                    x1="32"
                    y1="32"
                    x2="32"
                    y2="17"
                    className="stroke-[#EAE7E1]"
                    strokeWidth="2"
                    strokeLinecap="round"
                    transform={`rotate(${hourDeg} 32 32)`}
                  />
                  <line
                    x1="32"
                    y1="32"
                    x2="32"
                    y2="12"
                    className="stroke-[#EAE7E1]"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    transform={`rotate(${minuteDeg} 32 32)`}
                  />
                  <line
                    x1="32"
                    y1="35"
                    x2="32"
                    y2="10"
                    stroke="#EA6A2A"
                    strokeWidth="1"
                    strokeLinecap="round"
                    transform={`rotate(${secondDeg} 32 32)`}
                  />
                  <circle cx="32" cy="32" r="2.2" fill="#EA6A2A" />
                </svg>

                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[#9B968D] tabular-nums">
                    {clock.dateLabel}
                  </div>
                  <div
                    data-testid="live-digital-clock"
                    className="text-2xl font-mono font-semibold text-[#EA6A2A] tabular-nums tracking-tight leading-tight mt-0.5"
                  >
                    {clock.timeText}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mt-0.5">
                    PKT · KARACHI
                  </div>
                </div>
              </div>

              {/* Multi-Timezone Row */}
              <div className="grid grid-cols-3 gap-2 py-2 border-t border-b border-white/10 text-[10px] font-mono tabular-nums">
                <div>
                  <div className="text-[#7E7A72]">USA PT</div>
                  <div className="text-[#EAE7E1] font-medium mt-0.5">
                    {ptTime.time} <span className="text-[#7E7A72]">({ptTime.day})</span>
                  </div>
                </div>
                <div>
                  <div className="text-[#7E7A72]">USA ET</div>
                  <div className="text-[#EAE7E1] font-medium mt-0.5">
                    {etTime.time} <span className="text-[#7E7A72]">({etTime.day})</span>
                  </div>
                </div>
                <div>
                  <div className="text-[#7E7A72]">LONDON</div>
                  <div className="text-[#EAE7E1] font-medium mt-0.5">
                    {londonTime.time} <span className="text-[#7E7A72]">({londonTime.day})</span>
                  </div>
                </div>
              </div>

              {/* Q1 - Q4 Weekly Square Matrix */}
              <div className="pt-1 space-y-1.5">
                {quarterRows.map((row) => (
                  <div key={row.quarter} className="flex items-center gap-2">
                    <span className="w-5 text-[9px] font-mono text-[#7E7A72]">{row.quarter}</span>
                    <div className="grid grid-cols-13 gap-1 flex-1">
                      {row.cells.map((cell) => (
                        <span
                          key={cell.index}
                          title={`Week ${cell.index}`}
                          className={`h-2.5 rounded-[1px] ${
                            cell.isToday
                              ? 'bg-[#EA6A2A]'
                              : cell.isPast
                              ? 'bg-[#EAE7E1]/75'
                              : 'border border-white/20 bg-transparent'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </DashboardSectionWindow>
        );

      case 'analytics':
        return (
          <DashboardSectionWindow
            key="analytics"
            id="analytics"
            column={column}
            title="Executive Analytics"
            icon={<BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />}
            height={layout.heights.analytics}
            collapsed={layout.collapsed.analytics}
            canDragToSideColumn={true}
            isDesktopDocked={isDesktopDocked}
            isBeingDragged={isBeingDragged}
            isBeingResized={isBeingResized}
            onToggleCollapse={handleToggleCollapse}
            onStartDrag={handleStartDrag}
            onStartResize={handleStartResize}
          >
            <div className="p-3.5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xl font-mono font-semibold text-[#EA6A2A] tabular-nums tracking-tight">
                    ${weightedForecastTotal.toLocaleString()}
                  </span>
                  <div className="text-[10px] leading-tight">
                    <div className="font-mono uppercase tracking-wider text-[#9B968D]">
                      Weighted Forecast
                    </div>
                    <div className="text-[#7E7A72] tabular-nums">
                      {pipelineDeals.length} active deals · deterministic
                    </div>
                  </div>
                </div>

                <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E8B84] mt-3 mb-2">
                  {syncedOpportunitiesCount} Synced CRM Opportunities
                </div>

                {/* Interactive Deal & Canonical CRM Dot Matrix */}
                <div className="grid grid-cols-7 gap-2 max-w-[216px]">
                  {dealSlots.map((slot) => {
                    const isSelected = slot.deal && selectedDeal?.id === slot.deal.id;
                    return (
                      <button
                        key={slot.index}
                        type="button"
                        disabled={!slot.deal}
                        onClick={() => slot.deal && setSelectedDeal(slot.deal)}
                        aria-label={
                          slot.deal
                            ? `${slot.deal.title} (${slot.deal.valueLabel}, ${slot.deal.crmSource})`
                            : `Open pipeline slot ${slot.index + 1}`
                        }
                        className={`w-3.5 h-3.5 rounded-full transition-transform ${
                          slot.deal ? 'cursor-pointer hover:scale-125' : 'cursor-default'
                        } ${
                          isSelected
                            ? 'bg-[#EA6A2A] ring-2 ring-[#EA6A2A]/40 ring-offset-2 ring-offset-[#070708]'
                            : slot.published
                            ? 'bg-[#EA6A2A]'
                            : slot.deal
                            ? 'bg-[#5A564E]'
                            : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {selectedDeal && (
                <div className="mt-3 pt-2.5 border-t border-white/10 text-[11px] space-y-0.5">
                  <div className="text-[#D8D4CC] truncate">{selectedDeal.title}</div>
                  <div className="font-mono text-[10px] text-[#8E8B84] tabular-nums truncate">
                    {selectedDeal.valueLabel} · {selectedDeal.crmSource} · {selectedDeal.syncStatus}
                  </div>
                </div>
              )}
            </div>
          </DashboardSectionWindow>
        );

      case 'workflow':
        return (
          <div
            key="workflow"
            data-testid="dashboard-widget-workflow"
            data-column="center"
            className="flex-1 min-h-[680px] h-full w-full flex flex-col overflow-hidden"
          >
            {centerView === 'orbital' ? (
              <OrbitalWorkflowCanvas
                nodes={nodes}
                selectedNodeId={selectedNodeId}
                activeRun={activeRun}
                isAutoStepping={isAutoStepping}
                theme={theme}
                onSelectNode={onSelectNode}
                onToggleRunPlay={onToggleRunPlay}
                onApproveCheckpoint={onApproveCheckpoint}
                onOpenFeedback={onSelectNode}
                onOpenSkillsMatrix={onOpenSkillsMatrix}
              />
            ) : (
              <WorkflowPipelineView
                nodes={nodes}
                activeRun={activeRun}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
              />
            )}
          </div>
        );

      case 'inbox':
        return (
          <DashboardSectionWindow
            key="inbox"
            id="inbox"
            column={column}
            title="Engagement Inbox"
            icon={<Mail className="w-3.5 h-3.5" aria-hidden="true" />}
            headerActions={
              <span className="text-[10px] font-mono text-[#7E7A72] whitespace-nowrap">
                synced 4m ago
              </span>
            }
            height={layout.heights.inbox}
            collapsed={layout.collapsed.inbox}
            canDragToSideColumn={true}
            isDesktopDocked={isDesktopDocked}
            isBeingDragged={isBeingDragged}
            isBeingResized={isBeingResized}
            onToggleCollapse={handleToggleCollapse}
            onStartDrag={handleStartDrag}
            onStartResize={handleStartResize}
          >
            <div className="p-3.5">
              <div className="flex items-baseline gap-2.5 mb-2">
                <span className="text-2xl font-mono font-semibold text-[#EA6A2A] tabular-nums">
                  47
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#9B968D]">
                  Replies · Past 24h
                </span>
              </div>

              <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mb-1.5">
                Flagged · Needs Sales Rep
              </div>

              <div className="space-y-1">
                {emails.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => onSelectEmail(em)}
                    className="w-full text-left flex items-center justify-between gap-2 py-1 hover:bg-white/[0.04] px-1 -mx-1 transition-colors text-xs cursor-pointer group"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Mail className="w-3 h-3 text-[#EA6A2A] shrink-0" aria-hidden="true" />
                      <span className="text-[#EAE7E1] group-hover:text-white truncate">
                        {em.subject}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-[#7E7A72] tabular-nums shrink-0">
                      {em.ageLabel}
                    </span>
                  </button>
                ))}
              </div>

              {/* Channel Mix */}
              <div className="mt-2.5 pt-2 border-t border-white/10">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] mb-1.5">
                  Channel Mix
                </div>
                <div
                  className="h-1.5 w-full flex overflow-hidden bg-white/10 gap-px"
                  role="img"
                  aria-label="Engagement distribution by pipeline stage"
                >
                  {emailMix.map((seg) => (
                    <div
                      key={seg.label}
                      style={{
                        width: `${(seg.count / totalMix) * 100}%`,
                        backgroundColor: seg.color,
                      }}
                      title={`${seg.label}: ${seg.count}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[9px] font-mono tabular-nums text-[#8E8B84]">
                  {emailMix.map((seg) => (
                    <span key={seg.label} className="whitespace-nowrap">
                      <span className="text-[#EAE7E1]">{seg.count}</span> {seg.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </DashboardSectionWindow>
        );

      case 'skills':
        return (
          <DashboardSectionWindow
            key="skills"
            id="skills"
            column={column}
            title="Skills Deck"
            icon={<Zap className="w-3.5 h-3.5" aria-hidden="true" />}
            headerActions={
              <div className="flex items-center gap-1 shrink-0">
                {skills.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className="text-[9.5px] font-mono text-[#8E8B84] hover:text-white transition-colors cursor-pointer whitespace-nowrap px-0.5"
                  >
                    {allSelected ? 'Clear' : 'All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenReport}
                  aria-label="Open Skills Last Run PDF performance report"
                  className="inline-flex items-center gap-1 px-1 py-0.5 text-[9.5px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  Report
                </button>
                <button
                  type="button"
                  onClick={onOpenAddSkill}
                  className="px-1 py-0.5 text-[9.5px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  + Add
                </button>
              </div>
            }
            height={layout.heights.skills}
            collapsed={layout.collapsed.skills}
            canDragToSideColumn={true}
            isDesktopDocked={isDesktopDocked}
            isBeingDragged={isBeingDragged}
            isBeingResized={isBeingResized}
            onToggleCollapse={handleToggleCollapse}
            onStartDrag={handleStartDrag}
            onStartResize={handleStartResize}
          >
            <div className="p-3">
              {validSelectedIds.length > 0 && (
                <div
                  data-testid="skills-batch-bar"
                  className="mb-2.5 border border-[#EA6A2A]/40 bg-[#120E0C] px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-mono font-semibold text-[#F2F0EC] tabular-nums whitespace-nowrap">
                      {validSelectedIds.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSkillIds([])}
                      className="text-[10px] font-mono text-[#8E8B84] hover:text-white transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleBatchRun}
                      aria-label={`Batch run ${validSelectedIds.length} selected skills`}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                      Run ({validSelectedIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      aria-label={`Delete ${validSelectedIds.length} selected skills`}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono uppercase tracking-wider border border-rose-500/40 bg-rose-500/[0.08] text-rose-300 hover:bg-rose-500/20 hover:border-rose-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-2.5 h-2.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {skills.length === 0 ? (
                <div className="border border-dashed border-white/15 bg-[#0B0B0D] px-3 py-5 text-center space-y-2">
                  <p className="text-xs font-mono text-[#9B968D]">No skills in deck</p>
                  <button
                    type="button"
                    onClick={onOpenAddSkill}
                    className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider border border-[#EA6A2A]/50 text-[#EA6A2A] hover:bg-[#EA6A2A]/10 transition-colors cursor-pointer"
                  >
                    + Add Skill
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {skills.map((skill) => {
                    const isSelected = validSelectedIds.includes(skill.id);
                    const isPartOfActiveRun =
                      skill.id === activeRun.skillId ||
                      Boolean(activeRun.batchSkillIds?.includes(skill.id));
                    const health = resolveSkillHealthStatus(
                      skill,
                      activeRun.skillId,
                      activeRun.status,
                      activeRun.batchSkillIds
                    );
                    const healthMeta = SKILL_HEALTH_META[health];
                    const healthTitle = skill.healthMessage
                      ? `${healthMeta.label}: ${skill.healthMessage}`
                      : `Agent status: ${healthMeta.label}`;

                    return (
                      <div
                        key={skill.id}
                        data-selected={isSelected ? 'true' : 'false'}
                        className={`group relative overflow-hidden border p-2 transition-all duration-200 ease-out flex flex-col justify-between gap-2.5 hover:-translate-y-[1px] ${
                          isSelected
                            ? 'border-[#EA6A2A] bg-[#16110E] hover:bg-[#1C1410] ring-1 ring-[#EA6A2A]/30 hover:shadow-[0_0_22px_-6px_rgba(234,106,42,0.45)]'
                            : isPartOfActiveRun
                            ? 'border-[#EA6A2A]/75 bg-[#13100E] hover:bg-[#1A130F] hover:border-[#EA6A2A] hover:shadow-[0_0_22px_-6px_rgba(234,106,42,0.42)]'
                            : health === 'error'
                            ? healthMeta.cardErrorClass
                            : 'border-white/12 bg-[#0B0B0D] hover:bg-[#131110] hover:border-[#EA6A2A]/45 hover:shadow-[0_0_18px_-6px_rgba(234,106,42,0.3)]'
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${
                            health === 'error' && !isSelected && !isPartOfActiveRun
                              ? 'bg-[radial-gradient(130%_90%_at_0%_0%,rgba(244,63,94,0.14),transparent_65%)]'
                              : 'bg-[radial-gradient(130%_90%_at_0%_0%,rgba(234,106,42,0.13),transparent_65%)]'
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-gradient-to-r from-transparent ${
                            health === 'error' && !isSelected && !isPartOfActiveRun
                              ? 'via-rose-400/65'
                              : 'via-[#EA6A2A]/70'
                          } to-transparent`}
                        />

                        <div className="relative z-10 flex items-start justify-between gap-1">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-mono font-semibold text-[#F2F0EC] group-hover:text-white transition-colors truncate">
                              {skill.command}
                            </div>
                            <div className="text-[10px] font-mono text-[#8E8B84] mt-0.5 truncate">
                              <span className="text-[#EA6A2A]">{skill.model}</span> · {skill.effort}
                            </div>
                          </div>

                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSkillSelection(skill.id)}
                            aria-label={`Select ${skill.command}`}
                            className="mt-0.5 w-3.5 h-3.5 accent-[#EA6A2A] bg-[#060607] border border-white/25 cursor-pointer shrink-0"
                          />
                        </div>

                        <div className="relative z-10 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onRunSkill(skill)}
                              aria-label={`Run ${skill.command}`}
                              className="w-6 h-6 flex items-center justify-center bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onInspectSkill(skill)}
                              aria-label={`Inspect and review ${skill.command}`}
                              className="w-6 h-6 flex items-center justify-center border border-white/15 text-[#B8B4AC] hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>

                          <span
                            data-testid={`skill-health-${skill.id}`}
                            data-health={health}
                            title={healthTitle}
                            aria-label={`${skill.command} agent health: ${healthMeta.label}${
                              skill.healthMessage ? ` — ${skill.healthMessage}` : ''
                            }`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-mono uppercase tracking-[0.1em] leading-none shrink-0 ${healthMeta.badgeClass}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${healthMeta.dotClass}`}
                            />
                            {healthMeta.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </DashboardSectionWindow>
        );

      case 'routines':
        return (
          <DashboardSectionWindow
            key="routines"
            id="routines"
            column={column}
            title="Routines"
            icon={<Settings2 className="w-3.5 h-3.5" aria-hidden="true" />}
            headerActions={
              <span className="text-[10px] font-mono tabular-nums text-[#7E7A72] whitespace-nowrap">
                {firedCount}/{routines.length + 6} fired
              </span>
            }
            height={layout.heights.routines}
            collapsed={layout.collapsed.routines}
            canDragToSideColumn={true}
            isDesktopDocked={isDesktopDocked}
            isBeingDragged={isBeingDragged}
            isBeingResized={isBeingResized}
            onToggleCollapse={handleToggleCollapse}
            onStartDrag={handleStartDrag}
            onStartResize={handleStartResize}
          >
            <div className="p-3">
              <div className="grid grid-cols-[44px_1fr_54px] gap-2 pb-1.5 border-b border-white/10 text-[9px] font-mono uppercase tracking-wider text-[#7E7A72]">
                <span>Time</span>
                <span>Routine</span>
                <span className="text-right">Status</span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {routines.map((rt) => {
                  const isNext = rt.status === 'NEXT';
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => onTriggerRoutine(rt)}
                      className="w-full text-left grid grid-cols-[44px_1fr_54px] gap-2 py-1.5 items-center hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isNext
                            ? 'bg-[#EA6A2A] text-[#060607] font-semibold px-1 py-0.5 text-center'
                            : 'text-[#8E8B84]'
                        }`}
                      >
                        {rt.time}
                      </span>
                      <div className="min-w-0 truncate">
                        <span className="text-xs text-[#EAE7E1]">{rt.name}</span>
                        <span className="ml-1.5 text-[9px] font-mono text-[#6F6B63]">
                          {' '}· {rt.runner}
                        </span>
                      </div>
                      <span
                        className={`text-right font-mono text-[10px] ${
                          isNext
                            ? 'text-[#EA6A2A] font-semibold'
                            : rt.status === 'FIRED'
                            ? 'text-[#9B968D]'
                            : 'text-[#68645D]'
                        }`}
                      >
                        {rt.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </DashboardSectionWindow>
        );
    }
  };

  const renderSideColumn = (column: SideColumnId, widgetIds: DashboardWidgetId[]) => {
    const isDraggingActive = Boolean(dragState?.hasMoved);
    const isDropTarget = isDraggingActive && dragState?.targetColumn === column;
    const widthPx = column === 'left' ? layout.leftColW : layout.rightColW;
    const visibleWithoutDragged = dragState?.hasMoved
      ? widgetIds.filter((id) => id !== dragState.id)
      : widgetIds;

    const insertionIndex = isDropTarget ? dragState!.targetIndex : -1;

    return (
      <div
        ref={column === 'left' ? leftColRef : rightColRef}
        data-testid={`dashboard-col-${column}`}
        data-drop-active={isDropTarget ? 'true' : 'false'}
        style={isDesktopDocked ? { width: `${widthPx}px` } : undefined}
        className={`flex flex-col gap-2.5 shrink-0 min-h-[260px] transition-colors ${
          isDraggingActive
            ? isDropTarget
              ? 'outline-2 outline-dashed outline-[#EA6A2A] outline-offset-2 bg-[#EA6A2A]/[0.04]'
              : 'outline-1 outline-dashed outline-white/25 outline-offset-2'
            : ''
        } ${!isDesktopDocked ? 'w-full' : ''}`}
      >
        {widgetIds.length === 0 ? (
          <div
            className={`flex-1 min-h-[160px] border border-dashed flex items-center justify-center px-3 text-center text-[11px] font-mono uppercase tracking-wider ${
              isDropTarget
                ? 'border-[#EA6A2A] bg-[#EA6A2A]/10 text-[#EA6A2A]'
                : 'border-white/15 text-[#6F6B63]'
            }`}
          >
            {isDropTarget
              ? `Release to dock in ${column} column`
              : `${column} column — drag section here`}
          </div>
        ) : (
          <>
            {widgetIds.map((id) => {
              const slotIdx = visibleWithoutDragged.indexOf(id);
              const showBarBefore = isDropTarget && slotIdx === insertionIndex;
              return (
                <div key={id} className="flex flex-col gap-2.5">
                  {showBarBefore && (
                    <div
                      data-testid={`drop-indicator-${column}`}
                      className="h-1.5 w-full bg-[#EA6A2A] shadow-[0_0_12px_rgba(234,106,42,0.8)]"
                    />
                  )}
                  {renderWidgetById(id, column)}
                </div>
              );
            })}
            {isDropTarget && insertionIndex >= visibleWithoutDragged.length && (
              <div
                data-testid={`drop-indicator-${column}`}
                className="h-1.5 w-full bg-[#EA6A2A] shadow-[0_0_12px_rgba(234,106,42,0.8)]"
              />
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col ${
        zoomTransition === 'exiting-os'
          ? 'h-screen overflow-hidden animate-zoom-exit-os'
          : zoomTransition === 'returning-os'
          ? 'h-screen overflow-hidden animate-zoom-return-os'
          : ''
      }`}
    >
      {/* Compact Single-Row Command OS Header */}
      <header
        className={`border-b border-white/10 bg-[#070709] py-2.5 pr-4 lg:pr-5 flex flex-wrap items-center justify-between gap-3 shrink-0 ${
          sidebarMode === 'retracted' ? 'pl-12' : 'pl-4 lg:pl-5'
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
            <h1 className="font-[family-name:var(--font-display)] text-base sm:text-lg tracking-tight leading-tight truncate">
              <span className="font-bold tracking-[0.03em] text-[#F2F0EC]">SalesChamp</span>{' '}
              <span className="font-normal text-[#EA6A2A]">Agentic OS</span>
            </h1>
            <p className="text-[11px] text-[#7E7A72] truncate">
              {profile.name} <span aria-hidden="true">|</span> 7 Specialised Agents · Salesforce ·
              Dynamics 365 · Microsoft Graph
            </p>
          </div>
        </div>

        {/* Workspace Controls */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          role="toolbar"
          aria-label="Workspace visualization controls"
        >
          <button
            type="button"
            onClick={() => onSelectNode(activeCheckpointNodeId)}
            aria-label="Annotate active workflow node with collaborative feedback"
            title="Annotate active node"
            className="p-1.5 text-[#8E8B84] hover:text-[#EA6A2A] transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search workflow nodes and skills"
            title="Search nodes & skills"
            className="p-1.5 text-[#8E8B84] hover:text-[#EA6A2A] transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleCenterView}
            aria-label={
              centerView === 'orbital'
                ? 'Switch to Pipeline Stage Matrix view'
                : 'Switch to Orbital Neural Ring view'
            }
            title={centerView === 'orbital' ? 'Pipeline Stage Matrix' : 'Orbital Neural Ring'}
            aria-pressed={centerView === 'pipeline'}
            className={`p-1.5 transition-colors cursor-pointer shrink-0 ${
              centerView === 'pipeline'
                ? 'text-[#EA6A2A]'
                : 'text-[#8E8B84] hover:text-[#EA6A2A]'
            }`}
          >
            {centerView === 'orbital' ? (
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Orbit className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onSelectNode('node-19')}
            aria-label="Inspect Human-in-the-Loop Gate and community feedback"
            title="Inspect Approval Gate"
            className="p-1.5 text-[#8E8B84] hover:text-[#EA6A2A] transition-colors cursor-pointer shrink-0"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <div className="h-4 w-px bg-white/10 shrink-0" aria-hidden="true" />

          <button
            type="button"
            data-testid="reset-dashboard-layout-btn"
            onClick={handleResetLayout}
            title="Reset dashboard columns, sizes, and collapsed states"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Reset Layout</span>
          </button>

          <button
            type="button"
            onClick={onOpenReport}
            aria-label="Open Last Run PDF Performance Report for all skills"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Report</span>
          </button>

          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            aria-label="Sign out of SalesChamp workspace"
            className="p-1.5 border border-white/15 text-[#9B968D] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Column-Docked Dashboard Workspace: Left Column | Center Workflow | Right Column */}
      <main
        ref={canvasRef}
        aria-label="Modular SalesChamp Dashboard Workspace"
        className={`flex-1 w-full bg-[#060607] p-2.5 flex gap-2.5 items-start ${
          isDesktopDocked ? 'flex-row overflow-x-hidden' : 'flex-col'
        }`}
      >
        {/* LEFT DOCK COLUMN */}
        {renderSideColumn('left', layout.leftIds)}

        {/* OPEN CENTER WORKFLOW RING STAGE (No border, no header, non-drop zone) */}
        <div
          data-testid="dashboard-col-center"
          className={`flex flex-col min-w-0 self-stretch ${
            isDesktopDocked ? 'flex-1 min-w-[340px]' : 'w-full'
          }`}
        >
          {renderWidgetById('workflow', 'center')}
        </div>

        {/* RIGHT DOCK COLUMN */}
        {renderSideColumn('right', layout.rightIds)}
      </main>

      {/* Floating Drag Ghost Preview (strictly indicates Left/Right column drop validity) */}
      {dragState?.hasMoved && (
        <div
          data-testid="widget-drag-ghost"
          style={{
            position: 'fixed',
            left: `${dragState.pointerX - dragState.offsetX}px`,
            top: `${dragState.pointerY - dragState.offsetY}px`,
            width: `${dragState.cardWidth}px`,
            zIndex: 100,
          }}
          className={`pointer-events-none border px-3 py-2 shadow-2xl flex items-center justify-between gap-2 ${
            dragState.targetColumn
              ? 'border-[#EA6A2A] bg-[#0D0C0B]/95 text-[#F2F0EC]'
              : 'border-white/25 bg-[#0D0C0B]/90 text-[#9B968D]'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <GripVertical className="w-3.5 h-3.5 text-[#EA6A2A] shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] truncate">
              {WIDGET_TITLES[dragState.id]}
            </span>
          </div>
          <span
            className={`text-[10px] font-mono uppercase tracking-wider shrink-0 ${
              dragState.targetColumn ? 'text-[#EA6A2A]' : 'text-[#8E8B84]'
            }`}
          >
            {dragState.targetColumn === 'left'
              ? 'Left Column'
              : dragState.targetColumn === 'right'
              ? 'Right Column'
              : 'Left / Right Only'}
          </span>
        </div>
      )}
    </div>
  );
}
