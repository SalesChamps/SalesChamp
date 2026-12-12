import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  GitBranch,
  HelpCircle,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  ApprovalRequestItem,
  NaturalLanguageRequest,
  SrsSystemConfig,
  SrsWorkflowInstance,
  WorkflowInstanceState,
} from '../types/os';
import {
  hasPermission,
  interpretNaturalLanguageRequest,
} from '../utils/srsEngine';
import { ProposalScreenHeader, type SharedShellProps } from './ProposalScreens';

/* ============================================================================
 * UI-03: NATURAL-LANGUAGE REQUEST CONSOLE (FR-REQ-01..09)
 * ============================================================================ */

const REQUEST_TEMPLATES = [
  'Discover cold chain logistics companies in Dubai and rank top prospects',
  'Draft a commercial proposal for Apex Industrial Packaging with SLA terms',
  'Sync Salesforce and Dynamics 365 opportunities for Nordic Cold-Chain Logistics',
  'Schedule an email follow-up reminder for Pennine Precision Tooling',
];

export function RequestConsoleScreen({
  requests,
  config,
  onConfirmAndStartRequest,
  onOpenInstance,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  requests: NaturalLanguageRequest[];
  config: SrsSystemConfig;
  onConfirmAndStartRequest: (request: NaturalLanguageRequest) => string;
  onOpenInstance: (instanceId: string) => void;
}) {
  const [promptInput, setPromptInput] = useState('');
  const [clarificationAnswer, setClarificationAnswer] = useState('');
  const [draftRequest, setDraftRequest] = useState<NaturalLanguageRequest | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const canSubmit = hasPermission(shell.profile.roles, 'submit_requests');

  const analyzePrompt = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const analysis = interpretNaturalLanguageRequest(trimmed, config, requests);
    const nextDraft: NaturalLanguageRequest = {
      id: `req-${Date.now().toString().slice(-4)}`,
      prompt: trimmed,
      submittedBy: shell.profile.name,
      submittedByUserId: shell.profile.userId,
      createdAt: 'Just now',
      intentId: analysis.intentId,
      intentLabel: analysis.intentLabel,
      workflowName: analysis.workflowName,
      confidence: analysis.confidence,
      extractedParams: analysis.extractedParams,
      missingParams: analysis.missingParams,
      clarifyingQuestion: analysis.clarifyingQuestion,
      status: analysis.isDuplicate
        ? 'Duplicate Blocked'
        : analysis.clarifyingQuestion
        ? 'Needs Clarification'
        : 'Pending Confirmation',
      configVersion: 'cfg-v2.4',
    };
    setDraftRequest(nextDraft);
    setClarificationAnswer('');
    setBannerMessage(null);
  };

  const handleAnalyzeSubmit = (e: FormEvent) => {
    e.preventDefault();
    analyzePrompt(promptInput);
  };

  const handleSubmitClarification = (e: FormEvent) => {
    e.preventDefault();
    if (!draftRequest || !clarificationAnswer.trim()) return;
    const combined = `${draftRequest.prompt} ${clarificationAnswer.trim()}`;
    setPromptInput(combined);
    analyzePrompt(combined);
  };

  const handleConfirmStart = () => {
    if (!draftRequest || draftRequest.status !== 'Pending Confirmation') return;
    const createdInstanceId = onConfirmAndStartRequest(draftRequest);
    setBannerMessage(
      `Workflow instance ${createdInstanceId} started deterministically under ${draftRequest.configVersion}.`
    );
    setDraftRequest(null);
    setPromptInput('');
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Request Console"
        subtitle="Submit natural-language sales tasks, resolve clarifying questions, and confirm deterministic LangGraph workflows"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
        {!canSubmit ? (
          <div className="border border-amber-500/40 bg-amber-500/10 p-5 text-xs text-amber-200">
            Your active role ({shell.profile.role}) does not include permission to submit
            natural-language workflow requests.
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5">
            {/* Left: Composer & Confirmation Preview */}
            <div className="border border-white/10 bg-[#08080A] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
                  <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                    Natural-Language Task Intake
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#8E8B84]">
                    Confidence threshold: {Math.round(config.intentConfidenceThreshold * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => shell.onNavigateScreen('chat')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" aria-hidden="true" />
                    Grounded Chat
                  </button>
                </div>
              </div>

              <form onSubmit={handleAnalyzeSubmit} className="space-y-3">
                <div>
                  <label htmlFor="nl-request-input" className="block text-xs text-[#9B968D] mb-1.5">
                    Describe your sales objective in natural language
                  </label>
                  <textarea
                    id="nl-request-input"
                    rows={3}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="e.g. Discover industrial logistics companies in Dubai and rank top prospects..."
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2.5 text-xs text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-[#7E7A72]">
                    Workflows never auto-start until you inspect and confirm intent.
                  </div>
                  <button
                    type="submit"
                    disabled={!promptInput.trim()}
                    className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Interpret Request
                  </button>
                </div>
              </form>

              {/* Quick Prompt Starters */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                  Example Prompts
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REQUEST_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => {
                        setPromptInput(tpl);
                        analyzePrompt(tpl);
                      }}
                      className="text-left p-2.5 text-[11px] text-[#B8B4AC] hover:text-white border border-white/10 hover:border-[#EA6A2A]/60 bg-[#060607] cursor-pointer transition-colors"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>

              {bannerMessage && (
                <div
                  role="status"
                  className="border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{bannerMessage}</span>
                </div>
              )}
            </div>

            {/* Right: Intent Extraction, Clarification & Explicit Confirmation Card */}
            <div className="border border-white/10 bg-[#08080A] p-5 flex flex-col justify-between gap-4">
              {!draftRequest ? (
                <div className="my-auto text-center py-10 space-y-2">
                  <GitBranch className="w-6 h-6 text-[#7E7A72] mx-auto" aria-hidden="true" />
                  <div className="text-sm font-medium text-[#EAE7E1]">
                    Deterministic Intent Preview
                  </div>
                  <p className="text-xs text-[#7E7A72] max-w-sm mx-auto leading-relaxed">
                    Enter a request on the left to extract its intent, structured parameters,
                    confidence score, and target LangGraph workflow before execution.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border-b border-white/10 pb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#EA6A2A]">
                        Extracted Intent · {draftRequest.configVersion}
                      </div>
                      <h3 className="text-base font-semibold text-[#F2F0EC] mt-0.5">
                        {draftRequest.intentLabel}
                      </h3>
                      <div className="text-xs font-mono text-[#8E8B84] mt-0.5">
                        Workflow: {draftRequest.workflowName}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-lg font-semibold text-[#EA6A2A]">
                        {Math.round(draftRequest.confidence * 100)}%
                      </div>
                      <div className="text-[10px] text-[#7E7A72]">Confidence</div>
                    </div>
                  </div>

                  {/* Extracted Parameters */}
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72] mb-1.5">
                      Extracted Parameters
                    </div>
                    {Object.keys(draftRequest.extractedParams).length === 0 ? (
                      <div className="text-xs text-[#8E8B84] bg-[#060607] border border-white/10 p-2.5">
                        No structured parameters detected yet.
                      </div>
                    ) : (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {Object.entries(draftRequest.extractedParams).map(([k, v]) => (
                          <div
                            key={k}
                            className="bg-[#060607] border border-white/10 px-3 py-2"
                          >
                            <dt className="text-[10px] font-mono uppercase text-[#7E7A72]">{k}</dt>
                            <dd className="font-mono text-[#F2F0EC] mt-0.5">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>

                  {/* Duplicate Guard Warning (FR-REQ-08) */}
                  {draftRequest.status === 'Duplicate Blocked' && (
                    <div
                      role="alert"
                      className="border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 space-y-1"
                    >
                      <div className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Duplicate Request Blocked
                      </div>
                      <p>
                        An identical workflow request was already started within the configured{' '}
                        {config.duplicateWindowMinutes}-minute idempotency window. Modify the
                        request parameters to launch a distinct workflow.
                      </p>
                    </div>
                  )}

                  {/* Clarifying Question Flow (FR-REQ-03) */}
                  {draftRequest.status === 'Needs Clarification' &&
                    draftRequest.clarifyingQuestion && (
                      <form
                        onSubmit={handleSubmitClarification}
                        className="border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start gap-2 text-xs text-amber-200">
                          <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <div className="font-semibold">Clarifying Question Required</div>
                            <p className="mt-0.5">{draftRequest.clarifyingQuestion}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <label htmlFor="clarification-reply" className="sr-only">
                            Provide missing parameters
                          </label>
                          <input
                            id="clarification-reply"
                            type="text"
                            value={clarificationAnswer}
                            onChange={(e) => setClarificationAnswer(e.target.value)}
                            placeholder="e.g. logistics in Dubai or for Apex Industrial Packaging"
                            className="flex-1 bg-[#060607] border border-white/20 px-3 py-1.5 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer whitespace-nowrap"
                          >
                            Apply Details
                          </button>
                        </div>
                      </form>
                    )}

                  {/* Explicit Confirmation Action (FR-REQ-04) */}
                  {draftRequest.status === 'Pending Confirmation' && (
                    <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#8E8B84]">
                        Ready to create a checkpointed LangGraph instance.
                      </div>
                      <button
                        type="button"
                        onClick={handleConfirmStart}
                        className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        Confirm &amp; Start Workflow
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Past Submitted Requests Ledger (FR-REQ-09) */}
        <section className="border border-white/10 bg-[#08080A]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
              Submitted Request History ({requests.length})
            </h2>
            <span className="text-[11px] font-mono text-[#7E7A72]">
              Linked to deterministic workflow instances
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase tracking-wider text-[#7E7A72]">
                  <th className="py-2.5 px-4">Request</th>
                  <th className="py-2.5 px-4">Intent &amp; Workflow</th>
                  <th className="py-2.5 px-4">Submitted By</th>
                  <th className="py-2.5 px-4 text-right">Confidence</th>
                  <th className="py-2.5 px-4 text-right">Instance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 max-w-md">
                      <div className="text-[#F2F0EC] font-medium">{req.prompt}</div>
                      <div className="text-[11px] font-mono text-[#7E7A72] mt-0.5">
                        {req.id} · {req.createdAt} · {req.configVersion}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#EAE7E1]">{req.intentLabel}</div>
                      <div className="text-[11px] font-mono text-[#8E8B84]">{req.workflowName}</div>
                    </td>
                    <td className="py-3 px-4 text-[#D8D4CC]">{req.submittedBy}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#EA6A2A]">
                      {Math.round(req.confidence * 100)}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      {req.workflowInstanceId ? (
                        <button
                          type="button"
                          onClick={() => onOpenInstance(req.workflowInstanceId!)}
                          className="px-2.5 py-1 text-[11px] font-mono border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] hover:text-[#EA6A2A] cursor-pointer"
                        >
                          {req.workflowInstanceId}
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[#7E7A72]">{req.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-04: WORKFLOW INSTANCES (8-STATE MACHINE, CHECKPOINTS, FR-WF-01..12)
 * ============================================================================ */

const ALL_STATES: Array<'ALL' | WorkflowInstanceState> = [
  'ALL',
  'Created',
  'Running',
  'Waiting for approval',
  'Waiting for event',
  'Paused',
  'Failed',
  'Completed',
  'Cancelled',
];

function stateTone(state: WorkflowInstanceState): string {
  switch (state) {
    case 'Completed':
      return 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';
    case 'Waiting for approval':
    case 'Waiting for event':
      return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
    case 'Failed':
    case 'Cancelled':
      return 'text-rose-300 border-rose-500/40 bg-rose-500/10';
    case 'Running':
      return 'text-[#EA6A2A] border-[#EA6A2A]/50 bg-[#EA6A2A]/10';
    default:
      return 'text-[#D8D4CC] border-white/15 bg-white/[0.04]';
  }
}

export function WorkflowInstancesScreen({
  instances,
  selectedInstanceId,
  onTransitionInstance,
  onOpenApprovals,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  instances: SrsWorkflowInstance[];
  selectedInstanceId?: string | null;
  onTransitionInstance: (instanceId: string, nextState: WorkflowInstanceState) => void;
  onOpenApprovals: () => void;
}) {
  const [stateFilter, setStateFilter] = useState<'ALL' | WorkflowInstanceState>('ALL');
  const [activeId, setActiveId] = useState<string>(selectedInstanceId || instances[0]?.id || '');

  const isAllScope =
    shell.profile.roles.includes('admin') || shell.profile.roles.includes('manager');

  const scopedInstances = useMemo(() => {
    return instances.filter((inst) => {
      if (!isAllScope && inst.ownerId !== shell.profile.userId) return false;
      if (stateFilter !== 'ALL' && inst.state !== stateFilter) return false;
      return true;
    });
  }, [instances, isAllScope, shell.profile.userId, stateFilter]);

  const activeInstance =
    scopedInstances.find((i) => i.id === (selectedInstanceId || activeId)) ??
    scopedInstances[0] ??
    null;

  const canControl = hasPermission(shell.profile.roles, 'cancel_restart_workflow');

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Workflow Instances"
        subtitle="Durable LangGraph 8-state machine with PostgreSQL checkpoints, version pinning, and Tool & Policy Gateway verification"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {/* State Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#08080A] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {ALL_STATES.map((st) => {
              const active = stateFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStateFilter(st)}
                  className={`px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                      : 'text-[#9B968D] hover:text-white'
                  }`}
                >
                  {st === 'ALL' ? `All (${instances.length})` : st}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-mono text-[#7E7A72]">
            Scope: {isAllScope ? 'Organization (All)' : 'Own Instances Only'}
          </span>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-5">
          {/* Left: Instance Queue */}
          <div className="border border-white/10 bg-[#08080A] divide-y divide-white/10 h-fit">
            {scopedInstances.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#7E7A72]">
                No workflow instances match the selected state filter.
              </div>
            ) : (
              scopedInstances.map((inst) => {
                const isSel = activeInstance?.id === inst.id;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => setActiveId(inst.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSel ? 'bg-[#EA6A2A]/12' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[#EA6A2A]">
                        {inst.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono border ${stateTone(
                          inst.state
                        )}`}
                      >
                        {inst.state}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#F2F0EC] mt-1 truncate">
                      {inst.prospectName}
                    </div>
                    <div className="text-[11px] text-[#8E8B84] truncate mt-0.5">
                      {inst.workflowName}
                    </div>
                    <div className="text-[10px] font-mono text-[#7E7A72] mt-1.5 flex justify-between">
                      <span>Owner: {inst.ownerName}</span>
                      <span>{inst.updatedAt}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Checkpoint Inspector & Lifecycle Controls */}
          {activeInstance && (
            <div className="border border-white/10 bg-[#08080A] p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#8E8B84]">
                    <span className="text-[#EA6A2A] font-semibold">{activeInstance.id}</span>
                    <span>·</span>
                    <span>{activeInstance.workflowVersion}</span>
                    <span>·</span>
                    <span>{activeInstance.configVersion}</span>
                    <span>·</span>
                    <span>Retries {activeInstance.retryCount}/{activeInstance.maxRetries}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#F2F0EC] mt-1">
                    {activeInstance.prospectName} — {activeInstance.workflowName}
                  </h2>
                  <div className="text-xs text-[#9B968D] mt-0.5">
                    Current PostgreSQL Checkpoint:{' '}
                    <span className="font-mono text-[#F2F0EC]">
                      {activeInstance.currentCheckpoint}
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 text-xs font-mono border shrink-0 ${stateTone(
                    activeInstance.state
                  )}`}
                >
                  {activeInstance.state}
                </span>
              </div>

              {activeInstance.errorMessage && (
                <div className="border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <strong>Failure Diagnostic:</strong> {activeInstance.errorMessage}
                </div>
              )}

              {/* Checkpoint Steps Timeline */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                  Checkpointed Execution Trace
                </div>
                <div className="divide-y divide-white/10 border border-white/10 bg-[#060607]">
                  {activeInstance.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[#7E7A72]">
                            0{idx + 1}
                          </span>
                          <span className="font-medium text-[#F2F0EC]">{step.label}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#8E8B84] mt-0.5">
                          {step.agent} · Checkpoint {step.checkpointId}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono">
                        {step.policyGatewayVerified && (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Policy Gateway OK
                          </span>
                        )}
                        <span className="text-[#9B968D]">{step.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Controls (FR-WF-12) */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#8E8B84]">
                  {activeInstance.state === 'Waiting for approval'
                    ? 'Paused at HITL gate — resolve in Approval Inbox to resume.'
                    : 'State transitions validated against allowed lifecycle rules.'}
                </div>

                {canControl && (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeInstance.state === 'Waiting for approval' && (
                      <button
                        type="button"
                        onClick={onOpenApprovals}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
                      >
                        Open Approval Inbox
                      </button>
                    )}
                    {activeInstance.state === 'Running' && (
                      <button
                        type="button"
                        onClick={() => onTransitionInstance(activeInstance.id, 'Paused')}
                        className="px-3 py-2 text-xs border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        Pause
                      </button>
                    )}
                    {(activeInstance.state === 'Paused' ||
                      activeInstance.state === 'Failed' ||
                      activeInstance.state === 'Created') && (
                      <button
                        type="button"
                        onClick={() => onTransitionInstance(activeInstance.id, 'Running')}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        {activeInstance.state === 'Failed' ? 'Restart from Checkpoint' : 'Resume'}
                      </button>
                    )}
                    {activeInstance.state !== 'Completed' &&
                      activeInstance.state !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => onTransitionInstance(activeInstance.id, 'Cancelled')}
                          className="px-3 py-2 text-xs border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancel Workflow
                        </button>
                      )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-05: APPROVAL INBOX (FR-APR-01..08)
 * ============================================================================ */

export function ApprovalInboxScreen({
  approvals,
  onApprove,
  onReject,
  onModifyPayload,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  approvals: ApprovalRequestItem[];
  onApprove: (approvalId: string, comment: string) => void;
  onReject: (approvalId: string, comment: string) => void;
  onModifyPayload: (approvalId: string, updatedPayload: Record<string, string>, note: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(approvals[0]?.id ?? '');
  const [comment, setComment] = useState('');
  const [isEditingPayload, setIsEditingPayload] = useState(false);
  const [draftPayload, setDraftPayload] = useState<Record<string, string>>({});

  const activeApproval = approvals.find((a) => a.id === selectedId) ?? approvals[0] ?? null;
  const canApprove = hasPermission(shell.profile.roles, 'approve_actions');
  const isManager = shell.profile.roles.includes('manager');

  const startModify = () => {
    if (!activeApproval) return;
    setDraftPayload({ ...activeApproval.payload });
    setIsEditingPayload(true);
  };

  const handleSaveModification = (e: FormEvent) => {
    e.preventDefault();
    if (!activeApproval) return;
    onModifyPayload(
      activeApproval.id,
      draftPayload,
      comment.trim() || 'Modified payload — fresh approval required.'
    );
    setIsEditingPayload(false);
    setComment('');
  };

  const pendingCount = approvals.filter(
    (a) => a.status === 'Pending' || a.status === 'Escalated (Expired)'
  ).length;

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Approval Inbox"
        subtitle="Inspect exact external action payloads before proposals, Microsoft Graph emails, or CRM writes execute"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
        {/* Left: Approval Queue */}
        <section className="border border-white/10 bg-[#08080A] divide-y divide-white/10 h-fit">
          <div className="px-4 py-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#9B968D]">
            <span>Approval Queue</span>
            <span className="text-[#EA6A2A] tabular-nums">{pendingCount} awaiting decision</span>
          </div>

          {approvals.map((item) => {
            const isSel = activeApproval?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setIsEditingPayload(false);
                  setComment('');
                }}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  isSel ? 'bg-[#EA6A2A]/12' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-[#EA6A2A]">
                    {item.id} · {item.workflowInstanceId}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                      item.status === 'Approved'
                        ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                        : item.status === 'Rejected'
                        ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
                        : item.isExpired
                        ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
                        : 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="text-sm font-medium text-[#F2F0EC] mt-1">
                  {item.actionType}
                </div>
                <div className="text-xs text-[#8E8B84] truncate mt-0.5">
                  {item.prospectName} · Req by {item.requesterName}
                </div>
                <div className="text-[10px] font-mono text-[#7E7A72] mt-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <span className="truncate">{item.expiresAtLabel}</span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Right: Exact Payload Inspection & Decision Controls */}
        {activeApproval && (
          <section className="border border-white/10 bg-[#08080A] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-[11px] font-mono text-[#EA6A2A]">
                  {activeApproval.id} · Instance {activeApproval.workflowInstanceId} · Requested{' '}
                  {activeApproval.createdAt}
                </div>
                <h2 className="text-xl font-semibold text-[#F2F0EC] mt-1">
                  {activeApproval.actionType} — {activeApproval.prospectName}
                </h2>
                <p className="text-xs text-[#9B968D] mt-1 leading-relaxed">
                  {activeApproval.summary}
                </p>
              </div>
              <div className="text-right text-xs font-mono">
                <div className="text-[#EAE7E1]">{activeApproval.status}</div>
                <div className="text-[11px] text-[#7E7A72] mt-0.5">
                  Approver Role: {activeApproval.assignedApproverRole}
                </div>
              </div>
            </div>

            {activeApproval.isExpired && (
              <div className="border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                <strong>Escalation Notice:</strong> This approval exceeded its 24-hour
                expiry window and was escalated to a Manager. Expired requests are{' '}
                <strong>never auto-approved</strong>.
              </div>
            )}

            {/* Exact Action Payload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                  Exact Action Payload
                </div>
                {canApprove &&
                  (activeApproval.status === 'Pending' ||
                    activeApproval.status === 'Escalated (Expired)') &&
                  !isEditingPayload && (
                    <button
                      type="button"
                      onClick={startModify}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#EA6A2A] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                      Modify Payload
                    </button>
                  )}
              </div>

              {isEditingPayload ? (
                <form
                  onSubmit={handleSaveModification}
                  className="border border-[#EA6A2A]/50 bg-[#060607] p-4 space-y-3"
                >
                  <div className="text-xs text-amber-200">
                    Modifying the payload creates a revised version and requires fresh
                    approval before execution.
                  </div>
                  {Object.entries(draftPayload).map(([k, v]) => (
                    <div key={k}>
                      <label
                        htmlFor={`payload-${k}`}
                        className="block text-[10px] font-mono uppercase text-[#8E8B84] mb-1"
                      >
                        {k}
                      </label>
                      <input
                        id={`payload-${k}`}
                        type="text"
                        value={v}
                        onChange={(e) =>
                          setDraftPayload((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      />
                    </div>
                  ))}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingPayload(false)}
                      className="px-3 py-1.5 text-xs border border-white/15 text-[#9B968D] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] cursor-pointer"
                    >
                      Save Modified Payload (Re-queue)
                    </button>
                  </div>
                </form>
              ) : (
                <dl className="divide-y divide-white/10 border border-white/10 bg-[#060607] text-xs">
                  {Object.entries(activeApproval.payload).map(([k, v]) => (
                    <div
                      key={k}
                      className="px-4 py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2"
                    >
                      <dt className="font-mono text-[11px] uppercase text-[#7E7A72]">{k}</dt>
                      <dd className="font-mono text-[#F2F0EC] break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {/* Decision Form */}
            {activeApproval.status === 'Pending' ||
            activeApproval.status === 'Escalated (Expired)' ? (
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div>
                  <label htmlFor="approval-comment" className="block text-xs text-[#9B968D] mb-1">
                    Decision Comment (Recorded in Audit Trail)
                  </label>
                  <input
                    id="approval-comment"
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Optional approval note or required rejection rationale..."
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                  />
                </div>

                {!canApprove || (activeApproval.escalatedToManager && !isManager) ? (
                  <div className="text-xs text-amber-200">
                    {activeApproval.escalatedToManager
                      ? 'Escalated approvals require a Manager role to decide.'
                      : 'Your current role does not hold approve_actions permission.'}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onReject(
                          activeApproval.id,
                          comment.trim() || 'Rejected at HITL approval gate.'
                        );
                        setComment('');
                      }}
                      className="px-3.5 py-2 text-xs border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApprove(
                          activeApproval.id,
                          comment.trim() || 'Approved exact action payload for execution.'
                        );
                        setComment('');
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve &amp; Execute
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="border-t border-white/10 pt-3 text-xs text-[#9B968D] space-y-1">
                <div>
                  Decided by <strong className="text-[#F2F0EC]">{activeApproval.decisionBy}</strong>{' '}
                  · {activeApproval.decisionAt}
                </div>
                {activeApproval.decisionComment && (
                  <div className="font-mono text-[11px] text-[#8E8B84]">
                    “{activeApproval.decisionComment}”
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
