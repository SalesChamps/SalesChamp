import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  ThumbsUp,
  X,
  Check,
} from 'lucide-react';
import type {
  FeedbackVerdict,
  RubricRating,
  WorkflowNode,
  WorkflowRun,
} from '../types/os';
import { calculateRubricConsensus } from '../utils/workflowEngine';
import { NodeIcon } from './NodeIcon';

interface NodeFeedbackDrawerProps {
  node: WorkflowNode;
  activeRun: WorkflowRun;
  onClose: () => void;
  onSubmitFeedback: (
    nodeId: string,
    payload: {
      author: string;
      role: string;
      verdict: FeedbackVerdict;
      message: string;
      rubricRating: RubricRating;
    }
  ) => void;
  onToggleUpvote: (nodeId: string, feedbackId: string) => void;
  onToggleResolve: (nodeId: string, feedbackId: string) => void;
  onApproveCheckpoint: () => void;
}

export function NodeFeedbackDrawer({
  node,
  activeRun,
  onClose,
  onSubmitFeedback,
  onToggleUpvote,
  onToggleResolve,
  onApproveCheckpoint,
}: NodeFeedbackDrawerProps) {
  const [verdict, setVerdict] = useState<FeedbackVerdict>('approve');
  const [message, setMessage] = useState('');
  const [accuracy, setAccuracy] = useState(5);
  const [clarity, setClarity] = useState(4);
  const [safety, setSafety] = useState(5);
  const [validationError, setValidationError] = useState<string | null>(null);

  const consensus = calculateRubricConsensus(node.feedback);
  const isCurrentRunCheckpoint =
    activeRun.status === 'paused_for_review' &&
    activeRun.steps[activeRun.currentStepIndex]?.nodeId === node.id;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setValidationError('Enter a review note before posting feedback.');
      return;
    }
    setValidationError(null);
    onSubmitFeedback(node.id, {
      author: 'Umer Hussain',
      role: 'Sales Lead Reviewer',
      verdict,
      message: message.trim(),
      rubricRating: { accuracy, clarity, safety },
    });
    setMessage('');
  };

  return (
    <aside
      data-testid="node-feedback-drawer"
      aria-label={`Inspector and collaborative feedback for ${node.title}`}
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[430px] bg-[#0B0B0D] border-l border-white/15 flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full border border-[#EA6A2A]/60 bg-[#EA6A2A]/15 text-[#EA6A2A] flex items-center justify-center shrink-0">
            <NodeIcon icon={node.icon} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-[#9B968D] tabular-nums">
              Node {String(node.order).padStart(2, '0')} · {node.stage}
            </div>
            <h2 className="text-base font-semibold text-[#F2F0EC] leading-snug">
              {node.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-[#8E8B84] mt-0.5">
              <span>{node.agentModel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{node.lastDurationMs}ms avg</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close node inspector"
          className="p-2 text-[#9B968D] hover:text-white border border-transparent hover:border-white/15 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Live Checkpoint Callout if paused here */}
        {isCurrentRunCheckpoint && (
          <div className="border border-[#EA6A2A]/60 bg-[#EA6A2A]/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-[#EA6A2A]">
                Human-in-the-Loop Policy · {activeRun.skillName}
              </span>
              <span className="text-[#EAE7E1]">Paused for rep sign-off</span>
            </div>
            <p className="text-xs text-[#D5D1C8] leading-relaxed">
              This SalesChamp action requires human approval via the Policy Gateway before dispatching proposals, sending customer emails via Microsoft Graph, or writing to Salesforce / Dynamics 365.
            </p>
            <button
              type="button"
              onClick={onApproveCheckpoint}
              className="w-full py-2 px-4 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Approve Checkpoint &amp; Resume Workflow
            </button>
          </div>
        )}

        {/* Node Payload & Telemetry */}
        <section className="space-y-2.5">
          <p className="text-xs text-[#B8B4AC] leading-relaxed">{node.description}</p>
          <div className="grid grid-cols-1 gap-2 border-t border-b border-white/10 py-3 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-[#8E8B84] shrink-0">Input</span>
              <span className="font-mono text-[#EAE7E1] text-right truncate">
                {node.inputSummary}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#8E8B84] shrink-0">Output</span>
              <span className="font-mono text-[#EAE7E1] text-right truncate">
                {node.outputArtifact}
              </span>
            </div>
          </div>
        </section>

        {/* Collaborative Rubric Consensus Summary */}
        <section className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9B968D]">
              Collaborative Consensus
            </h3>
            <span
              data-testid="node-consensus-label"
              className={`text-xs font-mono font-medium ${
                consensus.consensusLabel === 'Approved'
                  ? 'text-emerald-400'
                  : consensus.consensusLabel === 'Revision Requested' ||
                    consensus.consensusLabel === 'Flagged'
                  ? 'text-[#EA6A2A]'
                  : 'text-[#B8B4AC]'
              }`}
            >
              {consensus.consensusLabel}
            </span>
          </div>

          <div className="grid grid-cols-4 border border-white/10 divide-x divide-white/10 text-center py-2.5">
            <div>
              <div className="text-sm font-mono font-semibold text-[#F2F0EC] tabular-nums">
                {consensus.averageScore > 0 ? `${consensus.averageScore}/5` : '—'}
              </div>
              <div className="text-[10px] text-[#8E8B84] mt-0.5">Rubric</div>
            </div>
            <div>
              <div className="text-sm font-mono font-semibold text-emerald-400 tabular-nums">
                {consensus.approvalCount}
              </div>
              <div className="text-[10px] text-[#8E8B84] mt-0.5">Approved</div>
            </div>
            <div>
              <div className="text-sm font-mono font-semibold text-[#EA6A2A] tabular-nums">
                {consensus.revisionCount}
              </div>
              <div className="text-[10px] text-[#8E8B84] mt-0.5">Revisions</div>
            </div>
            <div>
              <div className="text-sm font-mono font-semibold text-[#F2F0EC] tabular-nums">
                {consensus.unresolvedCount}
              </div>
              <div className="text-[10px] text-[#8E8B84] mt-0.5">Open</div>
            </div>
          </div>
        </section>

        {/* Feedback Composer */}
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="feedback-message"
              className="text-xs font-semibold uppercase tracking-wider text-[#9B968D]"
            >
              Submit Community Review
            </label>
          </div>

          {/* Verdict Segmented Selector */}
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Review verdict">
            <button
              type="button"
              onClick={() => setVerdict('approve')}
              aria-pressed={verdict === 'approve'}
              className={`py-1.5 px-2 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                verdict === 'approve'
                  ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 text-[#9B968D] hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Approve
            </button>
            <button
              type="button"
              onClick={() => setVerdict('revision')}
              aria-pressed={verdict === 'revision'}
              className={`py-1.5 px-2 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                verdict === 'revision'
                  ? 'border-[#EA6A2A] bg-[#EA6A2A]/15 text-[#EA6A2A]'
                  : 'border-white/10 text-[#9B968D] hover:text-white'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              Revise
            </button>
            <button
              type="button"
              onClick={() => setVerdict('flag')}
              aria-pressed={verdict === 'flag'}
              className={`py-1.5 px-2 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                verdict === 'flag'
                  ? 'border-rose-500/70 bg-rose-500/15 text-rose-300'
                  : 'border-white/10 text-[#9B968D] hover:text-white'
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              Flag
            </button>
          </div>

          {/* Rubric Score Controls */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <label htmlFor="score-accuracy" className="block text-[#8E8B84] mb-1">
                Accuracy ({accuracy}/5)
              </label>
              <input
                id="score-accuracy"
                type="range"
                min={1}
                max={5}
                value={accuracy}
                onChange={(e) => setAccuracy(Number(e.target.value))}
                className="w-full accent-[#EA6A2A] cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="score-clarity" className="block text-[#8E8B84] mb-1">
                Clarity ({clarity}/5)
              </label>
              <input
                id="score-clarity"
                type="range"
                min={1}
                max={5}
                value={clarity}
                onChange={(e) => setClarity(Number(e.target.value))}
                className="w-full accent-[#EA6A2A] cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="score-safety" className="block text-[#8E8B84] mb-1">
                Safety ({safety}/5)
              </label>
              <input
                id="score-safety"
                type="range"
                min={1}
                max={5}
                value={safety}
                onChange={(e) => setSafety(Number(e.target.value))}
                className="w-full accent-[#EA6A2A] cursor-pointer"
              />
            </div>
          </div>

          <textarea
            id="feedback-message"
            rows={3}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={`Add rubric feedback for ${node.title}...`}
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#68645D] focus:outline-none focus:border-[#EA6A2A]"
          />

          {validationError && (
            <p role="alert" className="text-xs text-[#EA6A2A]">
              {validationError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-2 px-4 text-xs font-semibold bg-[#F2F0EC] text-[#060607] hover:bg-[#EA6A2A] hover:text-[#060607] transition-colors cursor-pointer"
          >
            Post Feedback
          </button>
        </form>

        {/* Thread List */}
        <section className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9B968D]">
              Feedback Thread
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#8E8B84]">
              {node.feedback.length} {node.feedback.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {node.feedback.length === 0 ? (
            <div className="border border-white/10 bg-[#08080A] p-4 text-xs text-[#8E8B84]">
              No collaborative reviews yet on this node. Post the first rubric note above.
            </div>
          ) : (
            <div className="space-y-2.5">
              {node.feedback.map((item) => {
                const avg = item.rubricRating
                  ? (
                      (item.rubricRating.accuracy +
                        item.rubricRating.clarity +
                        item.rubricRating.safety) /
                      3
                    ).toFixed(1)
                  : null;

                return (
                  <article
                    key={item.id}
                    className={`border p-3 space-y-2 ${
                      item.resolved
                        ? 'border-white/8 bg-[#08080A]'
                        : 'border-white/20 bg-[#11100F]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-[#F2F0EC] truncate">
                          {item.author}
                        </span>
                        <span className="text-[#8E8B84] truncate">· {item.role}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#8E8B84] shrink-0">
                        {item.createdAt}
                      </span>
                    </div>

                    <p className="text-xs text-[#D8D4CC] leading-relaxed">{item.message}</p>

                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <div className="flex items-center gap-2 font-mono">
                        <span
                          className={
                            item.verdict === 'approve'
                              ? 'text-emerald-400'
                              : item.verdict === 'revision'
                              ? 'text-[#EA6A2A]'
                              : 'text-rose-400'
                          }
                        >
                          {item.verdict === 'approve'
                            ? 'Approved'
                            : item.verdict === 'revision'
                            ? 'Needs Revision'
                            : 'Flagged'}
                        </span>
                        {avg && (
                          <>
                            <span className="text-white/20" aria-hidden="true">·</span>
                            <span className="text-[#9B968D] tabular-nums">{avg}/5</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleUpvote(node.id, item.id)}
                          aria-label={`Upvote feedback by ${item.author}`}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                            item.upvotedByMe
                              ? 'border-[#EA6A2A]/70 text-[#EA6A2A]'
                              : 'border-white/10 text-[#9B968D] hover:text-white'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                          {item.upvotes}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleResolve(node.id, item.id)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-white/10 text-[11px] text-[#9B968D] hover:text-white transition-colors cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          {item.resolved ? 'Resolved' : 'Resolve'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
