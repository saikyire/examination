import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/admin/login', { email: email.trim(), password });
      navigate('/admin/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Invalid credentials';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
      <div className="w-full max-w-md bg-white border border-[#D5DAE2] rounded-lg shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <img src="/vvit-logo.png" alt="VVIT University" className="h-10 w-auto" />
          <div>
            <h1 className="text-lg font-semibold text-[#14336B]">Admin Portal</h1>
            <p className="text-xs text-slate-500">VVIT University Examination Management</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-[#B3261E]/30 text-[#B3261E] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@vvit.edu.in"
              className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#14336B] hover:bg-[#0f2752] text-white font-medium py-2.5 rounded flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/" className="text-xs text-[#14336B] hover:underline">
            Back to Student Examination Access
          </Link>
        </div>
      </div>
    </div>
  );
};
