import { useState, type FormEvent } from 'react';
import { Play, Search, X, ArrowRight } from 'lucide-react';
import type {
  CalendarEventItem,
  EmailItem,
  MicroAppItem,
  SkillItem,
  WorkflowNode,
} from '../types/os';
import { searchWorkspaceEntities } from '../utils/workflowEngine';
import { NodeIcon } from './NodeIcon';

interface SearchModalProps {
  nodes: WorkflowNode[];
  skills: SkillItem[];
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onRunSkill: (skill: SkillItem) => void;
}

export function CommandSearchModal({
  nodes,
  skills,
  onClose,
  onSelectNode,
  onRunSkill,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const results = searchWorkspaceEntities(query, { nodes, skills });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search workflow nodes and skills"
    >
      <div className="w-full max-w-xl bg-[#0B0B0D] border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
          <label htmlFor="os-search-input" className="sr-only">
            Search workflow nodes, models, or skills
          </label>
          <input
            id="os-search-input"
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 32 workflow nodes, stages, or /skills..."
            className="flex-1 bg-transparent text-sm text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[400px] overflow-y-auto divide-y divide-white/10">
          {results.matchedSkills.length > 0 && (
            <div className="p-3 space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] px-1">
                Skills
              </div>
              {results.matchedSkills.map((sk) => (
                <div
                  key={sk.id}
                  className="flex items-center justify-between gap-2 px-2 py-2 hover:bg-white/[0.04]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-[#F2F0EC]">
                      {sk.command}
                    </div>
                    <div className="text-[11px] text-[#8E8B84] truncate">
                      {sk.model} · {sk.description}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRunSkill(sk);
                      onClose();
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    Run
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="p-3 space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#7E7A72] px-1">
              Orbital Workflow Nodes ({results.matchedNodes.length})
            </div>
            {results.matchedNodes.length === 0 ? (
              <p className="text-xs text-[#8E8B84] px-2 py-3">
                No workflow nodes matched &ldquo;{query}&rdquo;.
              </p>
            ) : (
              results.matchedNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    onSelectNode(node.id);
                    onClose();
                  }}
                  className="w-full text-left flex items-center justify-between gap-2 px-2 py-2 hover:bg-white/[0.04] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center shrink-0 text-[#EAE7E1]">
                      <NodeIcon icon={node.icon} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F2F0EC] truncate">
                        {node.order}. {node.title}
                      </div>
                      <div className="text-[11px] text-[#8E8B84] truncate">
                        {node.stage} · {node.agentModel}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7E7A72]" aria-hidden="true" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AddSkillModalProps {
  onClose: () => void;
  onCreateSkill: (payload: {
    command: string;
    model: string;
    effort: SkillItem['effort'];
    description: string;
  }) => void;
}

export function AddSkillModal({ onClose, onCreateSkill }: AddSkillModalProps) {
  const [command, setCommand] = useState('/');
  const [model, setModel] = useState('GPT-5');
  const [effort, setEffort] = useState<SkillItem['effort']>('HIGH');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = command.trim();
    if (!cleaned || cleaned === '/' || !description.trim()) {
      setError('Provide a slash command name and a workflow description.');
      return;
    }
    const formatted = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
    onCreateSkill({
      command: formatted.toLowerCase().replace(/\s+/g, '-'),
      model,
      effort,
      description: description.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add agent skill"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0B0B0D] border border-white/15 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-semibold text-[#F2F0EC]">Register SalesChamp Agent Skill</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="skill-command" className="block text-xs text-[#9B968D] mb-1">
              Slash Command
            </label>
            <input
              id="skill-command"
              type="text"
              value={command}
              onChange={(e) => {
                setCommand(e.target.value);
                if (error) setError(null);
              }}
              placeholder="/sync-crm-records"
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="skill-model" className="block text-xs text-[#9B968D] mb-1">
                Model Router Target
              </label>
              <select
                id="skill-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
              >
                <option value="GPT-5">GPT-5</option>
                <option value="GEMINI">GEMINI</option>
                <option value="AZURE">AZURE</option>
                <option value="LANGGRAPH">LANGGRAPH</option>
              </select>
            </div>
            <div>
              <label htmlFor="skill-effort" className="block text-xs text-[#9B968D] mb-1">
                Reasoning Effort
              </label>
              <select
                id="skill-effort"
                value={effort}
                onChange={(e) => setEffort(e.target.value as SkillItem['effort'])}
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
              >
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="XHIGH">XHIGH</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="skill-desc" className="block text-xs text-[#9B968D] mb-1">
              Workflow Objective
            </label>
            <textarea
              id="skill-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Describe which Salesforce, Dynamics 365, Microsoft Graph, or SalesChamp agents this workflow coordinates..."
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#EA6A2A]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs border border-white/15 text-[#D8D4CC] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
          >
            Save Skill
          </button>
        </div>
      </form>
    </div>
  );
}

interface AddAppModalProps {
  onClose: () => void;
  onCreateApp: (payload: { name: string; description: string; category: string }) => void;
}

export function AddMicroAppModal({ onClose, onCreateApp }: AddAppModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('CRM & Email Integration');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      setError('Enter both an app name and a short description.');
      return;
    }
    onCreateApp({
      name: name.trim(),
      description: description.trim(),
      category: category.trim() || 'Community Tool',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add micro app"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0B0B0D] border border-white/15 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-semibold text-[#F2F0EC]">Pin Micro App to Rail</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="app-name" className="block text-xs text-[#9B968D] mb-1">
              App Name
            </label>
            <input
              id="app-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Prompt Bench"
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            />
          </div>
          <div>
            <label htmlFor="app-category" className="block text-xs text-[#9B968D] mb-1">
              Category
            </label>
            <input
              id="app-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            />
          </div>
          <div>
            <label htmlFor="app-desc" className="block text-xs text-[#9B968D] mb-1">
              One-line Subtitle
            </label>
            <input
              id="app-desc"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Side-by-side rubric evaluation workspace"
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#EA6A2A]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs border border-white/15 text-[#D8D4CC] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
          >
            Add App
          </button>
        </div>
      </form>
    </div>
  );
}

export function MicroAppPreviewModal({
  app,
  onClose,
}: {
  app: MicroAppItem;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label={app.name}
    >
      <div className="w-full max-w-lg bg-[#0B0B0D] border border-white/15 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-mono text-[#EA6A2A]">
              {app.category} · {app.metricsLabel}
            </div>
            <h2 className="text-base font-semibold text-[#F2F0EC] mt-0.5">{app.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app preview"
            className="p-1 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-[#9B968D]">{app.description}</p>

        <div className="border border-white/10 bg-[#060607] p-4 font-mono text-xs text-[#EAE7E1] leading-relaxed">
          {app.previewContent}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-[#F2F0EC] text-[#060607] hover:bg-[#EA6A2A] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmailDetailModal({
  email,
  skills,
  onClose,
  onRouteToSkill,
}: {
  email: EmailItem;
  skills: SkillItem[];
  onClose: () => void;
  onRouteToSkill: (skill: SkillItem) => void;
}) {
  const suggestedSkill =
    skills.find((s) => s.id === email.suggestedSkillId) ?? skills[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label={email.subject}
    >
      <div className="w-full max-w-lg bg-[#0B0B0D] border border-white/15 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div className="min-w-0 pr-3">
            <div className="text-[11px] font-mono text-[#EA6A2A]">
              {email.category} · Received {email.ageLabel} ago
            </div>
            <h2 className="text-base font-semibold text-[#F2F0EC] mt-0.5">
              {email.subject}
            </h2>
            <div className="text-xs font-mono text-[#8E8B84] mt-0.5">
              From: {email.sender}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email preview"
            className="p-1 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border border-white/10 bg-[#060607] p-4 text-xs text-[#D8D4CC] leading-relaxed">
          {email.preview}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[#8E8B84]">
            Suggested workflow: <strong className="font-mono text-[#EAE7E1]">{suggestedSkill.command}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs border border-white/15 text-[#D8D4CC] hover:text-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onRouteToSkill(suggestedSkill);
                onClose();
              }}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer flex items-center gap-1.5"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              Run {suggestedSkill.command}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CalendarAgendaModal({
  events,
  onClose,
}: {
  events: CalendarEventItem[];
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Today's full schedule"
    >
      <div className="w-full max-w-lg bg-[#0B0B0D] border border-white/15 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-semibold text-[#F2F0EC]">Today&apos;s Schedule · Karachi PKT</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule"
            className="p-1 text-[#9B968D] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-white/10">
          {events.map((ev) => (
            <div key={ev.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[#F2F0EC]">{ev.title}</div>
                <div className="text-xs text-[#8E8B84] mt-0.5">
                  {ev.category} · {ev.attendees.join(', ')}
                </div>
              </div>
              <div className="text-right font-mono text-xs tabular-nums shrink-0">
                <div className="text-[#EA6A2A]">{ev.time}</div>
                <div className="text-[#7E7A72]">{ev.duration}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-[#F2F0EC] text-[#060607] hover:bg-[#EA6A2A] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
