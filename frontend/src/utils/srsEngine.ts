import type {
  AnalyticsDateRange,
  AppScreenId,
  AuditActionType,
  AuditEventItem,
  EmailCommunicationItem,
  EmailFollowUpItem,
  LeadProspect,
  NaturalLanguageRequest,
  PipelineDealMetric,
  ProposalDocument,
  ProspectRankingFactor,
  RbacCapability,
  RequestIntentId,
  SrsSystemConfig,
  SrsWorkflowInstance,
  UserRoleId,
  WorkflowInstanceState,
  WorkspaceUser,
} from '../types/os';

/* ============================================================================
 * 1. RBAC ROLE PERMISSION MATRIX (SRS Pages 12–13, FR-AUTH-04..05, UI-15)
 * ============================================================================ */

export const ROLE_LABELS: Record<UserRoleId, string> = {
  admin: 'Organization Admin',
  sales_rep: 'Sales Representative',
  manager: 'Manager',
  executive: 'Executive',
};

export const SRS_PERMISSION_MATRIX: Record<
  RbacCapability,
  {
    label: string;
    admin: 'Yes' | 'All' | 'No';
    sales_rep: 'Own' | 'Own (Policy)' | 'No';
    manager: 'All' | 'All + Escalations' | 'No';
    executive: 'Yes' | 'No';
  }
> = {
  manage_users_roles: {
    label: 'Manage users and roles',
    admin: 'Yes',
    sales_rep: 'No',
    manager: 'No',
    executive: 'No',
  },
  configure_crm_email: {
    label: 'Configure CRM & email connections',
    admin: 'Yes',
    sales_rep: 'No',
    manager: 'No',
    executive: 'No',
  },
  manage_knowledge_base: {
    label: 'Upload & remove Knowledge Base files',
    admin: 'Yes',
    sales_rep: 'No',
    manager: 'No',
    executive: 'No',
  },
  submit_requests: {
    label: 'Submit natural-language requests',
    admin: 'No',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'No',
  },
  view_instances: {
    label: 'View workflow instances',
    admin: 'All',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'No',
  },
  cancel_restart_workflow: {
    label: 'Cancel or restart workflow instances',
    admin: 'All',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'No',
  },
  view_prospects_proposals: {
    label: 'View & edit prospects, profiles & proposals',
    admin: 'All',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'No',
  },
  approve_actions: {
    label: 'Approve outbound proposals, emails & CRM writes',
    admin: 'No',
    sales_rep: 'Own (Policy)',
    manager: 'All + Escalations',
    executive: 'No',
  },
  resolve_crm_duplicates: {
    label: 'Review & resolve CRM duplicate candidates',
    admin: 'No',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'No',
  },
  view_analytics: {
    label: 'View deterministic analytics & forecasts',
    admin: 'All',
    sales_rep: 'Own',
    manager: 'All',
    executive: 'Yes',
  },
  view_audit_trail: {
    label: 'View read-only audit trail',
    admin: 'All',
    sales_rep: 'No',
    manager: 'All',
    executive: 'No',
  },
};

export function hasPermission(roles: UserRoleId[], capability: RbacCapability): boolean {
  const row = SRS_PERMISSION_MATRIX[capability];
  return roles.some((role) => row[role] !== 'No');
}

export function getPermittedScreens(roles: UserRoleId[]): AppScreenId[] {
  const screens: AppScreenId[] = ['os'];

  if (hasPermission(roles, 'submit_requests')) {
    screens.push('requests');
  }
  if (hasPermission(roles, 'view_instances')) {
    screens.push('instances');
  }
  if (hasPermission(roles, 'approve_actions')) {
    screens.push('approvals');
  }
  if (hasPermission(roles, 'view_prospects_proposals')) {
    screens.push('leads', 'proposals');
  }
  if (hasPermission(roles, 'manage_knowledge_base')) {
    screens.push('knowledge');
  }
  if (hasPermission(roles, 'configure_crm_email') || hasPermission(roles, 'resolve_crm_duplicates')) {
    screens.push('crm-connections');
  }
  if (hasPermission(roles, 'view_analytics')) {
    screens.push('analytics');
  }
  if (hasPermission(roles, 'manage_users_roles')) {
    screens.push('admin');
  }
  if (hasPermission(roles, 'view_audit_trail')) {
    screens.push('audit');
  }

  if (hasPermission(roles, 'submit_requests') || hasPermission(roles, 'view_instances')) {
    screens.push('skills-matrix', 'chat');
  }

  return screens;
}

/* ============================================================================
 * 2. AUTHENTICATION & 5-ATTEMPT LOCKOUT (FR-AUTH-01, FR-AUTH-07)
 * ============================================================================ */

export const MAX_FAILED_SIGN_IN_ATTEMPTS = 5;

export function authenticateWorkspaceUser(
  users: WorkspaceUser[],
  emailInput: string,
  passwordInput: string,
  now = new Date()
): {
  success: boolean;
  user?: WorkspaceUser;
  updatedUsers: WorkspaceUser[];
  errorMessage?: string;
  locked?: boolean;
} {
  const normalizedEmail = emailInput.trim().toLowerCase();
  const matched = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!matched || !matched.active) {
    return {
      success: false,
      updatedUsers: users,
      errorMessage: 'Invalid email or password. Please verify your credentials and try again.',
    };
  }

  if (matched.lockedUntil && new Date(matched.lockedUntil).getTime() > now.getTime()) {
    return {
      success: false,
      updatedUsers: users,
      locked: true,
      errorMessage:
        'Account temporarily locked after 5 failed sign-in attempts. Contact an Organization Admin or wait 15 minutes.',
    };
  }

  if (matched.password !== passwordInput) {
    const nextFailed = matched.failedAttempts + 1;
    const shouldLock = nextFailed >= MAX_FAILED_SIGN_IN_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + 15 * 60 * 1000).toISOString()
      : null;

    const updatedUsers = users.map((u) =>
      u.id === matched.id
        ? {
            ...u,
            failedAttempts: nextFailed,
            lockedUntil,
          }
        : u
    );

    return {
      success: false,
      updatedUsers,
      locked: shouldLock,
      errorMessage: shouldLock
        ? 'Account locked after 5 consecutive failed sign-in attempts (15-minute cooldown).'
        : 'Invalid email or password. Please verify your credentials and try again.',
    };
  }

  const stamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const updatedUser: WorkspaceUser = {
    ...matched,
    failedAttempts: 0,
    lockedUntil: null,
    lastSignIn: `Today ${stamp}`,
  };

  return {
    success: true,
    user: updatedUser,
    updatedUsers: users.map((u) => (u.id === matched.id ? updatedUser : u)),
  };
}

/* ============================================================================
 * 3. NATURAL-LANGUAGE REQUEST INTERPRETER & CLARIFICATION (FR-REQ-01..08)
 * ============================================================================ */

interface IntentDefinition {
  intentId: RequestIntentId;
  intentLabel: string;
  workflowName: string;
  keywords: string[];
  requiredParams: string[];
}

const INTENT_CATALOG: IntentDefinition[] = [
  {
    intentId: 'discover_leads',
    intentLabel: 'Lead Discovery & Qualification',
    workflowName: 'Lead Discovery -> Research Profile -> Ranking Pipeline',
    keywords: ['discover', 'find', 'prospect', 'leads', 'places', 'companies', 'search'],
    requiredParams: ['industry', 'location'],
  },
  {
    intentId: 'research_prospect',
    intentLabel: 'Prospect Research Enrichment',
    workflowName: 'Public Web Enrichment -> Versioned Research Profile',
    keywords: ['research', 'profile', 'dossier', 'competitor', 'pain point', 'enrich'],
    requiredParams: ['account'],
  },
  {
    intentId: 'draft_proposal',
    intentLabel: 'RAG Commercial Proposal Drafting',
    workflowName: 'Chroma RAG Retrieval -> Draft Proposal -> HITL Approval Gate',
    keywords: ['proposal', 'quote', 'pitch', 'rfp', 'pricing', 'draft'],
    requiredParams: ['account'],
  },
  {
    intentId: 'sync_crm',
    intentLabel: 'Canonical Multi-CRM Synchronization',
    workflowName: 'Canonical Transform -> Duplicate Check -> Salesforce/D365 Sync',
    keywords: ['crm', 'salesforce', 'dynamics', 'sync', 'duplicate', 'dataverse'],
    requiredParams: ['crmTarget'],
  },
  {
    intentId: 'schedule_email_followup',
    intentLabel: 'Scheduled Email Follow-up (Microsoft Graph)',
    workflowName: 'Email Follow-up Draft -> HITL Approval -> Microsoft Graph Dispatch',
    keywords: ['follow-up', 'follow up', 'followup', 'email', 'reminder', 'outreach', 'reply'],
    requiredParams: ['account'],
  },
  {
    intentId: 'analytics_report',
    intentLabel: 'Deterministic Pipeline & Forecast Report',
    workflowName: 'PostgreSQL Metric Snapshot -> Weighted Forecast Summary',
    keywords: ['analytics', 'forecast', 'pipeline', 'conversion', 'metrics', 'report'],
    requiredParams: ['dateRange'],
  },
];

const KNOWN_LOCATIONS = [
  'dubai',
  'karachi',
  'gothenburg',
  'manchester',
  'london',
  'san francisco',
  'new york',
  'riyadh',
  'singapore',
  'berlin',
  'lahore',
  'islamabad',
];

const KNOWN_INDUSTRIES = [
  'logistics',
  'packaging',
  'cold chain',
  'manufacturing',
  'fintech',
  'healthcare',
  'solar',
  'energy',
  'automation',
  'saas',
  'retail',
  'freight',
];

export function interpretNaturalLanguageRequest(
  rawPrompt: string,
  config: SrsSystemConfig,
  recentRequests: NaturalLanguageRequest[] = []
): {
  intentId: RequestIntentId;
  intentLabel: string;
  workflowName: string;
  confidence: number;
  extractedParams: Record<string, string>;
  missingParams: string[];
  clarifyingQuestion?: string;
  isDuplicate: boolean;
} {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();

  let bestIntent = INTENT_CATALOG[0];
  let bestScore = 0;

  for (const def of INTENT_CATALOG) {
    const matches = def.keywords.filter((kw) => lower.includes(kw)).length;
    if (matches > bestScore) {
      bestScore = matches;
      bestIntent = def;
    }
  }

  const extractedParams: Record<string, string> = {};

  // Extract location
  const matchedLoc = KNOWN_LOCATIONS.find((loc) => lower.includes(loc));
  if (matchedLoc) {
    extractedParams.location = matchedLoc
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  } else {
    const inMatch = prompt.match(/\bin\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
    if (inMatch?.[1]) {
      extractedParams.location = inMatch[1].trim();
    }
  }

  // Extract industry
  const matchedInd = KNOWN_INDUSTRIES.find((ind) => lower.includes(ind));
  if (matchedInd) {
    extractedParams.industry = matchedInd
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  // Extract account name after "for <Account>"
  const forMatch = prompt.match(/\bfor\s+([A-Z][a-zA-Z0-9&.\- ]{2,36}?)(?:\s+(?:with|in|using|via|to|and)\b|[.,!?]|$)/);
  if (forMatch?.[1]) {
    extractedParams.account = forMatch[1].trim();
  }

  // Extract CRM target
  if (lower.includes('salesforce') && lower.includes('dynamics')) {
    extractedParams.crmTarget = 'Dual-CRM (Salesforce + Dynamics 365)';
  } else if (lower.includes('salesforce')) {
    extractedParams.crmTarget = 'Salesforce';
  } else if (lower.includes('dynamics') || lower.includes('dataverse')) {
    extractedParams.crmTarget = 'Dynamics 365';
  } else if (lower.includes('crm')) {
    extractedParams.crmTarget = 'Canonical Dual-CRM';
  }

  // Extract date range
  if (lower.includes('7 day') || lower.includes('week') || lower.includes('7d')) {
    extractedParams.dateRange = 'Last 7 days';
  } else if (lower.includes('90 day') || lower.includes('quarter') || lower.includes('90d')) {
    extractedParams.dateRange = 'Last 90 days';
  } else if (lower.includes('30 day') || lower.includes('month') || lower.includes('30d')) {
    extractedParams.dateRange = 'Last 30 days';
  }

  const missingParams = bestIntent.requiredParams.filter((key) => !extractedParams[key]);

  // Calculate calibrated confidence score
  let confidence = bestScore === 0 ? 0.42 : Math.min(0.96, 0.64 + bestScore * 0.12);
  if (missingParams.length > 0) {
    confidence = Math.min(confidence, Number((config.intentConfidenceThreshold - 0.08).toFixed(2)));
  } else if (Object.keys(extractedParams).length >= 2) {
    confidence = Math.min(0.97, confidence + 0.08);
  }
  confidence = Number(Math.max(0.3, Math.min(0.98, confidence)).toFixed(2));

  let clarifyingQuestion: string | undefined;
  if (missingParams.length > 0 || confidence < config.intentConfidenceThreshold) {
    const missingDesc = missingParams
      .map((p) => {
        if (p === 'industry') return 'target industry (e.g. logistics, packaging, SaaS)';
        if (p === 'location') return 'target city or territory (e.g. Dubai, Karachi, London)';
        if (p === 'account') return 'prospect company name (e.g. for Apex Industrial Packaging)';
        if (p === 'crmTarget') return 'CRM target (Salesforce or Dynamics 365)';
        return 'reporting period (7d, 30d, or 90d)';
      })
      .join(' and ');

    clarifyingQuestion =
      missingParams.length > 0
        ? `Before starting "${bestIntent.intentLabel}", please specify the ${missingDesc}.`
        : `Intent confidence (${Math.round(confidence * 100)}%) is below the configured ${Math.round(
            config.intentConfidenceThreshold * 100
          )}% threshold. Please clarify the target prospect, territory, or desired workflow.`;
  }

  const normalizedPrompt = lower.replace(/\s+/g, ' ');
  const isDuplicate = recentRequests.some(
    (r) =>
      r.status === 'Started' &&
      r.prompt.trim().toLowerCase().replace(/\s+/g, ' ') === normalizedPrompt
  );

  return {
    intentId: bestIntent.intentId,
    intentLabel: bestIntent.intentLabel,
    workflowName: bestIntent.workflowName,
    confidence,
    extractedParams,
    missingParams,
    clarifyingQuestion,
    isDuplicate,
  };
}

/* ============================================================================
 * 4. WORKFLOW INSTANCE 8-STATE MACHINE (SRS Page 23, FR-WF-01)
 * ============================================================================ */

export const ALLOWED_WORKFLOW_TRANSITIONS: Record<WorkflowInstanceState, WorkflowInstanceState[]> = {
  Created: ['Running', 'Cancelled'],
  Running: ['Waiting for approval', 'Waiting for event', 'Paused', 'Failed', 'Completed', 'Cancelled'],
  'Waiting for approval': ['Running', 'Failed', 'Cancelled'],
  'Waiting for event': ['Running', 'Failed', 'Cancelled'],
  Paused: ['Running', 'Cancelled'],
  Failed: ['Running', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

export function canTransitionWorkflowState(
  from: WorkflowInstanceState,
  to: WorkflowInstanceState
): boolean {
  return ALLOWED_WORKFLOW_TRANSITIONS[from].includes(to);
}

export function transitionWorkflowInstanceState(
  instance: SrsWorkflowInstance,
  nextState: WorkflowInstanceState,
  updatedAtLabel = 'Just now'
): { ok: boolean; instance: SrsWorkflowInstance; reason?: string } {
  if (!canTransitionWorkflowState(instance.state, nextState)) {
    return {
      ok: false,
      instance,
      reason: `Invalid state transition from "${instance.state}" to "${nextState}".`,
    };
  }

  return {
    ok: true,
    instance: {
      ...instance,
      state: nextState,
      updatedAt: updatedAtLabel,
      retryCount: instance.state === 'Failed' && nextState === 'Running' ? instance.retryCount + 1 : instance.retryCount,
      errorMessage: nextState === 'Running' ? undefined : instance.errorMessage,
    },
  };
}

/* ============================================================================
 * 5. PROSPECT CSV IMPORT, DEDUPLICATION & RANKING FACTORS (FR-LD-02, 05, 06)
 * ============================================================================ */

export function normalizeBusinessKey(name: string, domainOrWebsite?: string): string {
  const cleanName = name
    .toLowerCase()
    .replace(/\b(ltd|llc|inc|corp|co|gmbh|pvt|limited|plc)\b/g, '')
    .replace(/[^a-z0-9]/g, '');

  const cleanDomain = (domainOrWebsite || '')
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();

  return cleanDomain || cleanName;
}

export function computeProspectRanking(
  prospect: {
    rating?: number;
    phone?: string;
    email?: string;
    website?: string;
    industry: string;
    techStack?: string[];
  },
  weights: SrsSystemConfig['rankingWeights']
): { score: number; factors: ProspectRankingFactor[] } {
  const ratingScore = Math.round(
    Math.min(1, ((prospect.rating ?? 4.0) / 5)) * weights.ratingWeight
  );

  const contactHits =
    (prospect.phone ? 1 : 0) + (prospect.email ? 1 : 0) + (prospect.website ? 1 : 0);
  const contactScore = Math.round((contactHits / 3) * weights.contactCompletenessWeight);

  const strategicIndustries = ['logistics', 'packaging', 'manufacturing', 'cold chain', 'saas', 'automation'];
  const industryMatch = strategicIndustries.some((k) =>
    prospect.industry.toLowerCase().includes(k)
  );
  const industryScore = Math.round((industryMatch ? 0.92 : 0.68) * weights.industryFitWeight);

  const stackCount = prospect.techStack?.length ?? 0;
  const digitalScore = Math.round(
    Math.min(1, (stackCount > 0 ? Math.min(stackCount, 3) / 3 : 0.45)) * weights.digitalSignalsWeight
  );

  const total = Math.max(10, Math.min(99, ratingScore + contactScore + industryScore + digitalScore));

  return {
    score: total,
    factors: [
      {
        label: 'Market Rating & Reputation',
        points: ratingScore,
        maxPoints: weights.ratingWeight,
        detail: prospect.rating ? `${prospect.rating.toFixed(1)}/5 public rating` : 'Baseline 4.0/5 estimate',
      },
      {
        label: 'Contact Reachability',
        points: contactScore,
        maxPoints: weights.contactCompletenessWeight,
        detail: `${contactHits}/3 verified channels (phone, email, website)`,
      },
      {
        label: 'ICP Industry Alignment',
        points: industryScore,
        maxPoints: weights.industryFitWeight,
        detail: industryMatch ? `High-fit sector (${prospect.industry})` : `Adjacent sector (${prospect.industry})`,
      },
      {
        label: 'Digital & Tech Signals',
        points: digitalScore,
        maxPoints: weights.digitalSignalsWeight,
        detail: stackCount > 0 ? `${stackCount} stack signal(s) detected` : 'Public web footprint detected',
      },
    ],
  };
}

export interface CsvImportRejection {
  rowNumber: number;
  rawRow: string;
  reason: string;
}

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

export function parseProspectCsv(
  csvText: string,
  existingLeads: LeadProspect[],
  weights: SrsSystemConfig['rankingWeights'],
  ownerId: string
): {
  imported: LeadProspect[];
  rejected: CsvImportRejection[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      imported: [],
      rejected: [{ rowNumber: 1, rawRow: '', reason: 'CSV content is empty.' }],
    };
  }

  const firstLower = lines[0].toLowerCase();
  const hasHeader = firstLower.includes('company') && firstLower.includes('industry');
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const existingKeys = new Set(
    existingLeads.map((l) => normalizeBusinessKey(l.company, l.domain || l.website))
  );
  const imported: LeadProspect[] = [];
  const rejected: CsvImportRejection[] = [];

  dataLines.forEach((line, idx) => {
    const rowNumber = hasHeader ? idx + 2 : idx + 1;
    const cols = parseCsvLine(line);
    const [company, industry, location, phone, email, website, estimatedValue] = cols;

    if (!company) {
      rejected.push({ rowNumber, rawRow: line, reason: 'Missing required "company" name.' });
      return;
    }
    if (!industry) {
      rejected.push({ rowNumber, rawRow: line, reason: `Row for "${company}" is missing required "industry".` });
      return;
    }
    if (!location) {
      rejected.push({ rowNumber, rawRow: line, reason: `Row for "${company}" is missing required "location".` });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      rejected.push({ rowNumber, rawRow: line, reason: `Invalid email format "${email}".` });
      return;
    }

    const dedupKey = normalizeBusinessKey(company, website);
    if (existingKeys.has(dedupKey)) {
      rejected.push({
        rowNumber,
        rawRow: line,
        reason: `Duplicate prospect detected for "${company}" (matches existing normalized name/domain).`,
      });
      return;
    }

    existingKeys.add(dedupKey);
    const ranking = computeProspectRanking(
      { phone, email, website, industry, techStack: ['Microsoft 365'] },
      weights
    );

    imported.push({
      id: `lead-csv-${Date.now()}-${rowNumber}`,
      company,
      domain: website?.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0],
      industry,
      location,
      phone: phone || undefined,
      email: email || undefined,
      website: website || undefined,
      source: 'CSV Import',
      potentialScore: ranking.score,
      rankingFactors: ranking.factors,
      estimatedValue: estimatedValue || '$42,000',
      techStack: ['Microsoft 365', 'Cloud CRM Candidate'],
      painPoints: `Imported from CSV batch; scheduled for Research Agent enrichment across ${industry} operations.`,
      competitors: 'Pending Research Agent public-source enrichment',
      crmStatus: 'New Discovery',
      crmTarget: 'Dual-CRM',
      ownerId,
      createdDaysAgo: 0,
    });
  });

  return { imported, rejected };
}

/* ============================================================================
 * 6. DETERMINISTIC ANALYTICS & WEIGHTED FORECAST (FR-AN-01..07, ZERO LLM MATH)
 * ============================================================================ */

export interface DeterministicAnalyticsSummary {
  dateRange: AnalyticsDateRange;
  computedAt: string;
  leadsDiscovered: number;
  leadsByStatus: Record<string, number>;
  proposalsSent: number;
  proposalsPendingApproval: number;
  outboundEmailsSent: number;
  inboundReplies: number;
  replyRatePct: number;
  leadToOpportunityConversionPct: number;
  pipelineByStage: Array<{
    stage: PipelineDealMetric['stage'];
    count: number;
    totalValue: number;
    weightedValue: number;
    avgProbabilityPct: number;
  }>;
  totalPipelineValue: number;
  weightedRevenueForecast: number;
  followUpCompletionRatePct: number;
  workflowSuccessRatePct: number;
  workflowFailureRatePct: number;
  completedWorkflows: number;
  failedWorkflows: number;
}

function withinDateRange(daysAgo: number | undefined, range: AnalyticsDateRange): boolean {
  if (range === 'all') return true;
  const age = daysAgo ?? 5;
  if (range === '7d') return age <= 7;
  if (range === '30d') return age <= 30;
  return age <= 90;
}

export function computeDeterministicAnalytics(params: {
  leads: LeadProspect[];
  proposals: ProposalDocument[];
  deals: PipelineDealMetric[];
  emails: EmailCommunicationItem[];
  followUps: EmailFollowUpItem[];
  instances: SrsWorkflowInstance[];
  dateRange: AnalyticsDateRange;
  computedAt?: Date;
}): DeterministicAnalyticsSummary {
  const { leads, proposals, deals, emails, followUps, instances, dateRange, computedAt = new Date() } =
    params;

  const scopedLeads = leads.filter((l) => withinDateRange(l.createdDaysAgo, dateRange));
  const scopedProposals = proposals.filter((p) => withinDateRange(p.createdDaysAgo, dateRange));
  const scopedDeals = deals.filter((d) => withinDateRange(d.updatedDaysAgo, dateRange));
  const scopedEmails = emails.filter((e) => withinDateRange(e.daysAgo, dateRange));

  const leadsByStatus: Record<string, number> = {};
  for (const lead of scopedLeads) {
    leadsByStatus[lead.crmStatus] = (leadsByStatus[lead.crmStatus] ?? 0) + 1;
  }

  const proposalsSent = scopedProposals.filter((p) => p.status === 'Approved & Sent').length;
  const proposalsPendingApproval = scopedProposals.filter((p) => p.status === 'Awaiting HITL').length;

  const outboundEmailsSent = scopedEmails.filter(
    (e) => e.direction === 'Outbound' && e.status === 'Sent'
  ).length;
  const inboundReplies = scopedEmails.filter((e) => e.direction === 'Inbound').length;
  const replyRatePct =
    outboundEmailsSent > 0
      ? Number(Math.min(100, (inboundReplies / outboundEmailsSent) * 100).toFixed(1))
      : 0;

  const syncedOrQualified = scopedLeads.filter(
    (l) => l.crmStatus === 'Synced to CRM' || l.crmStatus === 'Qualified'
  ).length;
  const leadToOpportunityConversionPct =
    scopedLeads.length > 0
      ? Number(((syncedOrQualified / scopedLeads.length) * 100).toFixed(1))
      : 0;

  const stages: PipelineDealMetric['stage'][] = [
    'Qualification',
    'Proposal',
    'Negotiation',
    'Closed Won',
  ];

  const pipelineByStage = stages.map((stage) => {
    const stageDeals = scopedDeals.filter((d) => d.stage === stage);
    const totalValue = stageDeals.reduce((sum, d) => sum + d.numericValue, 0);
    const weightedValue = Math.round(
      stageDeals.reduce((sum, d) => sum + d.numericValue * d.stageProbability, 0)
    );
    const avgProbabilityPct =
      stageDeals.length > 0
        ? Math.round(
            (stageDeals.reduce((sum, d) => sum + d.stageProbability, 0) / stageDeals.length) * 100
          )
        : 0;

    return {
      stage,
      count: stageDeals.length,
      totalValue,
      weightedValue,
      avgProbabilityPct,
    };
  });

  const totalPipelineValue = pipelineByStage.reduce((sum, s) => sum + s.totalValue, 0);
  const weightedRevenueForecast = pipelineByStage.reduce((sum, s) => sum + s.weightedValue, 0);

  const completedOrStoppedFollowUps = followUps.filter(
    (f) => f.status === 'Completed' || f.status === 'Stopped (Replied)'
  ).length;
  const followUpCompletionRatePct =
    followUps.length > 0
      ? Number(((completedOrStoppedFollowUps / followUps.length) * 100).toFixed(1))
      : 0;

  const completedWorkflows = instances.filter((i) => i.state === 'Completed').length;
  const failedWorkflows = instances.filter((i) => i.state === 'Failed').length;
  const terminalWorkflows = completedWorkflows + failedWorkflows;
  const workflowSuccessRatePct =
    terminalWorkflows > 0
      ? Number(((completedWorkflows / terminalWorkflows) * 100).toFixed(1))
      : 100;
  const workflowFailureRatePct =
    terminalWorkflows > 0
      ? Number(((failedWorkflows / terminalWorkflows) * 100).toFixed(1))
      : 0;

  return {
    dateRange,
    computedAt: computedAt.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    leadsDiscovered: scopedLeads.length,
    leadsByStatus,
    proposalsSent,
    proposalsPendingApproval,
    outboundEmailsSent,
    inboundReplies,
    replyRatePct,
    leadToOpportunityConversionPct,
    pipelineByStage,
    totalPipelineValue,
    weightedRevenueForecast,
    followUpCompletionRatePct,
    workflowSuccessRatePct,
    workflowFailureRatePct,
    completedWorkflows,
    failedWorkflows,
  };
}

export function createAuditEvent(params: {
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: AuditActionType;
  target: string;
  outcome: AuditEventItem['outcome'];
  detail: string;
  now?: Date;
}): AuditEventItem {
  const dt = params.now ?? new Date();
  return {
    id: `aud-${dt.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: dt.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    dateIso: dt.toISOString().slice(0, 10),
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: params.action,
    target: params.target,
    outcome: params.outcome,
    detail: params.detail,
  };
}
