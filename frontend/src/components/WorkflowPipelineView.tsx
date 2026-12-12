import { CheckCircle2, AlertTriangle, Clock, MessageSquare } from 'lucide-react';
import type { WorkflowNode, WorkflowRun, WorkflowStage } from '../types/os';
import { calculateRubricConsensus } from '../utils/workflowEngine';
import { NodeIcon } from './NodeIcon';

interface WorkflowPipelineViewProps {
  nodes: WorkflowNode[];
  activeRun: WorkflowRun;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const STAGES: Array<{ key: WorkflowStage; label: string; subtitle: string }> = [
  { key: 'trigger', label: '01. Manager & Triggers', subtitle: 'LangGraph · OAuth · Router' },
  { key: 'ingest', label: '02. Discovery & RAG', subtitle: 'Places · Research · Chroma' },
  { key: 'synthesize', label: '03. Proposal & Prep', subtitle: 'RAG Draft · Dedup · Ranking' },
  { key: 'review', label: '04. Human-in-the-Loop', subtitle: 'Approval Inbox & Policy Gate' },
  { key: 'dispatch', label: '05. CRM & Email Dispatch', subtitle: 'Salesforce · D365 · MS Graph' },
];

export function WorkflowPipelineView({
  nodes,
  activeRun,
  selectedNodeId,
  onSelectNode,
}: WorkflowPipelineViewProps) {
  const stepByNode = new Map(activeRun.steps.map((s) => [s.nodeId, s]));

  return (
    <div
      data-testid="workflow-pipeline-view"
      className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-4"
    >
      {/* Active Run Trace Header */}
      <div className="border border-white/10 bg-[#0B0B0D] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#EA6A2A]">{activeRun.skillName}</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[#EAE7E1] font-medium">Live Execution Sequence</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono text-[#9B968D] tabular-nums">Started {activeRun.startedAt}</span>
          </div>
          <span className="text-xs font-mono text-[#EAE7E1]">
            {activeRun.status === 'paused_for_review'
              ? 'Paused at Review Gate'
              : activeRun.status === 'completed'
              ? 'Completed'
              : 'Executing'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {activeRun.steps.map((step, idx) => {
            const node = nodes.find((n) => n.id === step.nodeId);
            if (!node) return null;
            const isCurrent = idx === activeRun.currentStepIndex && activeRun.status !== 'completed';
            const statusLabel = step.durationMs
              ? `${step.durationMs}ms`
              : step.status === 'awaiting_review'
              ? 'Review'
              : step.status === 'running'
              ? 'Active'
              : 'Queued';
            return (
              <button
                key={step.nodeId}
                type="button"
                onClick={() => onSelectNode(step.nodeId)}
                className={`text-left p-2 border transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-[#EA6A2A] bg-[#EA6A2A]/12'
                    : step.status === 'completed'
                    ? 'border-white/15 bg-[#121215]'
                    : 'border-white/8 bg-[#08080A] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#9B968D] tabular-nums whitespace-nowrap">
                  <span>Step {idx + 1}</span>
                  <span className={step.status === 'awaiting_review' ? 'text-[#EA6A2A]' : ''}>
                    {statusLabel}
                  </span>
                </div>
                <div className="text-xs font-medium text-[#F2F0EC] truncate mt-1">
                  {node.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5-Stage Node Matrix */}
      <div className="space-y-3">
        {STAGES.map((stage) => {
          const stageNodes = nodes.filter((n) => n.stage === stage.key);
          return (
            <section key={stage.key} className="border-t border-white/10 pt-3">
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-xs font-semibold tracking-wide text-[#F2F0EC]">
                  {stage.label}
                </h3>
                <span className="text-[11px] text-[#8E8B84]">
                  {stage.subtitle} · {stageNodes.length} nodes
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {stageNodes.map((node) => {
                  const consensus = calculateRubricConsensus(node.feedback);
                  const stepTrace = stepByNode.get(node.id);
                  const isSelected = node.id === selectedNodeId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => onSelectNode(node.id)}
                      className={`text-left p-2.5 border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        isSelected
                          ? 'border-[#EA6A2A] bg-[#161311]'
                          : stepTrace?.status === 'awaiting_review'
                          ? 'border-[#EA6A2A]/70 bg-[#EA6A2A]/10'
                          : 'border-white/10 bg-[#0B0B0D] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="mt-0.5 w-7 h-7 rounded-full border border-white/15 bg-[#121214] flex items-center justify-center shrink-0 text-[#EAE7E1]">
                          <NodeIcon icon={node.icon} className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#F2F0EC] truncate">
                            {node.order}. {node.title}
                          </div>
                          <div className="text-[11px] text-[#8E8B84] flex items-center gap-1.5 mt-0.5">
                            <span className="truncate">{node.agentModel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{node.lastDurationMs}ms</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 text-[10px] font-mono tabular-nums gap-1">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            consensus.consensusLabel === 'Approved'
                              ? 'text-emerald-400'
                              : consensus.consensusLabel === 'Revision Requested' ||
                                consensus.consensusLabel === 'Flagged'
                              ? 'text-[#EA6A2A]'
                              : 'text-[#8E8B84]'
                          }`}
                        >
                          {consensus.consensusLabel === 'Approved' ? (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          ) : consensus.consensusLabel === 'Revision Requested' ? (
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3 h-3" aria-hidden="true" />
                          )}
                          {consensus.consensusLabel}
                        </span>
                        {node.feedback.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[#A9A49B]">
                            <MessageSquare className="w-2.5 h-2.5" aria-hidden="true" />
                            {node.feedback.length}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
