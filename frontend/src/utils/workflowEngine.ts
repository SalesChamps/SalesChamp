import type {
  FeedbackComment,
  FeedbackVerdict,
  RoutineItem,
  RubricRating,
  SkillHealthStatus,
  SkillItem,
  UserProfile,
  WorkflowNode,
  WorkflowRun,
} from '../types/os';

export interface RubricConsensus {
  consensusLabel: 'Approved' | 'Revision Requested' | 'Flagged' | 'Pending Review';
  approvalCount: number;
  revisionCount: number;
  flagCount: number;
  unresolvedCount: number;
  averageScore: number;
  totalReviews: number;
}

export function calculateRubricConsensus(feedback: FeedbackComment[]): RubricConsensus {
  if (feedback.length === 0) {
    return {
      consensusLabel: 'Pending Review',
      approvalCount: 0,
      revisionCount: 0,
      flagCount: 0,
      unresolvedCount: 0,
      averageScore: 0,
      totalReviews: 0,
    };
  }

  let approvalCount = 0;
  let revisionCount = 0;
  let flagCount = 0;
  let unresolvedCount = 0;
  let scoreSum = 0;
  let scoredEntries = 0;

  for (const item of feedback) {
    if (item.verdict === 'approve') approvalCount += 1;
    if (item.verdict === 'revision') revisionCount += 1;
    if (item.verdict === 'flag') flagCount += 1;
    if (!item.resolved && item.verdict !== 'approve') unresolvedCount += 1;

    if (item.rubricRating) {
      const avg =
        (item.rubricRating.accuracy + item.rubricRating.clarity + item.rubricRating.safety) / 3;
      scoreSum += avg;
      scoredEntries += 1;
    }
  }

  let consensusLabel: RubricConsensus['consensusLabel'] = 'Pending Review';
  if (flagCount > 0 && unresolvedCount > 0) {
    consensusLabel = 'Flagged';
  } else if (revisionCount > approvalCount && unresolvedCount > 0) {
    consensusLabel = 'Revision Requested';
  } else if (approvalCount > 0 && unresolvedCount === 0) {
    consensusLabel = 'Approved';
  } else if (revisionCount > 0 && unresolvedCount > 0) {
    consensusLabel = 'Revision Requested';
  } else if (approvalCount > 0) {
    consensusLabel = 'Approved';
  }

  const averageScore = scoredEntries > 0 ? Number((scoreSum / scoredEntries).toFixed(1)) : 0;

  return {
    consensusLabel,
    approvalCount,
    revisionCount,
    flagCount,
    unresolvedCount,
    averageScore,
    totalReviews: feedback.length,
  };
}

export function createWorkflowRunFromSkill(
  skill: SkillItem,
  nodes: WorkflowNode[],
  startedAtLabel: string,
  runId = `run-${Date.now()}`
): WorkflowRun {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const validNodeIds = skill.nodeSequence.filter((id) => nodeMap.has(id));
  const fallbackIds = validNodeIds.length > 0 ? validNodeIds : nodes.slice(0, 5).map((n) => n.id);

  return {
    id: runId,
    skillId: skill.id,
    skillName: skill.command,
    model: `${skill.model} · ${skill.effort}`,
    status: 'running',
    currentStepIndex: 0,
    startedAt: startedAtLabel,
    steps: fallbackIds.map((nodeId, idx) => {
      const node = nodeMap.get(nodeId);
      return {
        nodeId,
        status: idx === 0 ? 'running' : 'queued',
        startedAt: idx === 0 ? startedAtLabel : undefined,
        durationMs: idx === 0 ? undefined : node?.lastDurationMs,
        summary: node
          ? idx === 0
            ? `Executing ${node.title}...`
            : `Queued: ${node.title}`
          : 'Queued step',
      };
    }),
  };
}

export function advanceWorkflowRun(
  run: WorkflowRun,
  nodes: WorkflowNode[],
  elapsedMs = 640
): { nextRun: WorkflowRun; completedNodeId: string | null; activeNodeId: string | null } {
  if (run.status !== 'running' || run.steps.length === 0) {
    const active = run.steps[run.currentStepIndex]?.nodeId ?? null;
    return { nextRun: run, completedNodeId: null, activeNodeId: active };
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const idx = run.currentStepIndex;
  const currentStep = run.steps[idx];

  if (!currentStep) {
    return {
      nextRun: { ...run, status: 'completed' },
      completedNodeId: null,
      activeNodeId: null,
    };
  }

  const currentNode = nodeMap.get(currentStep.nodeId);

  // If current step requires collaborative review and hasn't been approved yet, pause at checkpoint
  if (currentNode?.requiresReview && currentStep.status === 'running') {
    const updatedSteps = run.steps.map((step, i) =>
      i === idx
        ? {
            ...step,
            status: 'awaiting_review' as const,
            summary: `Awaiting community rubric review on ${currentNode.title}`,
          }
        : step
    );
    return {
      nextRun: {
        ...run,
        status: 'paused_for_review',
        steps: updatedSteps,
      },
      completedNodeId: null,
      activeNodeId: currentStep.nodeId,
    };
  }

  const nextIdx = idx + 1;
  const isFinalStep = nextIdx >= run.steps.length;

  const updatedSteps = run.steps.map((step, i) => {
    if (i === idx) {
      return {
        ...step,
        status: 'completed' as const,
        durationMs: currentNode?.lastDurationMs ?? elapsedMs,
        summary: currentNode ? `Completed ${currentNode.title}` : 'Completed step',
      };
    }
    if (!isFinalStep && i === nextIdx) {
      const nextNode = nodeMap.get(step.nodeId);
      return {
        ...step,
        status: 'running' as const,
        summary: nextNode ? `Executing ${nextNode.title}...` : 'Executing step...',
      };
    }
    return step;
  });

  if (isFinalStep) {
    return {
      nextRun: {
        ...run,
        status: 'completed',
        steps: updatedSteps,
      },
      completedNodeId: currentStep.nodeId,
      activeNodeId: null,
    };
  }

  return {
    nextRun: {
      ...run,
      status: 'running',
      currentStepIndex: nextIdx,
      steps: updatedSteps,
    },
    completedNodeId: currentStep.nodeId,
    activeNodeId: run.steps[nextIdx].nodeId,
  };
}

export function approveCheckpointAndResume(run: WorkflowRun, nodes: WorkflowNode[]): WorkflowRun {
  if (run.status !== 'paused_for_review') {
    return run;
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const idx = run.currentStepIndex;
  const nextIdx = idx + 1;
  const isFinalStep = nextIdx >= run.steps.length;

  const updatedSteps = run.steps.map((step, i) => {
    if (i === idx) {
      const node = nodeMap.get(step.nodeId);
      return {
        ...step,
        status: 'completed' as const,
        durationMs: node?.lastDurationMs ?? 480,
        summary: node ? `Approved & completed ${node.title}` : 'Approved & completed',
      };
    }
    if (!isFinalStep && i === nextIdx) {
      const nextNode = nodeMap.get(step.nodeId);
      return {
        ...step,
        status: 'running' as const,
        summary: nextNode ? `Executing ${nextNode.title}...` : 'Executing step...',
      };
    }
    return step;
  });

  return {
    ...run,
    status: isFinalStep ? 'completed' : 'running',
    currentStepIndex: isFinalStep ? idx : nextIdx,
    steps: updatedSteps,
  };
}

export function addFeedbackToNode(
  nodes: WorkflowNode[],
  nodeId: string,
  payload: {
    author: string;
    role: string;
    verdict: FeedbackVerdict;
    message: string;
    rubricRating: RubricRating;
    createdAt: string;
  }
): WorkflowNode[] {
  const trimmed = payload.message.trim();
  if (!trimmed) return nodes;

  const newEntry: FeedbackComment = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: payload.author,
    role: payload.role,
    verdict: payload.verdict,
    message: trimmed,
    createdAt: payload.createdAt,
    upvotes: 1,
    upvotedByMe: true,
    resolved: payload.verdict === 'approve',
    rubricRating: payload.rubricRating,
  };

  return nodes.map((node) => {
    if (node.id !== nodeId) return node;
    const updatedFeedback = [newEntry, ...node.feedback];
    const consensus = calculateRubricConsensus(updatedFeedback);
    let nextStatus = node.status;
    if (payload.verdict === 'approve' && consensus.unresolvedCount === 0) {
      nextStatus = 'approved';
    } else if (payload.verdict === 'revision' || payload.verdict === 'flag') {
      nextStatus = 'needs_revision';
    }
    return {
      ...node,
      status: nextStatus,
      feedback: updatedFeedback,
    };
  });
}

export function toggleFeedbackUpvote(
  nodes: WorkflowNode[],
  nodeId: string,
  feedbackId: string
): WorkflowNode[] {
  return nodes.map((node) => {
    if (node.id !== nodeId) return node;
    return {
      ...node,
      feedback: node.feedback.map((item) => {
        if (item.id !== feedbackId) return item;
        const already = Boolean(item.upvotedByMe);
        return {
          ...item,
          upvotedByMe: !already,
          upvotes: already ? Math.max(0, item.upvotes - 1) : item.upvotes + 1,
        };
      }),
    };
  });
}

export function resolveFeedbackComment(
  nodes: WorkflowNode[],
  nodeId: string,
  feedbackId: string
): WorkflowNode[] {
  return nodes.map((node) => {
    if (node.id !== nodeId) return node;
    const updatedFeedback = node.feedback.map((item) =>
      item.id === feedbackId ? { ...item, resolved: !item.resolved } : item
    );
    const consensus = calculateRubricConsensus(updatedFeedback);
    return {
      ...node,
      status:
        consensus.unresolvedCount === 0 && consensus.approvalCount > 0
          ? 'approved'
          : node.status,
      feedback: updatedFeedback,
    };
  });
}

export function searchWorkspaceEntities(
  query: string,
  data: {
    nodes: WorkflowNode[];
    skills: SkillItem[];
  }
): {
  matchedNodes: WorkflowNode[];
  matchedSkills: SkillItem[];
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      matchedNodes: data.nodes.slice(0, 6),
      matchedSkills: data.skills,
    };
  }

  return {
    matchedNodes: data.nodes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.stage.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.agentModel.toLowerCase().includes(q)
    ),
    matchedSkills: data.skills.filter(
      (s) =>
        s.command.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q)
    ),
  };
}

export interface QuarterRow {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  cells: Array<{ index: number; isToday: boolean; isPast: boolean }>;
}

export function buildQuarterMatrix(weekOfYear: number): QuarterRow[] {
  const quarters: Array<'Q1' | 'Q2' | 'Q3' | 'Q4'> = ['Q1', 'Q2', 'Q3', 'Q4'];
  const clampedWeek = Math.max(1, Math.min(52, weekOfYear));

  return quarters.map((quarter, qIdx) => {
    const startWeek = qIdx * 13 + 1;
    const cells = Array.from({ length: 13 }, (_, offset) => {
      const w = startWeek + offset;
      return {
        index: w,
        isToday: w === clampedWeek,
        isPast: w < clampedWeek,
      };
    });
    return { quarter, cells };
  });
}

export function formatClockParts(date: Date): {
  timeText: string;
  dateLabel: string;
  weekNumber: number;
  hours24: number;
  minutes: number;
  seconds: number;
} {
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  const period = hours24 >= 12 ? 'pm' : 'am';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const pad = (n: number) => String(n).padStart(2, '0');

  const timeText = `${pad(hours12)}:${pad(minutes)}:${pad(seconds)} ${period}`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const diffDays = Math.floor((date.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
  const weekNumber = Math.max(1, Math.min(52, Math.ceil((diffDays + startOfYear.getDay() + 1) / 7)));

  const dateLabel = `Wk${pad(weekNumber)} | ${months[date.getMonth()]} ${pad(date.getDate())} ${date.getFullYear()} (${days[date.getDay()]})`;

  return {
    timeText,
    dateLabel,
    weekNumber,
    hours24,
    minutes,
    seconds,
  };
}

export function updateSkillSettings(
  skills: SkillItem[],
  skillId: string,
  patch: Partial<Pick<SkillItem, 'model' | 'effort' | 'requiresApproval' | 'description' | 'ragNamespace'>>
): SkillItem[] {
  return skills.map((skill) => (skill.id === skillId ? { ...skill, ...patch } : skill));
}

export function filterLeads<
  T extends {
    company: string;
    industry: string;
    location: string;
    source: string;
    techStack: string[];
  }
>(leads: T[], query: string, sourceFilter: string): T[] {
  const q = query.trim().toLowerCase();
  return leads.filter((lead) => {
    const sourceOk = sourceFilter === 'ALL' || lead.source === sourceFilter;
    if (!sourceOk) return false;
    if (!q) return true;
    return (
      lead.company.toLowerCase().includes(q) ||
      lead.industry.toLowerCase().includes(q) ||
      lead.location.toLowerCase().includes(q) ||
      lead.techStack.some((t) => t.toLowerCase().includes(q))
    );
  });
}

export function resolveCrmConflict<
  T extends { id: string; syncState: string; dynamicsId: string; lastSynced: string }
>(records: T[], recordId: string): T[] {
  return records.map((rec) =>
    rec.id === recordId
      ? {
          ...rec,
          syncState: 'Synchronized',
          dynamicsId: rec.dynamicsId.replace(' (Dup)', ''),
          lastSynced: 'Just now',
        }
      : rec
  );
}

export function calculatePipelineTotals(
  deals: Array<{ published: boolean; valueLabel: string }>
): {
  totalValue: number;
  syncedOpportunitiesCount: number;
  activeDealsCount: number;
} {
  let totalValue = 0;
  let syncedOpportunitiesCount = 0;
  for (const d of deals) {
    const numeric = Number(d.valueLabel.replace(/[^0-9.]/g, '')) || 0;
    totalValue += numeric;
    if (d.published) syncedOpportunitiesCount += 1;
  }
  return {
    totalValue,
    syncedOpportunitiesCount,
    activeDealsCount: deals.length,
  };
}

export function resolveSkillHealthStatus(
  skill: Pick<SkillItem, 'id' | 'healthStatus'>,
  activeSkillId: string,
  activeRunStatus?: WorkflowRun['status'],
  activeBatchSkillIds?: string[]
): SkillHealthStatus {
  const isTargetedByRun =
    skill.id === activeSkillId || Boolean(activeBatchSkillIds?.includes(skill.id));
  const isCurrentRunActive =
    isTargetedByRun && (activeRunStatus === undefined || activeRunStatus !== 'completed');

  if (isCurrentRunActive) return 'active';
  if (skill.healthStatus === 'error') return 'error';
  if (isTargetedByRun && activeRunStatus === 'completed') return 'idle';
  return skill.healthStatus === 'active' ? 'idle' : skill.healthStatus ?? 'idle';
}

export function applySkillRunHealth(skills: SkillItem[], runningSkillId: string): SkillItem[] {
  return applyBatchSkillRunHealth(skills, [runningSkillId]);
}

export function applyBatchSkillRunHealth(
  skills: SkillItem[],
  runningSkillIds: string[]
): SkillItem[] {
  const runningSet = new Set(runningSkillIds);
  const isBatch = runningSet.size > 1;
  return skills.map((skill) => {
    if (runningSet.has(skill.id)) {
      return {
        ...skill,
        healthStatus: 'active',
        healthMessage: isBatch
          ? `Batch workflow active (${runningSet.size} skills)`
          : 'Agent execution started · streaming trace',
        lastRunLabel: 'Running',
      };
    }
    if (skill.healthStatus === 'active') {
      return {
        ...skill,
        healthStatus: 'idle',
      };
    }
    return skill;
  });
}

export function createBatchWorkflowRun(
  selectedSkills: SkillItem[],
  nodes: WorkflowNode[],
  startedAtLabel: string,
  runId = `batch-${Date.now()}`
): WorkflowRun | null {
  if (selectedSkills.length === 0) return null;
  if (selectedSkills.length === 1) {
    return createWorkflowRunFromSkill(selectedSkills[0], nodes, startedAtLabel, runId);
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const mergedNodeIds: string[] = [];
  const seen = new Set<string>();

  for (const sk of selectedSkills) {
    for (const nid of sk.nodeSequence) {
      if (nodeMap.has(nid) && !seen.has(nid)) {
        seen.add(nid);
        mergedNodeIds.push(nid);
      }
    }
  }

  const fallbackIds =
    mergedNodeIds.length > 0 ? mergedNodeIds : nodes.slice(0, 5).map((n) => n.id);
  const models = Array.from(new Set(selectedSkills.map((s) => s.model))).join(' + ');

  return {
    id: runId,
    skillId: selectedSkills[0].id,
    skillName: `Batch (${selectedSkills.length} skills)`,
    model: models,
    status: 'running',
    currentStepIndex: 0,
    startedAt: startedAtLabel,
    batchSkillIds: selectedSkills.map((s) => s.id),
    steps: fallbackIds.map((nodeId, idx) => {
      const node = nodeMap.get(nodeId);
      return {
        nodeId,
        status: idx === 0 ? 'running' : 'queued',
        startedAt: idx === 0 ? startedAtLabel : undefined,
        durationMs: idx === 0 ? undefined : node?.lastDurationMs,
        summary: node
          ? idx === 0
            ? `Executing ${node.title}...`
            : `Queued: ${node.title}`
          : 'Queued step',
      };
    }),
  };
}

export function deleteSkillsByIds(skills: SkillItem[], idsToDelete: string[]): SkillItem[] {
  if (idsToDelete.length === 0) return skills;
  const removeSet = new Set(idsToDelete);
  return skills.filter((s) => !removeSet.has(s.id));
}

export interface SkillStepMetric {
  nodeId: string;
  title: string;
  stage: string;
  agentModel: string;
  durationMs: number;
  status: string;
}

export interface SkillLastRunMetric {
  id: string;
  command: string;
  department: string;
  model: string;
  effort: SkillItem['effort'];
  healthStatus: SkillHealthStatus;
  healthMessage: string;
  lastRunLabel: string;
  runStateLabel: 'Live Run' | 'Awaiting HITL' | 'Completed' | 'Alert' | 'Idle';
  stepCount: number;
  completedSteps: number;
  totalDurationMs: number;
  avgStepMs: number;
  slowestNodeTitle: string;
  slowestNodeMs: number;
  hitlGateCount: number;
  rubricScore: number;
  reviewCount: number;
  unresolvedFlags: number;
  linkedRoutineSummary: string;
  ragNamespace: string;
  requiresApproval: boolean;
  stepBreakdown: SkillStepMetric[];
}

export interface SkillPerformanceReport {
  reportId: string;
  generatedAtLabel: string;
  workspaceOwner: string;
  ownerRole: string;
  organization: string;
  crmWorkspace: string;
  emailConnector: string;
  activeRunName: string;
  activeRunStatus: WorkflowRun['status'];
  totalSkills: number;
  activeCount: number;
  idleCount: number;
  errorCount: number;
  totalPipelineMs: number;
  avgSkillLatencyMs: number;
  avgRubricScore: number;
  totalReviews: number;
  totalUnresolvedFlags: number;
  totalHitlGates: number;
  skills: SkillLastRunMetric[];
}

export function buildSkillPerformanceReport(params: {
  skills: SkillItem[];
  nodes: WorkflowNode[];
  activeRun: WorkflowRun;
  routines: RoutineItem[];
  profile: UserProfile;
  generatedAt?: Date;
}): SkillPerformanceReport {
  const { skills, nodes, activeRun, routines, profile, generatedAt = new Date() } = params;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const activeStepMap = new Map(activeRun.steps.map((s) => [s.nodeId, s]));

  let activeCount = 0;
  let idleCount = 0;
  let errorCount = 0;
  let totalPipelineMs = 0;
  let rubricScoreSum = 0;
  let rubricSkillCount = 0;
  let totalReviews = 0;
  let totalUnresolvedFlags = 0;
  let totalHitlGates = 0;

  const skillMetrics: SkillLastRunMetric[] = skills.map((skill) => {
    const healthStatus = resolveSkillHealthStatus(
      skill,
      activeRun.skillId,
      activeRun.status,
      activeRun.batchSkillIds
    );
    if (healthStatus === 'active') activeCount += 1;
    else if (healthStatus === 'error') errorCount += 1;
    else idleCount += 1;

    const isTargetedByActiveRun =
      skill.id === activeRun.skillId || Boolean(activeRun.batchSkillIds?.includes(skill.id));

    const resolvedNodes = skill.nodeSequence
      .map((id) => nodeMap.get(id))
      .filter((n): n is WorkflowNode => Boolean(n));

    let completedSteps = 0;
    let totalDurationMs = 0;
    let slowestNodeTitle = '—';
    let slowestNodeMs = 0;
    let hitlGateCount = 0;
    const allFeedback: FeedbackComment[] = [];

    const stepBreakdown: SkillStepMetric[] = resolvedNodes.map((node) => {
      const liveStep = isTargetedByActiveRun ? activeStepMap.get(node.id) : undefined;
      const stepDurationMs =
        liveStep?.durationMs !== undefined ? liveStep.durationMs : node.lastDurationMs;
      const stepStatus = liveStep ? liveStep.status : node.status;

      totalDurationMs += stepDurationMs;
      if (stepDurationMs >= slowestNodeMs) {
        slowestNodeMs = stepDurationMs;
        slowestNodeTitle = node.title;
      }

      if (isTargetedByActiveRun) {
        if (liveStep?.status === 'completed') {
          completedSteps += 1;
        }
      } else if (healthStatus !== 'error') {
        completedSteps += 1;
      }

      if (node.requiresReview) {
        hitlGateCount += 1;
      }

      if (node.feedback.length > 0) {
        allFeedback.push(...node.feedback);
      }

      return {
        nodeId: node.id,
        title: node.title,
        stage: node.stage,
        agentModel: node.agentModel,
        durationMs: stepDurationMs,
        status: stepStatus,
      };
    });

    if (hitlGateCount === 0 && skill.requiresApproval) {
      hitlGateCount = 1;
    }

    const consensus = calculateRubricConsensus(allFeedback);
    if (consensus.averageScore > 0) {
      rubricScoreSum += consensus.averageScore;
      rubricSkillCount += 1;
    }

    totalPipelineMs += totalDurationMs;
    totalReviews += consensus.totalReviews;
    totalUnresolvedFlags += consensus.unresolvedCount;
    totalHitlGates += hitlGateCount;

    const stepCount = resolvedNodes.length;
    const avgStepMs = stepCount > 0 ? Math.round(totalDurationMs / stepCount) : 0;

    let runStateLabel: SkillLastRunMetric['runStateLabel'] = 'Idle';
    if (healthStatus === 'error') {
      runStateLabel = 'Alert';
    } else if (isTargetedByActiveRun) {
      if (activeRun.status === 'paused_for_review') runStateLabel = 'Awaiting HITL';
      else if (activeRun.status === 'completed') runStateLabel = 'Completed';
      else runStateLabel = 'Live Run';
    } else if (skill.lastRunLabel && skill.lastRunLabel !== 'Never') {
      runStateLabel = 'Completed';
    }

    const linkedRoutines = routines.filter((r) => r.skillId === skill.id);
    const linkedRoutineSummary =
      linkedRoutines.length > 0
        ? linkedRoutines.map((r) => `${r.name} (${r.time} · ${r.status})`).join('; ')
        : 'On-demand manual trigger';

    return {
      id: skill.id,
      command: skill.command,
      department: skill.department ?? 'General',
      model: skill.model,
      effort: skill.effort,
      healthStatus,
      healthMessage:
        skill.healthMessage ||
        (healthStatus === 'error'
          ? 'Attention required on downstream connector'
          : healthStatus === 'active'
          ? 'Active pipeline execution in progress'
          : 'Last execution finished within SLA bounds'),
      lastRunLabel: skill.lastRunLabel || 'Not yet executed',
      runStateLabel,
      stepCount,
      completedSteps,
      totalDurationMs,
      avgStepMs,
      slowestNodeTitle,
      slowestNodeMs,
      hitlGateCount,
      rubricScore: consensus.averageScore,
      reviewCount: consensus.totalReviews,
      unresolvedFlags: consensus.unresolvedCount,
      linkedRoutineSummary,
      ragNamespace: skill.ragNamespace ?? 'default_workspace',
      requiresApproval: Boolean(skill.requiresApproval),
      stepBreakdown,
    };
  });

  const pad = (n: number) => String(n).padStart(2, '0');
  const reportId = `SC-RPT-${generatedAt.getFullYear()}${pad(generatedAt.getMonth() + 1)}${pad(
    generatedAt.getDate()
  )}-${pad(generatedAt.getHours())}${pad(generatedAt.getMinutes())}`;

  const generatedAtLabel = generatedAt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    reportId,
    generatedAtLabel,
    workspaceOwner: profile.name,
    ownerRole: profile.role,
    organization: profile.organization,
    crmWorkspace: profile.crmWorkspace,
    emailConnector: profile.emailConnector,
    activeRunName: activeRun.skillName,
    activeRunStatus: activeRun.status,
    totalSkills: skillMetrics.length,
    activeCount,
    idleCount,
    errorCount,
    totalPipelineMs,
    avgSkillLatencyMs:
      skillMetrics.length > 0 ? Math.round(totalPipelineMs / skillMetrics.length) : 0,
    avgRubricScore:
      rubricSkillCount > 0 ? Number((rubricScoreSum / rubricSkillCount).toFixed(2)) : 0,
    totalReviews,
    totalUnresolvedFlags,
    totalHitlGates,
    skills: skillMetrics,
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatSkillPerformanceCsv(report: SkillPerformanceReport): string {
  const headers = [
    'Report ID',
    'Generated At',
    'Skill Command',
    'Department',
    'Model',
    'Effort',
    'Health Status',
    'Run State',
    'Last Run',
    'Completed Steps',
    'Total Steps',
    'Total Latency (ms)',
    'Avg Step Latency (ms)',
    'Bottleneck Node',
    'Bottleneck Latency (ms)',
    'HITL Gates',
    'Rubric Score (/5)',
    'Review Count',
    'Unresolved Flags',
    'RAG Namespace',
    'Linked Routine',
    'Diagnostic Note',
  ];

  const rows = report.skills.map((skill) =>
    [
      report.reportId,
      report.generatedAtLabel,
      skill.command,
      skill.department,
      skill.model,
      skill.effort,
      skill.healthStatus,
      skill.runStateLabel,
      skill.lastRunLabel,
      skill.completedSteps,
      skill.stepCount,
      skill.totalDurationMs,
      skill.avgStepMs,
      skill.slowestNodeTitle,
      skill.slowestNodeMs,
      skill.hitlGateCount,
      skill.rubricScore > 0 ? skill.rubricScore.toFixed(1) : 'N/A',
      skill.reviewCount,
      skill.unresolvedFlags,
      skill.ragNamespace,
      skill.linkedRoutineSummary,
      skill.healthMessage,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
