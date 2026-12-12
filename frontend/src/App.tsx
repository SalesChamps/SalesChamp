import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EMAIL_MIX_SEGMENTS,
  INITIAL_ACTIVE_RUN,
  INITIAL_APPROVAL_REQUESTS,
  INITIAL_AUDIT_EVENTS,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_CRM_CONNECTIONS,
  INITIAL_CRM_FIELD_MAPPINGS,
  INITIAL_CRM_RECORD_LINKS,
  INITIAL_DUPLICATE_CANDIDATES,
  INITIAL_EMAILS,
  INITIAL_EMAIL_COMMUNICATIONS,
  INITIAL_EMAIL_FOLLOWUPS,
  INITIAL_KNOWLEDGE_DOCS,
  INITIAL_LEADS,
  INITIAL_METRIC_SNAPSHOTS,
  INITIAL_PIPELINE_DEALS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_PROPOSALS,
  INITIAL_REQUESTS,
  INITIAL_ROUTINES,
  INITIAL_SKILLS,
  INITIAL_SKILL_MATRIX_SETTINGS,
  INITIAL_SRS_CONFIG,
  INITIAL_USERS,
  INITIAL_USER_PROFILE,
  INITIAL_WORKFLOW_INSTANCES,
  INITIAL_WORKFLOW_NODES,
} from './data/seedData';
import type {
  AppScreenId,
  ApprovalRequestItem,
  AuditActionType,
  AuditEventItem,
  CollapsiblePanelTab,
  CrmConnectionConfig,
  CrmRecordLinkItem,
  DiscoveredBusinessPlace,
  DuplicateCandidateItem,
  EmailCommunicationItem,
  EmailFollowUpItem,
  EmailItem,
  FeedbackVerdict,
  KnowledgeDocumentItem,
  LeadProspect,
  MetricSnapshotItem,
  NaturalLanguageRequest,
  PlatformSettings,
  ProposalDocument,
  ReplyClassification,
  RoutineItem,
  RubricRating,
  SidebarMode,
  SkillItem,
  SkillMatrixSettings,
  SrsSystemConfig,
  SrsWorkflowInstance,
  ThemeMode,
  UserProfile,
  UserRoleId,
  WorkflowInstanceState,
  WorkflowNode,
  WorkflowRun,
  WorkspaceUser,
} from './types/os';
import {
  addFeedbackToNode,
  advanceWorkflowRun,
  applyBatchSkillRunHealth,
  applySkillRunHealth,
  approveCheckpointAndResume,
  createBatchWorkflowRun,
  createWorkflowRunFromSkill,
  deleteSkillsByIds,
  formatClockParts,
  resolveFeedbackComment,
  toggleFeedbackUpvote,
  updateSkillSettings,
} from './utils/workflowEngine';
import {
  convertPlaceToLeadProspect,
  mergeLeadFromPlace,
} from './utils/placeDiscovery';
import {
  ROLE_LABELS,
  authenticateWorkspaceUser,
  createAuditEvent,
  getPermittedScreens,
  transitionWorkflowInstanceState,
} from './utils/srsEngine';
import { ModularDashboardWorkspace } from './components/ModularDashboardWorkspace';
import { NodeFeedbackDrawer } from './components/NodeFeedbackDrawer';
import { CollapsibleNavPanel, ScreenSidebar } from './components/CollapsibleNavPanel';
import { SkillsMatrixScreen } from './components/SkillsMatrixScreen';
import { ChatScreen } from './components/ChatScreen';
import { SkillPerformanceReportModal } from './components/SkillPerformanceReportModal';
import { SignInScreen } from './components/SignInScreen';
import {
  ApprovalInboxScreen,
  RequestConsoleScreen,
  WorkflowInstancesScreen,
} from './components/SrsWorkflowScreens';
import {
  AdministrationScreen,
  AuditViewScreen,
  CrmConnectionsScreen,
  KnowledgeBaseScreen,
} from './components/SrsAdminScreens';
import {
  ExecutiveAnalyticsScreen,
  LeadDiscoveryScreen,
  ProposalStudioScreen,
} from './components/ProposalScreens';
import {
  AddSkillModal,
  CalendarAgendaModal,
  CommandSearchModal,
  EmailDetailModal,
} from './components/WorkspaceModals';

const STORAGE_KEY_NODES = 'saleschamp_os_nodes_v3';
const STORAGE_KEY_SKILLS = 'saleschamp_os_skills_v3';
const STORAGE_KEY_PROFILE = 'saleschamp_os_profile_v2';
const STORAGE_KEY_SETTINGS = 'saleschamp_os_settings_v2';
const STORAGE_KEY_MATRIX = 'saleschamp_os_matrix_v2';
const STORAGE_KEY_LEADS = 'saleschamp_os_leads_v2';
const STORAGE_KEY_THEME = 'saleschamp_os_theme_v1';
const STORAGE_KEY_SIDEBAR = 'saleschamp_os_sidebar_mode_v1';

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());

  // Authentication & RBAC State (UI-01, UI-11, UI-15)
  const [isSignedIn, setIsSignedIn] = useState<boolean>(true);
  const [users, setUsers] = useState<WorkspaceUser[]>(INITIAL_USERS);
  const [srsConfig, setSrsConfig] = useState<SrsSystemConfig>(INITIAL_SRS_CONFIG);

  const [nodes, setNodes] = useState<WorkflowNode[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NODES);
      if (saved) return JSON.parse(saved) as WorkflowNode[];
    } catch {
      // Ignore storage errors
    }
    return INITIAL_WORKFLOW_NODES;
  });

  const [skills, setSkills] = useState<SkillItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SKILLS);
      if (saved) {
        const parsed = JSON.parse(saved) as SkillItem[];
        const seedById = new Map(INITIAL_SKILLS.map((s) => [s.id, s]));
        return parsed.map((sk) => {
          const seed = seedById.get(sk.id);
          return {
            ...sk,
            healthStatus: sk.healthStatus ?? seed?.healthStatus ?? 'idle',
            healthMessage: sk.healthMessage ?? seed?.healthMessage,
          };
        });
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_SKILLS;
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PROFILE);
      if (saved) {
        const parsed = JSON.parse(saved) as UserProfile;
        if (Array.isArray(parsed.roles) && parsed.roles.length > 0 && parsed.userId) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_USER_PROFILE;
  });

  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (saved) return JSON.parse(saved) as PlatformSettings;
    } catch {
      // Ignore storage errors
    }
    return INITIAL_PLATFORM_SETTINGS;
  });

  const [matrixSettings, setMatrixSettings] = useState<SkillMatrixSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MATRIX);
      if (saved) return JSON.parse(saved) as SkillMatrixSettings;
    } catch {
      // Ignore storage errors
    }
    return INITIAL_SKILL_MATRIX_SETTINGS;
  });

  const [routines, setRoutines] = useState<RoutineItem[]>(INITIAL_ROUTINES);

  const [leads, setLeads] = useState<LeadProspect[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LEADS);
      if (saved) return JSON.parse(saved) as LeadProspect[];
    } catch {
      // Ignore storage errors
    }
    return INITIAL_LEADS;
  });

  // Core SRS Domain Collections (UI-03..UI-12)
  const [requests, setRequests] = useState<NaturalLanguageRequest[]>(INITIAL_REQUESTS);
  const [workflowInstances, setWorkflowInstances] = useState<SrsWorkflowInstance[]>(
    INITIAL_WORKFLOW_INSTANCES
  );
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    INITIAL_WORKFLOW_INSTANCES[0]?.id ?? null
  );
  const [approvals, setApprovals] = useState<ApprovalRequestItem[]>(INITIAL_APPROVAL_REQUESTS);
  const [proposals, setProposals] = useState<ProposalDocument[]>(INITIAL_PROPOSALS);
  const [emailComms, setEmailComms] = useState<EmailCommunicationItem[]>(
    INITIAL_EMAIL_COMMUNICATIONS
  );
  const [followUps, setFollowUps] = useState<EmailFollowUpItem[]>(INITIAL_EMAIL_FOLLOWUPS);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocumentItem[]>(
    INITIAL_KNOWLEDGE_DOCS
  );
  const [crmConnections, setCrmConnections] = useState<CrmConnectionConfig[]>(
    INITIAL_CRM_CONNECTIONS
  );
  const [crmRecordLinks, setCrmRecordLinks] = useState<CrmRecordLinkItem[]>(
    INITIAL_CRM_RECORD_LINKS
  );
  const [duplicateCandidates, setDuplicateCandidates] = useState<DuplicateCandidateItem[]>(
    INITIAL_DUPLICATE_CANDIDATES
  );
  const [metricSnapshots, setMetricSnapshots] = useState<MetricSnapshotItem[]>(
    INITIAL_METRIC_SNAPSHOTS
  );
  const [auditEvents, setAuditEvents] = useState<AuditEventItem[]>(INITIAL_AUDIT_EVENTS);

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'dark';
  });

  const [activeRun, setActiveRun] = useState<WorkflowRun>(INITIAL_ACTIVE_RUN);
  const [isAutoStepping, setIsAutoStepping] = useState<boolean>(true);
  const [centerView, setCenterView] = useState<'orbital' | 'pipeline'>('orbital');

  const [activeScreen, setActiveScreen] = useState<AppScreenId>('os');
  const [zoomTransition, setZoomTransition] = useState<'idle' | 'exiting-os' | 'returning-os'>(
    'idle'
  );
  const zoomTimerRef = useRef<number | null>(null);

  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [activePanelTab, setActivePanelTab] = useState<CollapsiblePanelTab>('screens');
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SIDEBAR);
      if (saved === 'expanded' || saved === 'minimized' || saved === 'retracted') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'expanded';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SIDEBAR, sidebarMode);
    } catch {
      // Ignore storage errors
    }
  }, [sidebarMode]);

  const handleToggleSidebar = () => {
    setSidebarMode((prev) => (prev === 'expanded' ? 'minimized' : 'expanded'));
  };

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAddSkillOpen, setIsAddSkillOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [activeEmail, setActiveEmail] = useState<EmailItem | null>(null);

  const appendAudit = (
    action: AuditActionType,
    target: string,
    outcome: AuditEventItem['outcome'],
    detail: string,
    actorOverride?: { name: string; email: string; role: string }
  ) => {
    const ev = createAuditEvent({
      actorName: actorOverride?.name ?? profile.name,
      actorEmail: actorOverride?.email ?? profile.email,
      actorRole: actorOverride?.role ?? profile.role,
      action,
      target,
      outcome,
      detail,
    });
    setAuditEvents((prev) => [ev, ...prev]);
  };

  // Persist user edits
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NODES, JSON.stringify(nodes));
    } catch {
      // Ignore storage errors
    }
  }, [nodes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SKILLS, JSON.stringify(skills));
    } catch {
      // Ignore storage errors
    }
  }, [skills]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(platformSettings));
    } catch {
      // Ignore storage errors
    }
  }, [platformSettings]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('light', theme === 'light');
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MATRIX, JSON.stringify(matrixSettings));
    } catch {
      // Ignore storage errors
    }
  }, [matrixSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
    } catch {
      // Ignore storage errors
    }
  }, [leads]);

  // Fetch public client config (Maps API key if provisioned server-side)
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);

    if (!mapsApiKey) {
      fetch('/api/config')
        .then((res) => (res.ok ? res.json() : null))
        .then((cfg: { mapsApiKey?: string } | null) => {
          if (cfg?.mapsApiKey) {
            setMapsApiKey(cfg.mapsApiKey);
          }
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, [mapsApiKey]);

  // Live 1s OS clock tick
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Real-time agent workflow stepper when a run is executing
  useEffect(() => {
    if (!isAutoStepping || activeRun.status !== 'running') return;
    const stepTimer = window.setInterval(() => {
      setActiveRun((prev) => {
        const res = advanceWorkflowRun(prev, nodes);
        return res.nextRun;
      });
    }, 1450);
    return () => window.clearInterval(stepTimer);
  }, [isAutoStepping, activeRun.status, nodes]);

  useEffect(() => {
    return () => {
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    };
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPanelOpen(false);
        setSelectedNodeId(null);
        setIsSearchOpen(false);
        setIsAddSkillOpen(false);
        setIsCalendarOpen(false);
        setActiveEmail(null);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // RBAC-permitted screens (SRS UI-15)
  const permittedScreens = useMemo(
    () => getPermittedScreens(profile.roles),
    [profile.roles]
  );

  const effectiveScreen: AppScreenId = permittedScreens.includes(activeScreen)
    ? activeScreen
    : 'os';

  const pendingApprovalCount = useMemo(
    () =>
      approvals.filter(
        (a) =>
          a.status === 'Pending' ||
          a.status === 'Modified & Re-queued' ||
          a.status === 'Escalated (Expired)'
      ).length,
    [approvals]
  );

  // Authentication Handlers (UI-01)
  const handleAttemptSignIn = (emailInput: string, passwordInput: string) => {
    const auth = authenticateWorkspaceUser(users, emailInput, passwordInput);
    setUsers(auth.updatedUsers);

    if (!auth.success || !auth.user) {
      appendAudit(
        'failed_sign_in',
        'Sign In',
        auth.locked ? 'Denied' : 'Failed',
        auth.locked
          ? `Account lockout triggered after 5 failed attempts for ${emailInput.trim().toLowerCase()}.`
          : `Failed sign-in attempt for ${emailInput.trim().toLowerCase()}.`,
        {
          name: 'Unauthenticated Session',
          email: emailInput.trim().toLowerCase() || 'unknown',
          role: 'Guest',
        }
      );
      return {
        success: false,
        errorMessage: auth.errorMessage,
        locked: auth.locked,
      };
    }

    const signedUser = auth.user;
    const roleSummary = signedUser.roles.map((r) => ROLE_LABELS[r]).join(' · ');
    setProfile((prev) => ({
      ...prev,
      userId: signedUser.id,
      name: signedUser.name,
      email: signedUser.email,
      role: signedUser.title || roleSummary,
      roles: signedUser.roles,
    }));
    setIsSignedIn(true);
    setActiveScreen('os');
    appendAudit(
      'sign_in',
      'Sign In',
      'Success',
      `Authenticated ${signedUser.name} with roles [${signedUser.roles.join(', ')}].`,
      { name: signedUser.name, email: signedUser.email, role: signedUser.title }
    );
    return { success: true };
  };

  const handleSignOut = () => {
    appendAudit(
      'sign_out',
      'Sign Out',
      'Success',
      `Signed out ${profile.name} and cleared active session token.`
    );
    setIsPanelOpen(false);
    setSelectedNodeId(null);
    setIsSignedIn(false);
  };

  const handleTogglePanel = (preferredTab?: CollapsiblePanelTab) => {
    if (!preferredTab) {
      setIsPanelOpen((prev) => !prev);
      return;
    }
    if (isPanelOpen && activePanelTab === preferredTab) {
      setIsPanelOpen(false);
    } else {
      setActivePanelTab(preferredTab);
      setIsPanelOpen(true);
    }
  };

  const handleZoomToSkillsMatrix = () => {
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || effectiveScreen !== 'os') {
      setActiveScreen('skills-matrix');
      setZoomTransition('idle');
      return;
    }
    setZoomTransition('exiting-os');
    zoomTimerRef.current = window.setTimeout(() => {
      setActiveScreen('skills-matrix');
      setZoomTransition('idle');
    }, 260);
  };

  const handleNavigateScreen = (target: AppScreenId) => {
    if (!permittedScreens.includes(target)) {
      appendAudit(
        'permission_denied',
        `Screen:${target}`,
        'Denied',
        `Access denied to "${target}" under active roles [${profile.roles.join(', ')}].`
      );
      return;
    }
    if (target === 'skills-matrix' && effectiveScreen === 'os') {
      handleZoomToSkillsMatrix();
      return;
    }
    if (target === 'os' && effectiveScreen === 'skills-matrix') {
      setActiveScreen('os');
      setZoomTransition('returning-os');
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      zoomTimerRef.current = window.setTimeout(() => {
        setZoomTransition('idle');
      }, 360);
      return;
    }
    setZoomTransition('idle');
    setActiveScreen(target);
  };

  // UI-03 Request Console -> UI-04 Workflow Instances
  const handleConfirmAndStartRequest = (draftRequest: NaturalLanguageRequest): string => {
    const newInstanceId = `wf-${1050 + workflowInstances.length}`;
    const confirmedReq: NaturalLanguageRequest = {
      ...draftRequest,
      status: 'Started',
      workflowInstanceId: newInstanceId,
    };

    const prospectName =
      confirmedReq.extractedParams.account ||
      confirmedReq.extractedParams.city ||
      confirmedReq.extractedParams.industry ||
      'Workspace Prospect';

    const primaryAgent =
      confirmedReq.intentId === 'discover_leads'
        ? 'Lead Discovery Agent'
        : confirmedReq.intentId === 'research_prospect'
        ? 'Research Agent'
        : confirmedReq.intentId === 'draft_proposal'
        ? 'Proposal Agent'
        : confirmedReq.intentId === 'sync_crm'
        ? 'Multi-CRM Agent'
        : confirmedReq.intentId === 'schedule_email_followup'
        ? 'Follow-up Agent'
        : 'Analytics Agent';

    const newInstance: SrsWorkflowInstance = {
      id: newInstanceId,
      requestId: confirmedReq.id,
      workflowName: confirmedReq.workflowName,
      prospectName,
      ownerName: profile.name,
      ownerId: profile.userId,
      state: 'Running',
      workflowVersion: 'wf-v1.4',
      configVersion: confirmedReq.configVersion,
      currentCheckpoint: `chk-${newInstanceId}-02`,
      startedAt: 'Just now',
      updatedAt: 'Just now',
      retryCount: 0,
      maxRetries: srsConfig.retryLimit,
      steps: [
        {
          id: `${newInstanceId}-s1`,
          label: 'Intent & Parameter Confirmation',
          agent: 'Manager Agent',
          status: 'completed',
          policyGatewayVerified: true,
          checkpointId: `chk-${newInstanceId}-01`,
          timestamp: 'Just now',
        },
        {
          id: `${newInstanceId}-s2`,
          label: `${confirmedReq.intentLabel} Execution`,
          agent: primaryAgent,
          status: 'active',
          policyGatewayVerified: true,
          checkpointId: `chk-${newInstanceId}-02`,
          timestamp: 'Just now',
        },
        {
          id: `${newInstanceId}-s3`,
          label: 'Tool & Policy Gateway Gate',
          agent: 'Policy Gateway',
          status: 'pending',
          policyGatewayVerified: true,
          checkpointId: `chk-${newInstanceId}-03`,
          timestamp: 'Pending',
        },
      ],
    };

    setRequests((prev) => [confirmedReq, ...prev]);
    setWorkflowInstances((prev) => [newInstance, ...prev]);
    setSelectedInstanceId(newInstanceId);
    appendAudit(
      'request_confirmed',
      newInstanceId,
      'Success',
      `Confirmed NL request (${confirmedReq.intentLabel}) and launched deterministic workflow ${newInstanceId} pinned to ${confirmedReq.configVersion}.`
    );
    return newInstanceId;
  };

  // UI-04 Workflow State Transitions (8-state machine)
  const handleTransitionWorkflowInstance = (
    instanceId: string,
    nextState: WorkflowInstanceState
  ) => {
    let previousState: WorkflowInstanceState | null = null;
    setWorkflowInstances((prev) =>
      prev.map((inst) => {
        if (inst.id !== instanceId) return inst;
        previousState = inst.state;
        const result = transitionWorkflowInstanceState(inst, nextState, 'Just now');
        if (!result.ok) return inst;
        return result.instance;
      })
    );
    if (previousState) {
      appendAudit(
        'external_action',
        instanceId,
        'Success',
        `Transitioned workflow ${instanceId} from "${previousState}" to "${nextState}".`
      );
    }
  };

  // UI-05 Approval Inbox Handlers (FR-APR-01..07)
  const handleApproveRequest = (approvalId: string, comment: string) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target) return;

    setApprovals((prev) =>
      prev.map((item) =>
        item.id === approvalId
          ? {
              ...item,
              status: 'Approved',
              decisionComment: comment || 'Approved via Policy Gateway HITL Inbox.',
              decisionBy: profile.name,
              decisionAt: 'Just now',
            }
          : item
      )
    );

    // Resume linked workflow instance from Waiting for approval -> Completed
    setWorkflowInstances((prev) =>
      prev.map((inst) => {
        if (inst.id !== target.workflowInstanceId) return inst;
        const runningRes = transitionWorkflowInstanceState(inst, 'Running', 'Just now');
        const nextInst = runningRes.ok ? runningRes.instance : inst;
        return {
          ...nextInst,
          state: 'Completed',
          updatedAt: 'Just now',
          steps: nextInst.steps.map((s) =>
            s.status === 'waiting' || s.status === 'pending' || s.status === 'active'
              ? { ...s, status: 'completed', timestamp: 'Just now' }
              : s
          ),
        };
      })
    );

    // If linked to a Proposal, mark active version Approved & Sent
    if (target.actionType === 'Send Proposal') {
      setProposals((prev) =>
        prev.map((prop) => {
          const matchesId = target.proposalId && prop.id === target.proposalId;
          const matchesQuote = target.summary.includes(prop.quoteNumber.split('/')[0].trim());
          const matchesAccount = target.prospectName
            .toLowerCase()
            .includes(prop.account.toLowerCase());
          if (!matchesId && !matchesQuote && !matchesAccount) return prop;
          return {
            ...prop,
            status: 'Approved & Sent',
            approvedVersion: prop.activeVersion,
            updatedAt: 'Just now',
            versions: prop.versions.map((v) =>
              v.version === prop.activeVersion
                ? { ...v, approvalStatus: 'Approved' }
                : v
            ),
          };
        })
      );
    }

    appendAudit(
      'approval_decision',
      target.id,
      'Success',
      `Approved ${target.actionType} (${target.summary}) for ${target.workflowInstanceId}. ${
        comment ? `Note: ${comment}` : ''
      }`
    );
    appendAudit(
      'external_action',
      target.prospectName,
      'Success',
      `Policy Gateway executed approved ${target.actionType} for ${target.prospectName}.`
    );
  };

  const handleRejectRequest = (approvalId: string, comment: string) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target) return;

    setApprovals((prev) =>
      prev.map((item) =>
        item.id === approvalId
          ? {
              ...item,
              status: 'Rejected',
              decisionComment: comment || 'Rejected by reviewer.',
              decisionBy: profile.name,
              decisionAt: 'Just now',
            }
          : item
      )
    );

    setWorkflowInstances((prev) =>
      prev.map((inst) => {
        if (inst.id !== target.workflowInstanceId) return inst;
        const cancelled = transitionWorkflowInstanceState(inst, 'Cancelled', 'Just now');
        return cancelled.ok ? cancelled.instance : inst;
      })
    );

    appendAudit(
      'approval_decision',
      target.id,
      'Denied',
      `Rejected ${target.actionType} (${target.summary}); workflow ${target.workflowInstanceId} cancelled. Reason: ${comment || 'Not specified'}`
    );
  };

  const handleModifyApprovalPayload = (
    approvalId: string,
    updatedPayload: Record<string, string>,
    note: string
  ) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target) return;

    setApprovals((prev) =>
      prev.map((item) =>
        item.id === approvalId
          ? {
              ...item,
              payload: updatedPayload,
              status: 'Modified & Re-queued',
              decisionComment: note,
              decisionBy: profile.name,
              decisionAt: 'Just now',
            }
          : item
      )
    );

    appendAudit(
      'approval_decision',
      target.id,
      'Success',
      `Modified payload for ${target.id}; re-queued for fresh approval.`
    );
  };

  // UI-06 Prospects & Research Profile Handlers
  const handleAddDiscoveredPlace = (place: DiscoveredBusinessPlace): { added: boolean } => {
    const crmTarget: LeadProspect['crmTarget'] =
      profile.crmWorkspace === 'Salesforce Only'
        ? 'Salesforce'
        : profile.crmWorkspace === 'Dynamics 365 Only'
        ? 'Dynamics 365'
        : 'Dual-CRM';
    const candidateLead = convertPlaceToLeadProspect(place, crmTarget);
    let wasAdded = false;
    setLeads((prev) => {
      const merged = mergeLeadFromPlace(prev, candidateLead);
      wasAdded = merged.added;
      return merged.leads;
    });
    if (wasAdded) {
      appendAudit(
        'external_action',
        `Google Places -> ${place.name}`,
        'Success',
        `Added discovered business "${place.name}" (${place.formattedAddress}) to Prospects.`
      );
    }
    return { added: wasAdded };
  };

  const handleImportLeads = (imported: LeadProspect[]) => {
    if (imported.length === 0) return;
    setLeads((prev) => [...imported, ...prev]);
    appendAudit(
      'external_action',
      'CSV Prospect Import',
      'Success',
      `Imported ${imported.length} validated prospect(s) after review staging.`
    );
  };

  const handleAddManualLead = (lead: LeadProspect) => {
    setLeads((prev) => [lead, ...prev]);
    appendAudit(
      'external_action',
      `Manual Prospect -> ${lead.company}`,
      'Success',
      `Created manual prospect "${lead.company}" (${lead.industry}, ${lead.location}).`
    );
  };

  const handleRefreshResearchProfile = (leadId: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;
    const existingVersions = targetLead.researchVersions ?? [];
    const nextVersion = existingVersions.length + 1;
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        return {
          ...lead,
          researchVersions: [
            {
              version: nextVersion,
              generatedAt: 'Just now',
              modelLabel: 'Research Agent · Web Grounded',
              aiGenerated: true,
              productsAndServices: `${lead.company} operates in ${lead.industry} across ${lead.location}, offering commercial services aligned with enterprise automation.`,
              digitalPresence: lead.website
                ? `Active corporate website (${lead.website}) and verified ${lead.source} listing.`
                : `Indexed via ${lead.source}; website metadata pending verification.`,
              techStack: lead.techStack,
              competitors: lead.competitors,
              likelyPainPoints: lead.painPoints,
              unverifiedFields: [
                'Internal fiscal budget sign-off date (unverified — confirm via email)',
              ],
              sources: [
                {
                  title: `${lead.company} Corporate Overview`,
                  url: lead.website || `https://${lead.domain || 'example.com'}`,
                },
                {
                  title: `Industry Benchmark — ${lead.industry}`,
                  url: 'https://www.reuters.com/business/',
                },
              ],
            },
            ...(lead.researchVersions ?? []),
          ],
        };
      })
    );
    appendAudit(
      'external_action',
      `Research Profile v${nextVersion} · ${targetLead.company}`,
      'Success',
      `Generated new immutable Research Profile v${nextVersion} for ${targetLead.company}.`
    );
  };

  // UI-07 Proposals & Microsoft Graph Email Handlers
  const handleSaveProposalNewVersion = (proposalId: string, newSummary: string) => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target) return;
    const nextVersionNum = target.activeVersion + 1;
    const latestPrev = target.versions[0];

    setProposals((prev) =>
      prev.map((p) => {
        if (p.id !== proposalId) return p;
        return {
          ...p,
          activeVersion: nextVersionNum,
          approvedVersion: undefined,
          status: 'Awaiting HITL',
          updatedAt: 'Just now',
          executiveSummary: newSummary,
          versions: [
            {
              version: nextVersionNum,
              createdAt: 'Just now',
              createdBy: profile.name,
              aiGenerated: false,
              executiveSummary: newSummary,
              knowledgeChunkIds: latestPrev?.knowledgeChunkIds ?? p.knowledgeChunkIds,
              unsupportedStatements: latestPrev?.unsupportedStatements ?? p.unsupportedStatements,
              approvalStatus: 'Awaiting Approval',
            },
            ...p.versions.map((v) =>
              v.version === p.activeVersion
                ? { ...v, approvalStatus: 'Superseded' as const }
                : v
            ),
          ],
        };
      })
    );

    appendAudit(
      'approval_decision',
      `${target.quoteNumber} v${nextVersionNum}`,
      'Success',
      `Created proposal version v${nextVersionNum} for ${target.account}; prior approval cleared.`
    );
  };

  const handleQueueProposalApproval = (proposalId: string) => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target) return;

    const newApprovalId = `apr-${205 + approvals.length}`;
    const newApproval: ApprovalRequestItem = {
      id: newApprovalId,
      workflowInstanceId: workflowInstances[0]?.id ?? 'wf-1041',
      actionType: 'Send Proposal',
      prospectName: target.account,
      requesterId: profile.userId,
      requesterName: profile.name,
      assignedApproverRole: 'sales_rep',
      createdAt: 'Just now',
      expiresAtLabel: `In ${srsConfig.approvalExpiryHours}h`,
      hoursRemaining: srsConfig.approvalExpiryHours,
      isExpired: false,
      escalatedToManager: false,
      status: 'Pending',
      summary: `Send ${target.quoteNumber} v${target.activeVersion} (${target.totalValue}) to ${target.account}`,
      proposalId: target.id,
      proposalVersion: target.activeVersion,
      payload: {
        proposal: `${target.quoteNumber} (v${target.activeVersion})`,
        account: target.account,
        totalValue: target.totalValue,
        crmTarget: target.crmTarget,
        summary: target.executiveSummary,
      },
    };

    setApprovals((prev) => [newApproval, ...prev]);
    appendAudit(
      'approval_decision',
      newApprovalId,
      'Success',
      `Queued ${target.quoteNumber} v${target.activeVersion} into Approval Inbox.`
    );
    handleNavigateScreen('approvals');
  };

  const handleClassifyReply = (emailId: string, classification: ReplyClassification) => {
    setEmailComms((prev) =>
      prev.map((m) => (m.id === emailId ? { ...m, classification } : m))
    );
    appendAudit(
      'external_action',
      `Email:${emailId}`,
      'Success',
      `Updated Microsoft Graph reply classification to "${classification}".`
    );
  };

  const handleUpdateEmailDraft = (emailId: string, subject: string, body: string) => {
    setEmailComms((prev) =>
      prev.map((m) =>
        m.id === emailId
          ? { ...m, subject, body, status: 'Draft (Awaiting Approval)' }
          : m
      )
    );
    appendAudit(
      'external_action',
      `EmailDraft:${emailId}`,
      'Success',
      `Edited Microsoft Graph email draft "${subject}"; queued for HITL approval.`
    );
  };

  const handleUpdateFollowUpStatus = (
    followUpId: string,
    status: EmailFollowUpItem['status'],
    note?: string
  ) => {
    setFollowUps((prev) =>
      prev.map((fu) =>
        fu.id === followUpId
          ? { ...fu, status, outcomeNote: note ?? fu.outcomeNote }
          : fu
      )
    );
    appendAudit(
      'external_action',
      `FollowUp:${followUpId}`,
      'Success',
      `Updated scheduled email follow-up ${followUpId} status to "${status}".`
    );
  };

  // UI-08 Knowledge Base Handlers
  const handleUploadKnowledgeDoc = (payload: {
    fileName: string;
    fileType: 'PDF' | 'DOCX' | 'TXT';
    sizeMb: number;
    version: string;
  }) => {
    const chunkCount = Math.max(12, Math.round(payload.sizeMb * 26));
    const slug = payload.fileName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 14);
    const newDoc: KnowledgeDocumentItem = {
      id: `kb-${Date.now().toString().slice(-4)}`,
      fileName: payload.fileName,
      fileType: payload.fileType,
      sizeMb: payload.sizeMb,
      version: payload.version,
      uploadedBy: profile.name,
      uploadedAt: 'Just now',
      status: 'Ingested',
      chunkCount,
      chunkPrefix: `kb-${slug}`,
      collectionName: 'saleschamp_commercial_kb',
    };
    setKnowledgeDocs((prev) => [newDoc, ...prev]);
    appendAudit(
      'knowledge_change',
      newDoc.fileName,
      'Success',
      `Uploaded ${newDoc.fileName} (${newDoc.sizeMb} MB, ${newDoc.version}) and indexed ${chunkCount} chunks in Chroma.`
    );
  };

  const handleRemoveKnowledgeDoc = (docId: string) => {
    const target = knowledgeDocs.find((d) => d.id === docId);
    setKnowledgeDocs((prev) => prev.filter((d) => d.id !== docId));
    if (target) {
      appendAudit(
        'knowledge_change',
        target.fileName,
        'Success',
        `Removed document "${target.fileName}" and purged ${target.chunkCount} Chroma RAG chunks.`
      );
    }
  };

  // UI-09 CRM Connections Handlers
  const handleTestCrmConnection = (connectionId: string) => {
    const target = crmConnections.find((c) => c.id === connectionId);
    setCrmConnections((prev) =>
      prev.map((c) =>
        c.id === connectionId
          ? {
              ...c,
              status: 'Connected',
              circuitBreakerState: 'Closed (Healthy)',
              lastTestedAt: 'Just now',
            }
          : c
      )
    );
    if (target) {
      appendAudit(
        'crm_write',
        `${target.provider} OAuth Check`,
        'Success',
        `Verified ${target.provider} (${target.apiFlavor}) connection health; circuit breaker Closed.`
      );
    }
  };

  const handleResolveDuplicateCandidate = (
    duplicateId: string,
    resolution: 'Linked to Existing' | 'Created Separate Record'
  ) => {
    const target = duplicateCandidates.find((d) => d.id === duplicateId);
    setDuplicateCandidates((prev) =>
      prev.map((d) => (d.id === duplicateId ? { ...d, status: resolution } : d))
    );
    if (target) {
      if (resolution === 'Linked to Existing') {
        setCrmRecordLinks((prev) => [
          {
            id: `link-${Date.now().toString().slice(-4)}`,
            account: target.prospectName,
            provider: target.provider,
            remoteId: target.existingRemoteId,
            canonicalEntity: 'Opportunity',
            syncState: 'Synchronized',
            lastSynced: 'Just now',
            ownerId: profile.userId,
          },
          ...prev,
        ]);
      }
      appendAudit(
        'crm_write',
        `Duplicate:${target.prospectName}`,
        'Success',
        `Manually resolved duplicate candidate "${target.prospectName}" against ${target.existingRemoteId} -> ${resolution}.`
      );
    }
  };

  // UI-10 Analytics Snapshot Handler
  const handleSaveAnalyticsSnapshot = (snapshot: MetricSnapshotItem) => {
    setMetricSnapshots((prev) => [snapshot, ...prev]);
    appendAudit(
      'external_action',
      `Analytics:${snapshot.id}`,
      'Success',
      `Saved deterministic MetricSnapshot ${snapshot.id} (${snapshot.dateRange}, Weighted Forecast $${snapshot.weightedForecastUsd.toLocaleString()}).`
    );
  };

  // UI-11 Administration Handlers
  const handleCreateUser = (payload: {
    name: string;
    email: string;
    title: string;
    roles: UserRoleId[];
  }) => {
    const newUser: WorkspaceUser = {
      id: `usr-${Date.now().toString().slice(-4)}`,
      name: payload.name,
      email: payload.email,
      password: 'Password123!',
      title: payload.title,
      roles: payload.roles,
      active: true,
      failedAttempts: 0,
      lockedUntil: null,
      lastSignIn: 'Never',
    };
    setUsers((prev) => [...prev, newUser]);
    appendAudit(
      'config_change',
      `User:${newUser.email}`,
      'Success',
      `Created workspace user ${newUser.name} (${newUser.email}) with roles [${newUser.roles.join(', ')}].`
    );
  };

  const handleToggleUserActive = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, active: !u.active, failedAttempts: 0, lockedUntil: null }
          : u
      )
    );
    if (target) {
      appendAudit(
        'config_change',
        `User:${target.email}`,
        'Success',
        `${target.active ? 'Deactivated' : 'Re-activated'} account ${target.email}.`
      );
    }
  };

  const handleToggleUserRole = (userId: string, role: UserRoleId) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const hasRole = target.roles.includes(role);
    const nextRoles = hasRole
      ? target.roles.length > 1
        ? target.roles.filter((r) => r !== role)
        : target.roles
      : [...target.roles, role];
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, roles: nextRoles } : u))
    );
    if (profile.userId === userId) {
      setProfile((prev) => ({ ...prev, roles: nextRoles }));
    }
    appendAudit(
      'config_change',
      `RBAC:${target.email}`,
      'Success',
      `Updated roles for ${target.email} to [${nextRoles.join(', ')}].`
    );
  };

  const handleUpdateSrsConfig = (next: SrsSystemConfig) => {
    setSrsConfig(next);
    appendAudit(
      'config_change',
      'System Parameters',
      'Success',
      `Updated operational parameters (intent threshold ${Math.round(
        next.intentConfidenceThreshold * 100
      )}%, expiry ${next.approvalExpiryHours}h, retry limit ${next.retryLimit}x, follow-up delay ${
        next.followUpDelayDays
      }d).`
    );
  };

  const handleSimulateRoles = (roles: UserRoleId[]) => {
    const roleLabel = roles.map((r) => ROLE_LABELS[r]).join(' · ');
    setProfile((prev) => ({
      ...prev,
      roles,
      role: roleLabel,
    }));
    const nextPermitted = getPermittedScreens(roles);
    if (!nextPermitted.includes(activeScreen)) {
      setActiveScreen('os');
    }
    appendAudit(
      'config_change',
      'Active Role Simulator',
      'Success',
      `Switched active RBAC view to [${roles.join(', ')}].`
    );
  };

  // Command OS Skills & Workflow Canvas Handlers
  const handleRunSkill = (skill: SkillItem) => {
    const { timeText } = formatClockParts(new Date());
    const newRun = createWorkflowRunFromSkill(skill, nodes, timeText);
    setSkills((prev) => applySkillRunHealth(prev, skill.id));
    setActiveRun(newRun);
    setIsAutoStepping(true);
    if (effectiveScreen !== 'os') {
      handleNavigateScreen('os');
    }
  };

  const handleBatchRunSkills = (selectedSkills: SkillItem[]) => {
    if (selectedSkills.length === 0) return;
    const { timeText } = formatClockParts(new Date());
    const batchRun = createBatchWorkflowRun(selectedSkills, nodes, timeText);
    if (!batchRun) return;
    setSkills((prev) =>
      applyBatchSkillRunHealth(
        prev,
        selectedSkills.map((s) => s.id)
      )
    );
    setActiveRun(batchRun);
    setIsAutoStepping(true);
    if (effectiveScreen !== 'os') {
      handleNavigateScreen('os');
    }
  };

  const handleBatchDeleteSkills = (skillIds: string[]) => {
    if (skillIds.length === 0) return;
    const removedSet = new Set(skillIds);
    setSkills((prev) => deleteSkillsByIds(prev, skillIds));
    const affectsActiveRun =
      removedSet.has(activeRun.skillId) ||
      Boolean(activeRun.batchSkillIds?.some((id) => removedSet.has(id)));
    if (affectsActiveRun && activeRun.status !== 'completed') {
      setIsAutoStepping(false);
    }
  };

  const handleInspectSkill = (skill: SkillItem) => {
    const targetNodeId =
      skill.nodeSequence[skill.nodeSequence.length - 2] ?? skill.nodeSequence[0];
    if (targetNodeId) {
      setSelectedNodeId(targetNodeId);
    }
  };

  const handleApproveCheckpoint = () => {
    const currentStep = activeRun.steps[activeRun.currentStepIndex];
    if (currentStep) {
      setNodes((prev) =>
        addFeedbackToNode(prev, currentStep.nodeId, {
          author: profile.name,
          role: profile.role,
          verdict: 'approve',
          message: `Approved ${activeRun.skillName} checkpoint via Policy Gateway for CRM & Microsoft Graph dispatch.`,
          rubricRating: { accuracy: 5, clarity: 5, safety: 5 },
          createdAt: 'Just now',
        })
      );
    }
    setActiveRun((prev) => approveCheckpointAndResume(prev, nodes));
    setIsAutoStepping(true);
    appendAudit(
      'approval_decision',
      `OS Checkpoint · ${activeRun.skillName}`,
      'Success',
      `Approved orbital checkpoint for ${activeRun.skillName} and resumed execution.`
    );
  };

  const handleToggleRunPlay = () => {
    if (activeRun.status === 'completed') {
      const skill = skills.find((s) => s.id === activeRun.skillId) ?? skills[0];
      if (!skill) return;
      handleRunSkill(skill);
      return;
    }
    setIsAutoStepping((prev) => !prev);
  };

  const handleSubmitFeedback = (
    nodeId: string,
    payload: {
      author: string;
      role: string;
      verdict: FeedbackVerdict;
      message: string;
      rubricRating: RubricRating;
    }
  ) => {
    setNodes((prev) =>
      addFeedbackToNode(prev, nodeId, {
        ...payload,
        createdAt: 'Just now',
      })
    );
  };

  const handleToggleUpvote = (nodeId: string, feedbackId: string) => {
    setNodes((prev) => toggleFeedbackUpvote(prev, nodeId, feedbackId));
  };

  const handleToggleResolve = (nodeId: string, feedbackId: string) => {
    setNodes((prev) => resolveFeedbackComment(prev, nodeId, feedbackId));
  };

  const handleCreateSkill = (payload: {
    command: string;
    model: string;
    effort: SkillItem['effort'];
    description: string;
  }) => {
    const newSkill: SkillItem = {
      id: `skill-${Date.now()}`,
      command: payload.command,
      model: payload.model,
      effort: payload.effort,
      description: payload.description,
      nodeSequence: ['node-01', 'node-07', 'node-10', 'node-19', 'node-22', 'node-24'],
      lastRunLabel: 'New',
      department: 'Proposals',
      requiresApproval: true,
      ragNamespace: 'chroma_commercial_kb',
      healthStatus: 'idle',
      healthMessage: 'Ready for workflow execution',
    };
    setSkills((prev) => [...prev, newSkill]);
  };

  const handleUpdateSkill = (
    skillId: string,
    patch: Partial<Pick<SkillItem, 'model' | 'effort' | 'requiresApproval' | 'ragNamespace'>>
  ) => {
    setSkills((prev) => updateSkillSettings(prev, skillId, patch));
  };

  const handleTriggerRoutine = (routine: RoutineItem) => {
    const skill = skills.find((s) => s.id === routine.skillId) ?? skills[0];
    setRoutines((prev) =>
      prev.map((r) => (r.id === routine.id ? { ...r, status: 'FIRED' } : r))
    );
    if (skill) {
      handleRunSkill(skill);
    }
  };

  const selectedNode = selectedNodeId
    ? nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;

  const activeCheckpointNodeId =
    activeRun.steps[activeRun.currentStepIndex]?.nodeId ?? 'node-19';

  const sharedScreenProps = {
    activeScreen: effectiveScreen,
    profile,
    isPanelOpen,
    activePanelTab,
    sidebarMode,
    theme,
    pendingApprovalCount,
    onToggleTheme: handleToggleTheme,
    onTogglePanel: handleTogglePanel,
    onToggleSidebar: handleToggleSidebar,
    onNavigateScreen: handleNavigateScreen,
    onSignOut: handleSignOut,
  };

  // UI-01: Sign In Gate when signed out
  if (!isSignedIn) {
    return (
      <SignInScreen
        users={users}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAttemptSignIn={handleAttemptSignIn}
      />
    );
  }

  return (
    <div className="min-h-screen w-full flex bg-[#060607] text-[#F2F0EC]">
      <ScreenSidebar
        mode={sidebarMode}
        activeScreen={effectiveScreen}
        profile={profile}
        theme={theme}
        pendingApprovalCount={pendingApprovalCount}
        onChangeMode={setSidebarMode}
        onNavigateScreen={handleNavigateScreen}
        onOpenDrawerTab={(tab) => {
          setActivePanelTab(tab);
          setIsPanelOpen(true);
        }}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* UI-03: Request Console */}
      {effectiveScreen === 'requests' && (
        <RequestConsoleScreen
          {...sharedScreenProps}
          requests={requests}
          config={srsConfig}
          onConfirmAndStartRequest={handleConfirmAndStartRequest}
          onOpenInstance={(instanceId) => {
            setSelectedInstanceId(instanceId);
            handleNavigateScreen('instances');
          }}
        />
      )}

      {/* UI-04: Workflow Instances */}
      {effectiveScreen === 'instances' && (
        <WorkflowInstancesScreen
          {...sharedScreenProps}
          instances={workflowInstances}
          selectedInstanceId={selectedInstanceId}
          onTransitionInstance={handleTransitionWorkflowInstance}
          onOpenApprovals={() => handleNavigateScreen('approvals')}
        />
      )}

      {/* UI-05: Approval Inbox */}
      {effectiveScreen === 'approvals' && (
        <ApprovalInboxScreen
          {...sharedScreenProps}
          approvals={approvals}
          onApprove={handleApproveRequest}
          onReject={handleRejectRequest}
          onModifyPayload={handleModifyApprovalPayload}
        />
      )}

      {/* UI-06: Prospects & Profiles */}
      {effectiveScreen === 'leads' && (
        <LeadDiscoveryScreen
          {...sharedScreenProps}
          leads={leads}
          mapsApiKey={mapsApiKey}
          config={srsConfig}
          onUpdateLeadStatus={(leadId, status) =>
            setLeads((prev) =>
              prev.map((l) => (l.id === leadId ? { ...l, crmStatus: status } : l))
            )
          }
          onAddDiscoveredPlace={handleAddDiscoveredPlace}
          onImportLeads={handleImportLeads}
          onAddManualLead={handleAddManualLead}
          onRefreshResearchProfile={handleRefreshResearchProfile}
          onDraftProposalForLead={(lead) => {
            const existing = proposals.find((p) => p.account === lead.company);
            if (!existing) {
              const newQuote = `PR-${92 + proposals.length} / QT-${4095 + proposals.length}`;
              const unitVal = Number(lead.estimatedValue.replace(/[^0-9]/g, '')) || 55000;
              const summaryText = `Chroma RAG commercial proposal addressing ${lead.painPoints}`;
              const chunkIds = ['kb-pricing-01#c04', 'kb-sla-02#c11'];
              const flags = [
                'Confirm deployment timeline with prospect before final approval.',
              ];
              setProposals((prev) => [
                {
                  id: `prop-${Date.now()}`,
                  quoteNumber: newQuote,
                  account: lead.company,
                  ownerId: profile.userId,
                  crmTarget: lead.crmTarget,
                  totalValue: lead.estimatedValue,
                  modelUsed: 'Gemini · Chroma RAG',
                  ragSourcesCount: 6,
                  rubricScore: 4.7,
                  status: 'Awaiting HITL',
                  updatedAt: 'Just now',
                  executiveSummary: summaryText,
                  activeVersion: 1,
                  approvedVersion: undefined,
                  knowledgeChunkIds: chunkIds,
                  unsupportedStatements: flags,
                  createdDaysAgo: 0,
                  versions: [
                    {
                      version: 1,
                      createdAt: 'Just now',
                      createdBy: 'Proposal Agent',
                      aiGenerated: true,
                      executiveSummary: summaryText,
                      knowledgeChunkIds: chunkIds,
                      unsupportedStatements: flags,
                      approvalStatus: 'Awaiting Approval',
                    },
                  ],
                  lineItems: [
                    {
                      code: 'SC-CORE-ENT',
                      description: 'SalesChamp Enterprise Workflow & CRM Automation License',
                      qty: 1,
                      unitPrice: unitVal,
                      deliveryTier: 'Standard SLA',
                    },
                  ],
                },
                ...prev,
              ]);
            }
            handleNavigateScreen('proposals');
          }}
        />
      )}

      {/* UI-07: Proposals & Email Communications */}
      {effectiveScreen === 'proposals' && (
        <ProposalStudioScreen
          {...sharedScreenProps}
          proposals={proposals}
          emailComms={emailComms}
          followUps={followUps}
          onSaveProposalNewVersion={handleSaveProposalNewVersion}
          onQueueProposalApproval={handleQueueProposalApproval}
          onClassifyReply={handleClassifyReply}
          onUpdateEmailDraft={handleUpdateEmailDraft}
          onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
        />
      )}

      {/* UI-08: Knowledge Base */}
      {effectiveScreen === 'knowledge' && (
        <KnowledgeBaseScreen
          {...sharedScreenProps}
          documents={knowledgeDocs}
          onUploadDocument={handleUploadKnowledgeDoc}
          onRemoveDocument={handleRemoveKnowledgeDoc}
        />
      )}

      {/* UI-09: CRM Connections */}
      {effectiveScreen === 'crm-connections' && (
        <CrmConnectionsScreen
          {...sharedScreenProps}
          connections={crmConnections}
          fieldMappings={INITIAL_CRM_FIELD_MAPPINGS}
          recordLinks={crmRecordLinks}
          duplicateCandidates={duplicateCandidates}
          onTestConnection={handleTestCrmConnection}
          onResolveDuplicate={handleResolveDuplicateCandidate}
        />
      )}

      {/* UI-10: Deterministic Analytics */}
      {effectiveScreen === 'analytics' && (
        <ExecutiveAnalyticsScreen
          {...sharedScreenProps}
          leads={leads}
          deals={INITIAL_PIPELINE_DEALS}
          proposals={proposals}
          emailComms={emailComms}
          followUps={followUps}
          instances={workflowInstances}
          snapshots={metricSnapshots}
          onSaveSnapshot={handleSaveAnalyticsSnapshot}
        />
      )}

      {/* UI-11: Administration & RBAC */}
      {effectiveScreen === 'admin' && (
        <AdministrationScreen
          {...sharedScreenProps}
          users={users}
          config={srsConfig}
          onCreateUser={handleCreateUser}
          onToggleUserActive={handleToggleUserActive}
          onToggleUserRole={handleToggleUserRole}
          onUpdateConfig={handleUpdateSrsConfig}
          onSimulateRoles={handleSimulateRoles}
        />
      )}

      {/* UI-12: Read-Only Audit View */}
      {effectiveScreen === 'audit' && (
        <AuditViewScreen
          {...sharedScreenProps}
          auditEvents={auditEvents}
        />
      )}

      {/* Preserved: Skills & Second Brain Matrix */}
      {effectiveScreen === 'skills-matrix' && (
        <SkillsMatrixScreen
          profile={profile}
          skills={skills}
          routines={routines}
          matrixSettings={matrixSettings}
          isPanelOpen={isPanelOpen}
          activePanelTab={activePanelTab}
          sidebarMode={sidebarMode}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onTogglePanel={handleTogglePanel}
          onToggleSidebar={handleToggleSidebar}
          onBackToOs={() => handleNavigateScreen('os')}
          onUpdateMatrixSettings={setMatrixSettings}
          onUpdateSkill={handleUpdateSkill}
          onRunSkillInOs={handleRunSkill}
        />
      )}

      {/* Preserved: Grounded Agent Chat */}
      {effectiveScreen === 'chat' && (
        <ChatScreen
          {...sharedScreenProps}
          leads={leads}
          proposals={proposals}
        />
      )}

      {/* Dashboard / Command OS — Modular Resizable, Collapsible & Repositionable Workspace */}
      {effectiveScreen === 'os' && (
        <ModularDashboardWorkspace
          now={now}
          profile={profile}
          theme={theme}
          sidebarMode={sidebarMode}
          zoomTransition={zoomTransition}
          centerView={centerView}
          nodes={nodes}
          selectedNodeId={selectedNodeId}
          activeRun={activeRun}
          isAutoStepping={isAutoStepping}
          activeCheckpointNodeId={activeCheckpointNodeId}
          pipelineDeals={INITIAL_PIPELINE_DEALS}
          emails={INITIAL_EMAILS}
          emailMix={EMAIL_MIX_SEGMENTS}
          skills={skills}
          routines={routines}
          onToggleTheme={handleToggleTheme}
          onSignOut={handleSignOut}
          onToggleCenterView={() =>
            setCenterView((prev) => (prev === 'orbital' ? 'pipeline' : 'orbital'))
          }
          onSelectNode={(id) => setSelectedNodeId(id)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenReport={() => setIsReportModalOpen(true)}
          onToggleRunPlay={handleToggleRunPlay}
          onApproveCheckpoint={handleApproveCheckpoint}
          onOpenSkillsMatrix={handleZoomToSkillsMatrix}
          onOpenCalendarModal={() => setIsCalendarOpen(true)}
          onSelectEmail={(em) => setActiveEmail(em)}
          onRunSkill={handleRunSkill}
          onBatchRunSkills={handleBatchRunSkills}
          onBatchDeleteSkills={handleBatchDeleteSkills}
          onInspectSkill={handleInspectSkill}
          onOpenAddSkill={() => setIsAddSkillOpen(true)}
          onTriggerRoutine={handleTriggerRoutine}
        />
      )}

      {/* Collapsible Top-Left Navigation, Profile, OS & Skill Settings Drawer */}
      <CollapsibleNavPanel
        isOpen={isPanelOpen}
        activeTab={activePanelTab}
        activeScreen={effectiveScreen}
        profile={profile}
        platformSettings={platformSettings}
        matrixSettings={matrixSettings}
        skills={skills}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
        onClose={() => setIsPanelOpen(false)}
        onChangeTab={(tab) => setActivePanelTab(tab)}
        onNavigateScreen={handleNavigateScreen}
        onUpdateProfile={setProfile}
        onUpdatePlatformSettings={setPlatformSettings}
        onUpdateMatrixSettings={setMatrixSettings}
        onUpdateSkill={handleUpdateSkill}
      />

      {/* Collaborative Node Inspector & Feedback Drawer */}
      {selectedNode && (
        <NodeFeedbackDrawer
          node={selectedNode}
          activeRun={activeRun}
          onClose={() => setSelectedNodeId(null)}
          onSubmitFeedback={handleSubmitFeedback}
          onToggleUpvote={handleToggleUpvote}
          onToggleResolve={handleToggleResolve}
          onApproveCheckpoint={handleApproveCheckpoint}
        />
      )}

      {/* Workspace Modals */}
      {isSearchOpen && (
        <CommandSearchModal
          nodes={nodes}
          skills={skills}
          onClose={() => setIsSearchOpen(false)}
          onSelectNode={(id) => setSelectedNodeId(id)}
          onRunSkill={handleRunSkill}
        />
      )}

      {isAddSkillOpen && (
        <AddSkillModal
          onClose={() => setIsAddSkillOpen(false)}
          onCreateSkill={handleCreateSkill}
        />
      )}

      {activeEmail && (
        <EmailDetailModal
          email={activeEmail}
          skills={skills}
          onClose={() => setActiveEmail(null)}
          onRouteToSkill={handleRunSkill}
        />
      )}

      {isCalendarOpen && (
        <CalendarAgendaModal
          events={INITIAL_CALENDAR_EVENTS}
          onClose={() => setIsCalendarOpen(false)}
        />
      )}

      {isReportModalOpen && (
        <SkillPerformanceReportModal
          skills={skills}
          nodes={nodes}
          activeRun={activeRun}
          routines={routines}
          profile={profile}
          onClose={() => setIsReportModalOpen(false)}
        />
      )}
      </div>
    </div>
  );
}
