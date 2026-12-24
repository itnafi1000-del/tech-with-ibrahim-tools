import { Wifi, WifiOff } from 'lucide-react';
import type { ExecutionMode } from '../types/tool';

interface ConnectivityBadgeProps {
  mode: ExecutionMode;
  requiresWasmPack?: boolean;
  compact?: boolean;
}

export function ConnectivityBadge({
  mode,
  requiresWasmPack = false,
  compact = false,
}: ConnectivityBadgeProps) {
  if (mode === 'online') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
        title="Requires active internet connection"
      >
        <Wifi className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Online Required</span>
      </span>
    );
  }

  const label =
    mode === 'hybrid' && !compact
      ? requiresWasmPack
        ? 'Offline Ready (Pack)'
        : 'Offline Ready'
      : 'Offline Ready';

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-emerald-300/70 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300"
      title={
        mode === 'hybrid'
          ? 'Core features work offline; optional enhanced pack or online sync available'
          : 'Runs 100% offline inside your browser'
      }
    >
      <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
