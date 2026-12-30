import React, { useEffect, useState } from 'react';
import { RefreshCw, Cloud, Database, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { formatKolkataDateTime } from '../../utils/time';

interface SyncStatus {
  appMode: string;
  cloudSyncEnabled: boolean;
  localDbConnected: boolean;
  pending: number;
  synced: number;
  failed: number;
  conflict: number;
  lastSyncAt: string | null;
}

export const AdminSyncPage: React.FC = () => {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = () => {
    api.get('/admin/sync/status').then((res) => setStatus(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.post('/admin/sync/run');
      load();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#14336B]">Data Synchronization</h1>
          <p className="text-xs text-slate-500">
            Mode: <strong>{status?.appMode?.toUpperCase() || 'LAN'}</strong>
            {status?.lastSyncAt && ` • Last sync: ${formatKolkataDateTime(status.lastSyncAt)}`}
          </p>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={handleSync}
          className="px-4 py-2 rounded bg-[#14336B] text-white text-xs font-medium flex items-center gap-1.5 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D5DAE2] rounded-lg p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Database className="w-4 h-4 text-[#1D7A46]" />
            <span>Local Database</span>
          </div>
          <div className="text-lg font-semibold text-[#1D7A46]">
            {status?.localDbConnected ? 'Connected' : 'Disconnected'}
          </div>
        </div>

        <div className="bg-white border border-[#D5DAE2] rounded-lg p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Cloud className="w-4 h-4 text-[#14336B]" />
            <span>Pending Records</span>
          </div>
          <div className="text-2xl font-bold">{status?.pending ?? 0}</div>
        </div>

        <div className="bg-white border border-[#D5DAE2] rounded-lg p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <CheckCircle2 className="w-4 h-4 text-[#1D7A46]" />
            <span>Synchronized</span>
          </div>
          <div className="text-2xl font-bold text-[#1D7A46]">{status?.synced ?? 0}</div>
        </div>

        <div className="bg-white border border-[#D5DAE2] rounded-lg p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <AlertTriangle className="w-4 h-4 text-[#B3261E]" />
            <span>Failed / Conflicts</span>
          </div>
          <div className="text-2xl font-bold text-[#B3261E]">
            {(status?.failed ?? 0) + (status?.conflict ?? 0)}
          </div>
        </div>
      </div>
    </div>
  );
};
