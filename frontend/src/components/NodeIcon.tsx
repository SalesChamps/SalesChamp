import {
  BarChart3,
  Calendar,
  Clock,
  Code2,
  FileText,
  FolderOpen,
  Info,
  LayoutGrid,
  Mail,
  MessageSquare,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type { NodeIconType } from '../types/os';

interface NodeIconProps {
  icon: NodeIconType;
  className?: string;
}

export function NodeIcon({ icon, className = 'w-4 h-4' }: NodeIconProps) {
  switch (icon) {
    case 'bolt':
      return <Zap className={className} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    case 'doc':
      return <FileText className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'play':
      return <Play className={className} aria-hidden="true" />;
    case 'spark':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'target':
      return <Target className={className} aria-hidden="true" />;
    case 'folder':
      return <FolderOpen className={className} aria-hidden="true" />;
    case 'grid':
      return <LayoutGrid className={className} aria-hidden="true" />;
    case 'sliders':
      return <SlidersHorizontal className={className} aria-hidden="true" />;
    case 'info':
      return <Info className={className} aria-hidden="true" />;
    case 'message':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'chart':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    default:
      return <Zap className={className} aria-hidden="true" />;
  }
}
