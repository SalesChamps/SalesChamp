import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateWorkspaceUser,
  canTransitionWorkflowState,
  computeDeterministicAnalytics,
  computeProspectRanking,
  getPermittedScreens,
  hasPermission,
  interpretNaturalLanguageRequest,
  parseProspectCsv,
  transitionWorkflowInstanceState,
} from './srsEngine';
import type {
  EmailCommunicationItem,
  EmailFollowUpItem,
  LeadProspect,
  PipelineDealMetric,
  ProposalDocument,
  SrsSystemConfig,
  SrsWorkflowInstance,
  WorkspaceUser,
} from '../types/os';

const baseConfig: SrsSystemConfig = {
  intentConfidenceThreshold: 0.75,
  approvalExpiryHours: 24,
  retryLimit: 3,
  followUpDelayDays: 3,
  duplicateWindowMinutes: 15,
  llmModelTier: 'Balanced (Standard)',
  rankingWeights: {
    ratingWeight: 25,
    contactCompletenessWeight: 25,
    industryFitWeight: 30,
    digitalSignalsWeight: 20,
  },
};

test('RBAC permission matrix enforces exact SRS role capabilities and visible screens (UI-15)', () => {
  assert.equal(hasPermission(['executive'], 'view_analytics'), true);
  assert.equal(hasPermission(['executive'], 'approve_actions'), false);
  assert.equal(hasPermission(['executive'], 'manage_users_roles'), false);
  assert.deepEqual(getPermittedScreens(['executive']), ['os', 'analytics']);

  assert.equal(hasPermission(['admin'], 'manage_users_roles'), true);
  assert.equal(hasPermission(['admin'], 'manage_knowledge_base'), true);
  assert.equal(hasPermission(['admin'], 'approve_actions'), false);

  assert.equal(hasPermission(['manager'], 'approve_actions'), true);
  assert.equal(hasPermission(['manager'], 'view_audit_trail'), true);
  assert.equal(hasPermission(['manager'], 'manage_users_roles'), false);

  assert.equal(hasPermission(['sales_rep'], 'submit_requests'), true);
  assert.equal(hasPermission(['sales_rep'], 'view_audit_trail'), false);
});

test('authentication locks account after 5 consecutive failed sign-in attempts (FR-AUTH-07)', () => {
  let users: WorkspaceUser[] = [
    {
      id: 'u-1',
      name: 'Umer Hussain',
      email: 'umer@saleschamp.ai',
      password: 'Password123!',
      title: 'Workspace Admin',
      roles: ['admin', 'manager', 'sales_rep'],
      active: true,
      failedAttempts: 0,
      lockedUntil: null,
    },
  ];

  const now = new Date('2026-11-18T10:00:00Z');
  for (let i = 1; i <= 4; i++) {
    const attempt = authenticateWorkspaceUser(users, 'umer@saleschamp.ai', 'wrong', now);
    assert.equal(attempt.success, false);
    assert.equal(attempt.locked, false);
    users = attempt.updatedUsers;
  }

  const fifth = authenticateWorkspaceUser(users, 'umer@saleschamp.ai', 'wrong', now);
  assert.equal(fifth.success, false);
  assert.equal(fifth.locked, true);
  users = fifth.updatedUsers;

  // Even correct password is blocked during lockout window
  const blocked = authenticateWorkspaceUser(users, 'umer@saleschamp.ai', 'Password123!', now);
  assert.equal(blocked.success, false);
  assert.equal(blocked.locked, true);

  // After cooldown passes, valid password succeeds and resets failedAttempts
  const afterCooldown = new Date('2026-11-18T10:20:00Z');
  const ok = authenticateWorkspaceUser(users, 'umer@saleschamp.ai', 'Password123!', afterCooldown);
  assert.equal(ok.success, true);
  assert.equal(ok.user?.failedAttempts, 0);
});

test('NL request interpreter requests clarification when required parameters are missing and extracts params when complete (FR-REQ-02..05)', () => {
  const incomplete = interpretNaturalLanguageRequest('Discover new leads', baseConfig);
  assert.equal(incomplete.intentId, 'discover_leads');
  assert.ok(incomplete.missingParams.includes('industry'));
  assert.ok(incomplete.missingParams.includes('location'));
  assert.ok(incomplete.clarifyingQuestion);

  const complete = interpretNaturalLanguageRequest(
    'Discover logistics companies in Dubai and qualify prospects',
    baseConfig
  );
  assert.equal(complete.intentId, 'discover_leads');
  assert.equal(complete.missingParams.length, 0);
  assert.equal(complete.extractedParams.industry, 'Logistics');
  assert.equal(complete.extractedParams.location, 'Dubai');
  assert.equal(complete.clarifyingQuestion, undefined);
  assert.ok(complete.confidence >= baseConfig.intentConfidenceThreshold);
});

test('workflow instance state machine enforces SRS FR-WF-01 allowed transitions', () => {
  assert.equal(canTransitionWorkflowState('Created', 'Running'), true);
  assert.equal(canTransitionWorkflowState('Created', 'Completed'), false);
  assert.equal(canTransitionWorkflowState('Waiting for approval', 'Running'), true);
  assert.equal(canTransitionWorkflowState('Completed', 'Running'), false);

  const sampleInstance: SrsWorkflowInstance = {
    id: 'wf-1',
    requestId: 'req-1',
    workflowName: 'Draft Proposal',
    prospectName: 'Apex Industrial',
    ownerId: 'u-1',
    ownerName: 'Umer Hussain',
    state: 'Waiting for approval',
    workflowVersion: 'wf-v1.4',
    configVersion: 'cfg-v2.1',
    currentCheckpoint: 'HITL Gate',
    startedAt: '10:00 AM',
    updatedAt: '10:02 AM',
    retryCount: 0,
    maxRetries: 3,
    steps: [],
  };

  const invalid = transitionWorkflowInstanceState(sampleInstance, 'Completed');
  assert.equal(invalid.ok, false);

  const valid = transitionWorkflowInstanceState(sampleInstance, 'Running', '10:05 AM');
  assert.equal(valid.ok, true);
  assert.equal(valid.instance.state, 'Running');
});

test('CSV import validates rows, reports per-row rejection reasons, deduplicates, and computes transparent ranking factors (FR-LD-02, 05, 06)', () => {
  const existing: LeadProspect[] = [
    {
      id: 'l-1',
      company: 'Apex Industrial Packaging Ltd',
      domain: 'apexpack.com',
      industry: 'Packaging',
      location: 'Karachi',
      source: 'Google Places',
      potentialScore: 90,
      estimatedValue: '$60,000',
      techStack: ['Salesforce'],
      painPoints: 'Manual quoting',
      competitors: 'PackCo',
      crmStatus: 'Synced to CRM',
      crmTarget: 'Salesforce',
      ownerId: 'u-1',
    },
  ];

  const csv = [
    'company,industry,location,phone,email,website,estimatedValue',
    'Horizon Cold Logistics,Logistics,Dubai,+971-4-555-0192,ops@horizoncold.ae,https://horizoncold.ae,"$75,000"',
    'Apex Industrial Packaging,Packaging,Karachi,+92-21-555-0100,info@apexpack.com,https://apexpack.com,"$50,000"',
    'Missing Industry Corp,,London,+44-20-555-0101,team@missing.co.uk,https://missing.co.uk,"$30,000"',
    'Bad Email Co,SaaS,Berlin,+49-30-555-0102,not-an-email,https://bademail.de,"$40,000"',
  ].join('\n');

  const result = parseProspectCsv(csv, existing, baseConfig.rankingWeights, 'u-1');
  assert.equal(result.imported.length, 1);
  assert.equal(result.imported[0].company, 'Horizon Cold Logistics');
  assert.equal(result.imported[0].estimatedValue, '$75,000');
  assert.equal(result.imported[0].rankingFactors?.length, 4);
  assert.equal(result.rejected.length, 3);
  assert.match(result.rejected[0].reason, /Duplicate prospect/);
  assert.match(result.rejected[1].reason, /missing required "industry"/);
  assert.match(result.rejected[2].reason, /Invalid email/);

  const ranking = computeProspectRanking(
    {
      rating: 4.8,
      phone: '+971-4-555-0192',
      email: 'ops@horizoncold.ae',
      website: 'https://horizoncold.ae',
      industry: 'Logistics',
      techStack: ['Salesforce', 'Microsoft 365', 'Power BI'],
    },
    baseConfig.rankingWeights
  );
  assert.ok(ranking.score >= 85);
  assert.equal(ranking.factors.length, 4);
});

test('deterministic analytics computes weighted revenue forecast, reply rate, and workflow success rates accurately (FR-AN-01, 05)', () => {
  const leads: LeadProspect[] = [
    {
      id: 'l-1',
      company: 'A',
      industry: 'Logistics',
      location: 'Dubai',
      source: 'Google Places',
      potentialScore: 88,
      estimatedValue: '$100,000',
      techStack: [],
      painPoints: '',
      competitors: '',
      crmStatus: 'Synced to CRM',
      crmTarget: 'Salesforce',
      ownerId: 'u-1',
      createdDaysAgo: 3,
    },
    {
      id: 'l-2',
      company: 'B',
      industry: 'Packaging',
      location: 'Karachi',
      source: 'CSV Import',
      potentialScore: 76,
      estimatedValue: '$50,000',
      techStack: [],
      painPoints: '',
      competitors: '',
      crmStatus: 'New Discovery',
      crmTarget: 'Dynamics 365',
      ownerId: 'u-1',
      createdDaysAgo: 12,
    },
  ];

  const deals: PipelineDealMetric[] = [
    {
      id: 'd-1',
      title: 'Deal A',
      published: true,
      valueLabel: '$100,000',
      numericValue: 100000,
      stage: 'Negotiation',
      stageProbability: 0.75,
      crmSource: 'Salesforce',
      syncStatus: 'Synced',
      feedbackCount: 2,
      updatedDaysAgo: 2,
    },
    {
      id: 'd-2',
      title: 'Deal B',
      published: false,
      valueLabel: '$50,000',
      numericValue: 50000,
      stage: 'Proposal',
      stageProbability: 0.5,
      crmSource: 'Dynamics 365',
      syncStatus: 'Synced',
      feedbackCount: 1,
      updatedDaysAgo: 4,
    },
  ];

  const proposals: ProposalDocument[] = [
    {
      id: 'p-1',
      quoteNumber: 'PR-1',
      account: 'A',
      ownerId: 'u-1',
      crmTarget: 'Salesforce',
      totalValue: '$100,000',
      modelUsed: 'Standard',
      ragSourcesCount: 3,
      rubricScore: 4.8,
      status: 'Approved & Sent',
      updatedAt: 'Today',
      activeVersion: 1,
      approvedVersion: 1,
      executiveSummary: 'Summary',
      knowledgeChunkIds: ['KB-01#c1'],
      unsupportedStatements: [],
      versions: [],
      lineItems: [],
      createdDaysAgo: 2,
    },
  ];

  const emails: EmailCommunicationItem[] = [
    {
      id: 'e-1',
      prospectName: 'A',
      recipientEmail: 'a@example.com',
      direction: 'Outbound',
      subject: 'Proposal',
      body: 'Attached',
      status: 'Sent',
      timestamp: 'Today',
      providerMessageId: 'MSG-1',
      ownerId: 'u-1',
      daysAgo: 2,
    },
    {
      id: 'e-2',
      prospectName: 'A',
      recipientEmail: 'a@example.com',
      direction: 'Inbound',
      subject: 'Re: Proposal',
      body: 'Interested',
      status: 'Received',
      timestamp: 'Today',
      providerMessageId: 'MSG-2',
      classification: 'Interested',
      ownerId: 'u-1',
      daysAgo: 1,
    },
  ];

  const followUps: EmailFollowUpItem[] = [
    {
      id: 'f-1',
      prospectName: 'A',
      contactName: 'Buyer',
      contactEmail: 'a@example.com',
      subject: 'Check in',
      scheduledAt: 'Tomorrow',
      quietDays: 3,
      status: 'Stopped (Replied)',
      crmActivityLogged: true,
      emailDraftPreview: 'Hi',
      ownerId: 'u-1',
    },
    {
      id: 'f-2',
      prospectName: 'B',
      contactName: 'Buyer B',
      contactEmail: 'b@example.com',
      subject: 'Follow up',
      scheduledAt: 'Friday',
      quietDays: 4,
      status: 'Scheduled',
      crmActivityLogged: false,
      emailDraftPreview: 'Hi B',
      ownerId: 'u-1',
    },
  ];

  const instances: SrsWorkflowInstance[] = [
    {
      id: 'wf-1',
      requestId: 'r-1',
      workflowName: 'Proposal',
      prospectName: 'A',
      ownerId: 'u-1',
      ownerName: 'Umer',
      state: 'Completed',
      workflowVersion: 'v1.0',
      configVersion: 'cfg-1',
      currentCheckpoint: 'Done',
      startedAt: '10:00',
      updatedAt: '10:05',
      retryCount: 0,
      maxRetries: 3,
      steps: [],
    },
    {
      id: 'wf-2',
      requestId: 'r-2',
      workflowName: 'CRM Sync',
      prospectName: 'B',
      ownerId: 'u-1',
      ownerName: 'Umer',
      state: 'Failed',
      workflowVersion: 'v1.0',
      configVersion: 'cfg-1',
      currentCheckpoint: 'Adapter',
      startedAt: '10:10',
      updatedAt: '10:12',
      retryCount: 3,
      maxRetries: 3,
      steps: [],
    },
  ];

  const summary = computeDeterministicAnalytics({
    leads,
    proposals,
    deals,
    emails,
    followUps,
    instances,
    dateRange: '30d',
  });

  // Weighted forecast: 100,000 * 0.75 + 50,000 * 0.50 = 100,000
  assert.equal(summary.totalPipelineValue, 150000);
  assert.equal(summary.weightedRevenueForecast, 100000);
  assert.equal(summary.replyRatePct, 100);
  assert.equal(summary.leadToOpportunityConversionPct, 50);
  assert.equal(summary.followUpCompletionRatePct, 50);
  assert.equal(summary.workflowSuccessRatePct, 50);
  assert.equal(summary.workflowFailureRatePct, 50);
});
