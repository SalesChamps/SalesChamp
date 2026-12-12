import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  AnalyticsDateRange,
  AppScreenId,
  CollapsiblePanelTab,
  DiscoveredBusinessPlace,
  EmailCommunicationItem,
  EmailFollowUpItem,
  LeadProspect,
  MetricSnapshotItem,
  PipelineDealMetric,
  PlaceDiscoveryFilter,
  ProposalDocument,
  ReplyClassification,
  SidebarMode,
  SrsSystemConfig,
  SrsWorkflowInstance,
  ThemeMode,
  UserProfile,
} from '../types/os';
import { filterLeads } from '../utils/workflowEngine';
import { clampDiscoveryLimit } from '../utils/placeDiscovery';
import {
  computeDeterministicAnalytics,
  computeProspectRanking,
  parseProspectCsv,
  type CsvImportRejection,
} from '../utils/srsEngine';
import { ThemeToggleButton } from './ThemeToggleButton';
import { BusinessDiscoveryMap, type MapMarkerItem } from './BusinessDiscoveryMap';

export interface SharedShellProps {
  activeScreen: AppScreenId;
  title: string;
  subtitle: string;
  profile: UserProfile;
  isPanelOpen: boolean;
  activePanelTab: CollapsiblePanelTab;
  sidebarMode?: SidebarMode;
  theme?: ThemeMode;
  pendingApprovalCount?: number;
  onToggleTheme?: () => void;
  onTogglePanel: (tab?: CollapsiblePanelTab) => void;
  onToggleSidebar?: () => void;
  onNavigateScreen: (screen: AppScreenId) => void;
  onSignOut?: () => void;
}

export function ProposalScreenHeader({
  title,
  subtitle,
  profile,
  sidebarMode,
  theme,
  onToggleTheme,
  onNavigateScreen,
  onSignOut,
}: SharedShellProps) {
  return (
    <header
      className={`border-b border-white/10 bg-[#070709] pr-4 lg:pr-6 py-3 shrink-0 ${
        sidebarMode === 'retracted' ? 'pl-12' : 'pl-4 lg:pl-6'
      }`}
    >
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="min-w-0">
            <h1 className="font-[family-name:var(--font-display)] text-base sm:text-lg font-semibold text-[#F2F0EC] truncate">
              {title}
            </h1>
            <p className="text-[11px] text-[#8E8B84] truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline-block text-[11px] font-mono text-[#9B968D] px-2 py-1 border border-white/10 bg-[#0B0B0D] max-w-[230px] truncate">
            {profile.name} · {profile.roles.length > 1 ? `${profile.roles.length} Roles` : profile.role}
          </span>
          {theme && onToggleTheme && <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />}
          <button
            type="button"
            onClick={() => onNavigateScreen('os')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider border border-white/15 bg-[#0B0B0D] text-[#F2F0EC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Dashboard
          </button>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out of SalesChamp workspace"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border border-white/15 bg-[#0B0B0D] text-[#D8D4CC] hover:border-rose-400 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

/* ============================================================================
 * UI-06: PROSPECTS & VERSIONED RESEARCH PROFILES (FR-LD & FR-RS)
 * ============================================================================ */
const CITY_PRESETS: Array<{ label: string; city: string; lat: number; lng: number }> = [
  { label: 'Dubai, UAE', city: 'Dubai, UAE', lat: 25.2048, lng: 55.2708 },
  { label: 'Karachi, PK', city: 'Karachi, Pakistan', lat: 24.8607, lng: 67.0011 },
  { label: 'Gothenburg, SE', city: 'Gothenburg, Sweden', lat: 57.7089, lng: 11.9746 },
  { label: 'Manchester, UK', city: 'Manchester, UK', lat: 53.4808, lng: -2.2426 },
  { label: 'San Francisco, US', city: 'San Francisco, CA', lat: 37.7749, lng: -122.4194 },
];

const SAMPLE_CSV_BATCH = [
  'company,industry,location,phone,email,website,estimatedValue',
  'Horizon Cold Logistics,Cold Chain Logistics,Dubai UAE,+971 4 555 0192,ops@horizoncold.ae,https://horizoncold.ae,"$84,000"',
  'Apex Industrial Packaging,Packaging,Karachi,+92 21 555 0100,info@apexpack.com,https://apexpack.com,"$64,500"',
  'Incomplete Corp,,London UK,+44 20 555 0101,sales@incomplete.co.uk,https://incomplete.co.uk,"$40,000"',
].join('\n');

export function LeadDiscoveryScreen({
  leads,
  mapsApiKey,
  config,
  onUpdateLeadStatus,
  onDraftProposalForLead,
  onAddDiscoveredPlace,
  onImportLeads,
  onAddManualLead,
  onRefreshResearchProfile,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  leads: LeadProspect[];
  mapsApiKey: string;
  config: SrsSystemConfig;
  onUpdateLeadStatus: (leadId: string, status: LeadProspect['crmStatus']) => void;
  onDraftProposalForLead: (lead: LeadProspect) => void;
  onAddDiscoveredPlace: (place: DiscoveredBusinessPlace) => { added: boolean };
  onImportLeads: (imported: LeadProspect[]) => void;
  onAddManualLead: (lead: LeadProspect) => void;
  onRefreshResearchProfile: (leadId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id ?? '');
  const [selectedProfileVersion, setSelectedProfileVersion] = useState<number | null>(null);

  // Intake Mode Tab: Google Places vs CSV Import vs Manual Entry (FR-LD-01, 02, 03)
  const [intakeTab, setIntakeTab] = useState<'places' | 'csv' | 'manual'>('places');

  // CSV Import staging state (FR-LD-02, FR-LD-09)
  const [csvText, setCsvText] = useState(SAMPLE_CSV_BATCH);
  const [stagedImport, setStagedImport] = useState<LeadProspect[]>([]);
  const [csvRejections, setCsvRejections] = useState<CsvImportRejection[]>([]);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  // Manual Entry state (FR-LD-03)
  const [manualCompany, setManualCompany] = useState('');
  const [manualIndustry, setManualIndustry] = useState('Logistics');
  const [manualLocation, setManualLocation] = useState('Dubai, UAE');
  const [manualPhone, setManualPhone] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualWebsite, setManualWebsite] = useState('');
  const [manualValue, setManualValue] = useState('$55,000');
  const [manualError, setManualError] = useState<string | null>(null);

  // Live Google Places Discovery Agent filter + limit state
  const [discoveryFilter, setDiscoveryFilter] = useState<PlaceDiscoveryFilter>({
    query: 'industrial logistics warehouse',
    city: 'Dubai, UAE',
    includedType: '',
    radiusMeters: 20000,
    minRating: 3.5,
    openNow: false,
    requirePhone: true,
    limit: 6,
  });
  const [discoveredPlaces, setDiscoveredPlaces] = useState<DiscoveredBusinessPlace[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [discoveryMeta, setDiscoveryMeta] = useState<string | null>(null);
  const [selectedMapMarkerId, setSelectedMapMarkerId] = useState<string | null>(null);
  const [fallbackCenter, setFallbackCenter] = useState<{ lat: number; lng: number }>({
    lat: 25.2048,
    lng: 55.2708,
  });

  const visibleLeads = useMemo(
    () => filterLeads(leads, query, sourceFilter),
    [leads, query, sourceFilter]
  );

  const selectedLead =
    visibleLeads.find((l) => l.id === selectedLeadId) ?? visibleLeads[0] ?? leads[0];

  const activeResearchVersion = useMemo(() => {
    const versions = selectedLead?.researchVersions ?? [];
    if (versions.length === 0) return null;
    if (selectedProfileVersion !== null) {
      return versions.find((v) => v.version === selectedProfileVersion) ?? versions[0];
    }
    return versions[0];
  }, [selectedLead, selectedProfileVersion]);

  const savedPlaceIds = useMemo(() => {
    const ids: Record<string, boolean> = {};
    for (const l of leads) {
      if (l.placeId) ids[l.placeId] = true;
    }
    return ids;
  }, [leads]);

  const mapMarkers: MapMarkerItem[] = useMemo(() => {
    const items: MapMarkerItem[] = [];
    const seenIds: Record<string, boolean> = {};

    for (const place of discoveredPlaces) {
      seenIds[place.placeId] = true;
      items.push({
        id: place.placeId,
        name: place.name,
        address: place.formattedAddress,
        phoneNumber: place.phoneNumber,
        websiteUri: place.websiteUri,
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        lat: place.lat,
        lng: place.lng,
        googleMapsUri: place.googleMapsUri,
        openNow: place.openNow,
        isSaved: Boolean(savedPlaceIds[place.placeId]),
        sourcePlace: place,
      });
    }

    for (const lead of leads) {
      if (
        typeof lead.lat === 'number' &&
        typeof lead.lng === 'number' &&
        (!lead.placeId || !seenIds[lead.placeId])
      ) {
        items.push({
          id: lead.placeId || lead.id,
          name: lead.company,
          address: lead.location,
          phoneNumber: lead.phone,
          websiteUri: lead.website,
          rating: lead.rating,
          userRatingCount: lead.userRatingCount,
          lat: lead.lat,
          lng: lead.lng,
          googleMapsUri: lead.googleMapsUri,
          openNow: lead.openNow,
          isSaved: true,
        });
      }
    }

    return items;
  }, [discoveredPlaces, leads, savedPlaceIds]);

  useEffect(() => {
    const matchedPreset = CITY_PRESETS.find(
      (p) => p.city.toLowerCase() === discoveryFilter.city.trim().toLowerCase()
    );
    if (matchedPreset) {
      setFallbackCenter({ lat: matchedPreset.lat, lng: matchedPreset.lng });
    }
  }, [discoveryFilter.city]);

  const handleRunPlaceDiscovery = async (e?: FormEvent) => {
    e?.preventDefault();
    setIsDiscovering(true);
    setDiscoveryError(null);

    try {
      const res = await fetch('/api/places/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...discoveryFilter,
          limit: clampDiscoveryLimit(discoveryFilter.limit),
          centerLat: fallbackCenter.lat,
          centerLng: fallbackCenter.lng,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        places?: DiscoveredBusinessPlace[];
        queryUsed?: string;
        quotaExceeded?: boolean;
        error?: string;
      };

      if (res.status === 429 || data.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setDiscoveryError(data.error || 'Google Maps Platform quota reached.');
        return;
      }

      if (!res.ok) {
        setDiscoveryError(data.error || `Discovery request failed (${res.status}).`);
        return;
      }

      const found = Array.isArray(data.places) ? data.places : [];
      setDiscoveredPlaces(found);
      setDiscoveryMeta(
        `${found.length} place(s) matched filters for "${data.queryUsed || discoveryFilter.query}"`
      );
      if (found[0]) {
        setSelectedMapMarkerId(found[0].placeId);
      }
    } catch (err) {
      setDiscoveryError(
        err instanceof Error ? err.message : 'Unable to reach business discovery service.'
      );
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleValidateCsv = (e: FormEvent) => {
    e.preventDefault();
    const res = parseProspectCsv(csvText, leads, config.rankingWeights, shell.profile.userId);
    setStagedImport(res.imported);
    setCsvRejections(res.rejected);
    setCsvNotice(
      `Parsed batch: ${res.imported.length} valid prospect(s) staged for review, ${res.rejected.length} row(s) rejected.`
    );
  };

  const handleSaveStagedCsv = () => {
    if (stagedImport.length === 0) return;
    onImportLeads(stagedImport);
    setSelectedLeadId(stagedImport[0].id);
    setCsvNotice(`Saved ${stagedImport.length} deduplicated prospect(s) to workspace.`);
    setStagedImport([]);
  };

  const handleAddManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    setManualError(null);
    if (!manualCompany.trim() || !manualIndustry.trim() || !manualLocation.trim()) {
      setManualError('Company name, industry, and location are required.');
      return;
    }
    const ranking = computeProspectRanking(
      {
        phone: manualPhone.trim() || undefined,
        email: manualEmail.trim() || undefined,
        website: manualWebsite.trim() || undefined,
        industry: manualIndustry.trim(),
        techStack: ['Microsoft 365'],
      },
      config.rankingWeights
    );
    const created: LeadProspect = {
      id: `lead-manual-${Date.now()}`,
      company: manualCompany.trim(),
      domain: manualWebsite
        .trim()
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .split('/')[0],
      industry: manualIndustry.trim(),
      location: manualLocation.trim(),
      phone: manualPhone.trim() || undefined,
      email: manualEmail.trim() || undefined,
      website: manualWebsite.trim() || undefined,
      source: 'Manual Entry',
      potentialScore: ranking.score,
      rankingFactors: ranking.factors,
      estimatedValue: manualValue.trim() || '$50,000',
      techStack: ['Microsoft 365'],
      painPoints: 'Added manually by sales rep; queued for Research Agent public-source enrichment.',
      competitors: 'Pending Research Agent benchmark',
      crmStatus: 'New Discovery',
      crmTarget: 'Dual-CRM',
      ownerId: shell.profile.userId,
      createdDaysAgo: 0,
    };
    onAddManualLead(created);
    setSelectedLeadId(created.id);
    setManualCompany('');
    setManualPhone('');
    setManualEmail('');
    setManualWebsite('');
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Prospects & Research Profiles"
        subtitle="Google Places API discovery + Maps, CSV batch import with rejection diagnostics, manual entry, transparent ranking factors, and cited Research Profiles"
      />

      <main className="flex-1 p-4 lg:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
        {/* TOP SECTION: Prospect Intake (Places / CSV / Manual) + Live Google Map */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-5">
          <div className="border border-white/10 bg-[#08080A] flex flex-col">
            <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex items-center gap-1 bg-[#060607] p-1 border border-white/10"
                role="tablist"
                aria-label="Prospect intake method"
              >
                {(
                  [
                    { id: 'places', label: 'Google Places API', icon: MapPin },
                    { id: 'csv', label: 'CSV Import', icon: FileSpreadsheet },
                    { id: 'manual', label: 'Manual Entry', icon: Plus },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = intakeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setIntakeTab(t.id)}
                      className={`px-2.5 py-1 text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                          : 'text-[#9B968D] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" aria-hidden="true" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {intakeTab === 'places' && (
                <div className="flex flex-wrap items-center gap-1">
                  {CITY_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setDiscoveryFilter((f) => ({ ...f, city: preset.city }));
                        setFallbackCenter({ lat: preset.lat, lng: preset.lng });
                      }}
                      className={`px-2 py-0.5 text-[10px] font-mono border cursor-pointer ${
                        discoveryFilter.city === preset.city
                          ? 'border-[#EA6A2A] text-[#EA6A2A] bg-[#EA6A2A]/10'
                          : 'border-white/10 text-[#8E8B84] hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {intakeTab === 'places' && (
              <>
                <form
                  onSubmit={handleRunPlaceDiscovery}
                  className="p-4 border-b border-white/10 space-y-3 bg-[#060607]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="discover-query" className="block text-[11px] text-[#8E8B84] mb-1">
                        Business Category / Keywords
                      </label>
                      <input
                        id="discover-query"
                        type="text"
                        value={discoveryFilter.query}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({ ...f, query: e.target.value }))
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="discover-city" className="block text-[11px] text-[#8E8B84] mb-1">
                        City / Territory
                      </label>
                      <input
                        id="discover-city"
                        type="text"
                        value={discoveryFilter.city}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({ ...f, city: e.target.value }))
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
                    <div>
                      <label htmlFor="discover-limit" className="block text-[11px] text-[#8E8B84] mb-1">
                        Result Limit (1–20)
                      </label>
                      <input
                        id="discover-limit"
                        type="number"
                        min={1}
                        max={20}
                        value={discoveryFilter.limit}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({
                            ...f,
                            limit: clampDiscoveryLimit(Number(e.target.value)),
                          }))
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      />
                    </div>

                    <div>
                      <label htmlFor="discover-rating" className="block text-[11px] text-[#8E8B84] mb-1">
                        Min Rating
                      </label>
                      <select
                        id="discover-rating"
                        value={discoveryFilter.minRating}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({ ...f, minRating: Number(e.target.value) }))
                        }
                        className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      >
                        <option value={0}>Any rating</option>
                        <option value={3.5}>3.5+ stars</option>
                        <option value={4}>4.0+ stars</option>
                        <option value={4.5}>4.5+ stars</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2 py-1.5 text-xs text-[#D8D4CC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={discoveryFilter.requirePhone}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({ ...f, requirePhone: e.target.checked }))
                        }
                        className="accent-[#EA6A2A] w-3.5 h-3.5"
                      />
                      <span>Has Phone</span>
                    </label>

                    <label className="flex items-center gap-2 py-1.5 text-xs text-[#D8D4CC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={discoveryFilter.openNow}
                        onChange={(e) =>
                          setDiscoveryFilter((f) => ({ ...f, openNow: e.target.checked }))
                        }
                        className="accent-[#EA6A2A] w-3.5 h-3.5"
                      />
                      <span>Open Now</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-mono text-[#8E8B84]">
                      {discoveryMeta ?? 'Configure filters & limit to fetch Google Places prospects'}
                    </span>
                    <button
                      type="submit"
                      disabled={isDiscovering}
                      className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Radar className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDiscovering ? 'Discovering Places...' : 'Discover Business Places'}
                    </button>
                  </div>

                  {discoveryError && (
                    <div role="alert" className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                      {discoveryError}
                    </div>
                  )}
                </form>

                <div className="divide-y divide-white/10 max-h-[240px] overflow-y-auto">
                  {discoveredPlaces.length === 0 ? (
                    <div className="p-5 text-xs text-[#7E7A72] text-center">
                      Run Google Places discovery to inspect real business phone numbers and coordinates, then review &amp; save to SalesChamp.
                    </div>
                  ) : (
                    discoveredPlaces.map((place) => {
                      const isSaved = Boolean(savedPlaceIds[place.placeId]);
                      const isFocused = selectedMapMarkerId === place.placeId;
                      return (
                        <div
                          key={place.placeId}
                          onClick={() => setSelectedMapMarkerId(place.placeId)}
                          className={`px-4 py-3 flex items-start justify-between gap-3 cursor-pointer ${
                            isFocused ? 'bg-[#EA6A2A]/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[#F2F0EC]">{place.name}</span>
                              {typeof place.rating === 'number' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-300">
                                  <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                                  {place.rating.toFixed(1)} ({place.userRatingCount ?? 0})
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#8E8B84] truncate">{place.formattedAddress}</div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                              <span className="inline-flex items-center gap-1 text-[#EAE7E1]">
                                <Phone className="w-3 h-3 text-[#EA6A2A]" aria-hidden="true" />
                                {place.phoneNumber || 'No listed phone'}
                              </span>
                              {place.websiteUri && (
                                <a
                                  href={place.websiteUri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[#9B968D] hover:text-white"
                                >
                                  <Globe className="w-3 h-3" aria-hidden="true" />
                                  Site
                                </a>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddDiscoveredPlace(place);
                            }}
                            className={`px-2.5 py-1.5 text-[11px] font-mono shrink-0 inline-flex items-center gap-1 cursor-pointer border ${
                              isSaved
                                ? 'border-emerald-500/50 text-emerald-300 bg-emerald-500/10'
                                : 'border-[#EA6A2A] bg-[#EA6A2A] text-[#060607] font-semibold'
                            }`}
                          >
                            {isSaved ? <Check className="w-3 h-3" aria-hidden="true" /> : <Plus className="w-3 h-3" aria-hidden="true" />}
                            {isSaved ? 'Saved' : 'Save'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}

            {intakeTab === 'csv' && (
              <div className="p-4 space-y-3 bg-[#060607] flex-1">
                <form onSubmit={handleValidateCsv} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="csv-import-input" className="text-xs text-[#9B968D]">
                      CSV Prospect Batch
                    </label>
                    <button
                      type="button"
                      onClick={() => setCsvText(SAMPLE_CSV_BATCH)}
                      className="text-[11px] font-mono text-[#EA6A2A] hover:underline cursor-pointer"
                    >
                      Load Sample Batch
                    </button>
                  </div>
                  <textarea
                    id="csv-import-input"
                    rows={5}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-2 text-[11px] font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#8E8B84]">
                      {csvNotice ?? 'Columns: company,industry,location,phone,email,website,estimatedValue'}
                    </span>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      Validate &amp; Stage CSV
                    </button>
                  </div>
                </form>

                {stagedImport.length > 0 && (
                  <div className="border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs text-emerald-300 font-semibold">
                      <span>Review Staged Prospects ({stagedImport.length})</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setStagedImport([])}
                          className="px-2 py-1 text-[11px] font-mono border border-white/20 text-[#D8D4CC] cursor-pointer"
                        >
                          Discard All
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveStagedCsv}
                          className="px-2.5 py-1 text-[11px] font-mono bg-[#EA6A2A] text-[#060607] font-semibold cursor-pointer"
                        >
                          Save Staged Prospects
                        </button>
                      </div>
                    </div>
                    {stagedImport.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs bg-[#08080A] border border-white/10 px-3 py-2"
                      >
                        <div>
                          <span className="font-medium text-[#F2F0EC]">{item.company}</span>
                          <span className="text-[#8E8B84]"> · {item.industry} · {item.location}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="text-[#EA6A2A]">Score {item.potentialScore}/100</span>
                          <button
                            type="button"
                            onClick={() =>
                              setStagedImport((prev) => prev.filter((p) => p.id !== item.id))
                            }
                            className="text-rose-300 hover:underline cursor-pointer"
                          >
                            Discard
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {csvRejections.length > 0 && (
                  <div className="border border-rose-500/40 bg-rose-500/10 p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-rose-300">
                      Rejected Rows ({csvRejections.length}) — Per-Row Diagnostics
                    </div>
                    {csvRejections.map((rej) => (
                      <div key={`${rej.rowNumber}-${rej.reason}`} className="text-[11px] font-mono text-rose-200">
                        Row {rej.rowNumber}: {rej.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {intakeTab === 'manual' && (
              <form onSubmit={handleAddManualSubmit} className="p-4 space-y-3 bg-[#060607] flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="manual-company" className="block text-[11px] text-[#8E8B84] mb-1">
                      Company Name *
                    </label>
                    <input
                      id="manual-company"
                      type="text"
                      value={manualCompany}
                      onChange={(e) => setManualCompany(e.target.value)}
                      placeholder="e.g. Crescent Cold Freight"
                      className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-industry" className="block text-[11px] text-[#8E8B84] mb-1">
                      Industry *
                    </label>
                    <input
                      id="manual-industry"
                      type="text"
                      value={manualIndustry}
                      onChange={(e) => setManualIndustry(e.target.value)}
                      className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-location" className="block text-[11px] text-[#8E8B84] mb-1">
                      Location *
                    </label>
                    <input
                      id="manual-location"
                      type="text"
                      value={manualLocation}
                      onChange={(e) => setManualLocation(e.target.value)}
                      className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-phone" className="block text-[11px] text-[#8E8B84] mb-1">
                      Phone Number
                    </label>
                    <input
                      id="manual-phone"
                      type="text"
                      value={manualPhone}
                      onChange={(e) => setManualPhone(e.target.value)}
                      placeholder="+971 4 555 0144"
                      className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#F2F0EC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-email" className="block text-[11px] text-[#8E8B84] mb-1">
                      Primary Email
                    </label>
                    <input
                      id="manual-email"
                      type="email"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="buyer@company.com"
                      className="w-full bg-[#0B0B0D] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#F2F0EC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-website" className="block text-[11px] text-[#8E8B84] mb-1">
                      Website URL &amp; Est. Value
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="manual-website"
                        type="text"
                        value={manualWebsite}
                        onChange={(e) => setManualWebsite(e.target.value)}
                        placeholder="https://company.com"
                        className="flex-1 bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      />
                      <input
                        aria-label="Estimated Deal Value"
                        type="text"
                        value={manualValue}
                        onChange={(e) => setManualValue(e.target.value)}
                        className="w-24 bg-[#0B0B0D] border border-white/15 px-2 py-1.5 text-xs font-mono text-[#F2F0EC]"
                      />
                    </div>
                  </div>
                </div>
                {manualError && (
                  <div role="alert" className="text-xs text-rose-300">
                    {manualError}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
                  >
                    Add Prospect Manually
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Top: Live Interactive Google Maps Canvas */}
          <div className="border border-white/10 bg-[#08080A] flex flex-col">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Google Maps Territory View
              </div>
              <div className="flex items-center gap-3 text-[10px] font-mono text-[#8E8B84]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#EA6A2A]" />
                  Discovered
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                  Saved Prospect
                </span>
              </div>
            </div>
            <div className="p-3 flex-1">
              <BusinessDiscoveryMap
                mapsApiKey={mapsApiKey}
                items={mapMarkers}
                selectedId={selectedMapMarkerId}
                fallbackCenter={fallbackCenter}
                theme={shell.theme}
                onSelectItem={(id) => {
                  setSelectedMapMarkerId(id);
                  if (id) {
                    const matchedLead = leads.find((l) => l.placeId === id || l.id === id);
                    if (matchedLead) {
                      setSelectedLeadId(matchedLead.id);
                      setSelectedProfileVersion(null);
                    }
                  }
                }}
                onAddPlaceToLeads={(place) => onAddDiscoveredPlace(place)}
              />
            </div>
          </div>
        </section>

        {/* BOTTOM SECTION: Ranked Prospects Queue + Transparent Factors & Versioned Research Profile */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.15fr] gap-5">
          {/* Left: Ranked Prospect Queue */}
          <div className="border border-white/10 bg-[#08080A] flex flex-col h-fit">
            <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search
                  className="w-3.5 h-3.5 text-[#7E7A72] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <label htmlFor="lead-search" className="sr-only">
                  Filter saved prospects
                </label>
                <input
                  id="lead-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search prospects, industry, stack..."
                  className="w-full bg-[#060607] border border-white/15 pl-9 pr-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
                />
              </div>

              <div className="flex items-center gap-1 bg-[#060607] p-1 border border-white/10">
                {['ALL', 'Google Places', 'CSV Import', 'Manual Entry'].map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSourceFilter(src)}
                    className={`px-2 py-1 text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      sourceFilter === src
                        ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                        : 'text-[#9B968D] hover:text-white'
                    }`}
                  >
                    {src === 'ALL' ? 'All' : src}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/10">
              {visibleLeads.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8E8B84]">
                  No prospects match your current filter.
                </div>
              ) : (
                visibleLeads.map((lead) => {
                  const isSelected = selectedLead?.id === lead.id;
                  return (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeadId(lead.id);
                        setSelectedProfileVersion(null);
                        if (lead.placeId) setSelectedMapMarkerId(lead.placeId);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                        isSelected ? 'bg-[#EA6A2A]/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Radar className="w-3.5 h-3.5 text-[#EA6A2A] shrink-0" aria-hidden="true" />
                          <span className="text-sm font-medium text-[#F2F0EC] truncate">
                            {lead.company}
                          </span>
                          <span className="text-[10px] font-mono text-[#7E7A72]">
                            {lead.source}
                          </span>
                        </div>
                        <div className="text-xs text-[#8E8B84] mt-0.5 truncate">
                          {lead.industry} · {lead.location}
                          {lead.phone ? ` · ${lead.phone}` : ''}
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-xs font-semibold text-[#EA6A2A]">
                          Rank {lead.potentialScore}/100 · {lead.estimatedValue}
                        </div>
                        <div className="text-[11px] text-[#9B968D] mt-0.5">
                          {lead.crmStatus} · {lead.crmTarget}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Transparent Ranking Factors + Versioned Research Profile (FR-RS-01..06) */}
          {selectedLead && (
            <div className="border border-white/10 bg-[#08080A] p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="border-b border-white/10 pb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono text-[#EA6A2A]">
                      Prospect Profile · Rank Score {selectedLead.potentialScore}/100 ({selectedLead.source})
                    </div>
                    <h2 className="text-lg font-semibold text-[#F2F0EC] mt-0.5">
                      {selectedLead.company}
                    </h2>
                    <div className="text-xs text-[#8E8B84] mt-0.5">
                      {selectedLead.industry} · {selectedLead.location} · Est. {selectedLead.estimatedValue}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-[11px] font-mono">
                    <span>{selectedLead.phone || 'No listed phone'}</span>
                    <span className="text-[#8E8B84]">{selectedLead.email || 'No email on file'}</span>
                  </div>
                </div>

                {/* Transparent Ranking Factors (FR-LD-06 & NFR-TRN-02) */}
                {selectedLead.rankingFactors && selectedLead.rankingFactors.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                      Visible Ranking Factors
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedLead.rankingFactors.map((factor) => (
                        <div
                          key={factor.label}
                          className="bg-[#060607] border border-white/10 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-[#EAE7E1]">{factor.label}</span>
                            <span className="text-[#EA6A2A] tabular-nums">
                              {factor.points}/{factor.maxPoints}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#7E7A72] mt-0.5">{factor.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Versioned Research Profile */}
                <div className="border-t border-white/10 pt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                        Research Profile
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-mono border border-[#EA6A2A]/50 bg-[#EA6A2A]/10 text-[#EA6A2A]">
                        AI-Generated
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(selectedLead.researchVersions ?? []).map((rv) => (
                        <button
                          key={rv.version}
                          type="button"
                          onClick={() => setSelectedProfileVersion(rv.version)}
                          className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer ${
                            activeResearchVersion?.version === rv.version
                              ? 'border-[#EA6A2A] bg-[#EA6A2A] text-[#060607] font-semibold'
                              : 'border-white/15 text-[#9B968D] hover:text-white'
                          }`}
                        >
                          v{rv.version}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          onRefreshResearchProfile(selectedLead.id);
                          setSelectedProfileVersion(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        New Version
                      </button>
                    </div>
                  </div>

                  {activeResearchVersion ? (
                    <div className="space-y-3 text-xs bg-[#060607] border border-white/10 p-3.5">
                      <div className="text-[11px] font-mono text-[#7E7A72]">
                        Version v{activeResearchVersion.version} · {activeResearchVersion.generatedAt} ·{' '}
                        {activeResearchVersion.modelLabel}
                      </div>

                      <div>
                        <div className="text-[10px] font-mono uppercase text-[#7E7A72]">
                          Products &amp; Services
                        </div>
                        <p className="text-[#EAE7E1] mt-0.5 leading-relaxed">
                          {activeResearchVersion.productsAndServices}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-[#7E7A72]">
                            Digital Presence
                          </div>
                          <p className="text-[#D8D4CC] mt-0.5">{activeResearchVersion.digitalPresence}</p>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono uppercase text-[#7E7A72]">
                            Competitors
                          </div>
                          <p className="text-[#D8D4CC] mt-0.5">{activeResearchVersion.competitors}</p>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-mono uppercase text-[#7E7A72]">
                          Likely Pain Points
                        </div>
                        <p className="text-[#D8D4CC] mt-0.5">{activeResearchVersion.likelyPainPoints}</p>
                      </div>

                      {activeResearchVersion.unverifiedFields.length > 0 && (
                        <div className="border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                          <strong>Unverified Attributes:</strong>{' '}
                          {activeResearchVersion.unverifiedFields.join(' · ')}
                        </div>
                      )}

                      <div>
                        <div className="text-[10px] font-mono uppercase text-[#7E7A72] mb-1">
                          Public Source URLs
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {activeResearchVersion.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono border border-white/15 text-[#EA6A2A] hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-[#8E8B84] bg-[#060607] border border-white/10 p-3.5">
                      No research profile generated yet. Click <strong>New Version</strong> to run
                      public-source enrichment.
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateLeadStatus(selectedLead.id, 'Synced to CRM')}
                  className="px-3 py-2 text-xs border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Database className="w-3.5 h-3.5" aria-hidden="true" />
                  Queue {selectedLead.crmTarget} Sync
                </button>
                <button
                  type="button"
                  onClick={() => onDraftProposalForLead(selectedLead)}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5 ml-auto"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Draft RAG Proposal
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-07: PROPOSALS (CHROMA RAG) & EMAIL COMMUNICATIONS / FOLLOW-UPS (MS GRAPH)
 * ============================================================================ */

function downloadTextFile(content: string, mime: string, filename: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProposalStudioScreen({
  proposals,
  emailComms,
  followUps,
  onSaveProposalNewVersion,
  onQueueProposalApproval,
  onClassifyReply,
  onUpdateEmailDraft,
  onUpdateFollowUpStatus,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  proposals: ProposalDocument[];
  emailComms: EmailCommunicationItem[];
  followUps: EmailFollowUpItem[];
  onSaveProposalNewVersion: (proposalId: string, newSummary: string) => void;
  onQueueProposalApproval: (proposalId: string) => void;
  onClassifyReply: (emailId: string, classification: ReplyClassification) => void;
  onUpdateEmailDraft: (emailId: string, subject: string, body: string) => void;
  onUpdateFollowUpStatus: (
    followUpId: string,
    status: EmailFollowUpItem['status'],
    note?: string
  ) => void;
}) {
  const [subTab, setSubTab] = useState<'proposals' | 'communications'>('proposals');
  const [selectedId, setSelectedId] = useState<string>(proposals[0]?.id ?? '');
  const [selectedVersionNum, setSelectedVersionNum] = useState<number | null>(null);
  const [isEditingProposal, setIsEditingProposal] = useState(false);
  const [draftSummary, setDraftSummary] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Email draft editor state
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [draftEmailSubject, setDraftEmailSubject] = useState('');
  const [draftEmailBody, setDraftEmailBody] = useState('');

  const activeProp = proposals.find((p) => p.id === selectedId) ?? proposals[0];
  const viewedVersion =
    activeProp?.versions.find((v) => v.version === (selectedVersionNum ?? activeProp.activeVersion)) ??
    activeProp?.versions[0];

  const handleExportProposal = (format: 'DOCX' | 'PDF') => {
    if (!activeProp || !viewedVersion) return;
    const text = [
      `SALESCHAMP COMMERCIAL PROPOSAL ${activeProp.quoteNumber} (v${viewedVersion.version})`,
      `Account: ${activeProp.account}`,
      `Total Value: ${activeProp.totalValue}`,
      `Status: ${viewedVersion.approvalStatus}`,
      `Knowledge Base Chunks Cited: ${viewedVersion.knowledgeChunkIds.join(', ')}`,
      '',
      'EXECUTIVE SUMMARY',
      viewedVersion.executiveSummary,
      '',
      'COMMERCIAL LINE ITEMS',
      ...activeProp.lineItems.map(
        (li) => `- ${li.code}: ${li.description} (Qty ${li.qty} x $${li.unitPrice.toLocaleString()}) [${li.deliveryTier}]`
      ),
    ].join('\n');
    const ext = format.toLowerCase();
    downloadTextFile(
      text,
      'text/plain;charset=utf-8;',
      `${activeProp.quoteNumber.toLowerCase()}-v${viewedVersion.version}.${ext}`
    );
    setExportNotice(`Exported ${activeProp.quoteNumber} v${viewedVersion.version} (${format}).`);
    window.setTimeout(() => setExportNotice(null), 2400);
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Proposals & Communications"
        subtitle="Versioned Chroma RAG commercial proposals, Microsoft Graph email ledger with reply classification, and persistent email follow-ups"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#08080A] px-4 py-2.5">
          <div className="flex items-center gap-1 bg-[#060607] p-1 border border-white/10" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'proposals'}
              onClick={() => setSubTab('proposals')}
              className={`px-3 py-1.5 text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'proposals'
                  ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                  : 'text-[#9B968D] hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              RAG Proposals ({proposals.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'communications'}
              onClick={() => setSubTab('communications')}
              className={`px-3 py-1.5 text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'communications'
                  ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                  : 'text-[#9B968D] hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Microsoft Graph Email &amp; Follow-ups ({emailComms.length} / {followUps.length})
            </button>
          </div>
          {exportNotice && (
            <span role="status" className="text-xs font-mono text-emerald-300">
              {exportNotice}
            </span>
          )}
        </div>

        {subTab === 'proposals' && (
          <section className="grid grid-cols-1 lg:grid-cols-[350px_1fr] gap-5">
            {/* Left: Proposal Queue */}
            <div className="border border-white/10 bg-[#08080A] divide-y divide-white/10 h-fit">
              <div className="px-4 py-3 text-[11px] font-mono uppercase tracking-[0.14em] text-[#9B968D]">
                Commercial Proposals ({proposals.length})
              </div>
              {proposals.map((prop) => {
                const isSel = activeProp?.id === prop.id;
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(prop.id);
                      setSelectedVersionNum(null);
                      setIsEditingProposal(false);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSel ? 'bg-[#EA6A2A]/12' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[#EA6A2A]">
                        {prop.quoteNumber} · v{prop.activeVersion}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#F2F0EC]">
                        {prop.totalValue}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#F2F0EC] mt-1">{prop.account}</div>
                    <div className="text-[11px] text-[#8E8B84] mt-0.5">
                      {prop.status} · {prop.crmTarget} · {prop.knowledgeChunkIds.length} KB chunks
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Detailed Versioned RAG Proposal */}
            {activeProp && viewedVersion && (
              <div className="border border-white/10 bg-[#08080A] p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#EA6A2A]">
                      <span>
                        {activeProp.quoteNumber} · Version v{viewedVersion.version}
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] border border-[#EA6A2A]/50 bg-[#EA6A2A]/10">
                        {viewedVersion.aiGenerated ? 'AI-Generated Draft' : 'Human Edited Version'}
                      </span>
                    </div>
                    <h2 className="text-xl font-semibold text-[#F2F0EC] mt-1">{activeProp.account}</h2>
                    <div className="text-[11px] font-mono text-[#7E7A72] mt-0.5">
                      Created {viewedVersion.createdAt} by {viewedVersion.createdBy}
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-2xl font-semibold text-[#EA6A2A]">{activeProp.totalValue}</div>
                    <div className="text-xs text-[#D8D4CC] mt-0.5">
                      {viewedVersion.approvalStatus}
                    </div>
                  </div>
                </div>

                {/* Version History Switcher (FR-PR-06) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                      Version History:
                    </span>
                    {activeProp.versions.map((v) => (
                      <button
                        key={v.version}
                        type="button"
                        onClick={() => {
                          setSelectedVersionNum(v.version);
                          setIsEditingProposal(false);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer ${
                          viewedVersion.version === v.version
                            ? 'border-[#EA6A2A] bg-[#EA6A2A] text-[#060607] font-semibold'
                            : 'border-white/15 text-[#9B968D] hover:text-white'
                        }`}
                      >
                        v{v.version} ({v.approvalStatus})
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportProposal('DOCX')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      DOCX
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportProposal('PDF')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      PDF
                    </button>
                  </div>
                </div>

                {/* Cited Knowledge Base Chunk IDs */}
                <div className="bg-[#060607] border border-white/10 p-3.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                    Grounded Knowledge Base Chunk IDs
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {viewedVersion.knowledgeChunkIds.map((chunkId) => (
                      <span
                        key={chunkId}
                        className="px-2 py-0.5 border border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      >
                        {chunkId}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Unsupported Statements Warning */}
                {viewedVersion.unsupportedStatements.length > 0 && (
                  <div className="border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1 text-xs text-amber-200">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Unsupported Statements Flagged
                    </div>
                    {viewedVersion.unsupportedStatements.map((stmt) => (
                      <p key={stmt} className="text-[11px] leading-relaxed">
                        • {stmt}
                      </p>
                    ))}
                  </div>
                )}

                {/* Executive Summary / Inline Draft Editor (FR-PR-04) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
                      Proposal Executive Summary
                    </span>
                    {!isEditingProposal && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftSummary(viewedVersion.executiveSummary);
                          setIsEditingProposal(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#EA6A2A] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" aria-hidden="true" />
                        Edit Draft (Creates v{activeProp.activeVersion + 1})
                      </button>
                    )}
                  </div>

                  {isEditingProposal ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draftSummary.trim()) return;
                        onSaveProposalNewVersion(activeProp.id, draftSummary.trim());
                        setIsEditingProposal(false);
                        setSelectedVersionNum(null);
                      }}
                      className="space-y-2"
                    >
                      <textarea
                        rows={4}
                        aria-label="Edit proposal executive summary"
                        value={draftSummary}
                        onChange={(e) => setDraftSummary(e.target.value)}
                        className="w-full bg-[#060607] border border-[#EA6A2A] px-3 py-2 text-xs text-[#F2F0EC]"
                      />
                      <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200">
                        <span>Saving creates a new version requiring fresh HITL approval.</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingProposal(false)}
                            className="px-3 py-1 border border-white/15 text-[#9B968D] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1 bg-[#EA6A2A] text-[#060607] font-semibold cursor-pointer"
                          >
                            Save as v{activeProp.activeVersion + 1}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs text-[#EAE7E1] leading-relaxed bg-[#060607] border border-white/10 p-3.5">
                      {viewedVersion.executiveSummary}
                    </p>
                  )}
                </div>

                {/* Commercial Line Items */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-[#7E7A72]">
                        <th className="py-2 pr-4">Item Code</th>
                        <th className="py-2 pr-4">Commercial Scope</th>
                        <th className="py-2 pr-4 text-right">Qty</th>
                        <th className="py-2 pr-4 text-right">Unit Price</th>
                        <th className="py-2 text-right">Delivery Tier</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {activeProp.lineItems.map((item) => (
                        <tr key={item.code}>
                          <td className="py-3 pr-4 font-mono text-[#EA6A2A]">{item.code}</td>
                          <td className="py-3 pr-4 text-[#EAE7E1]">{item.description}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums">{item.qty}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums">
                            ${item.unitPrice.toLocaleString()}
                          </td>
                          <td className="py-3 text-right font-mono text-emerald-300">
                            {item.deliveryTier}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Approval Gate Control (FR-PR-05) */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#8E8B84]">
                    {activeProp.approvedVersion === activeProp.activeVersion
                      ? `Version v${activeProp.activeVersion} is approved and cleared for Microsoft Graph dispatch.`
                      : `Approval Gate Locked: Exact version v${activeProp.activeVersion} must be approved in the Approval Inbox before sending.`}
                  </div>
                  <button
                    type="button"
                    onClick={() => onQueueProposalApproval(activeProp.id)}
                    className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Review in Approval Inbox
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {subTab === 'communications' && (
          <section className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-5">
            {/* Left: Microsoft Graph Email Ledger (FR-COM-01..07) */}
            <div className="border border-white/10 bg-[#08080A] divide-y divide-white/10">
              <div className="px-4 py-3 flex items-center justify-between">
                <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                  Microsoft Graph Email Ledger
                </div>
                <span className="text-[11px] font-mono text-[#7E7A72]">
                  OAuth 2.0 · Email Only
                </span>
              </div>

              {emailComms.map((em) => {
                const isEditingThis = editingEmailId === em.id;
                return (
                  <div key={em.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                            em.direction === 'Inbound'
                              ? 'border-sky-400/40 bg-sky-400/10 text-sky-300'
                              : 'border-[#EA6A2A]/50 bg-[#EA6A2A]/10 text-[#EA6A2A]'
                          }`}
                        >
                          {em.direction}
                        </span>
                        <span className="text-xs font-semibold text-[#F2F0EC]">{em.prospectName}</span>
                        <span className="text-[11px] font-mono text-[#8E8B84]">{em.recipientEmail}</span>
                      </div>
                      <span className="text-[11px] font-mono text-[#7E7A72]">
                        {em.status} · {em.timestamp}
                      </span>
                    </div>

                    {isEditingThis ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onUpdateEmailDraft(em.id, draftEmailSubject, draftEmailBody);
                          setEditingEmailId(null);
                        }}
                        className="space-y-2 bg-[#060607] border border-[#EA6A2A] p-3"
                      >
                        <input
                          type="text"
                          aria-label="Draft email subject"
                          value={draftEmailSubject}
                          onChange={(e) => setDraftEmailSubject(e.target.value)}
                          className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs text-[#F2F0EC]"
                        />
                        <textarea
                          rows={3}
                          aria-label="Draft email body"
                          value={draftEmailBody}
                          onChange={(e) => setDraftEmailBody(e.target.value)}
                          className="w-full bg-[#0B0B0D] border border-white/15 px-2.5 py-1.5 text-xs text-[#F2F0EC]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingEmailId(null)}
                            className="px-2.5 py-1 text-xs border border-white/15 text-[#9B968D] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1 text-xs bg-[#EA6A2A] text-[#060607] font-semibold cursor-pointer"
                          >
                            Save Draft
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="text-xs font-medium text-[#EAE7E1]">{em.subject}</div>
                        <p className="text-xs text-[#9B968D] leading-relaxed">{em.body}</p>
                      </>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#7E7A72]">
                      <span>Provider ID: {em.providerMessageId}</span>
                      <div className="flex items-center gap-2">
                        {em.status === 'Draft (Awaiting Approval)' && !isEditingThis && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(em.id);
                              setDraftEmailSubject(em.subject);
                              setDraftEmailBody(em.body);
                            }}
                            className="text-[#EA6A2A] hover:underline cursor-pointer"
                          >
                            Edit Draft
                          </button>
                        )}
                        {em.direction === 'Inbound' && (
                          <label className="inline-flex items-center gap-1.5">
                            <span>Reply Class:</span>
                            <select
                              aria-label={`Classify reply from ${em.prospectName}`}
                              value={em.classification ?? 'Question'}
                              onChange={(e) =>
                                onClassifyReply(em.id, e.target.value as ReplyClassification)
                              }
                              className="bg-[#060607] border border-white/15 px-2 py-0.5 text-[11px] text-[#F2F0EC]"
                            >
                              <option value="Interested">Interested</option>
                              <option value="Question">Question</option>
                              <option value="Not Interested">Not Interested</option>
                              <option value="No Action">No Action</option>
                            </select>
                          </label>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Persistent Scheduled Email Follow-ups (FR-FU-01..07 — NO AI VOICE) */}
            <div className="border border-white/10 bg-[#08080A] divide-y divide-white/10 h-fit">
              <div className="px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                  <Calendar className="w-3.5 h-3.5 text-[#EA6A2A]" aria-hidden="true" />
                  Scheduled Email Follow-ups
                </div>
                <span className="text-[10px] font-mono text-[#7E7A72]">
                  PostgreSQL Persistent
                </span>
              </div>

              {followUps.map((fu) => (
                <div key={fu.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#F2F0EC]">{fu.prospectName}</div>
                      <div className="text-[11px] font-mono text-[#8E8B84]">
                        {fu.contactName} · {fu.contactEmail}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono border shrink-0 ${
                        fu.status === 'Completed'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : fu.status === 'Stopped (Replied)'
                          ? 'border-sky-400/40 bg-sky-400/10 text-sky-300'
                          : fu.status === 'Cancelled'
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                          : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {fu.status}
                    </span>
                  </div>

                  <div className="text-xs text-[#EAE7E1]">{fu.subject}</div>
                  <p className="text-[11px] text-[#8E8B84] bg-[#060607] border border-white/10 p-2.5 leading-relaxed">
                    {fu.emailDraftPreview}
                  </p>
                  {fu.outcomeNote && (
                    <div className="text-[11px] font-mono text-emerald-300">
                      Outcome: {fu.outcomeNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#7E7A72]">
                    <span>
                      {fu.scheduledAt} · Quiet {fu.quietDays}d
                    </span>
                    {fu.status === 'Scheduled' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateFollowUpStatus(
                              fu.id,
                              'Stopped (Replied)',
                              'Stopped automatically on prospect reply.'
                            )
                          }
                          className="px-2 py-1 border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] cursor-pointer"
                        >
                          Mark Replied
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateFollowUpStatus(
                              fu.id,
                              'Cancelled',
                              'Cancelled by sales representative.'
                            )
                          }
                          className="px-2 py-1 border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-10: DETERMINISTIC ANALYTICS & WEIGHTED FORECAST (FR-AN-01..07)
 * ============================================================================ */

export function ExecutiveAnalyticsScreen({
  leads,
  deals,
  proposals,
  emailComms,
  followUps,
  instances,
  snapshots,
  onSaveSnapshot,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  leads: LeadProspect[];
  deals: PipelineDealMetric[];
  proposals: ProposalDocument[];
  emailComms: EmailCommunicationItem[];
  followUps: EmailFollowUpItem[];
  instances: SrsWorkflowInstance[];
  snapshots: MetricSnapshotItem[];
  onSaveSnapshot: (snapshot: MetricSnapshotItem) => void;
}) {
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('30d');

  const metrics = useMemo(
    () =>
      computeDeterministicAnalytics({
        leads,
        proposals,
        deals,
        emails: emailComms,
        followUps,
        instances,
        dateRange,
      }),
    [leads, proposals, deals, emailComms, followUps, instances, dateRange]
  );

  const handleCreateSnapshot = () => {
    onSaveSnapshot({
      id: `SNAP-${115 + snapshots.length}`,
      computedAt: metrics.computedAt,
      dateRange,
      leadsDiscovered: metrics.leadsDiscovered,
      proposalsSent: metrics.proposalsSent,
      replyRatePct: metrics.replyRatePct,
      weightedForecastUsd: metrics.weightedRevenueForecast,
      workflowSuccessRatePct: metrics.workflowSuccessRatePct,
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Analytics & Forecasts"
        subtitle="Non-LLM computed revenue forecasts (sum of deal value × stage probability), conversion KPIs, and historical MetricSnapshots"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
        {/* Date Range & Last Computed Bar (FR-AN-04, FR-AN-06) */}
        <div className="border border-white/10 bg-[#08080A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#060607] p-1 border border-white/10">
            {(
              [
                { id: '7d', label: 'Last 7d' },
                { id: '30d', label: 'Last 30d' },
                { id: '90d', label: 'Last 90d' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`px-3 py-1 text-xs font-mono cursor-pointer transition-colors ${
                  dateRange === opt.id
                    ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                    : 'text-[#9B968D] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="text-[#8E8B84]">
              Last computed: <strong className="text-[#F2F0EC]">{metrics.computedAt}</strong>
            </span>
            <button
              type="button"
              onClick={handleCreateSnapshot}
              className="px-3 py-1.5 border border-white/15 text-[#EAE7E1] hover:border-[#EA6A2A] hover:text-[#EA6A2A] cursor-pointer"
            >
              Store MetricSnapshot
            </button>
          </div>
        </div>

        {/* Deterministic KPI Strip (FR-AN-01, FR-AN-05) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Weighted Revenue Forecast
            </div>
            <div className="text-2xl font-mono font-semibold text-[#EA6A2A] tabular-nums mt-1">
              ${metrics.weightedRevenueForecast.toLocaleString()}
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5 tabular-nums">
              Gross pipeline ${metrics.totalPipelineValue.toLocaleString()}
            </div>
          </div>

          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Leads &amp; Conversion
            </div>
            <div className="text-2xl font-mono font-semibold text-[#F2F0EC] tabular-nums mt-1">
              {metrics.leadsDiscovered} leads
            </div>
            <div className="text-xs text-emerald-300 mt-0.5 tabular-nums">
              {metrics.leadToOpportunityConversionPct}% lead-to-opportunity
            </div>
          </div>

          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Proposals &amp; Email Reply Rate
            </div>
            <div className="text-2xl font-mono font-semibold text-[#F2F0EC] tabular-nums mt-1">
              {metrics.proposalsSent} sent · {metrics.replyRatePct}%
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5 tabular-nums">
              {metrics.proposalsPendingApproval} awaiting HITL approval
            </div>
          </div>

          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Workflow &amp; Follow-up Reliability
            </div>
            <div className="text-2xl font-mono font-semibold text-[#F2F0EC] tabular-nums mt-1">
              {metrics.workflowSuccessRatePct}% ok
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5 tabular-nums">
              {metrics.followUpCompletionRatePct}% email follow-ups completed
            </div>
          </div>
        </section>

        {/* Pipeline Value by Stage + AI-Labelled Narrative Summary */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-5">
          <div className="border border-white/10 bg-[#08080A] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Pipeline Value by Stage &amp; Weighted Formula
              </h2>
              <span className="text-[11px] font-mono text-[#7E7A72]">
                sum(deal_value × stage_probability)
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4 text-right">Deals</th>
                  <th className="py-2.5 px-4 text-right">Stage Prob.</th>
                  <th className="py-2.5 px-4 text-right">Gross Value</th>
                  <th className="py-2.5 px-4 text-right">Weighted Forecast</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono tabular-nums">
                {metrics.pipelineByStage.map((row) => (
                  <tr key={row.stage}>
                    <td className="py-3 px-4 font-sans font-medium text-[#F2F0EC]">{row.stage}</td>
                    <td className="py-3 px-4 text-right text-[#D8D4CC]">{row.count}</td>
                    <td className="py-3 px-4 text-right text-[#9B968D]">{row.avgProbabilityPct}%</td>
                    <td className="py-3 px-4 text-right text-[#EAE7E1]">
                      ${row.totalValue.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right text-[#EA6A2A] font-semibold">
                      ${row.weightedValue.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Clearly AI-Labelled Summary of Computed Metrics (FR-AN-07 & NFR-TRN-01) */}
          <div className="border border-white/10 bg-[#08080A] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
                <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                  Executive Narrative Summary
                </h2>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-mono border border-[#EA6A2A]/50 bg-[#EA6A2A]/10 text-[#EA6A2A]">
                AI-Generated Narrative
              </span>
            </div>
            <p className="text-xs text-[#D8D4CC] leading-relaxed">
              For the selected <strong className="text-[#F2F0EC]">{dateRange.toUpperCase()}</strong>{' '}
              window (computed at {metrics.computedAt}), deterministic pipeline calculations show{' '}
              <strong className="text-[#EA6A2A]">
                ${metrics.weightedRevenueForecast.toLocaleString()}
              </strong>{' '}
              in weighted revenue forecast across{' '}
              <strong className="text-[#F2F0EC]">${metrics.totalPipelineValue.toLocaleString()}</strong>{' '}
              gross value. Of {metrics.leadsDiscovered} tracked prospects,{' '}
              {metrics.leadToOpportunityConversionPct}% have progressed into synced CRM
              opportunities, while Microsoft Graph email outreach achieved a{' '}
              {metrics.replyRatePct}% reply rate and {metrics.followUpCompletionRatePct}% email
              follow-up completion.
            </p>
            <div className="text-[11px] font-mono text-[#7E7A72] pt-2 border-t border-white/10">
              Every number above is computed deterministically in TypeScript/SQL prior to narrative
              generation.
            </div>
          </div>
        </section>

        {/* Historical MetricSnapshots Ledger (FR-AN-03) */}
        <section className="border border-white/10 bg-[#08080A] overflow-x-auto">
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
              Stored MetricSnapshot History ({snapshots.length})
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                <th className="py-2.5 px-4">Snapshot ID</th>
                <th className="py-2.5 px-4">Computed At</th>
                <th className="py-2.5 px-4">Window</th>
                <th className="py-2.5 px-4 text-right">Leads</th>
                <th className="py-2.5 px-4 text-right">Proposals Sent</th>
                <th className="py-2.5 px-4 text-right">Reply Rate</th>
                <th className="py-2.5 px-4 text-right">Weighted Forecast</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono text-[11px] tabular-nums">
              {snapshots.map((snap) => (
                <tr key={snap.id}>
                  <td className="py-2.5 px-4 text-[#EA6A2A]">{snap.id}</td>
                  <td className="py-2.5 px-4 text-[#EAE7E1]">{snap.computedAt}</td>
                  <td className="py-2.5 px-4 text-[#9B968D]">{snap.dateRange}</td>
                  <td className="py-2.5 px-4 text-right text-[#D8D4CC]">{snap.leadsDiscovered}</td>
                  <td className="py-2.5 px-4 text-right text-[#D8D4CC]">{snap.proposalsSent}</td>
                  <td className="py-2.5 px-4 text-right text-emerald-300">{snap.replyRatePct}%</td>
                  <td className="py-2.5 px-4 text-right text-[#F2F0EC]">
                    ${snap.weightedForecastUsd.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
