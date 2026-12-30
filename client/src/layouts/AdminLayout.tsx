import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Users,
  Activity,
  BarChart3,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { api } from '../services/api';

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/exams', label: 'Examinations', icon: FileSpreadsheet },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/attempts', label: 'Live Attempts', icon: Activity },
  { to: '/admin/results', label: 'Results', icon: BarChart3 },
  { to: '/admin/sync', label: 'Data Sync', icon: RefreshCw },
];

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await api.post('/auth/logout');
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      <aside className="w-60 bg-[#14336B] text-white flex flex-col shrink-0">
        <div className="p-4 border-b border-white/10 flex items-center gap-2.5">
          <img
            src="/vvit-logo.png"
            alt="VVIT"
            className="h-8 w-auto bg-white rounded p-0.5"
          />
          <div>
            <div className="font-semibold text-sm">VVIT Admin</div>
            <div className="text-[11px] text-slate-300">JEE Mock Portal</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded text-sm transition-colors ${
                    isActive
                      ? 'bg-white/15 text-white font-medium'
                      : 'text-slate-200 hover:bg-white/10'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm text-slate-200 hover:bg-white/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
};
