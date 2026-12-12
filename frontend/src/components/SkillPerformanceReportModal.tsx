import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type {
  RoutineItem,
  SkillHealthStatus,
  SkillItem,
  UserProfile,
  WorkflowNode,
  WorkflowRun,
} from '../types/os';
import {
  buildSkillPerformanceReport,
  formatSkillPerformanceCsv,
  type SkillLastRunMetric,
} from '../utils/workflowEngine';

interface SkillPerformanceReportModalProps {
  skills: SkillItem[];
  nodes: WorkflowNode[];
  activeRun: WorkflowRun;
  routines: RoutineItem[];
  profile: UserProfile;
  onClose: () => void;
}

type StatusFilter = 'all' | SkillHealthStatus;

function formatMs(ms: number): string {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`;
  }
  return `${ms}ms`;
}

function triggerBlobDownload(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const HEALTH_PRINT_STYLE: Record<
  SkillHealthStatus,
  { label: string; textClass: string; barColor: string }
> = {
  active: {
    label: 'Active',
    textClass: 'text-[#047857]',
    barColor: '#059669',
  },
  idle: {
    label: 'Idle',
    textClass: 'text-[#57534E]',
    barColor: '#EA6A2A',
  },
  error: {
    label: 'Error',
    textClass: 'text-[#BE123C]',
    barColor: '#E11D48',
  },
};

export function SkillPerformanceReportModal({
  skills,
  nodes,
  activeRun,
  routines,
  profile,
  onClose,
}: SkillPerformanceReportModalProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [generatedAt] = useState<Date>(() => new Date());

  const fullReport = useMemo(
    () =>
      buildSkillPerformanceReport({
        skills,
        nodes,
        activeRun,
        routines,
        profile,
        generatedAt,
      }),
    [skills, nodes, activeRun, routines, profile, generatedAt]
  );

  const filteredSkills: SkillLastRunMetric[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fullReport.skills.filter((skill) => {
      if (statusFilter !== 'all' && skill.healthStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        skill.command.toLowerCase().includes(q) ||
        skill.department.toLowerCase().includes(q) ||
        skill.model.toLowerCase().includes(q) ||
        skill.slowestNodeTitle.toLowerCase().includes(q) ||
        skill.healthMessage.toLowerCase().includes(q)
      );
    });
  }, [fullReport.skills, statusFilter, searchQuery]);

  const maxSkillLatencyMs = useMemo(() => {
    const highest = filteredSkills.reduce(
      (max, item) => (item.totalDurationMs > max ? item.totalDurationMs : max),
      0
    );
    return Math.max(highest, 1);
  }, [filteredSkills]);

  const filteredLatencyTotal = useMemo(
    () => filteredSkills.reduce((sum, s) => sum + s.totalDurationMs, 0),
    [filteredSkills]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-skill-report');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      document.body.classList.remove('printing-skill-report');
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  const showNotice = (msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => {
      setExportNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handlePrintPdf = () => {
    document.body.classList.add('printing-skill-report');
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove('printing-skill-report');
    }, 1500);
    showNotice('Print / Save as PDF dialog opened');
  };

  const handleExportCsv = () => {
    const reportScope =
      filteredSkills.length === fullReport.skills.length
        ? fullReport
        : { ...fullReport, skills: filteredSkills };
    const csv = formatSkillPerformanceCsv(reportScope);
    const stamp = fullReport.reportId.toLowerCase();
    triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `${stamp}-skills-last-run.csv`);
    showNotice(`Exported CSV (${reportScope.skills.length} skills)`);
  };

  const handleExportJson = () => {
    const reportScope =
      filteredSkills.length === fullReport.skills.length
        ? fullReport
        : { ...fullReport, skills: filteredSkills };
    const json = JSON.stringify(reportScope, null, 2);
    const stamp = fullReport.reportId.toLowerCase();
    triggerBlobDownload(json, 'application/json;charset=utf-8;', `${stamp}-skills-last-run.json`);
    showNotice(`Exported JSON (${reportScope.skills.length} skills)`);
  };

  return (
    <div
      id="skill-performance-report-portal"
      className="fixed inset-0 z-50 bg-[#060607]/85 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Action & Export Control Bar (hidden in PDF print) */}
      <div className="print-hidden shrink-0 border-b border-white/12 bg-[#0A0A0C] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 border border-[#EA6A2A]/40 bg-[#1A130F] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="skill-report-modal-title"
              className="text-sm font-semibold text-[#F2F0EC] tracking-tight truncate"
            >
              Skills Last Run Performance Report
            </h2>
            <p className="text-[11px] font-mono text-[#8E8B84] truncate">
              {fullReport.reportId} · {fullReport.totalSkills} skills audited ·{' '}
              {fullReport.generatedAtLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {exportNotice && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 px-2 py-1"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {exportNotice}
            </span>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono border border-white/15 bg-[#11100F] text-[#EAE7E1] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono border border-white/15 bg-[#11100F] text-[#EAE7E1] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-mono font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Skills Performance Report modal"
            className="p-1.5 border border-white/15 text-[#9B968D] hover:text-white hover:border-white/30 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filter & Search Bar (hidden in PDF print) */}
      <div className="print-hidden shrink-0 border-b border-white/10 bg-[#070709] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 bg-[#11100F] p-1 border border-white/10"
          role="tablist"
          aria-label="Filter report by skill health status"
        >
          {(
            [
              { id: 'all', label: `All (${fullReport.totalSkills})` },
              { id: 'active', label: `Active (${fullReport.activeCount})` },
              { id: 'idle', label: `Idle (${fullReport.idleCount})` },
              { id: 'error', label: `Error (${fullReport.errorCount})` },
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                  : 'text-[#9B968D] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="relative flex items-center w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#7E7A72] absolute left-2.5 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by command, model, or node..."
            aria-label="Filter report skills"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B0B0D] border border-white/15 text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
          />
        </label>
      </div>

      {/* Scrollable Paper Backdrop */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-8 py-6">
        <article
          id="skill-performance-report-sheet"
          className="mx-auto max-w-[920px] bg-white text-[#181614] border border-[#DFDAD0] shadow-[0_24px_64px_rgba(0,0,0,0.45)] p-6 sm:p-10"
        >
          {/* 1. Document Letterhead */}
          <header className="border-b-2 border-[#181614] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#B84A14] font-semibold">
                <span>SalesChamp Agentic OS</span>
                <span aria-hidden="true">·</span>
                <span>Performance &amp; Telemetry Brief</span>
              </div>
              <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-[#181614] mt-1">
                Skill Last Run Audit Report
              </h1>
              <p className="text-xs text-[#57524B] mt-1.5">
                {fullReport.organization} <span aria-hidden="true">·</span> {fullReport.crmWorkspace}{' '}
                <span aria-hidden="true">·</span> {fullReport.emailConnector}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:text-right shrink-0">
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-[#78716A]">Document ID</dt>
                <dd className="font-mono font-semibold text-[#181614] tabular-nums">
                  {fullReport.reportId}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-[#78716A]">Generated</dt>
                <dd className="font-mono text-[#181614] tabular-nums">
                  {fullReport.generatedAtLabel}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-[#78716A]">Prepared For</dt>
                <dd className="font-medium text-[#181614]">{fullReport.workspaceOwner}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-[#78716A]">Active Stream</dt>
                <dd className="font-mono text-[#181614]">{fullReport.activeRunName}</dd>
              </div>
            </dl>
          </header>

          {/* 2. Executive KPI Summary Grid */}
          <section className="mt-6" aria-label="Executive performance summary">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E675F] mb-3">
              01. Executive Summary
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5E0D8] divide-y lg:divide-y-0 lg:divide-x divide-[#E5E0D8] bg-[#FAF9F6]">
              <div className="p-4">
                <div className="text-[11px] text-[#6E675F]">Skills Audited</div>
                <div className="text-2xl font-bold text-[#181614] tabular-nums mt-1">
                  {filteredSkills.length}
                  {filteredSkills.length !== fullReport.totalSkills && (
                    <span className="text-xs font-normal text-[#6E675F]">
                      {' '}
                      / {fullReport.totalSkills}
                    </span>
                  )}
                </div>
                <div className="text-[10.5px] font-mono text-[#4B4640] mt-1 tabular-nums whitespace-nowrap">
                  {fullReport.activeCount} active · {fullReport.idleCount} idle ·{' '}
                  {fullReport.errorCount} error
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] text-[#6E675F]">Combined Last Run Time</div>
                <div className="text-2xl font-bold text-[#181614] tabular-nums mt-1">
                  {formatMs(filteredLatencyTotal)}
                </div>
                <div className="text-[11px] font-mono text-[#4B4640] mt-1 tabular-nums">
                  Avg {formatMs(fullReport.avgSkillLatencyMs)} per skill
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] text-[#6E675F]">Rubric Quality Mean</div>
                <div className="text-2xl font-bold text-[#181614] tabular-nums mt-1">
                  {fullReport.avgRubricScore > 0 ? `${fullReport.avgRubricScore.toFixed(1)} / 5.0` : 'N/A'}
                </div>
                <div className="text-[11px] font-mono text-[#4B4640] mt-1 tabular-nums">
                  {fullReport.totalReviews} reviews · {fullReport.totalUnresolvedFlags} open flags
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] text-[#6E675F]">Governance &amp; HITL Gates</div>
                <div className="text-2xl font-bold text-[#181614] tabular-nums mt-1">
                  {fullReport.totalHitlGates} Gates
                </div>
                <div className="text-[11px] font-mono text-[#4B4640] mt-1">
                  Run status: {fullReport.activeRunStatus.replace(/_/g, ' ')}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Empty State Guard */}
          {filteredSkills.length === 0 ? (
            <section className="mt-8 border border-dashed border-[#D6D0C6] bg-[#FAF9F6] p-8 text-center">
              <p className="text-sm font-semibold text-[#181614]">
                {skills.length === 0
                  ? 'No skills currently registered in the Skills Deck'
                  : 'No skills match the active report filter'}
              </p>
              <p className="text-xs text-[#6E675F] mt-1">
                {skills.length === 0
                  ? 'Add a skill in the right rail Skills Deck to measure its Last Run performance.'
                  : 'Clear the status filter or search query to inspect all skills.'}
              </p>
              {skills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="print-hidden mt-3 px-3 py-1.5 text-xs font-mono border border-[#181614] text-[#181614] hover:bg-[#181614] hover:text-white transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </section>
          ) : (
            <>
              {/* 4. Comparative Latency Bar Distribution */}
              <section className="mt-8" aria-label="Skill latency distribution">
                <div className="flex items-baseline justify-between mb-3">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E675F]">
                    02. Last Run Latency Distribution
                  </h2>
                  <span className="text-[11px] font-mono text-[#6E675F] tabular-nums">
                    Peak cycle: {formatMs(maxSkillLatencyMs)}
                  </span>
                </div>

                <div className="border border-[#E5E0D8] p-4 space-y-3 bg-[#FAF9F6]">
                  {filteredSkills.map((skill) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((skill.totalDurationMs / maxSkillLatencyMs) * 100)
                    );
                    const style = HEALTH_PRINT_STYLE[skill.healthStatus];
                    return (
                      <div key={skill.id} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-semibold text-[#181614]">
                              {skill.command}
                            </span>
                            <span className={`font-mono text-[11px] font-semibold ${style.textClass}`}>
                              {style.label}
                            </span>
                            <span className="text-[#6E675F] text-[11px] truncate">
                              · Bottleneck: {skill.slowestNodeTitle} ({formatMs(skill.slowestNodeMs)})
                            </span>
                          </div>
                          <span className="font-mono font-semibold text-[#181614] tabular-nums">
                            {formatMs(skill.totalDurationMs)}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-[#EAE5DC] overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: style.barColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 5. Per-Skill Last Run Metrics Ledger Table */}
              <section className="mt-8" aria-label="Per-skill Last Run metrics table">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E675F] mb-3">
                  03. Per-Skill Last Run Performance Ledger
                </h2>
                <div className="overflow-x-auto border border-[#E5E0D8]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-[#F4F1EA] border-b border-[#DFDAD0] text-[10px] font-mono uppercase tracking-wider text-[#57524B]">
                        <th className="py-2.5 px-3 font-semibold">Skill &amp; Dept</th>
                        <th className="py-2.5 px-3 font-semibold">Model / Effort</th>
                        <th className="py-2.5 px-3 font-semibold">Health &amp; State</th>
                        <th className="py-2.5 px-3 font-semibold">Last Run</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Steps</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Total Time</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Avg / Step</th>
                        <th className="py-2.5 px-3 font-semibold text-right">HITL / Rubric</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE5DC]">
                      {filteredSkills.map((skill) => {
                        const style = HEALTH_PRINT_STYLE[skill.healthStatus];
                        return (
                          <tr key={skill.id} className="hover:bg-[#FAF8F4]">
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-mono font-semibold text-[#181614]">
                                {skill.command}
                              </div>
                              <div className="text-[11px] text-[#6E675F]">{skill.department}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top font-mono text-[11px]">
                              <div className="font-semibold text-[#181614]">{skill.model}</div>
                              <div className="text-[#6E675F]">{skill.effort}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className={`font-mono text-[11px] font-semibold ${style.textClass}`}>
                                {style.label}
                              </div>
                              <div className="text-[11px] text-[#57524B]">{skill.runStateLabel}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top font-mono text-[11px] text-[#181614] whitespace-nowrap">
                              {skill.lastRunLabel}
                            </td>
                            <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums text-[#181614]">
                              {skill.completedSteps}/{skill.stepCount}
                            </td>
                            <td className="py-2.5 px-3 align-top text-right font-mono font-semibold tabular-nums text-[#181614]">
                              {formatMs(skill.totalDurationMs)}
                            </td>
                            <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums text-[#57524B]">
                              {formatMs(skill.avgStepMs)}
                            </td>
                            <td className="py-2.5 px-3 align-top text-right font-mono text-[11px] tabular-nums">
                              <div className="text-[#181614]">
                                {skill.hitlGateCount} {skill.hitlGateCount === 1 ? 'gate' : 'gates'}
                              </div>
                              <div className="text-[#6E675F]">
                                {skill.rubricScore > 0 ? `${skill.rubricScore.toFixed(1)}/5` : 'No reviews'}
                                {skill.unresolvedFlags > 0
                                  ? ` · ${skill.unresolvedFlags} open`
                                  : ''}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 6. Node-Level Execution Trace & Diagnostics */}
              <section className="mt-8" aria-label="Skill execution trace and health diagnostics">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E675F] mb-3">
                  04. Pipeline Step Breakdown &amp; Diagnostic Notes
                </h2>
                <div className="space-y-4">
                  {filteredSkills.map((skill) => {
                    const style = HEALTH_PRINT_STYLE[skill.healthStatus];
                    return (
                      <div
                        key={skill.id}
                        className="border border-[#E5E0D8] p-4 break-inside-avoid"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#EAE5DC]">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-mono text-sm font-bold text-[#181614]">
                              {skill.command}
                            </span>
                            <span className={`font-mono text-[11px] font-semibold ${style.textClass}`}>
                              {style.label}
                            </span>
                            <span className="text-[11px] text-[#6E675F]">
                              · RAG: <span className="font-mono">{skill.ragNamespace}</span>
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-[#57524B]">
                            Routine: {skill.linkedRoutineSummary}
                          </span>
                        </div>

                        <p className="text-xs text-[#3F3B36] mt-2">{skill.healthMessage}</p>

                        {skill.stepBreakdown.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {skill.stepBreakdown.map((step, idx) => (
                              <div
                                key={`${skill.id}-${step.nodeId}-${idx}`}
                                className="bg-[#FAF9F6] border border-[#EAE5DC] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-medium text-[#181614] truncate">
                                    {idx + 1}. {step.title}
                                  </div>
                                  <div className="text-[10px] font-mono text-[#6E675F] truncate">
                                    {step.stage} · {step.agentModel}
                                  </div>
                                </div>
                                <span className="font-mono font-semibold text-[#181614] tabular-nums shrink-0">
                                  {formatMs(step.durationMs)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* 7. Audit Sign-Off Footer */}
          <footer className="mt-8 pt-4 border-t border-[#DFDAD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-[#6E675F]">
            <div>
              Computed directly from active SalesChamp workflow nodes, HITL rubric scores, and
              scheduled routines.
            </div>
            <div className="font-mono text-[#181614] shrink-0">
              Sign-off: {fullReport.workspaceOwner} ({fullReport.ownerRole})
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
