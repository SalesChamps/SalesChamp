import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  FileText,
  GitCompareArrows,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AuditActionType,
  AuditEventItem,
  CrmConnectionConfig,
  CrmFieldMapping,
  CrmRecordLinkItem,
  DuplicateCandidateItem,
  KnowledgeDocumentItem,
  SrsSystemConfig,
  UserRoleId,
  WorkspaceUser,
} from '../types/os';
import {
  hasPermission,
  ROLE_LABELS,
  SRS_PERMISSION_MATRIX,
} from '../utils/srsEngine';
import { ProposalScreenHeader, type SharedShellProps } from './ProposalScreens';

/* ============================================================================
 * UI-08: KNOWLEDGE BASE (CHROMA RAG, PDF/DOCX/TXT <= 20 MB, FR-KB-01..05)
 * ============================================================================ */

export function KnowledgeBaseScreen({
  documents,
  onUploadDocument,
  onRemoveDocument,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  documents: KnowledgeDocumentItem[];
  onUploadDocument: (doc: {
    fileName: string;
    fileType: 'PDF' | 'DOCX' | 'TXT';
    sizeMb: number;
    version: string;
  }) => void;
  onRemoveDocument: (docId: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<'PDF' | 'DOCX' | 'TXT'>('PDF');
  const [sizeMb, setSizeMb] = useState('1.8');
  const [version, setVersion] = useState('v1.0');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const canManage = hasPermission(shell.profile.roles, 'manage_knowledge_base');
  const ingestedDocs = documents.filter((d) => d.status === 'Ingested');
  const totalChunks = ingestedDocs.reduce((acc, d) => acc + d.chunkCount, 0);

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);
    const trimmed = fileName.trim();
    const numericSize = Number(sizeMb);

    if (!trimmed) {
      setUploadError('Enter a document file name.');
      return;
    }
    if (!Number.isFinite(numericSize) || numericSize <= 0) {
      setUploadError('Enter a valid file size in MB.');
      return;
    }
    if (numericSize > 20) {
      setUploadError('Maximum upload size is 20 MB per file.');
      return;
    }

    const ext = fileType.toLowerCase();
    const normalizedName = trimmed.toLowerCase().endsWith(`.${ext}`)
      ? trimmed
      : `${trimmed}.${ext}`;

    onUploadDocument({
      fileName: normalizedName,
      fileType,
      sizeMb: Number(numericSize.toFixed(1)),
      version: version.trim() || 'v1.0',
    });
    setFileName('');
    setUploadSuccess(`Uploaded "${normalizedName}" and indexed chunks into Chroma RAG store.`);
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Knowledge Base"
        subtitle="Organization Admin catalog for PDF, DOCX, and TXT files (<= 20 MB) powering grounded Proposal Agent citations"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
        {/* Top Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Ingested Documents (Active for RAG)
            </div>
            <div className="text-2xl font-mono font-semibold text-[#EA6A2A] tabular-nums mt-1">
              {ingestedDocs.length} / {documents.length}
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5">
              Only Ingested docs feed Proposal drafting
            </div>
          </div>

          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Indexed Chroma Vector Chunks
            </div>
            <div className="text-2xl font-mono font-semibold text-[#F2F0EC] tabular-nums mt-1">
              {totalChunks}
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5">
              Collection: kb_ingested_proposals
            </div>
          </div>

          <div className="border border-white/10 bg-[#08080A] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Ingestion Policy
            </div>
            <div className="text-sm font-semibold text-[#F2F0EC] mt-1">
              PDF · DOCX · TXT (&le; 20 MB)
            </div>
            <div className="text-xs text-[#8E8B84] mt-0.5">
              Removing a file immediately purges its Chroma chunks
            </div>
          </div>
        </section>

        {/* Admin Upload Panel */}
        {canManage ? (
          <form
            onSubmit={handleUploadSubmit}
            className="border border-white/10 bg-[#08080A] p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Upload className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Upload &amp; Ingest Knowledge Base Document
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="lg:col-span-2">
                <label htmlFor="kb-filename" className="block text-xs text-[#9B968D] mb-1">
                  Document Title / File Name
                </label>
                <input
                  id="kb-filename"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="e.g. Q4_Enterprise_SLA_Addendum"
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
                />
              </div>

              <div>
                <label htmlFor="kb-type" className="block text-xs text-[#9B968D] mb-1">
                  File Type
                </label>
                <select
                  id="kb-type"
                  value={fileType}
                  onChange={(e) => setFileType(e.target.value as 'PDF' | 'DOCX' | 'TXT')}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                >
                  <option value="PDF">PDF</option>
                  <option value="DOCX">DOCX</option>
                  <option value="TXT">TXT</option>
                </select>
              </div>

              <div>
                <label htmlFor="kb-size" className="block text-xs text-[#9B968D] mb-1">
                  Size (MB, max 20)
                </label>
                <input
                  id="kb-size"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="50"
                  value={sizeMb}
                  onChange={(e) => setSizeMb(e.target.value)}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
                />
              </div>

              <div className="flex gap-2">
                <div className="w-20">
                  <label htmlFor="kb-version" className="block text-xs text-[#9B968D] mb-1">
                    Version
                  </label>
                  <input
                    id="kb-version"
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="w-full bg-[#060607] border border-white/15 px-2.5 py-2 text-xs font-mono text-[#F2F0EC]"
                  />
                </div>
                <button
                  type="submit"
                  className="flex-1 mt-5 px-3.5 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer whitespace-nowrap"
                >
                  Ingest File
                </button>
              </div>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {uploadError}
              </div>
            )}
            {uploadSuccess && (
              <div
                role="status"
                className="border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {uploadSuccess}
              </div>
            )}
          </form>
        ) : (
          <div className="border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            Only Organization Admins can upload or remove Knowledge Base documents.
          </div>
        )}

        {/* Documents Ledger */}
        <section className="border border-white/10 bg-[#08080A] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase tracking-wider text-[#7E7A72]">
                <th className="py-3 px-4">File Name &amp; Chunk Prefix</th>
                <th className="py-3 px-4">Type / Size</th>
                <th className="py-3 px-4">Version &amp; Uploader</th>
                <th className="py-3 px-4">Ingestion Status</th>
                <th className="py-3 px-4 text-right">Chunks</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {documents.map((doc) => (
                <tr key={doc.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2 font-medium text-[#F2F0EC]">
                      <FileText className="w-3.5 h-3.5 text-[#EA6A2A] shrink-0" aria-hidden="true" />
                      <span>{doc.fileName}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[#7E7A72] mt-0.5">
                      Prefix: {doc.chunkPrefix} · Uploaded {doc.uploadedAt}
                    </div>
                    {doc.failureReason && (
                      <div className="text-[11px] text-rose-300 mt-1">
                        Failure reason: {doc.failureReason}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-[#D8D4CC] tabular-nums">
                    {doc.fileType} · {doc.sizeMb} MB
                  </td>
                  <td className="py-3 px-4 text-[#9B968D]">
                    <span className="font-mono text-[#EAE7E1]">{doc.version}</span> · {doc.uploadedBy}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span
                      className={`px-2 py-0.5 text-[10px] border ${
                        doc.status === 'Ingested'
                          ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                          : doc.status === 'Failed'
                          ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
                          : 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F2F0EC]">
                    {doc.chunkCount}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onRemoveDocument(doc.id)}
                        aria-label={`Remove ${doc.fileName} and its Chroma chunks`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        Remove
                      </button>
                    )}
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

/* ============================================================================
 * UI-09: CRM CONNECTIONS (CANONICAL MODEL, OAUTH 2.0, DUPLICATES, FR-CRM-01..12)
 * ============================================================================ */

export function CrmConnectionsScreen({
  connections,
  fieldMappings,
  recordLinks,
  duplicateCandidates,
  onTestConnection,
  onResolveDuplicate,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  connections: CrmConnectionConfig[];
  fieldMappings: CrmFieldMapping[];
  recordLinks: CrmRecordLinkItem[];
  duplicateCandidates: DuplicateCandidateItem[];
  onTestConnection: (connectionId: string) => void;
  onResolveDuplicate: (
    duplicateId: string,
    resolution: 'Linked to Existing' | 'Created Separate Record'
  ) => void;
}) {
  const [testedNotice, setTestedNotice] = useState<string | null>(null);
  const canConfigure = hasPermission(shell.profile.roles, 'configure_crm_email');
  const canResolveDups = hasPermission(shell.profile.roles, 'resolve_crm_duplicates');

  const handleTest = (conn: CrmConnectionConfig) => {
    onTestConnection(conn.id);
    setTestedNotice(
      `Tested ${conn.provider} (${conn.apiFlavor}): OAuth 2.0 valid · Circuit Breaker Closed.`
    );
    window.setTimeout(() => setTestedNotice(null), 3000);
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="CRM Connections"
        subtitle="OAuth 2.0 Salesforce REST & Dynamics 365 Dataverse connectors, field mappings, circuit breakers, and manual duplicate review"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
        {/* Authoritative System of Record Banner */}
        <div className="border border-white/12 bg-[#08080A] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#EAE7E1]">
            <Database className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
            <span>
              <strong>Authoritative CRM Policy:</strong> Salesforce and Dynamics 365
              remain authoritative systems of record. SalesChamp never auto-merges or auto-deletes
              duplicate records.
            </span>
          </div>
          {testedNotice && (
            <span role="status" className="font-mono text-[11px] text-emerald-300">
              {testedNotice}
            </span>
          )}
        </div>

        {/* Connector Cards (Salesforce & Dynamics 365) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {connections.map((conn) => (
            <div key={conn.id} className="border border-white/10 bg-[#08080A] p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#EA6A2A]">
                    {conn.apiFlavor}
                  </div>
                  <h2 className="text-base font-semibold text-[#F2F0EC] mt-0.5">
                    {conn.provider} Connector
                  </h2>
                  <div className="text-xs font-mono text-[#8E8B84] mt-0.5">
                    {conn.instanceUrl}
                  </div>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
                  {conn.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#060607] border border-white/10 p-3">
                <div>
                  <div className="text-[#7E7A72]">Auth Flow</div>
                  <div className="text-[#EAE7E1] mt-0.5">{conn.authMethod}</div>
                </div>
                <div>
                  <div className="text-[#7E7A72]">Circuit Breaker</div>
                  <div className="text-emerald-300 mt-0.5">{conn.circuitBreakerState}</div>
                </div>
                <div>
                  <div className="text-[#7E7A72]">Linked Records</div>
                  <div className="text-[#EAE7E1] mt-0.5 tabular-nums">
                    {conn.syncedRecordsCount} records
                  </div>
                </div>
                <div>
                  <div className="text-[#7E7A72]">Last Tested</div>
                  <div className="text-[#EAE7E1] mt-0.5">{conn.lastTestedAt}</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-mono text-[#7E7A72]">{conn.retryBudget}</span>
                {canConfigure && (
                  <button
                    type="button"
                    onClick={() => handleTest(conn)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-white/15 text-[#F2F0EC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Test Connection
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        {/* Duplicate Candidates Queue (Manual Human Review — FR-CRM-04, FR-CRM-07) */}
        <section className="border border-white/10 bg-[#08080A]">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                CRM Duplicate Candidates Queue (Manual Review Only)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#7E7A72]">
              {duplicateCandidates.filter((d) => d.status === 'Needs Manual Review').length} pending
              decision
            </span>
          </div>

          <div className="divide-y divide-white/10">
            {duplicateCandidates.map((dup) => (
              <div
                key={dup.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#F2F0EC]">{dup.prospectName}</span>
                    <span className="text-[11px] font-mono text-[#EA6A2A]">
                      {dup.provider} · {dup.existingRemoteId} ({dup.confidencePct}% match)
                    </span>
                  </div>
                  <div className="text-xs text-[#9B968D]">
                    Existing CRM Record: <strong className="text-[#EAE7E1]">{dup.existingRecordName}</strong>
                  </div>
                  <div className="text-[11px] text-[#7E7A72]">{dup.matchReason}</div>
                </div>

                {dup.status === 'Needs Manual Review' && canResolveDups ? (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveDuplicate(dup.id, 'Linked to Existing')}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
                    >
                      Link to Existing ID
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveDuplicate(dup.id, 'Created Separate Record')}
                      className="px-3 py-1.5 text-xs border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] cursor-pointer"
                    >
                      Keep Separate
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-mono text-emerald-300 shrink-0">{dup.status}</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Canonical Field Mappings & Linked Records */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="border border-white/10 bg-[#08080A] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Canonical Field Mappings
              </h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                  <th className="py-2.5 px-3">Entity / Field</th>
                  <th className="py-2.5 px-3">Salesforce</th>
                  <th className="py-2.5 px-3">Dynamics 365</th>
                  <th className="py-2.5 px-3 text-right">Sync Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono text-[11px]">
                {fieldMappings.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-3 text-[#F2F0EC]">
                      {m.canonicalEntity}.{m.canonicalField}
                    </td>
                    <td className="py-2.5 px-3 text-[#9B968D]">{m.salesforceField}</td>
                    <td className="py-2.5 px-3 text-[#9B968D]">{m.dynamicsField}</td>
                    <td className="py-2.5 px-3 text-right text-[#EA6A2A]">{m.direction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border border-white/10 bg-[#08080A] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10">
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Linked Authoritative CRM Records
              </h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                  <th className="py-2.5 px-3">Account</th>
                  <th className="py-2.5 px-3">Provider &amp; Remote ID</th>
                  <th className="py-2.5 px-3">State</th>
                  <th className="py-2.5 px-3 text-right">Last Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {recordLinks.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 px-3">
                      <div className="text-[#F2F0EC] font-medium">{rec.account}</div>
                      <div className="text-[10px] font-mono text-[#7E7A72]">
                        {rec.canonicalEntity}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#D8D4CC]">
                      {rec.provider} · <span className="text-[#EA6A2A]">{rec.remoteId}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#9B968D]">
                      {rec.syncState}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#7E7A72]">
                      {rec.lastSynced}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-11: ADMINISTRATION (USERS, RBAC MATRIX, ROLE SIMULATOR, CONFIG — FR-ADM)
 * ============================================================================ */

const ALL_ROLES: UserRoleId[] = ['admin', 'sales_rep', 'manager', 'executive'];

export function AdministrationScreen({
  users,
  config,
  onCreateUser,
  onToggleUserActive,
  onToggleUserRole,
  onUpdateConfig,
  onSimulateRoles,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  users: WorkspaceUser[];
  config: SrsSystemConfig;
  onCreateUser: (payload: { name: string; email: string; title: string; roles: UserRoleId[] }) => void;
  onToggleUserActive: (userId: string) => void;
  onToggleUserRole: (userId: string, role: UserRoleId) => void;
  onUpdateConfig: (next: SrsSystemConfig) => void;
  onSimulateRoles: (roles: UserRoleId[]) => void;
}) {
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTitle, setNewTitle] = useState('Sales Representative');
  const [newRole, setNewRole] = useState<UserRoleId>('sales_rep');
  const [configDraft, setConfigDraft] = useState<SrsSystemConfig>(config);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleAddUser = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    onCreateUser({
      name: newName.trim(),
      email: newEmail.trim(),
      title: newTitle.trim() || 'Team Member',
      roles: [newRole],
    });
    setNewName('');
    setNewEmail('');
  };

  const handleSaveConfig = (e: FormEvent) => {
    e.preventDefault();
    onUpdateConfig(configDraft);
    setSavedNotice('System parameters updated & recorded in Audit Trail.');
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Administration & Access Policy"
        subtitle="Manage users, multi-role assignments, permission matrix, and non-code operational parameters"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
        {/* Interactive Active Role Simulator */}
        <section className="border border-[#EA6A2A]/45 bg-[#08080A] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#EA6A2A]">
              Live Role Access Preview
            </div>
            <div className="text-xs text-[#D8D4CC] mt-0.5">
              Switch active workspace role(s) to immediately verify UI hiding and permission
              enforcement across screens.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { label: 'Full Workspace (Admin+Mgr+Rep)', roles: ['admin', 'manager', 'sales_rep'] as UserRoleId[] },
                { label: 'Organization Admin', roles: ['admin'] as UserRoleId[] },
                { label: 'Sales Rep', roles: ['sales_rep'] as UserRoleId[] },
                { label: 'Manager', roles: ['manager'] as UserRoleId[] },
                { label: 'Executive', roles: ['executive'] as UserRoleId[] },
              ]
            ).map((preset) => {
              const isCurrent =
                preset.roles.length === shell.profile.roles.length &&
                preset.roles.every((r) => shell.profile.roles.includes(r));
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onSimulateRoles(preset.roles)}
                  className={`px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-[#EA6A2A] text-[#060607] border-[#EA6A2A] font-semibold'
                      : 'border-white/15 bg-[#060607] text-[#D8D4CC] hover:border-[#EA6A2A]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* User Management + Create User */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-5">
          <div className="border border-white/10 bg-[#08080A] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
                <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                  Workspace Users &amp; Multi-Role Assignment
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[#7E7A72]">{users.length} users</span>
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Assigned Roles (1+)</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#F2F0EC]">{u.name}</div>
                      <div className="text-[11px] font-mono text-[#8E8B84]">{u.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_ROLES.map((roleId) => {
                          const assigned = u.roles.includes(roleId);
                          return (
                            <label
                              key={roleId}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono border cursor-pointer ${
                                assigned
                                  ? 'border-[#EA6A2A]/60 bg-[#EA6A2A]/12 text-[#F2F0EC]'
                                  : 'border-white/10 text-[#7E7A72]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={assigned}
                                onChange={() => onToggleUserRole(u.id, roleId)}
                                className="accent-[#EA6A2A] w-3 h-3"
                              />
                              <span>{ROLE_LABELS[roleId]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleUserActive(u.id)}
                        className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer ${
                          u.active
                            ? 'border-emerald-500/40 text-emerald-300 hover:border-rose-400 hover:text-rose-300'
                            : 'border-rose-500/40 text-rose-300 hover:border-emerald-400 hover:text-emerald-300'
                        }`}
                      >
                        {u.active ? 'Active' : 'Deactivated'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add User Form */}
          <form
            onSubmit={handleAddUser}
            className="border border-white/10 bg-[#08080A] p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
              <UserPlus className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Create Organization User
              </h2>
            </div>

            <div>
              <label htmlFor="admin-user-name" className="block text-xs text-[#9B968D] mb-1">
                Full Name
              </label>
              <input
                id="admin-user-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Bilal Ahmed"
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC]"
              />
            </div>

            <div>
              <label htmlFor="admin-user-email" className="block text-xs text-[#9B968D] mb-1">
                Work Email
              </label>
              <input
                id="admin-user-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="bilal@saleschamp.ai"
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-user-title" className="block text-xs text-[#9B968D] mb-1">
                  Title
                </label>
                <input
                  id="admin-user-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC]"
                />
              </div>
              <div>
                <label htmlFor="admin-user-role" className="block text-xs text-[#9B968D] mb-1">
                  Initial Role
                </label>
                <select
                  id="admin-user-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRoleId)}
                  className="w-full bg-[#060607] border border-white/15 px-2.5 py-2 text-xs font-mono text-[#F2F0EC]"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Create User Account
            </button>
          </form>
        </section>

        {/* Configurable Operational Parameters (FR-ADM-04) */}
        <form
          onSubmit={handleSaveConfig}
          className="border border-white/10 bg-[#08080A] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
                Configurable Operational Parameters
              </h2>
            </div>
            {savedNotice && (
              <span role="status" className="text-xs font-mono text-emerald-300 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {savedNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="cfg-confidence" className="block text-xs text-[#9B968D] mb-1">
                Intent Confidence Threshold
              </label>
              <input
                id="cfg-confidence"
                type="number"
                step="0.05"
                min="0.5"
                max="0.95"
                value={configDraft.intentConfidenceThreshold}
                onChange={(e) =>
                  setConfigDraft((c) => ({
                    ...c,
                    intentConfidenceThreshold: Number(e.target.value),
                  }))
                }
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
              />
            </div>

            <div>
              <label htmlFor="cfg-expiry" className="block text-xs text-[#9B968D] mb-1">
                Approval Expiry (Hours)
              </label>
              <input
                id="cfg-expiry"
                type="number"
                min="1"
                max="168"
                value={configDraft.approvalExpiryHours}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, approvalExpiryHours: Number(e.target.value) }))
                }
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
              />
            </div>

            <div>
              <label htmlFor="cfg-retry" className="block text-xs text-[#9B968D] mb-1">
                Connector Retry Limit
              </label>
              <input
                id="cfg-retry"
                type="number"
                min="1"
                max="10"
                value={configDraft.retryLimit}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, retryLimit: Number(e.target.value) }))
                }
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
              />
            </div>

            <div>
              <label htmlFor="cfg-followup" className="block text-xs text-[#9B968D] mb-1">
                Follow-up Delay (Days)
              </label>
              <input
                id="cfg-followup"
                type="number"
                min="1"
                max="30"
                value={configDraft.followUpDelayDays}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, followUpDelayDays: Number(e.target.value) }))
                }
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC]"
              />
            </div>

            <div>
              <label htmlFor="cfg-model" className="block text-xs text-[#9B968D] mb-1">
                LLM Model Tier
              </label>
              <select
                id="cfg-model"
                value={configDraft.llmModelTier}
                onChange={(e) =>
                  setConfigDraft((c) => ({
                    ...c,
                    llmModelTier: e.target.value as SrsSystemConfig['llmModelTier'],
                  }))
                }
                className="w-full bg-[#060607] border border-white/15 px-2.5 py-2 text-xs font-mono text-[#F2F0EC]"
              >
                <option value="Balanced (Standard)">Balanced (Standard)</option>
                <option value="Deep Reasoning">Deep Reasoning</option>
                <option value="Fast Triage">Fast Triage</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
            >
              Save Parameters
            </button>
          </div>
        </form>

        {/* SRS Role Permission Matrix (Pages 12–13) */}
        <section className="border border-white/10 bg-[#08080A] overflow-x-auto">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
              Role Permission Matrix
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase text-[#7E7A72]">
                <th className="py-2.5 px-4">Capability</th>
                <th className="py-2.5 px-4">Organization Admin</th>
                <th className="py-2.5 px-4">Sales Rep</th>
                <th className="py-2.5 px-4">Manager</th>
                <th className="py-2.5 px-4">Executive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono text-[11px]">
              {Object.entries(SRS_PERMISSION_MATRIX).map(([capKey, row]) => (
                <tr key={capKey}>
                  <td className="py-2.5 px-4 font-sans text-xs text-[#F2F0EC]">{row.label}</td>
                  {(['admin', 'sales_rep', 'manager', 'executive'] as const).map((r) => (
                    <td
                      key={r}
                      className={`py-2.5 px-4 ${
                        row[r] === 'No' ? 'text-[#68645D]' : 'text-emerald-300'
                      }`}
                    >
                      {row[r]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

/* ============================================================================
 * UI-12: READ-ONLY APPEND-ONLY AUDIT VIEW (FR-AUD-01..05)
 * ============================================================================ */

const AUDIT_ACTIONS: Array<'ALL' | AuditActionType> = [
  'ALL',
  'sign_in',
  'failed_sign_in',
  'sign_out',
  'request_confirmed',
  'approval_decision',
  'external_action',
  'crm_write',
  'knowledge_change',
  'permission_denied',
  'config_change',
];

export function AuditViewScreen({
  auditEvents,
  ...shell
}: Omit<SharedShellProps, 'title' | 'subtitle'> & {
  auditEvents: AuditEventItem[];
}) {
  const [actionFilter, setActionFilter] = useState<'ALL' | AuditActionType>('ALL');
  const [actorQuery, setActorQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const filteredEvents = useMemo(() => {
    const q = actorQuery.trim().toLowerCase();
    return auditEvents.filter((ev) => {
      if (actionFilter !== 'ALL' && ev.action !== actionFilter) return false;
      if (dateFilter && ev.dateIso !== dateFilter) return false;
      if (!q) return true;
      return (
        ev.actorName.toLowerCase().includes(q) ||
        ev.actorEmail.toLowerCase().includes(q) ||
        ev.target.toLowerCase().includes(q) ||
        ev.detail.toLowerCase().includes(q)
      );
    });
  }, [auditEvents, actionFilter, actorQuery, dateFilter]);

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="Audit Trail"
        subtitle="Append-only security & compliance ledger for authentication, HITL approvals, external sends, CRM writes, and RBAC denials"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        <div className="border border-white/10 bg-[#08080A] p-4 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3 flex-1">
            <div className="min-w-[200px] flex-1">
              <label htmlFor="audit-user-filter" className="block text-[11px] text-[#8E8B84] mb-1">
                Filter by User, Target, or Detail
              </label>
              <input
                id="audit-user-filter"
                type="text"
                value={actorQuery}
                onChange={(e) => setActorQuery(e.target.value)}
                placeholder="Search user, email, approval ID..."
                className="w-full bg-[#060607] border border-white/15 px-3 py-1.5 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
              />
            </div>

            <div>
              <label htmlFor="audit-action-filter" className="block text-[11px] text-[#8E8B84] mb-1">
                Action Type
              </label>
              <select
                id="audit-action-filter"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as 'ALL' | AuditActionType)}
                className="bg-[#060607] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#F2F0EC]"
              >
                {AUDIT_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a === 'ALL' ? 'All Actions' : a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="audit-date-filter" className="block text-[11px] text-[#8E8B84] mb-1">
                Date
              </label>
              <input
                id="audit-date-filter"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-[#060607] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#F2F0EC]"
              />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#9B968D]">
            <Lock className="w-3.5 h-3.5 text-[#EA6A2A]" aria-hidden="true" />
            <span>Append-only · Read-only ({filteredEvents.length} events)</span>
          </div>
        </div>

        <section className="border border-white/10 bg-[#08080A] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#060607] text-[10px] font-mono uppercase tracking-wider text-[#7E7A72]">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor &amp; Role</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target &amp; Details</th>
                <th className="py-3 px-4 text-right">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredEvents.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#9B968D] whitespace-nowrap tabular-nums">
                    <div>{ev.timestamp}</div>
                    <div className="text-[10px] text-[#7E7A72]">{ev.dateIso}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-[#F2F0EC] font-medium">{ev.actorName}</div>
                    <div className="text-[11px] font-mono text-[#7E7A72]">
                      {ev.actorRole} · {ev.actorEmail}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#EA6A2A] whitespace-nowrap">
                    {ev.action}
                  </td>
                  <td className="py-3 px-4 max-w-lg">
                    <div className="text-[#EAE7E1] font-medium">{ev.target}</div>
                    <div className="text-[11px] text-[#8E8B84] mt-0.5">{ev.detail}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[11px]">
                    <span
                      className={`px-2 py-0.5 border ${
                        ev.outcome === 'Success'
                          ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                          : ev.outcome === 'Escalated'
                          ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                          : 'text-rose-300 border-rose-500/40 bg-rose-500/10'
                      }`}
                    >
                      {ev.outcome}
                    </span>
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
