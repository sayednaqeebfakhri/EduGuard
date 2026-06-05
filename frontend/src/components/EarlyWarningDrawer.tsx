import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, Mail, X } from 'lucide-react';
import { fetchMyEarlyWarnings, markAllEarlyWarningsRead, markEarlyWarningRead } from '../lib/api';
import { EarlyWarningNotification } from '../types/database';

interface EarlyWarningDrawerProps {
  token: string;
  open: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

const riskStyles: Record<string, string> = {
  high: 'border-red-800/50 bg-red-950/30 text-red-200',
  medium: 'border-amber-800/50 bg-amber-950/25 text-amber-200',
  low: 'border-emerald-800/45 bg-emerald-950/25 text-emerald-200',
};

export function EarlyWarningDrawer({ token, open, onClose, onUnreadChange }: EarlyWarningDrawerProps) {
  const [items, setItems] = useState<EarlyWarningNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyEarlyWarnings(token);
      setItems(data.items);
      onUnreadChange?.(data.unread_count);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load warnings');
    } finally {
      setLoading(false);
    }
  }, [token, onUnreadChange]);

  useEffect(() => {
    if (open && token) {
      load();
    }
  }, [open, token, load]);

  useEffect(() => {
    const handler = () => load();
    window.addEventListener('eduguard:warnings-updated', handler);
    return () => window.removeEventListener('eduguard:warnings-updated', handler);
  }, [load]);

  const handleMarkRead = async (id: number) => {
    await markEarlyWarningRead(token, id);
    await load();
  };

  const handleMarkAllRead = async () => {
    await markAllEarlyWarningsRead(token);
    await load();
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} aria-hidden="true" />
      <aside
        className="fixed top-0 right-0 z-50 h-full w-full max-w-md bg-edu-surface border-l border-slate-700 shadow-2xl flex flex-col"
        role="dialog"
        aria-label="Early Warning notifications"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-teal-400" />
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Early Warnings</h2>
              <p className="text-xs text-slate-500">Dropout risk alerts &amp; updates</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800/80"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.some((i) => !i.read_at) && (
          <div className="px-5 py-2 border-b border-slate-800">
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all as read
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading && <p className="text-sm text-slate-500">Loading notifications…</p>}
          {error && <p className="text-sm text-red-300">{error}</p>}
          {!loading && !error && items.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <Bell className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No early warnings yet.</p>
              <p className="text-xs mt-1">Submit your student profile to receive risk assessments.</p>
            </div>
          )}
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-lg border p-4 ${riskStyles[item.risk_level] ?? 'border-slate-700 bg-edu-elevated'} ${
                item.read_at ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <p className="font-semibold text-sm leading-snug">{item.title}</p>
                </div>
                {!item.read_at && (
                  <span className="shrink-0 text-[10px] uppercase tracking-wide bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded">
                    New
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed opacity-90 mb-2">{item.message}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="capitalize">{item.risk_level} risk</span>
                <span>{new Date(item.created_at).toLocaleString()}</span>
              </div>
              {item.email_sent && (
                <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Mail className="h-3 w-3" />
                  Copy sent to your email
                </p>
              )}
              {!item.read_at && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item.id)}
                  className="mt-3 text-xs font-medium text-teal-400 hover:text-teal-300"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}

export function notifyWarningsUpdated() {
  window.dispatchEvent(new CustomEvent('eduguard:warnings-updated'));
}
