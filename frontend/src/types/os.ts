export type WorkflowStage = 'trigger' | 'ingest' | 'synthesize' | 'review' | 'dispatch';

export type NodeStatus =
  | 'idle'
  | 'running'
  | 'awaiting_review'
  | 'approved'
  | 'needs_revision';

export type NodeIconType =
  | 'bolt'
  | 'mail'
  | 'doc'
  | 'calendar'
  | 'play'
  | 'spark'
  | 'target'
  | 'folder'
  | 'grid'
  | 'sliders'
  | 'info'
  | 'message'
  | 'shield'
  | 'code'
  | 'chart'
  | 'clock';

export type FeedbackVerdict = 'approve' | 'revision' | 'flag';

export interface RubricRating {
  accuracy: number;
  clarity: number;
  safety: number;
}

export interface FeedbackComment {
  id: string;
  author: string;
  role: string;
  verdict: FeedbackVerdict;
  message: string;
  createdAt: string;
  upvotes: number;
  upvotedByMe?: boolean;
  resolved: boolean;
  rubricRating?: RubricRating;
}

export interface WorkflowNode {
  id: string;
  order: number;
  badge?: string;
  title: string;
  stage: WorkflowStage;
  icon: NodeIconType;
  agentModel: string;
  status: NodeStatus;
  requiresReview?: boolean;
  lastDurationMs: number;
  description: string;
  inputSummary: string;
  outputArtifact: string;
  feedback: FeedbackComment[];
}

export interface WorkflowStepTrace {
  nodeId: string;
  status: 'queued' | 'running' | 'awaiting_review' | 'completed' | 'revision_needed';
  startedAt?: string;
  durationMs?: number;
  summary: string;
}

export interface WorkflowRun {
  id: string;
  skillId: string;
  skillName: string;
  model: string;
  status: 'running' | 'paused_for_review' | 'completed';
  currentStepIndex: number;
  steps: WorkflowStepTrace[];
  startedAt: string;
  batchSkillIds?: string[];
}

export interface MicroAppItem {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: 'leads' | 'rag' | 'proposal' | 'crm' | 'terminal';
  previewContent: string;
  metricsLabel: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  time: string;
  duration: string;
  category: string;
  attendees: string[];
}

export interface EmailMixSegment {
  label: string;
  count: number;
  color: string;
}

export interface EmailItem {
  id: string;
  subject: string;
  sender: string;
  ageLabel: string;
  category: string;
  priority: 'high' | 'normal';
  preview: string;
  suggestedSkillId: string;
}

export type SkillHealthStatus = 'active' | 'idle' | 'error';

export interface SkillItem {
  id: string;
  command: string;
  model: string;
  effort: 'MEDIUM' | 'HIGH' | 'XHIGH';
  description: string;
  nodeSequence: string[];
  lastRunLabel: string;
  department?: 'Lead Discovery' | 'Research & RAG' | 'Proposals' | 'Multi-CRM' | 'Follow-up';
  requiresApproval?: boolean;
  ragNamespace?: string;
  healthStatus?: SkillHealthStatus;
  healthMessage?: string;
}

export interface RoutineItem {
  id: string;
  time: string;
  name: string;
  runner: string;
  status: 'FIRED' | 'NEXT' | 'QUEUED';
  skillId: string;
  lastOutput: string;
}

export interface PipelineDealMetric {
  id: string;
  title: string;
  published: boolean;
  highlighted?: boolean;
  valueLabel: string;
  numericValue: number;
  stage: 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won';
  stageProbability: number;
  crmSource: 'Salesforce' | 'Dynamics 365' | 'Dual-CRM';
  syncStatus: string;
  feedbackCount: number;
  updatedDaysAgo: number;
}

/* ============================================================================
 * SRS IEEE 830 ROLES, NAVIGATION & CORE ENTITIES (UI-01..UI-12, DB-02)
 * ============================================================================ */

export type UserRoleId = 'admin' | 'sales_rep' | 'manager' | 'executive';

export type RbacCapability =
  | 'manage_users_roles'
  | 'configure_crm_email'
  | 'manage_knowledge_base'
  | 'submit_requests'
  | 'view_instances'
  | 'cancel_restart_workflow'
  | 'view_prospects_proposals'
  | 'approve_actions'
  | 'resolve_crm_duplicates'
  | 'view_analytics'
  | 'view_audit_trail';

export type AppScreenId =
  | 'os'
  | 'requests'
  | 'instances'
  | 'approvals'
  | 'leads'
  | 'proposals'
  | 'knowledge'
  | 'crm-connections'
  | 'analytics'
  | 'admin'
  | 'audit'
  | 'skills-matrix'
  | 'chat';

export type ThemeMode = 'dark' | 'light';

export type SidebarMode = 'expanded' | 'minimized' | 'retracted';

export type CollapsiblePanelTab = 'screens' | 'profile' | 'settings' | 'skills';

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  password: string;
  title: string;
  roles: UserRoleId[];
  active: boolean;
  failedAttempts: number;
  lockedUntil?: string | null;
  lastSignIn?: string;
}

export interface UserProfile {
  userId: string;
  name: string;
  role: string;
  roles: UserRoleId[];
  email: string;
  organization: string;
  timezone: string;
  crmWorkspace: 'Dual-CRM (SF + D365)' | 'Salesforce Only' | 'Dynamics 365 Only';
  emailConnector: string;
  hitlAutoApproveLowRisk: boolean;
}

export interface PlatformSettings {
  orchestrator: 'LangGraph';
  vectorStore: 'Chroma (RAG Store)';
  crmSyncMode: 'Canonical Dual-CRM' | 'Salesforce Primary' | 'Dynamics 365 Primary';
  toolPolicyGatewayEnforced: boolean;
  hitlRequiredForExternalActions: boolean;
  deterministicAnalyticsOnly: boolean;
}

export interface SrsSystemConfig {
  intentConfidenceThreshold: number;
  approvalExpiryHours: number;
  retryLimit: number;
  followUpDelayDays: number;
  duplicateWindowMinutes: number;
  llmModelTier: 'Balanced (Standard)' | 'Deep Reasoning' | 'Fast Triage';
  rankingWeights: {
    ratingWeight: number;
    contactCompletenessWeight: number;
    industryFitWeight: number;
    digitalSignalsWeight: number;
  };
}

export interface SkillMatrixSettings {
  layout: 'force' | 'circle' | 'hex' | 'rings';
  view: 'departments' | 'agents';
  ringSpin: number;
  showNodeLabels: boolean;
  linkSprings: number;
  nodeScale: number;
  expandedAll: boolean;
}

/* --- UI-03: Natural-Language Request Console --- */
export type RequestIntentId =
  | 'discover_leads'
  | 'research_prospect'
  | 'draft_proposal'
  | 'sync_crm'
  | 'schedule_email_followup'
  | 'analytics_report';

export interface NaturalLanguageRequest {
  id: string;
  prompt: string;
  submittedBy: string;
  submittedByUserId: string;
  createdAt: string;
  intentId: RequestIntentId;
  intentLabel: string;
  workflowName: string;
  confidence: number;
  extractedParams: Record<string, string>;
  missingParams: string[];
  clarifyingQuestion?: string;
  status: 'Needs Clarification' | 'Pending Confirmation' | 'Started' | 'Duplicate Blocked';
  workflowInstanceId?: string;
  configVersion: string;
}

/* --- UI-04: Workflow Instances (Exact 8-State Machine, FR-WF-01) --- */
export type WorkflowInstanceState =
  | 'Created'
  | 'Running'
  | 'Waiting for approval'
  | 'Waiting for event'
  | 'Paused'
  | 'Failed'
  | 'Completed'
  | 'Cancelled';

export interface WorkflowCheckpointStep {
  id: string;
  label: string;
  agent: string;
  status: 'completed' | 'active' | 'waiting' | 'failed' | 'pending';
  policyGatewayVerified: boolean;
  checkpointId: string;
  timestamp: string;
}

export interface SrsWorkflowInstance {
  id: string;
  requestId: string;
  workflowName: string;
  prospectName: string;
  ownerId: string;
  ownerName: string;
  state: WorkflowInstanceState;
  workflowVersion: string;
  configVersion: string;
  currentCheckpoint: string;
  startedAt: string;
  updatedAt: string;
  retryCount: number;
  maxRetries: number;
  errorMessage?: string;
  steps: WorkflowCheckpointStep[];
}

/* --- UI-05: Approval Inbox (FR-APR-01..08) --- */
export type ApprovalActionType =
  | 'Send Proposal'
  | 'Send Customer Email (Microsoft Graph)'
  | 'CRM Opportunity Write'
  | 'CRM Lead Create';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Modified & Re-queued' | 'Escalated (Expired)';

export interface ApprovalRequestItem {
  id: string;
  workflowInstanceId: string;
  actionType: ApprovalActionType;
  prospectName: string;
  requesterId: string;
  requesterName: string;
  assignedApproverRole: 'sales_rep' | 'manager';
  createdAt: string;
  expiresAtLabel: string;
  hoursRemaining: number;
  isExpired: boolean;
  escalatedToManager: boolean;
  status: ApprovalStatus;
  summary: string;
  payload: Record<string, string>;
  decisionBy?: string;
  decisionAt?: string;
  decisionComment?: string;
  proposalId?: string;
  proposalVersion?: number;
}

/* --- UI-06: Prospects & Versioned Research Profiles (FR-LD & FR-RS) --- */
export interface ProspectRankingFactor {
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface ResearchProfileVersion {
  version: number;
  generatedAt: string;
  modelLabel: string;
  aiGenerated: true;
  productsAndServices: string;
  digitalPresence: string;
  techStack: string[];
  competitors: string;
  likelyPainPoints: string;
  unverifiedFields: string[];
  sources: Array<{ title: string; url: string }>;
}

export interface LeadProspect {
  id: string;
  company: string;
  domain?: string;
  industry: string;
  location: string;
  phone?: string;
  email?: string;
  website?: string;
  rating?: number;
  userRatingCount?: number;
  lat?: number;
  lng?: number;
  placeId?: string;
  googleMapsUri?: string;
  openNow?: boolean;
  source: 'Google Places' | 'CSV Import' | 'Manual Entry';
  potentialScore: number;
  rankingFactors?: ProspectRankingFactor[];
  estimatedValue: string;
  techStack: string[];
  painPoints: string;
  competitors: string;
  crmStatus: 'New Discovery' | 'Researched (RAG)' | 'Synced to CRM' | 'Qualified' | 'Lost';
  crmTarget: 'Salesforce' | 'Dynamics 365' | 'Dual-CRM';
  ownerId: string;
  createdDaysAgo?: number;
  researchVersions?: ResearchProfileVersion[];
}

export interface PlaceDiscoveryFilter {
  query: string;
  city: string;
  includedType?: string;
  radiusMeters: number;
  minRating: number;
  openNow: boolean;
  requirePhone: boolean;
  limit: number;
  centerLat?: number;
  centerLng?: number;
}

export interface DiscoveredBusinessPlace {
  placeId: string;
  name: string;
  formattedAddress: string;
  shortAddress?: string;
  phoneNumber?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  openNow?: boolean;
  primaryType?: string;
  primaryTypeLabel?: string;
  businessStatus?: string;
  googleMapsUri?: string;
  lat: number;
  lng: number;
  estimatedFitScore: number;
}

/* --- UI-07: Proposals (RAG Versioned) & Email Communications (Microsoft Graph) --- */
export interface ProposalLineItem {
  code: string;
  description: string;
  qty: number;
  unitPrice: number;
  deliveryTier: 'Standard SLA' | 'Priority SLA' | 'Custom Scope';
}

export interface ProposalVersionRecord {
  version: number;
  createdAt: string;
  createdBy: string;
  aiGenerated: boolean;
  executiveSummary: string;
  knowledgeChunkIds: string[];
  unsupportedStatements: string[];
  approvalStatus: 'Awaiting Approval' | 'Approved' | 'Superseded' | 'Revision Requested';
}

export interface ProposalDocument {
  id: string;
  quoteNumber: string;
  account: string;
  ownerId: string;
  crmTarget: 'Salesforce' | 'Dynamics 365' | 'Dual-CRM';
  totalValue: string;
  modelUsed: string;
  ragSourcesCount: number;
  rubricScore: number;
  status: 'Awaiting HITL' | 'Approved & Sent' | 'Revision Requested';
  updatedAt: string;
  activeVersion: number;
  approvedVersion?: number;
  executiveSummary: string;
  knowledgeChunkIds: string[];
  unsupportedStatements: string[];
  versions: ProposalVersionRecord[];
  lineItems: ProposalLineItem[];
  createdDaysAgo?: number;
}

export type ReplyClassification = 'Interested' | 'Not Interested' | 'Question' | 'No Action';

export interface EmailCommunicationItem {
  id: string;
  prospectName: string;
  recipientEmail: string;
  direction: 'Outbound' | 'Inbound';
  subject: string;
  body: string;
  status: 'Draft (Awaiting Approval)' | 'Approved & Queued' | 'Sent' | 'Received' | 'Failed';
  timestamp: string;
  providerMessageId: string;
  classification?: ReplyClassification;
  aiGeneratedDraft?: boolean;
  ownerId: string;
  daysAgo: number;
}

export interface EmailFollowUpItem {
  id: string;
  prospectName: string;
  contactName: string;
  contactEmail: string;
  subject: string;
  scheduledAt: string;
  quietDays: number;
  status: 'Scheduled' | 'Completed' | 'Stopped (Replied)' | 'Cancelled';
  crmActivityLogged: boolean;
  emailDraftPreview: string;
  outcomeNote?: string;
  ownerId: string;
}

/* --- UI-08: Knowledge Base (Chroma RAG Store, FR-KB-01..05) --- */
export type KnowledgeIngestionStatus = 'Pending' | 'Ingested' | 'Failed';

export interface KnowledgeDocumentItem {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'TXT';
  sizeMb: number;
  version: string;
  uploadedBy: string;
  uploadedAt: string;
  status: KnowledgeIngestionStatus;
  failureReason?: string;
  chunkCount: number;
  chunkPrefix: string;
  collectionName: string;
}

/* --- UI-09: CRM Connections (Canonical Model, Salesforce & Dynamics 365) --- */
export interface CrmConnectionConfig {
  id: string;
  provider: 'Salesforce' | 'Dynamics 365';
  authMethod: 'OAuth 2.0 (PKCE / Client Credentials)';
  instanceUrl: string;
  apiFlavor: string;
  status: 'Connected' | 'Degraded' | 'Disconnected';
  circuitBreakerState: 'Closed (Healthy)' | 'Half-Open (Probing)' | 'Open (Tripped)';
  lastTestedAt: string;
  syncedRecordsCount: number;
  retryBudget: string;
}

export interface CrmFieldMapping {
  id: string;
  canonicalEntity: 'Lead' | 'Contact' | 'Opportunity' | 'Activity';
  canonicalField: string;
  salesforceField: string;
  dynamicsField: string;
  direction: 'Bi-directional' | 'Inbound to SalesChamp' | 'Outbound via HITL';
}

export interface CrmRecordLinkItem {
  id: string;
  account: string;
  canonicalEntity: 'Lead' | 'Contact' | 'Opportunity' | 'Activity';
  provider: 'Salesforce' | 'Dynamics 365';
  remoteId: string;
  syncState: 'Synchronized' | 'Duplicate Candidate' | 'Pending HITL Write';
  lastSynced: string;
  ownerId: string;
}

export interface DuplicateCandidateItem {
  id: string;
  prospectName: string;
  provider: 'Salesforce' | 'Dynamics 365';
  existingRemoteId: string;
  existingRecordName: string;
  matchReason: string;
  confidencePct: number;
  status: 'Needs Manual Review' | 'Linked to Existing' | 'Created Separate Record';
  ownerId: string;
}

/* --- UI-10: Deterministic Analytics & Snapshots (FR-AN-01..07) --- */
export type AnalyticsDateRange = '7d' | '30d' | '90d' | 'all';

export interface MetricSnapshotItem {
  id: string;
  computedAt: string;
  dateRange: AnalyticsDateRange;
  leadsDiscovered: number;
  proposalsSent: number;
  replyRatePct: number;
  weightedForecastUsd: number;
  workflowSuccessRatePct: number;
}

/* --- UI-12: Append-Only Audit Events (FR-AUD-01..05) --- */
export type AuditActionType =
  | 'sign_in'
  | 'failed_sign_in'
  | 'sign_out'
  | 'request_confirmed'
  | 'approval_decision'
  | 'external_action'
  | 'crm_write'
  | 'knowledge_change'
  | 'permission_denied'
  | 'config_change';

export interface AuditEventItem {
  id: string;
  timestamp: string;
  dateIso: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: AuditActionType;
  target: string;
  outcome: 'Success' | 'Denied' | 'Escalated' | 'Failed';
  detail: string;
}

/* --- Grounded Gemini Chat --- */
export type ChatModelMode = 'standard' | 'deep' | 'fast';
export type ChatGroundingMode = 'none' | 'search' | 'maps';
export type ChatPersonaId = 'strategist' | 'researcher' | 'architect' | 'auditor';

export interface ChatGroundingSource {
  type: 'web' | 'maps';
  title: string;
  uri: string;
  snippets?: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  modelUsed?: string;
  groundingSources?: ChatGroundingSource[];
  error?: boolean;
}

export interface SkillDepartmentCluster {
  id: string;
  name: string;
  color: string;
  angleDeg: number;
  memoryCount: number;
  agentName: string;
  skillIds: string[];
  summary: string;
  memoryTags: string[];
}
