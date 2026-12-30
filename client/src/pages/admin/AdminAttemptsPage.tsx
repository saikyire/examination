import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { formatCountdown, formatKolkataDateTime } from '../../utils/time';

interface LiveAttempt {
  _id: string;
  studentName: string;
  rollNumber: string;
  startedAt: string;
  remainingSeconds: number;
  answeredCount: number;
  lastSavedAt: string;
  lastHeartbeat: string;
  connectionStatus: string;
  status: string;
}

export const AdminAttemptsPage: React.FC = () => {
  const [attempts, setAttempts] = useState<LiveAttempt[]>([]);

  const load = () => {
    api.get('/admin/attempts').then((res) => setAttempts(res.data.attempts));
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-[#14336B]">Live Examination Monitoring</h1>
        <p className="text-xs text-slate-500">Auto-refreshes every 10 seconds</p>
      </div>

      <div className="bg-white border border-[#D5DAE2] rounded-lg overflow-x-auto shadow-sm">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F6F7F9] border-b border-[#D5DAE2]">
            <tr>
              <th className="p-2.5">Roll Number</th>
              <th className="p-2.5">Student Name</th>
              <th className="p-2.5">Started (IST)</th>
              <th className="p-2.5">Time Remaining</th>
              <th className="p-2.5">Answered</th>
              <th className="p-2.5">Last Save</th>
              <th className="p-2.5">Connection</th>
              <th className="p-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a._id} className="border-b border-[#D5DAE2]">
                <td className="p-2.5 font-medium">{a.rollNumber}</td>
                <td className="p-2.5">{a.studentName}</td>
                <td className="p-2.5">{formatKolkataDateTime(a.startedAt)}</td>
                <td className="p-2.5 font-mono">{formatCountdown(a.remainingSeconds)}</td>
                <td className="p-2.5">{a.answeredCount} / 75</td>
                <td className="p-2.5">{formatKolkataDateTime(a.lastSavedAt)}</td>
                <td className="p-2.5">{a.connectionStatus}</td>
                <td className="p-2.5">{a.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
