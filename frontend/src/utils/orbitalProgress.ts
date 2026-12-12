import type { WorkflowNode, WorkflowRun } from '../types/os';

export const STEP_DURATION_MS = 1450;
export const RING_START_ANGLE = -Math.PI / 2; // 12 o'clock chronograph origin

export interface SubAgentArcSegment {
  stepIndex: number;
  nodeId: string;
  label: string;
  startAngle: number;
  endAngle: number;
  status: 'completed' | 'active' | 'pending';
  fillFraction: number;
}

export interface OrbitalTimelineState {
  totalSteps: number;
  completedSteps: number;
  activeStepIndex: number;
  currentTaskFillFraction: number;
  overallProgress: number; // 0..1
  overallPercent: number; // 0..100 integer
  completedEndAngle: number;
  activeSliceStartAngle: number;
  activeSliceEndAngle: number;
  activeFillEndAngle: number;
  activeSubAgentLabel: string;
  subAgentSegments: SubAgentArcSegment[];
}

const STAGE_SUBAGENT_LABELS: Record<WorkflowNode['stage'], string> = {
  trigger: 'Trigger Sub-Agent',
  ingest: 'RAG Ingest Sub-Agent',
  synthesize: 'Drafting Sub-Agent',
  review: 'Approval Guard Sub-Agent',
  dispatch: 'Delivery & CRM Sub-Agent',
};

export function resolveSubAgentLabel(node: WorkflowNode | undefined, fallbackIndex: number): string {
  if (!node) return `Sub-Agent ${fallbackIndex + 1}`;
  return STAGE_SUBAGENT_LABELS[node.stage] ?? node.title;
}

/**
 * Computes the continuous clock-like angular fill state for the primary agent ring
 * and the lighter-colored inner sub-agent ring.
 */
export function computeOrbitalTimelineState(
  run: WorkflowRun,
  nodes: WorkflowNode[],
  elapsedInStepMs: number,
  isAutoStepping: boolean,
  stepDurationMs: number = STEP_DURATION_MS
): OrbitalTimelineState {
  const totalSteps = Math.max(1, run.steps.length);
  const completedSteps = run.steps.filter((s) => s.status === 'completed').length;
  const activeStepIndex = Math.max(0, Math.min(totalSteps - 1, run.currentStepIndex));

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const sliceSpan = (Math.PI * 2) / totalSteps;

  let currentTaskFillFraction = 0;
  if (run.status === 'completed' || completedSteps >= totalSteps) {
    currentTaskFillFraction = 1;
  } else if (run.status === 'paused_for_review') {
    // Partially filled awaiting human sign-off so the partial progress state is immediately clear
    currentTaskFillFraction = 0.62;
  } else if (run.status === 'running') {
    const safeElapsed = Math.max(0, elapsedInStepMs);
    const raw = isAutoStepping ? safeElapsed / Math.max(200, stepDurationMs) : 0.45;
    // Ease smoothly from 8% -> 98% over the step duration so the live fill is always visible
    currentTaskFillFraction = Math.max(0.08, Math.min(0.98, 0.08 + raw * 0.9));
  } else {
    currentTaskFillFraction = 0.25;
  }

  const isCompleted = run.status === 'completed' || completedSteps >= totalSteps;
  const overallProgress = isCompleted
    ? 1
    : Math.max(0, Math.min(1, (completedSteps + currentTaskFillFraction) / totalSteps));
  const overallPercent = Math.round(overallProgress * 100);

  const completedEndAngle = RING_START_ANGLE + (completedSteps / totalSteps) * Math.PI * 2;
  const activeSliceStartAngle = completedEndAngle;
  const activeSliceEndAngle = isCompleted
    ? RING_START_ANGLE + Math.PI * 2
    : activeSliceStartAngle + sliceSpan;
  const activeFillEndAngle = isCompleted
    ? RING_START_ANGLE + Math.PI * 2
    : activeSliceStartAngle + sliceSpan * currentTaskFillFraction;

  // Small angular breathing gap between sub-agent segments on the inner lighter ring
  const segmentGap = Math.min(0.055, sliceSpan * 0.1);

  const subAgentSegments: SubAgentArcSegment[] = run.steps.map((step, idx) => {
    const segStart = RING_START_ANGLE + idx * sliceSpan + segmentGap * 0.5;
    const segEnd = RING_START_ANGLE + (idx + 1) * sliceSpan - segmentGap * 0.5;
    const node = nodeById.get(step.nodeId);

    let status: SubAgentArcSegment['status'] = 'pending';
    let fillFraction = 0;
    if (step.status === 'completed' || isCompleted) {
      status = 'completed';
      fillFraction = 1;
    } else if (idx === activeStepIndex) {
      status = 'active';
      // Sub-agent runs slightly ahead/parallel inside the current task slice
      fillFraction = Math.min(1, Math.max(0.15, currentTaskFillFraction * 1.06));
    }

    return {
      stepIndex: idx,
      nodeId: step.nodeId,
      label: resolveSubAgentLabel(node, idx),
      startAngle: segStart,
      endAngle: Math.max(segStart + 0.02, segEnd),
      status,
      fillFraction,
    };
  });

  const activeNode = nodeById.get(run.steps[activeStepIndex]?.nodeId ?? '');
  const activeSubAgentLabel = resolveSubAgentLabel(activeNode, activeStepIndex);

  return {
    totalSteps,
    completedSteps,
    activeStepIndex,
    currentTaskFillFraction,
    overallProgress,
    overallPercent,
    completedEndAngle,
    activeSliceStartAngle,
    activeSliceEndAngle,
    activeFillEndAngle,
    activeSubAgentLabel,
    subAgentSegments,
  };
}
