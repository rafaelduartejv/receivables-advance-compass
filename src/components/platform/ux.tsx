import { Loader2, CheckCircle2, Search } from 'lucide-react';
import type { ReactNode } from 'react';

export function LoadingSpinner() {
  return <Loader2 className="animate-spin" size={20} />;
}

export function EmptyState({ icon, title, subtitle, action }: { icon: ReactNode; title: string; subtitle: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Skeleton() {
  return <div className="skeleton" />;
}

export function LoadingButton({ loading, children, onClick, className }: { loading?: boolean; children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button className={`btn btn-primary ${className ?? ''}`} onClick={onClick} disabled={loading}>
      {loading && <LoadingSpinner size={14} className="mr-2" />}
      {children}
    </button>
  );
}
