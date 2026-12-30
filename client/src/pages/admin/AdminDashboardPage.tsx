import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface Summary {
  registeredStudents: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  autoSubmitted: number;
  averageScore: number;
  highestScore: number;
}

export const AdminDashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<Summary | null>(null);

  const load = () => {
    api.get('/admin/dashboard').then((res) => setSummary(res.data.summary));
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, []);

  const cards = [
    { label: 'Registered Students', value: summary?.registeredStudents ?? '-' },
    { label: 'Not Started', value: summary?.notStarted ?? '-' },
    { label: 'In Progress', value: summary?.inProgress ?? '-' },
    { label: 'Completed', value: summary?.completed ?? '-' },
    { label: 'Auto-Submitted', value: summary?.autoSubmitted ?? '-' },
    { label: 'Average Score', value: summary ? `${summary.averageScore} / 300` : '-' },
    { label: 'Highest Score', value: summary ? `${summary.highestScore} / 300` : '-' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#14336B]">Examination Dashboard</h1>
        <p className="text-xs text-slate-500">Live overview refreshed every 15 seconds</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-white border border-[#D5DAE2] rounded-lg p-4 shadow-sm"
          >
            <div className="text-xs text-slate-500 mb-1">{c.label}</div>
            <div className="text-2xl font-bold text-[#17202E]">{c.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
