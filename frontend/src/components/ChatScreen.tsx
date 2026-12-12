import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Bot,
  ExternalLink,
  Globe,
  MapPin,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ChatGroundingMode,
  ChatMessage,
  ChatModelMode,
  ChatPersonaId,
  LeadProspect,
  ProposalDocument,
} from '../types/os';
import { ProposalScreenHeader, type SharedShellProps } from './ProposalScreens';

interface ChatScreenProps extends Omit<SharedShellProps, 'title' | 'subtitle'> {
  leads: LeadProspect[];
  proposals: ProposalDocument[];
}

const PERSONA_OPTIONS: Array<{ id: ChatPersonaId; label: string; hint: string }> = [
  { id: 'strategist', label: 'SalesChamp Strategist', hint: 'Deal strategy & email outreach' },
  { id: 'researcher', label: 'Territory & Lead Researcher', hint: 'Search & Maps grounding' },
  { id: 'architect', label: 'Multi-CRM Canonical Architect', hint: 'Salesforce REST · D365 Dataverse' },
  { id: 'auditor', label: 'Proposal & Policy Auditor', hint: 'Chroma RAG & HITL validation' },
];

const MODEL_OPTIONS: Array<{ id: ChatModelMode; label: string; tag: string }> = [
  { id: 'standard', label: 'gemini-4-hydrogen', tag: 'Balanced' },
  { id: 'deep', label: 'gemini-4-hydrogen · XHIGH', tag: 'Deep Reasoning' },
  { id: 'fast', label: 'gemini-3.1-flash-lite', tag: 'Low Latency' },
];

const STARTER_PROMPTS = [
  'Summarize top ranked prospects with verified contact details and suggest an email outreach sequence.',
  'Search the web for current Salesforce REST API and Dynamics 365 Dataverse deduplication best practices.',
  'Suggest B2B cold-chain logistics territories to prospect next via Google Places and draft an opening email.',
  'Audit Proposal #PR-89 ($64,500) Chroma RAG citations for the Human-in-the-Loop approval gate.',
];

export function ChatScreen({ leads, proposals, ...shell }: ChatScreenProps) {
  const [persona, setPersona] = useState<ChatPersonaId>('strategist');
  const [modelMode, setModelMode] = useState<ChatModelMode>('standard');
  const [grounding, setGrounding] = useState<ChatGroundingMode>('none');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'chat-welcome',
      role: 'assistant',
      createdAt: 'Ready',
      modelUsed: 'gemini-4-hydrogen',
      content: `SalesChamp Agent Workspace online. I currently have visibility into ${leads.length} tracked prospect(s) (${leads.filter((l) => Boolean(l.phone)).length} with verified contact numbers) and ${proposals.length} active proposal(s). Switch grounding to Google Search or Google Maps anytime to pull live web or territory intelligence.`,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const buildWorkspaceContext = () => {
    const leadLines = leads
      .slice(0, 12)
      .map(
        (l) =>
          `- ${l.company} (${l.industry}, ${l.location}) | Phone: ${l.phone || 'N/A'} | Fit: ${l.potentialScore}/100 | CRM: ${l.crmStatus} (${l.crmTarget})`
      )
      .join('\n');
    const propLines = proposals
      .slice(0, 6)
      .map((p) => `- ${p.quoteNumber} for ${p.account}: ${p.totalValue} (${p.status})`)
      .join('\n');
    return `Leads (${leads.length} total):\n${leadLines}\n\nProposals (${proposals.length} total):\n${propLines}`;
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: nowLabel,
    };

    const historySnapshot = messages.filter((m) => !m.error);
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          mode: modelMode,
          persona,
          grounding,
          workspaceContext: buildWorkspaceContext(),
          history: historySnapshot.map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            content: m.content,
          })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        modelUsed?: string;
        groundingSources?: ChatMessage['groundingSources'];
        error?: string;
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            content: data.error || `Gemini chat failed (${res.status}).`,
            error: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          role: 'assistant',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: data.modelUsed,
          content: data.reply || 'No response received.',
          groundingSources: data.groundingSources,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          content: err instanceof Error ? err.message : 'Unable to reach /api/gemini/chat.',
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col">
      <ProposalScreenHeader
        {...shell}
        title="SalesChamp Grounded Agent Chat"
        subtitle="Multi-turn sales assistant with Gemini 4 Hydrogen (Standard & XHIGH), Search Grounding & Maps Grounding"
      />

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5">
        {/* Left Sidebar: Agent Configuration */}
        <aside className="border border-white/10 bg-[#08080A] p-4 space-y-5 h-fit">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72] mb-2">
              Agent Persona
            </div>
            <div className="space-y-1.5">
              {PERSONA_OPTIONS.map((opt) => {
                const active = persona === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPersona(opt.id)}
                    className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#EA6A2A] bg-[#EA6A2A]/10'
                        : 'border-white/10 bg-[#060607] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-medium text-[#F2F0EC]">{opt.label}</div>
                    <div className="text-[11px] text-[#8E8B84]">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="chat-model-select"
              className="block text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72] mb-1.5"
            >
              Gemini Model Tier
            </label>
            <select
              id="chat-model-select"
              value={modelMode}
              onChange={(e) => setModelMode(e.target.value as ChatModelMode)}
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono text-[#F2F0EC] focus:outline-none focus:border-[#EA6A2A]"
            >
              {MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.tag})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72] mb-2">
              Live Grounding Tool
            </div>
            <div className="grid grid-cols-3 gap-1 bg-[#060607] p-1 border border-white/10 text-[11px] font-mono">
              {(
                [
                  { id: 'none', label: 'Off', icon: Sparkles },
                  { id: 'search', label: 'Search', icon: Globe },
                  { id: 'maps', label: 'Maps', icon: MapPin },
                ] as const
              ).map((g) => {
                const Icon = g.icon;
                const active = grounding === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGrounding(g.id)}
                    className={`py-1.5 px-2 flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#EA6A2A] text-[#060607] font-semibold'
                        : 'text-[#9B968D] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{g.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E7A72]">
              Quick Prompts
            </div>
            <div className="space-y-1.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  disabled={isSending}
                  className="w-full text-left text-[11px] text-[#B8B4AC] hover:text-white border border-white/10 hover:border-[#EA6A2A]/60 bg-[#060607] p-2 cursor-pointer transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right: Multi-Turn Conversation Canvas */}
        <section className="border border-white/10 bg-[#08080A] flex flex-col min-h-[560px] max-h-[calc(100vh-180px)]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#060607]">
            <div className="flex items-center gap-2 text-xs font-mono text-[#EAE7E1]">
              <MessageSquare className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <span>Conversation Thread · {messages.length} message(s)</span>
            </div>

            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: `reset-${Date.now()}`,
                    role: 'assistant',
                    createdAt: 'Ready',
                    modelUsed: 'gemini-4-hydrogen',
                    content:
                      'Thread cleared. Ask about your discovered prospects, Salesforce / Dynamics 365 canonical sync rules, Chroma RAG proposals, or enable Google Search / Google Maps grounding.',
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-white/15 text-[#9B968D] hover:text-white hover:border-white/30 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              Clear Thread
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <article
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[10px] font-mono text-[#7E7A72]">
                    {!isUser && <Bot className="w-3 h-3 text-[#EA6A2A]" aria-hidden="true" />}
                    <span>{isUser ? shell.profile.name : msg.modelUsed || 'Gemini Agent'}</span>
                    <span>· {msg.createdAt}</span>
                  </div>

                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap border ${
                      msg.error
                        ? 'border-red-500/40 bg-red-500/10 text-red-200'
                        : isUser
                        ? 'border-[#EA6A2A]/50 bg-[#EA6A2A]/12 text-[#F2F0EC]'
                        : 'border-white/10 bg-[#060607] text-[#EAE7E1]'
                    }`}
                  >
                    {msg.content}

                    {msg.groundingSources && msg.groundingSources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                        <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#EA6A2A]">
                          Grounded Sources
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.groundingSources.map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono border border-white/15 bg-[#0B0B0D] text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-white"
                            >
                              {src.type === 'maps' ? (
                                <MapPin className="w-3 h-3 text-[#EA6A2A]" aria-hidden="true" />
                              ) : (
                                <Globe className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                              )}
                              <span className="max-w-[200px] truncate">{src.title}</span>
                              <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                        {msg.groundingSources.some((s) => s.snippets && s.snippets.length > 0) && (
                          <div className="space-y-1 pt-1">
                            {msg.groundingSources
                              .flatMap((s) => s.snippets ?? [])
                              .slice(0, 3)
                              .map((snippet, idx) => (
                                <p
                                  key={idx}
                                  className="text-[11px] text-[#8E8B84] italic border-l border-[#EA6A2A]/40 pl-2"
                                >
                                  “{snippet}”
                                </p>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 text-xs font-mono text-[#EA6A2A]">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                <span>Generating response...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-white/10 bg-[#060607] flex items-end gap-2"
          >
            <label htmlFor="agent-chat-input" className="sr-only">
              Send message to SalesChamp Gemini agent
            </label>
            <textarea
              id="agent-chat-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask SalesChamp Gemini Agent (Enter to send, Shift+Enter for new line)..."
              className="flex-1 bg-[#0B0B0D] border border-white/15 px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A] resize-none"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="px-4 py-2.5 text-xs font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
