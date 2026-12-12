import { useState, type FormEvent } from 'react';
import { AlertCircle, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { ThemeMode, WorkspaceUser } from '../types/os';
import { MAX_FAILED_SIGN_IN_ATTEMPTS, ROLE_LABELS } from '../utils/srsEngine';
import { ThemeToggleButton } from './ThemeToggleButton';

interface SignInScreenProps {
  users: WorkspaceUser[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAttemptSignIn: (email: string, password: string) => {
    success: boolean;
    errorMessage?: string;
    locked?: boolean;
  };
}

export function SignInScreen({
  users,
  theme,
  onToggleTheme,
  onAttemptSignIn,
}: SignInScreenProps) {
  const [email, setEmail] = useState('umer.hussain@saleschamp.ai');
  const [password, setPassword] = useState('Password123!');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const matchedUser = users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    const result = onAttemptSignIn(email, password);
    if (!result.success) {
      setErrorMsg(result.errorMessage ?? 'Invalid email or password.');
      setIsLocked(Boolean(result.locked));
    } else {
      setErrorMsg(null);
      setIsLocked(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060607] text-[#F2F0EC] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Minimal Header */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 24 24"
            className="w-6 h-6 text-[#EA6A2A]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
            <polyline points="3 7 12 12 21 7" />
            <line x1="12" y1="12" x2="12" y2="22" />
          </svg>
          <div>
            <div className="font-[family-name:var(--font-display)] text-lg font-bold tracking-[0.04em] text-[#F2F0EC]">
              SalesChamp <span className="font-normal text-[#EA6A2A]">Agentic OS</span>
            </div>
            <div className="text-[11px] font-mono text-[#7E7A72]">
              Enterprise Authentication &amp; Access Gateway
            </div>
          </div>
        </div>
        <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
      </header>

      {/* Main Sign-In Grid */}
      <main className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
        {/* Left: Sign-In Form */}
        <section
          aria-label="Sign in to SalesChamp"
          className="border border-white/12 bg-[#08080A] p-6 sm:p-8 space-y-5"
        >
          <div className="border-b border-white/10 pb-4">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#EA6A2A]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Session Authentication
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#F2F0EC] mt-1.5">
              Sign in to your workspace
            </h1>
            <p className="text-xs text-[#8E8B84] mt-1 leading-relaxed">
              Authenticate with your organization credentials. All sign-in, failed attempt, and
              sign-out events are recorded in the immutable audit log.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signin-email" className="block text-xs text-[#9B968D] mb-1.5">
                Work Email
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@saleschamp.ai"
                className="w-full bg-[#060607] border border-white/15 px-3 py-2.5 text-sm font-mono text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
              />
            </div>

            <div>
              <label htmlFor="signin-password" className="block text-xs text-[#9B968D] mb-1.5">
                Password
              </label>
              <input
                id="signin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-[#060607] border border-white/15 px-3 py-2.5 text-sm font-mono text-[#F2F0EC] placeholder:text-[#6E6A62] focus:outline-none focus:border-[#EA6A2A]"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div>{errorMsg}</div>
                  {matchedUser && matchedUser.failedAttempts > 0 && !isLocked && (
                    <div className="text-[11px] font-mono text-[#9B968D]">
                      Failed attempts on this account: {matchedUser.failedAttempts}/
                      {MAX_FAILED_SIGN_IN_ATTEMPTS} before temporary lockout.
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-xs font-mono font-semibold uppercase tracking-wider bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              Sign In
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 text-[11px] text-[#7E7A72] flex flex-wrap items-center justify-between gap-2">
            <span>Account locks after 5 consecutive failed attempts.</span>
            <span className="font-mono">TLS 1.2+ · RBAC Enforced</span>
          </div>
        </section>

        {/* Right: Workspace Role Quick-Fill & Governance Summary */}
        <aside className="border border-white/12 bg-[#08080A] p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <UserCheck className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#EAE7E1]">
              Demo Role Accounts (Password: Password123!)
            </h2>
          </div>

          <div className="space-y-2.5">
            {users.map((u) => {
              const isSelected = u.email.toLowerCase() === email.trim().toLowerCase();
              const locked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now());
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setEmail(u.email);
                    setPassword(u.password);
                    setErrorMsg(null);
                    setIsLocked(locked);
                  }}
                  className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#EA6A2A] bg-[#EA6A2A]/10'
                      : 'border-white/10 bg-[#060607] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F2F0EC]">{u.name}</span>
                    <span className="text-[10px] font-mono text-[#EA6A2A]">
                      {u.roles.map((r) => ROLE_LABELS[r]).join(' · ')}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#8E8B84] mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate">{u.email}</span>
                    {locked ? (
                      <span className="text-rose-300 shrink-0">Locked</span>
                    ) : !u.active ? (
                      <span className="text-[#7E7A72] shrink-0">Deactivated</span>
                    ) : (
                      <span className="text-emerald-300 shrink-0">Active</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-white/10 pt-4 space-y-2 text-xs text-[#8E8B84]">
            <div className="flex items-center gap-2 text-[#EAE7E1] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#EA6A2A]" aria-hidden="true" />
              <span>Seven-Agent SalesChamp Baseline Architecture</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              FastAPI + LangGraph Checkpoints + PostgreSQL + Chroma RAG + Tool &amp; Policy
              Gateway + Canonical CRM (Salesforce REST &amp; Dynamics 365 Dataverse) + Microsoft
              Graph Email + Google Places API.
            </p>
          </div>
        </aside>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-[11px] font-mono text-[#7E7A72] flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
        <span>SalesChamp Enterprise Workspace</span>
        <span>All external actions require Human-in-the-Loop approval</span>
      </footer>
    </div>
  );
}
