import { useState } from 'react';
import { FileText, Mail, Play, Settings2, Trash2, Zap, MessageSquare } from 'lucide-react';
import type {
  EmailItem,
  EmailMixSegment,
  RoutineItem,
  SkillHealthStatus,
  SkillItem,
  WorkflowRun,
} from '../types/os';
import { resolveSkillHealthStatus } from '../utils/workflowEngine';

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

interface RightRailProps {
  emails: EmailItem[];
  emailMix: EmailMixSegment[];
  skills: SkillItem[];
  routines: RoutineItem[];
  activeSkillId: string;
  activeRunStatus?: WorkflowRun['status'];
  activeBatchSkillIds?: string[];
  onSelectEmail: (email: EmailItem) => void;
  onRunSkill: (skill: SkillItem) => void;
  onBatchRunSkills: (skills: SkillItem[]) => void;
  onBatchDeleteSkills: (skillIds: string[]) => void;
  onInspectSkill: (skill: SkillItem) => void;
  onOpenAddSkill: () => void;
  onOpenReport?: () => void;
  onTriggerRoutine: (routine: RoutineItem) => void;
}

export function RightRail({
  emails,
  emailMix,
  skills,
  routines,
  activeSkillId,
  activeRunStatus,
  activeBatchSkillIds,
  onSelectEmail,
  onRunSkill,
  onBatchRunSkills,
  onBatchDeleteSkills,
  onInspectSkill,
  onOpenAddSkill,
  onOpenReport,
  onTriggerRoutine,
}: RightRailProps) {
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
    if (allSelected) {
      setSelectedSkillIds([]);
    } else {
      setSelectedSkillIds(skills.map((s) => s.id));
    }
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

  return (
    <aside
      aria-label="Engagement Channels, Agent Skills Deck, and Automated Routines"
      className="flex flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-[#070708] divide-y divide-white/10"
    >
      {/* 1. ENGAGEMENT CHANNELS */}
      <section className="px-4 py-3.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-[#9B968D]" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
              Engagement Inbox
            </h2>
          </div>
          <span className="text-[10px] font-mono text-[#7E7A72]">synced 4m ago</span>
        </div>

        <div className="flex items-baseline gap-2.5 mb-2.5">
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
                <Mail
                  className="w-3 h-3 text-[#EA6A2A] shrink-0"
                  aria-hidden="true"
                />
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

        {/* TODAY'S MIX */}
        <div className="mt-3 pt-2.5 border-t border-white/10">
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

        <div className="mt-2.5 pt-2 border-t border-white/10 text-[10px] font-mono text-[#7E7A72] truncate">
          SYNCED 02:40 PM · saleschamp@enterprise.ai
        </div>
      </section>

      {/* 2. SKILLS DECK */}
      <section className="px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <Zap className="w-3.5 h-3.5 text-[#9B968D] shrink-0" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EAE7E1] whitespace-nowrap">
              Skills Deck
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {skills.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="text-[10px] font-mono text-[#8E8B84] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {allSelected ? 'Clear' : 'Select All'}
              </button>
            )}
            {onOpenReport && (
              <button
                type="button"
                onClick={onOpenReport}
                aria-label="Open Skills Last Run PDF performance report"
                className="inline-flex items-center gap-1 px-1.5 py-1 text-[10px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                Report
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddSkill}
              className="px-1.5 py-1 text-[10px] font-mono uppercase tracking-wider border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              + Add
            </button>
          </div>
        </div>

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
                skill.id === activeSkillId || Boolean(activeBatchSkillIds?.includes(skill.id));
              const health = resolveSkillHealthStatus(
                skill,
                activeSkillId,
                activeRunStatus,
                activeBatchSkillIds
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
                  {/* Subtle hover glow & top hairline highlight */}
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
      </section>

      {/* 3. ROUTINES */}
      <section className="px-4 py-3.5 flex-1">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <Settings2 className="w-3.5 h-3.5 text-[#9B968D]" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAE7E1]">
              Routines
            </h2>
          </div>
          <span className="text-[10px] font-mono tabular-nums text-[#7E7A72]">
            {firedCount}/{routines.length + 6} fired today
          </span>
        </div>

        {/* Table Header */}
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
      </section>
    </aside>
  );
}
