import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFeedbackToNode,
  advanceWorkflowRun,
  approveCheckpointAndResume,
  buildQuarterMatrix,
  calculateRubricConsensus,
  createWorkflowRunFromSkill,
  formatClockParts,
  resolveFeedbackComment,
  searchWorkspaceEntities,
  toggleFeedbackUpvote,
} from './workflowEngine';
import type { SkillItem, WorkflowNode } from '../types/os';

const sampleNodes: WorkflowNode[] = [
  {
    id: 'n1',
    order: 1,
    title: 'Signal Listener',
    stage: 'trigger',
    icon: 'bolt',
    agentModel: 'Hermes Router',
    status: 'idle',
    lastDurationMs: 210,
    description: 'Captures incoming community prompts.',
    inputSummary: 'Webhook event stream',
    outputArtifact: 'Normalized trigger payload',
    feedback: [],
  },
  {
    id: 'n2',
    order: 2,
    title: 'Rubric Checkpoint',
    stage: 'review',
    icon: 'info',
    agentModel: 'Opus Reviewer',
    status: 'idle',
    requiresReview: true,
    lastDurationMs: 490,
    description: 'Community human-in-the-loop quality gate.',
    inputSummary: 'Draft synthesis artifact',
    outputArtifact: 'Verified rubric packet',
    feedback: [],
  },
  {
    id: 'n3',
    order: 3,
    title: 'Community Dispatch',
    stage: 'dispatch',
    icon: 'mail',
    agentModel: 'Sonnet Mailer',
    status: 'idle',
    lastDurationMs: 320,
    description: 'Publishes approved digest.',
    inputSummary: 'Approved packet',
    outputArtifact: 'Sent to subscribers',
    feedback: [],
  },
];

const sampleSkill: SkillItem = {
  id: 'sk-test',
  command: '/newsletter',
  model: 'OPUS',
  effort: 'XHIGH',
  description: 'Draft and review newsletter.',
  nodeSequence: ['n1', 'n2', 'n3'],
  lastRunLabel: '2h ago',
};

test('workflow run advances, pauses at review checkpoint, and resumes on approval', () => {
  const run = createWorkflowRunFromSkill(sampleSkill, sampleNodes, '02:42 PM', 'run-1');
  assert.equal(run.status, 'running');
  assert.equal(run.steps[0].status, 'running');

  // Step 1 -> moves from n1 (no review) to n2 (requiresReview)
  const step1 = advanceWorkflowRun(run, sampleNodes);
  assert.equal(step1.completedNodeId, 'n1');
  assert.equal(step1.activeNodeId, 'n2');
  assert.equal(step1.nextRun.currentStepIndex, 1);
  assert.equal(step1.nextRun.status, 'running');

  // Step 2 -> n2 requires review, so run pauses for collaborative review
  const step2 = advanceWorkflowRun(step1.nextRun, sampleNodes);
  assert.equal(step2.nextRun.status, 'paused_for_review');
  assert.equal(step2.nextRun.steps[1].status, 'awaiting_review');

  // Approve checkpoint -> resumes into n3
  const resumed = approveCheckpointAndResume(step2.nextRun, sampleNodes);
  assert.equal(resumed.status, 'running');
  assert.equal(resumed.currentStepIndex, 2);
  assert.equal(resumed.steps[1].status, 'completed');
  assert.equal(resumed.steps[2].status, 'running');

  // Step 3 -> finishes run
  const finalStep = advanceWorkflowRun(resumed, sampleNodes);
  assert.equal(finalStep.nextRun.status, 'completed');
  assert.equal(finalStep.nextRun.steps[2].status, 'completed');
});

test('collaborative feedback updates consensus, upvotes, and resolution cleanly', () => {
  const afterFlag = addFeedbackToNode(sampleNodes, 'n2', {
    author: 'Maya Lin',
    role: 'Reviewer',
    verdict: 'revision',
    message: 'Tighten the intro hook before dispatch.',
    rubricRating: { accuracy: 4, clarity: 3, safety: 5 },
    createdAt: 'Just now',
  });

  const nodeWithFlag = afterFlag.find((n) => n.id === 'n2')!;
  assert.equal(nodeWithFlag.status, 'needs_revision');
  assert.equal(nodeWithFlag.feedback.length, 1);

  const consensusBefore = calculateRubricConsensus(nodeWithFlag.feedback);
  assert.equal(consensusBefore.consensusLabel, 'Revision Requested');
  assert.equal(consensusBefore.unresolvedCount, 1);
  assert.equal(consensusBefore.averageScore, 4);

  const upvoted = toggleFeedbackUpvote(afterFlag, 'n2', nodeWithFlag.feedback[0].id);
  assert.equal(upvoted.find((n) => n.id === 'n2')!.feedback[0].upvotes, 0);

  const resolved = resolveFeedbackComment(upvoted, 'n2', nodeWithFlag.feedback[0].id);
  const afterApprove = addFeedbackToNode(resolved, 'n2', {
    author: 'Jay E',
    role: 'Maintainer',
    verdict: 'approve',
    message: 'Updated hook looks crisp.',
    rubricRating: { accuracy: 5, clarity: 5, safety: 5 },
    createdAt: 'Just now',
  });

  const consensusAfter = calculateRubricConsensus(
    afterApprove.find((n) => n.id === 'n2')!.feedback
  );
  assert.equal(consensusAfter.consensusLabel, 'Approved');
  assert.equal(consensusAfter.unresolvedCount, 0);
  assert.equal(afterApprove.find((n) => n.id === 'n2')!.status, 'approved');
});

test('quarter matrix and search entities return deterministic results', () => {
  const matrix = buildQuarterMatrix(34);
  assert.equal(matrix.length, 4);
  const todayCells = matrix.flatMap((q) => q.cells).filter((c) => c.isToday);
  assert.equal(todayCells.length, 1);
  assert.equal(todayCells[0].index, 34);

  const searchRes = searchWorkspaceEntities('newsletter', {
    nodes: sampleNodes,
    skills: [sampleSkill],
  });
  assert.equal(searchRes.matchedSkills.length, 1);
  assert.equal(searchRes.matchedNodes.length, 0);

  const clock = formatClockParts(new Date('2026-11-13T14:42:08'));
  assert.equal(clock.timeText, '02:42:08 pm');
});

test('skill settings updates, lead filtering, CRM dedup, and pipeline totals are deterministic', async () => {
  const {
    updateSkillSettings,
    filterLeads,
    resolveCrmConflict,
    calculatePipelineTotals,
  } = await import('./workflowEngine');

  const updatedSkills = updateSkillSettings([sampleSkill], 'sk-test', {
    model: 'GPT-5',
    effort: 'HIGH',
    requiresApproval: false,
  });
  assert.equal(updatedSkills[0].model, 'GPT-5');
  assert.equal(updatedSkills[0].effort, 'HIGH');
  assert.equal(updatedSkills[0].requiresApproval, false);

  const leads = [
    {
      company: 'Apex Mfg',
      industry: 'Packaging',
      location: 'Karachi',
      source: 'Google Places',
      techStack: ['Salesforce', 'Microsoft 365'],
    },
    {
      company: 'Nordic Freight',
      industry: 'Logistics',
      location: 'Gothenburg',
      source: 'CSV Import',
      techStack: ['Dynamics 365'],
    },
  ];
  assert.equal(filterLeads(leads, 'salesforce', 'ALL').length, 1);
  assert.equal(filterLeads(leads, '', 'CSV Import').length, 1);

  const resolved = resolveCrmConflict(
    [
      {
        id: 'sync-4',
        syncState: 'Duplicate Detected',
        dynamicsId: 'D365-511E (Dup)',
        lastSynced: '2h ago',
      },
    ],
    'sync-4'
  );
  assert.equal(resolved[0].syncState, 'Synchronized');
  assert.equal(resolved[0].dynamicsId, 'D365-511E');

  const totals = calculatePipelineTotals([
    { published: true, valueLabel: '$54,000' },
    { published: false, valueLabel: '$81,500' },
  ]);
  assert.equal(totals.totalValue, 135500);
  assert.equal(totals.syncedOpportunitiesCount, 1);
  assert.equal(totals.activeDealsCount, 2);
});

test('skill health resolution and run transitions handle active, idle, and error states', async () => {
  const { resolveSkillHealthStatus, applySkillRunHealth } = await import('./workflowEngine');

  const initialSkills: SkillItem[] = [
    { ...sampleSkill, id: 'sk-a', healthStatus: 'active' },
    { ...sampleSkill, id: 'sk-b', healthStatus: 'idle' },
    { ...sampleSkill, id: 'sk-c', healthStatus: 'error' },
  ];

  assert.equal(resolveSkillHealthStatus(initialSkills[0], 'sk-a', 'paused_for_review'), 'active');
  assert.equal(resolveSkillHealthStatus(initialSkills[1], 'sk-a', 'paused_for_review'), 'idle');
  assert.equal(resolveSkillHealthStatus(initialSkills[2], 'sk-a', 'paused_for_review'), 'error');
  assert.equal(resolveSkillHealthStatus(initialSkills[0], 'sk-a', 'completed'), 'idle');

  const afterRetry = applySkillRunHealth(initialSkills, 'sk-c');
  assert.equal(afterRetry[0].healthStatus, 'idle');
  assert.equal(afterRetry[2].healthStatus, 'active');
  assert.equal(resolveSkillHealthStatus(afterRetry[2], 'sk-c', 'running'), 'active');
});

test('batch run merges node sequences, updates all selected skills active, and batch delete removes selected items', async () => {
  const {
    createBatchWorkflowRun,
    applyBatchSkillRunHealth,
    resolveSkillHealthStatus,
    deleteSkillsByIds,
  } = await import('./workflowEngine');

  const skillsList: SkillItem[] = [
    { ...sampleSkill, id: 'sk-1', command: '/discover-leads', model: 'GEMINI', nodeSequence: ['n1', 'n2'], healthStatus: 'idle' },
    { ...sampleSkill, id: 'sk-2', command: '/sync-crm-records', model: 'AZURE', nodeSequence: ['n2', 'n3'], healthStatus: 'error' },
    { ...sampleSkill, id: 'sk-3', command: '/email-followup', model: 'GPT-5', nodeSequence: ['n1', 'n3'], healthStatus: 'active' },
  ];

  const batchRun = createBatchWorkflowRun([skillsList[0], skillsList[1]], sampleNodes, '02:48 PM', 'batch-1');
  assert.ok(batchRun);
  assert.equal(batchRun.skillName, 'Batch (2 skills)');
  assert.deepEqual(batchRun.batchSkillIds, ['sk-1', 'sk-2']);
  assert.deepEqual(batchRun.steps.map((s) => s.nodeId), ['n1', 'n2', 'n3']);

  const updatedHealth = applyBatchSkillRunHealth(skillsList, ['sk-1', 'sk-2']);
  assert.equal(resolveSkillHealthStatus(updatedHealth[0], batchRun.skillId, 'running', batchRun.batchSkillIds), 'active');
  assert.equal(resolveSkillHealthStatus(updatedHealth[1], batchRun.skillId, 'running', batchRun.batchSkillIds), 'active');
  assert.equal(resolveSkillHealthStatus(updatedHealth[2], batchRun.skillId, 'running', batchRun.batchSkillIds), 'idle');

  const remaining = deleteSkillsByIds(updatedHealth, ['sk-1', 'sk-3']);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'sk-2');
});

test('buildSkillPerformanceReport aggregates Last Run latencies, HITL gates, rubric scores, and CSV output', async () => {
  const { buildSkillPerformanceReport, formatSkillPerformanceCsv } = await import(
    './workflowEngine'
  );

  const nodesWithReview = addFeedbackToNode(sampleNodes, 'n2', {
    author: 'Solutions Architect',
    role: 'Reviewer',
    verdict: 'approve',
    message: 'Verified output format.',
    rubricRating: { accuracy: 5, clarity: 4, safety: 5 },
    createdAt: '5m ago',
  });

  const skillsInput: SkillItem[] = [
    {
      ...sampleSkill,
      id: 'sk-active',
      command: '/draft-proposal',
      department: 'Proposals',
      model: 'GPT-5',
      effort: 'XHIGH',
      nodeSequence: ['n1', 'n2', 'n3'],
      lastRunLabel: '18m ago',
      requiresApproval: true,
      healthStatus: 'active',
      healthMessage: 'Awaiting HITL checkpoint',
    },
    {
      ...sampleSkill,
      id: 'sk-err',
      command: '/sync-crm-records',
      department: 'Multi-CRM',
      model: 'AZURE',
      effort: 'HIGH',
      nodeSequence: ['n1', 'n3'],
      lastRunLabel: '2h ago',
      requiresApproval: false,
      healthStatus: 'error',
      healthMessage: 'Duplicate D365 key, manual review',
    },
  ];

  const activeRun = createWorkflowRunFromSkill(skillsInput[0], nodesWithReview, '02:40 PM', 'r-99');
  const pausedRun = advanceWorkflowRun(
    advanceWorkflowRun(activeRun, nodesWithReview).nextRun,
    nodesWithReview
  ).nextRun;

  const report = buildSkillPerformanceReport({
    skills: skillsInput,
    nodes: nodesWithReview,
    activeRun: pausedRun,
    routines: [
      {
        id: 'rt-1',
        time: '09:00',
        name: 'Morning Sync',
        runner: 'AZURE',
        status: 'FIRED',
        skillId: 'sk-err',
        lastOutput: 'Alert raised',
      },
    ],
    profile: {
      userId: 'u-1',
      name: 'Maya Lin',
      role: 'Enterprise Sales Lead',
      roles: ['admin', 'manager', 'sales_rep'],
      email: 'maya@saleschamp.ai',
      organization: 'SalesChamp Corp',
      timezone: 'UTC',
      crmWorkspace: 'Dual-CRM (SF + D365)',
      emailConnector: 'Microsoft Graph (OAuth 2.0)',
      hitlAutoApproveLowRisk: false,
    },
    generatedAt: new Date('2026-11-15T14:45:00Z'),
  });

  assert.equal(report.totalSkills, 2);
  assert.equal(report.activeCount, 1);
  assert.equal(report.errorCount, 1);
  assert.equal(report.idleCount, 0);
  // sk-active: n1 (210) + n2 (490) + n3 (320) = 1020; sk-err: n1 (210) + n3 (320) = 530; total = 1550
  assert.equal(report.totalPipelineMs, 1550);
  assert.equal(report.avgSkillLatencyMs, 775);
  assert.equal(report.skills[0].runStateLabel, 'Awaiting HITL');
  assert.equal(report.skills[0].slowestNodeTitle, 'Rubric Checkpoint');
  assert.equal(report.skills[0].completedSteps, 1);
  assert.equal(report.skills[0].rubricScore, 4.7);
  assert.equal(report.skills[1].runStateLabel, 'Alert');
  assert.match(report.skills[1].linkedRoutineSummary, /Morning Sync/);

  const csv = formatSkillPerformanceCsv(report);
  assert.match(csv, /^Report ID,Generated At,/);
  assert.match(csv, /"Duplicate D365 key, manual review"/);
  assert.match(csv, /\/draft-proposal/);
});
