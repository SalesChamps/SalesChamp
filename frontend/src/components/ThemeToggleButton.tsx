import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/os';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  compact?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  theme,
  onToggle,
  compact = false,
  className = '',
}: ThemeToggleButtonProps) {
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      data-testid="theme-toggle-button"
      onClick={onToggle}
      aria-pressed={isLight}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono border border-white/15 text-[#D8D4CC] hover:border-[#EA6A2A] hover:text-[#EA6A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${className}`}
    >
      {isLight ? (
        <Moon className="w-3.5 h-3.5 text-[#EA6A2A]" aria-hidden="true" />
      ) : (
        <Sun className="w-3.5 h-3.5 text-[#EA6A2A]" aria-hidden="true" />
      )}
      {!compact && <span>{isLight ? 'Dark' : 'Light'}</span>}
    </button>
  );
}
