import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar as CalendarIcon,
  Database,
  FileText,
  GitCompareArrows,
  LayoutGrid,
  Radar,
  Terminal,
} from 'lucide-react';
import type {
  CalendarEventItem,
  CollapsiblePanelTab,
  MicroAppItem,
  PipelineDealMetric,
  SidebarMode,
  UserProfile,
} from '../types/os';
import { buildQuarterMatrix, formatClockParts } from '../utils/workflowEngine';
import { TopLeftControlBar } from './CollapsibleNavPanel';

interface LeftRailProps {
  now: Date;
  profile: UserProfile;
  isPanelOpen: boolean;
  activePanelTab: CollapsiblePanelTab;
  sidebarMode?: SidebarMode;
  microApps: MicroAppItem[];
  calendarEvents: CalendarEventItem[];
  pipelineDeals: PipelineDealMetric[];
  onTogglePanel: (tab?: CollapsiblePanelTab) => void;
  onToggleSidebar?: () => void;
  onOpenMicroApp: (app: MicroAppItem) => void;
  onOpenAddApp: () => void;
  onOpenCalendarModal: () => void;
  onSelectCalendarEvent: (event: CalendarEventItem) => void;
}

function MicroAppIcon({ icon }: { icon: MicroAppItem['icon'] }) {
  switch (icon) {
    case 'leads':
      return <Radar className="w-3.5 h-3.5" aria-hidden="true" />;
    case 'rag':
      return <Database className="w-3.5 h-3.5" aria-hidden="true" />;
    case 'proposal':
      return <FileText className="w-3.5 h-3.5" aria-hidden="true" />;
    case 'crm':
      return <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />;
    default:
      return <Terminal className="w-3.5 h-3.5" aria-hidden="true" />;
  }
}

export function LeftRail({
  now,
  profile,
  isPanelOpen,
  activePanelTab,
  sidebarMode,
  microApps,
  calendarEvents,
  pipelineDeals,
  onTogglePanel,
  onToggleSidebar,
  onOpenMicroApp,
  onOpenAddApp,
  onOpenCalendarModal,
  onSelectCalendarEvent,
}: LeftRailProps) {
  const [selectedDeal, setSelectedDeal] = useState<PipelineDealMetric>(
    pipelineDeals.find((d) => d.highlighted) ?? pipelineDeals[0]
  );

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

  const dealSlots = useMemo(() => {
    const total = 28;
    return Array.from({ length: total }, (_, idx) => {
      const deal = pipelineDeals[idx];
      return {
        index: idx,
        deal: deal ?? null,
        published: deal ? deal.published : false,
        highlighted: Boolean(deal?.highlighted),
      };
    });
  }, [pipelineDeals]);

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

  return (
    <aside
      aria-label="SalesChamp Modules, Follow-up Calendar, and Executive Analytics"
      className="flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-[#070708] divide-y divide-white/10"
    >
      {/* Top-Left Collapsible Panel, Profile & Settings Bar */}
      <TopLeftControlBar
        profile={profile}
        isPanelOpen={isPanelOpen}
        activeTab={activePanelTab}
        sidebarMode={sidebarMode}
        onTogglePanel={onTogglePanel}
        onToggleSidebar={onToggleSidebar}
      />

      {/* 1. MICRO APPS */}
      <section className="px-4 py-2.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-3.5 h-3.5 text-[#9B968D]" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
              Micro Apps
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenAddApp}
            className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            + Add App
          </button>
        </div>

        <div className="space-y-0.5">
          {microApps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => onOpenMicroApp(app)}
              className="w-full text-left px-2 py-1 -mx-2 hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-2.5 group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 border border-white/15 bg-[#0F0F12] text-[#EAE7E1] group-hover:border-[#EA6A2A]/70 group-hover:text-[#EA6A2A] flex items-center justify-center shrink-0 transition-colors">
                  <MicroAppIcon icon={app.icon} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F2F0EC] leading-tight truncate">
                    {app.name}
                  </div>
                  <div className="text-[11px] text-[#7E7A72] truncate">
                    {app.description}
                  </div>
                </div>
              </div>
              <ArrowRight
                className="w-3.5 h-3.5 text-[#66625B] group-hover:text-[#EA6A2A] shrink-0 transition-colors"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* 2. CALENDAR */}
      <section className="px-4 py-2.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-3.5 h-3.5 text-[#9B968D]" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
              Calendar
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-[#7E7A72]">today</span>
            <button
              type="button"
              onClick={onOpenCalendarModal}
              className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Cal
            </button>
          </div>
        </div>

        {/* Analog Dial + Burnt Orange Live Digital Clock */}
        <div className="flex items-center gap-3 mb-2">
          <svg
            viewBox="0 0 64 64"
            className="w-10 h-10 shrink-0"
            aria-hidden="true"
          >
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
        <div className="py-2.5 space-y-1">
          {quarterRows.map((row) => (
            <div key={row.quarter} className="flex items-center gap-2">
              <span className="w-5 text-[9px] font-mono text-[#7E7A72]">{row.quarter}</span>
              <div className="grid grid-cols-13 gap-1 flex-1">
                {row.cells.map((cell) => (
                  <span
                    key={cell.index}
                    title={`Week ${cell.index}`}
                    className={`h-2 rounded-[1px] ${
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

        {/* WHAT'S NEXT */}
        <div className="pt-2 border-t border-white/10">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72] mb-1.5">
            What&apos;s Next
          </div>
          <div className="space-y-1">
            {calendarEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectCalendarEvent(ev)}
                className="w-full text-left flex items-center justify-between gap-2 py-1 hover:text-[#EA6A2A] transition-colors text-xs cursor-pointer"
              >
                <span className="text-[#EAE7E1] truncate">{ev.title}</span>
                <span className="font-mono text-[11px] text-[#8E8B84] tabular-nums shrink-0">
                  {ev.time}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. EXECUTIVE ANALYTICS */}
      <section className="px-4 py-2.5 flex-1">
        <div className="flex items-center gap-2 mb-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-[#9B968D]" aria-hidden="true" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
            Executive Analytics
          </h2>
        </div>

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

        <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E8B84] mt-2 mb-1.5">
          {syncedOpportunitiesCount} Synced CRM Opportunities
        </div>

        {/* Interactive Deal & Canonical CRM Dot Matrix */}
        <div className="grid grid-cols-7 gap-1.5 max-w-[196px]">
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

        {selectedDeal && (
          <div className="mt-3 pt-2 border-t border-white/10 text-[11px] space-y-0.5">
            <div className="text-[#D8D4CC] truncate">{selectedDeal.title}</div>
            <div className="font-mono text-[10px] text-[#8E8B84] tabular-nums truncate">
              {selectedDeal.valueLabel} · {selectedDeal.crmSource} · {selectedDeal.syncStatus}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
