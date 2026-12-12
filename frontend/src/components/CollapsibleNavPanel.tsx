import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  GitBranch,
  GitCompareArrows,
  LogOut,
  MessageSquare,
  Orbit,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  ScrollText,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  AppScreenId,
  CollapsiblePanelTab,
  PlatformSettings,
  SidebarMode,
  SkillItem,
  SkillMatrixSettings,
  ThemeMode,
  UserProfile,
} from '../types/os';
import { getPermittedScreens } from '../utils/srsEngine';
import { ThemeToggleButton } from './ThemeToggleButton';

interface TopLeftControlBarProps {
  profile: UserProfile;
  isPanelOpen: boolean;
  activeTab: CollapsiblePanelTab;
  onTogglePanel: (preferredTab?: CollapsiblePanelTab) => void;
  sidebarMode?: SidebarMode;
  onToggleSidebar?: () => void;
  compact?: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

export function TopLeftControlBar({
  profile,
  isPanelOpen,
  activeTab,
  onTogglePanel,
  sidebarMode,
  onToggleSidebar,
  compact = false,
  theme,
  onToggleTheme,
}: TopLeftControlBarProps) {
  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const isSidebarExpanded = sidebarMode === 'expanded';
  const screensActive = onToggleSidebar
    ? isSidebarExpanded
    : isPanelOpen && activeTab === 'screens';

  return (
    <div
      className={`flex items-center justify-between gap-1 ${
        compact ? '' : 'px-3 py-2.5 border-b border-white/10 bg-[#08080A]'
      }`}
    >
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={() => (onToggleSidebar ? onToggleSidebar() : onTogglePanel('screens'))}
          aria-expanded={screensActive}
          title={
            onToggleSidebar
              ? sidebarMode === 'expanded'
                ? 'Minimize screens sidebar'
                : 'Expand screens sidebar'
              : 'Toggle workspace navigation and settings panel'
          }
          aria-label={
            onToggleSidebar
              ? sidebarMode === 'expanded'
                ? 'Minimize screens sidebar'
                : 'Expand screens sidebar'
              : 'Toggle workspace navigation and settings panel'
          }
          className={`inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            screensActive
              ? 'border-[#EA6A2A] text-[#EA6A2A] bg-[#EA6A2A]/10'
              : 'border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {(compact || !isSidebarExpanded) && <span>Screens</span>}
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel('profile')}
          aria-label={`Open profile settings for ${profile.name}`}
          aria-pressed={isPanelOpen && activeTab === 'profile'}
          className={`inline-flex items-center gap-1.5 px-2 py-1.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isPanelOpen && activeTab === 'profile'
              ? 'border-[#EA6A2A] text-[#EA6A2A] bg-[#EA6A2A]/10'
              : 'border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A]'
          }`}
        >
          <span className="w-4 h-4 rounded-full bg-[#EA6A2A]/20 border border-[#EA6A2A]/60 text-[9px] font-mono font-semibold text-[#EA6A2A] flex items-center justify-center shrink-0">
            {initials || 'UH'}
          </span>
          <span className="text-[11px] font-medium">Profile</span>
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {theme && onToggleTheme && compact && (
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} className="py-1.5" />
        )}
        <button
          type="button"
          onClick={() => onTogglePanel('settings')}
          aria-label="Open platform and skill settings"
          aria-pressed={isPanelOpen && (activeTab === 'settings' || activeTab === 'skills')}
          className={`inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isPanelOpen && (activeTab === 'settings' || activeTab === 'skills')
              ? 'border-[#EA6A2A] text-[#EA6A2A] bg-[#EA6A2A]/10'
              : 'border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white'
          }`}
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
}

interface CollapsibleNavPanelProps {
  isOpen: boolean;
  activeTab: CollapsiblePanelTab;
  activeScreen: AppScreenId;
  profile: UserProfile;
  platformSettings: PlatformSettings;
  matrixSettings: SkillMatrixSettings;
  skills: SkillItem[];
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onSignOut?: () => void;
  onClose: () => void;
  onChangeTab: (tab: CollapsiblePanelTab) => void;
  onNavigateScreen: (screen: AppScreenId) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdatePlatformSettings: (next: PlatformSettings) => void;
  onUpdateMatrixSettings: (next: SkillMatrixSettings) => void;
  onUpdateSkill: (
    skillId: string,
    patch: Partial<Pick<SkillItem, 'model' | 'effort' | 'requiresApproval' | 'ragNamespace'>>
  ) => void;
}

export const SCREEN_ITEMS: Array<{
  id: AppScreenId;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: typeof Orbit;
}> = [
  {
    id: 'os',
    label: 'Dashboard (Command OS)',
    shortLabel: 'Dashboard',
    subtitle: '7-agent orbital visualizer, HITL checkpoint & Skills Deck',
    icon: Activity,
  },
  {
    id: 'requests',
    label: 'Request Console',
    shortLabel: 'Request Console',
    subtitle: 'Natural-language intake, clarifying questions & workflow launch',
    icon: Sparkles,
  },
  {
    id: 'instances',
    label: 'Workflow Instances',
    shortLabel: 'Workflows',
    subtitle: '8-state LangGraph machine, PostgreSQL checkpoints & cancel/restart',
    icon: GitBranch,
  },
  {
    id: 'approvals',
    label: 'Approval Inbox',
    shortLabel: 'Approvals',
    subtitle: 'HITL payload inspection, Approve / Modify / Reject & 24h escalation',
    icon: CheckSquare,
  },
  {
    id: 'leads',
    label: 'Prospects & Profiles',
    shortLabel: 'Prospects & Profiles',
    subtitle: 'Google Places + Maps, CSV import, ranking factors & versioned dossiers',
    icon: Radar,
  },
  {
    id: 'proposals',
    label: 'Proposals & Communications',
    shortLabel: 'Proposals & Email',
    subtitle: 'Chroma RAG proposals, Microsoft Graph email & scheduled follow-ups',
    icon: FileText,
  },
  {
    id: 'knowledge',
    label: 'Knowledge Base',
    shortLabel: 'Knowledge Base',
    subtitle: 'Admin PDF/DOCX/TXT ingestion (<=20 MB) into Chroma vector store',
    icon: BookOpen,
  },
  {
    id: 'crm-connections',
    label: 'CRM Connections',
    shortLabel: 'CRM Connections',
    subtitle: 'Canonical Salesforce REST & Dynamics 365 Dataverse + duplicate queue',
    icon: GitCompareArrows,
  },
  {
    id: 'analytics',
    label: 'Analytics & Forecasts',
    shortLabel: 'Analytics',
    subtitle: 'Deterministic pipeline math, weighted forecast & MetricSnapshots',
    icon: BarChart3,
  },
  {
    id: 'admin',
    label: 'Administration & RBAC',
    shortLabel: 'Administration',
    subtitle: 'Users, multi-role assignment, permission matrix & system parameters',
    icon: Shield,
  },
  {
    id: 'audit',
    label: 'Audit View (Read-Only)',
    shortLabel: 'Audit Trail',
    subtitle: 'Append-only log of auth, approvals, external sends & RBAC denials',
    icon: ScrollText,
  },
  {
    id: 'skills-matrix',
    label: 'Skills & Second Brain',
    shortLabel: 'Skills Matrix',
    subtitle: 'Concentric RAG memory rings & agent skill router',
    icon: Orbit,
  },
  {
    id: 'chat',
    label: 'Grounded Agent Chat',
    shortLabel: 'Agent Chat',
    subtitle: 'Multi-turn Gemini copilot with Google Search & Maps grounding',
    icon: MessageSquare,
  },
];

interface ScreenSidebarProps {
  mode: SidebarMode;
  activeScreen: AppScreenId;
  profile: UserProfile;
  theme: ThemeMode;
  pendingApprovalCount: number;
  onChangeMode: (mode: SidebarMode) => void;
  onNavigateScreen: (screen: AppScreenId) => void;
  onOpenDrawerTab: (tab: CollapsiblePanelTab) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export function ScreenSidebar({
  mode,
  activeScreen,
  profile,
  theme,
  pendingApprovalCount,
  onChangeMode,
  onNavigateScreen,
  onOpenDrawerTab,
  onToggleTheme,
  onSignOut,
}: ScreenSidebarProps) {
  const isLight = theme === 'light';
  const permittedScreens = useMemo(
    () => new Set(getPermittedScreens(profile.roles)),
    [profile.roles]
  );

  const visibleScreenItems = useMemo(
    () => SCREEN_ITEMS.filter((item) => permittedScreens.has(item.id)),
    [permittedScreens]
  );

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  // Retracted state: top-left arrow-only button to restore sidebar
  if (mode === 'retracted') {
    return (
      <div className="fixed left-2 top-2.5 z-40">
        <button
          type="button"
          data-testid="sidebar-restore-handle"
          onClick={() => onChangeMode('expanded')}
          title="Open Sidebar"
          aria-label="Open Sidebar"
          className={`w-8 h-8 flex items-center justify-center border shadow-md transition-colors cursor-pointer ${
            isLight
              ? 'bg-[#FAF9F5] border-[#181614]/20 text-[#181614] hover:border-[#EA6A2A] hover:text-[#EA6A2A]'
              : 'bg-[#09090B] border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A]'
          }`}
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const isMinimized = mode === 'minimized';

  const shellSurface = isLight
    ? 'bg-[#FAF9F5] text-[#181614] border-[#181614]/12'
    : 'bg-[#09090B] text-[#F2F0EC] border-white/10';

  const headerDivider = isLight ? 'border-[#181614]/12' : 'border-white/10';
  const mutedText = isLight ? 'text-[#5C574F]' : 'text-[#8E8B84]';
  const subtleIconBtn = isLight
    ? 'border-[#181614]/15 text-[#5C574F] hover:border-[#EA6A2A] hover:text-[#EA6A2A] bg-white'
    : 'border-white/12 text-[#9B968D] hover:border-[#EA6A2A] hover:text-[#EA6A2A] bg-[#0F0F12]';

  return (
    <aside
      data-testid="screens-sidebar"
      data-sidebar-mode={mode}
      aria-label="SalesChamp screens sidebar"
      className={`sticky top-0 h-screen shrink-0 border-r flex flex-col z-30 transition-[width] duration-200 ease-out ${shellSurface} ${
        isMinimized ? 'w-[62px]' : 'w-[228px]'
      }`}
    >
      {/* Sidebar Header: Brand + Minimize / Retract Controls */}
      <div
        className={`border-b ${headerDivider} flex items-center shrink-0 ${
          isMinimized ? 'flex-col gap-1.5 py-2.5 px-2' : 'justify-between gap-2 px-3.5 py-3'
        }`}
      >
        {!isMinimized ? (
          <>
            <button
              type="button"
              onClick={() => onNavigateScreen('os')}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-[#EA6A2A] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
                <polyline points="3 7 12 12 21 7" />
                <line x1="12" y1="12" x2="12" y2="22" />
              </svg>
              <span className="font-[family-name:var(--font-display)] text-sm font-bold tracking-tight truncate">
                SalesChamp
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="sidebar-minimize-btn"
                onClick={() => onChangeMode('minimized')}
                title="Minimize sidebar to icon rail"
                aria-label="Minimize sidebar to icon rail"
                className={`p-1.5 border transition-colors cursor-pointer ${subtleIconBtn}`}
              >
                <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="sidebar-retract-btn"
                onClick={() => onChangeMode('retracted')}
                title="Retract sidebar to side"
                aria-label="Retract sidebar to side"
                className={`p-1.5 border transition-colors cursor-pointer ${subtleIconBtn}`}
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              data-testid="sidebar-expand-btn"
              onClick={() => onChangeMode('expanded')}
              title="Expand screens sidebar"
              aria-label="Expand screens sidebar"
              className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${subtleIconBtn}`}
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="sidebar-retract-btn"
              onClick={() => onChangeMode('retracted')}
              title="Retract sidebar to side"
              aria-label="Retract sidebar to side"
              className={`w-9 h-7 flex items-center justify-center border transition-colors cursor-pointer ${subtleIconBtn}`}
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* RBAC-Filtered Screens Navigation */}
      <nav
        aria-label="SalesChamp screens"
        className={`flex-1 overflow-y-auto ${isMinimized ? 'p-2 space-y-1.5' : 'p-2.5 space-y-1'}`}
      >
        {!isMinimized && (
          <div className={`px-2 pt-1 pb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] ${mutedText}`}>
            <span>Screens</span>
            <span className="tabular-nums">{visibleScreenItems.length}</span>
          </div>
        )}

        {visibleScreenItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          const showApprovalsCount = item.id === 'approvals' && pendingApprovalCount > 0;

          if (isMinimized) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateScreen(item.id)}
                title={
                  showApprovalsCount
                    ? `${item.shortLabel} (${pendingApprovalCount})`
                    : item.shortLabel
                }
                aria-label={item.shortLabel}
                aria-current={isActive ? 'page' : undefined}
                className={`relative w-full h-10 flex items-center justify-center border transition-colors cursor-pointer ${
                  isActive
                    ? isLight
                      ? 'border-[#EA6A2A] bg-[#FFF4EC] text-[#EA6A2A]'
                      : 'border-[#EA6A2A] bg-[#EA6A2A]/15 text-[#EA6A2A]'
                    : isLight
                    ? 'border-transparent text-[#5C574F] hover:border-[#181614]/15 hover:bg-white hover:text-[#181614]'
                    : 'border-transparent text-[#9B968D] hover:border-white/15 hover:bg-white/[0.04] hover:text-[#F2F0EC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {showApprovalsCount && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#EA6A2A] text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateScreen(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full text-left px-2.5 py-2 border transition-colors flex items-center gap-2.5 cursor-pointer ${
                isActive
                  ? isLight
                    ? 'border-[#EA6A2A] bg-[#FFF4EC] text-[#181614]'
                    : 'border-[#EA6A2A] bg-[#EA6A2A]/12 text-[#F2F0EC]'
                  : isLight
                  ? 'border-transparent bg-transparent text-[#3F3B36] hover:border-[#181614]/12 hover:bg-white hover:text-[#181614]'
                  : 'border-transparent bg-transparent text-[#B8B4AC] hover:border-white/12 hover:bg-white/[0.03] hover:text-[#F2F0EC]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#EA6A2A]' : mutedText
                }`}
                aria-hidden="true"
              />
              <span className="text-xs font-medium truncate flex-1">{item.shortLabel}</span>
              {showApprovalsCount && (
                <span className="text-[10px] font-mono font-semibold text-[#EA6A2A] tabular-nums shrink-0">
                  ({pendingApprovalCount})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Profile, Settings, Theme, Sign Out */}
      <div
        className={`border-t ${headerDivider} shrink-0 ${
          isMinimized ? 'p-2 flex flex-col items-center gap-1.5' : 'p-2.5 space-y-1.5'
        }`}
      >
        {isMinimized ? (
          <>
            <button
              type="button"
              data-testid="sidebar-profile-btn"
              onClick={() => onOpenDrawerTab('profile')}
              title={`Profile (${profile.name})`}
              aria-label={`Open profile for ${profile.name}`}
              className={`w-10 h-9 flex items-center justify-center border transition-colors cursor-pointer ${subtleIconBtn}`}
            >
              <span className="w-5 h-5 rounded-full bg-[#EA6A2A]/20 border border-[#EA6A2A]/60 text-[9px] font-mono font-semibold text-[#EA6A2A] flex items-center justify-center">
                {initials || 'UH'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawerTab('settings')}
              title="Platform & Skill Settings"
              aria-label="Open platform and skill settings"
              className={`w-10 h-9 flex items-center justify-center border transition-colors cursor-pointer ${subtleIconBtn}`}
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <ThemeToggleButton
              theme={theme}
              onToggle={onToggleTheme}
              compact
              className="w-10 h-9 justify-center px-0"
            />
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign out of SalesChamp workspace"
              className={`w-10 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
                isLight
                  ? 'border-rose-300 text-rose-700 hover:bg-rose-50 bg-white'
                  : 'border-rose-500/35 text-rose-300 hover:bg-rose-500/10 bg-[#0F0F12]'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="sidebar-profile-btn"
                onClick={() => onOpenDrawerTab('profile')}
                aria-label={`Open profile settings for ${profile.name}`}
                className={`px-2 py-1.5 text-[11px] font-mono border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleIconBtn}`}
              >
                <span className="w-4 h-4 rounded-full bg-[#EA6A2A]/20 border border-[#EA6A2A]/60 text-[9px] font-mono font-semibold text-[#EA6A2A] flex items-center justify-center shrink-0">
                  {initials || 'UH'}
                </span>
                <span>Profile</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenDrawerTab('settings')}
                className={`px-2 py-1.5 text-[11px] font-mono border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${subtleIconBtn}`}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <ThemeToggleButton
                theme={theme}
                onToggle={onToggleTheme}
                className="flex-1 justify-center py-1.5"
              />
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out of SalesChamp workspace"
                className={`px-2.5 py-1.5 text-[11px] font-mono border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isLight
                    ? 'border-rose-300 text-rose-700 hover:bg-rose-50 bg-white'
                    : 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10'
                }`}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

export function CollapsibleNavPanel({
  isOpen,
  activeTab,
  activeScreen,
  profile,
  platformSettings,
  matrixSettings,
  skills,
  theme = 'dark',
  onToggleTheme,
  onSignOut,
  onClose,
  onChangeTab,
  onNavigateScreen,
  onUpdateProfile,
  onUpdatePlatformSettings,
  onUpdateMatrixSettings,
  onUpdateSkill,
}: CollapsibleNavPanelProps) {
  const [draftProfile, setDraftProfile] = useState<UserProfile>(profile);
  const [selectedSkillId, setSelectedSkillId] = useState<string>(skills[0]?.id ?? '');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const permittedScreens = useMemo(
    () => new Set(getPermittedScreens(profile.roles)),
    [profile.roles]
  );

  if (!isOpen) return null;

  const selectedSkill = skills.find((s) => s.id === selectedSkillId) ?? skills[0];
  const visibleScreenItems = SCREEN_ITEMS.filter((item) => permittedScreens.has(item.id));

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!draftProfile.name.trim() || !draftProfile.email.trim()) return;
    onUpdateProfile({
      ...profile,
      name: draftProfile.name,
      email: draftProfile.email,
      crmWorkspace: draftProfile.crmWorkspace,
      emailConnector: draftProfile.emailConnector,
      hitlAutoApproveLowRisk: draftProfile.hitlAutoApproveLowRisk,
    });
    setSavedNotice('Profile saved');
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="SalesChamp Navigation, Profile, and Skill Settings"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Collapse navigation panel"
        className={`fixed inset-0 cursor-pointer ${
          theme === 'light' ? 'bg-[#181614]/35' : 'bg-black/65'
        }`}
      />

      {/* Left Collapsible Drawer */}
      <aside
        className={`relative z-10 w-full max-w-[380px] h-full border-r flex flex-col shadow-2xl ${
          theme === 'light'
            ? 'bg-[#FAF9F5] border-[#181614]/15 text-[#181614]'
            : 'bg-[#09090B] border-white/15 text-[#F2F0EC]'
        }`}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide text-[#F2F0EC]">
              SalesChamp Workspace
            </div>
            <div className="text-[11px] font-mono text-[#8E8B84] truncate">
              {profile.name} · {profile.role}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close collapsible panel"
            className="p-1.5 text-[#9B968D] hover:text-white border border-white/10 hover:border-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Segmented Navigation Tabs */}
        <div
          className="grid grid-cols-4 border-b border-white/10 bg-[#060607] text-[11px] font-mono"
          role="tablist"
          aria-label="Workspace panel sections"
        >
          {(
            [
              { id: 'screens', label: 'Screens', icon: Activity },
              { id: 'profile', label: 'Profile', icon: User },
              { id: 'settings', label: 'Stack', icon: Settings },
              { id: 'skills', label: 'Skills', icon: Sliders },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`py-2.5 px-2 flex items-center justify-center gap-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#EA6A2A] text-[#EA6A2A] bg-white/[0.03]'
                    : 'border-transparent text-[#8E8B84] hover:text-[#EAE7E1]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === 'screens' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                <span>Workspace Screens</span>
                <span>{visibleScreenItems.length} permitted</span>
              </div>
              <nav aria-label="SalesChamp screens" className="space-y-1.5">
                {visibleScreenItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigateScreen(item.id);
                        onClose();
                      }}
                      className={`w-full text-left px-3 py-2 border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        isActive
                          ? 'border-[#EA6A2A] bg-[#EA6A2A]/10'
                          : 'border-white/10 bg-[#0C0C0F] hover:border-white/25'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isActive ? 'text-[#EA6A2A]' : 'text-[#9B968D]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-medium ${
                              isActive ? 'text-[#F2F0EC]' : 'text-[#D8D4CC]'
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7E7A72] leading-snug mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </nav>

              {onSignOut && (
                <div className="pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="w-full px-3 py-2 text-xs font-mono border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                <div className="w-10 h-10 rounded-full bg-[#EA6A2A]/20 border border-[#EA6A2A]/60 flex items-center justify-center font-mono text-sm font-semibold text-[#EA6A2A]">
                  {draftProfile.name
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F2F0EC] truncate">
                    {draftProfile.name}
                  </div>
                  <div className="text-[11px] text-[#8E8B84] truncate">{profile.role}</div>
                </div>
              </div>

              <div>
                <label htmlFor="profile-name" className="block text-xs text-[#9B968D] mb-1">
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={draftProfile.name}
                  onChange={(e) => setDraftProfile((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-xs text-[#9B968D] mb-1">
                  Account Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={draftProfile.email}
                  onChange={(e) => setDraftProfile((p) => ({ ...p, email: e.target.value }))}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                />
              </div>

              <div>
                <label htmlFor="profile-crm" className="block text-xs text-[#9B968D] mb-1">
                  Active CRM Workspace
                </label>
                <select
                  id="profile-crm"
                  value={draftProfile.crmWorkspace}
                  onChange={(e) =>
                    setDraftProfile((p) => ({
                      ...p,
                      crmWorkspace: e.target.value as UserProfile['crmWorkspace'],
                    }))
                  }
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                >
                  <option value="Dual-CRM (SF + D365)">Dual-CRM (SF + D365)</option>
                  <option value="Salesforce Only">Salesforce Only</option>
                  <option value="Dynamics 365 Only">Dynamics 365 Only</option>
                </select>
              </div>

              <div>
                <label htmlFor="profile-mail-conn" className="block text-xs text-[#9B968D] mb-1">
                  Email Connector
                </label>
                <input
                  id="profile-mail-conn"
                  type="text"
                  value={draftProfile.emailConnector}
                  onChange={(e) =>
                    setDraftProfile((p) => ({ ...p, emailConnector: e.target.value }))
                  }
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {savedNotice}
                  </span>
                ) : (
                  <span className="text-[11px] font-mono text-[#7E7A72]">
                    {draftProfile.timezone}
                  </span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </form>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4">
              {onToggleTheme && (
                <div className="flex items-center justify-between gap-3 border border-white/10 bg-[#060607] px-3 py-2.5">
                  <div>
                    <div className="text-xs font-medium text-[#EAE7E1]">Workspace Theme</div>
                    <div className="text-[11px] text-[#7E7A72]">
                      Currently using {theme === 'light' ? 'Light Mode' : 'Dark Mode'}
                    </div>
                  </div>
                  <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
                </div>
              )}

              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                Platform Stack
              </div>

              <div className="border border-white/10 bg-[#060607] p-3 space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-[#8E8B84]">Orchestrator</span>
                  <span className="text-[#F2F0EC]">{platformSettings.orchestrator}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8B84]">Vector Store</span>
                  <span className="text-[#F2F0EC]">{platformSettings.vectorStore}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8B84]">Persistence</span>
                  <span className="text-[#F2F0EC]">PostgreSQL + File Storage</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8B84]">Email Channel</span>
                  <span className="text-[#F2F0EC]">Microsoft Graph</span>
                </div>
              </div>

              <div>
                <label htmlFor="set-crm-sync" className="block text-xs text-[#9B968D] mb-1">
                  Canonical Multi-CRM Topology
                </label>
                <select
                  id="set-crm-sync"
                  value={platformSettings.crmSyncMode}
                  onChange={(e) =>
                    onUpdatePlatformSettings({
                      ...platformSettings,
                      crmSyncMode: e.target.value as PlatformSettings['crmSyncMode'],
                    })
                  }
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                >
                  <option value="Canonical Dual-CRM">Canonical Dual-CRM (SF + D365)</option>
                  <option value="Salesforce Primary">Salesforce Primary</option>
                  <option value="Dynamics 365 Primary">Dynamics 365 Primary</option>
                </select>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs text-[#EAE7E1]">Tool &amp; Policy Gateway</div>
                    <div className="text-[11px] text-[#7E7A72]">
                      Enforce RBAC + OAuth scopes on all external tool calls
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={platformSettings.toolPolicyGatewayEnforced}
                    onChange={(e) =>
                      onUpdatePlatformSettings({
                        ...platformSettings,
                        toolPolicyGatewayEnforced: e.target.checked,
                      })
                    }
                    className="accent-[#EA6A2A] w-4 h-4 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs text-[#EAE7E1]">Mandatory HITL Approval Gate</div>
                    <div className="text-[11px] text-[#7E7A72]">
                      Pause proposals, customer emails &amp; material CRM writes
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={platformSettings.hitlRequiredForExternalActions}
                    onChange={(e) =>
                      onUpdatePlatformSettings({
                        ...platformSettings,
                        hitlRequiredForExternalActions: e.target.checked,
                      })
                    }
                    className="accent-[#EA6A2A] w-4 h-4 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs text-[#EAE7E1]">Deterministic Analytics Only</div>
                    <div className="text-[11px] text-[#7E7A72]">
                      Compute forecasts &amp; KPIs strictly in code (zero LLM math)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={platformSettings.deterministicAnalyticsOnly}
                    onChange={(e) =>
                      onUpdatePlatformSettings({
                        ...platformSettings,
                        deterministicAnalyticsOnly: e.target.checked,
                      })
                    }
                    className="accent-[#EA6A2A] w-4 h-4 shrink-0"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                  Skill Settings &amp; Model Router
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateScreen('skills-matrix');
                    onClose();
                  }}
                  className="text-[11px] font-mono text-[#EA6A2A] hover:underline cursor-pointer"
                >
                  Open Matrix →
                </button>
              </div>

              <div>
                <label htmlFor="select-skill-setting" className="block text-xs text-[#9B968D] mb-1">
                  Select Skill
                </label>
                <select
                  id="select-skill-setting"
                  value={selectedSkill?.id ?? ''}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                >
                  {skills.map((sk) => (
                    <option key={sk.id} value={sk.id}>
                      {sk.command} ({sk.model})
                    </option>
                  ))}
                </select>
              </div>

              {selectedSkill && (
                <div className="border border-white/10 bg-[#060607] p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="sk-model" className="block text-[11px] text-[#8E8B84] mb-1">
                        Model Tier
                      </label>
                      <select
                        id="sk-model"
                        value={selectedSkill.model}
                        onChange={(e) =>
                          onUpdateSkill(selectedSkill.id, { model: e.target.value })
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      >
                        <option value="STANDARD">STANDARD</option>
                        <option value="GEMINI">GEMINI</option>
                        <option value="FAST">FAST</option>
                        <option value="LANGGRAPH">LANGGRAPH</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sk-effort" className="block text-[11px] text-[#8E8B84] mb-1">
                        Effort Level
                      </label>
                      <select
                        id="sk-effort"
                        value={selectedSkill.effort}
                        onChange={(e) =>
                          onUpdateSkill(selectedSkill.id, {
                            effort: e.target.value as SkillItem['effort'],
                          })
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      >
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="XHIGH">XHIGH</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sk-rag" className="block text-[11px] text-[#8E8B84] mb-1">
                      Chroma Collection
                    </label>
                    <div className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-[#8E8B84] shrink-0" aria-hidden="true" />
                      <input
                        id="sk-rag"
                        type="text"
                        value={selectedSkill.ragNamespace ?? 'kb_ingested_proposals'}
                        onChange={(e) =>
                          onUpdateSkill(selectedSkill.id, { ragNamespace: e.target.value })
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                    <span className="text-xs text-[#D8D4CC]">Pause at HITL Approval Gate</span>
                    <input
                      type="checkbox"
                      checked={selectedSkill.requiresApproval ?? true}
                      onChange={(e) =>
                        onUpdateSkill(selectedSkill.id, { requiresApproval: e.target.checked })
                      }
                      className="accent-[#EA6A2A] w-4 h-4"
                    />
                  </label>
                </div>
              )}

              <div className="pt-2 border-t border-white/10 space-y-3">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                  Second Brain Ring Geometry
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-mono text-[#9B968D] mb-1">
                    <span>Ring Spin</span>
                    <span className="tabular-nums">{matrixSettings.ringSpin.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    aria-label="Second Brain ring spin speed"
                    value={matrixSettings.ringSpin}
                    onChange={(e) =>
                      onUpdateMatrixSettings({
                        ...matrixSettings,
                        ringSpin: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#EA6A2A]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
