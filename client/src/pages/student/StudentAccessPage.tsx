import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export const StudentAccessPage: React.FC = () => {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post('/auth/student/access', {
        fullName: fullName.trim(),
        rollNumber: rollNumber.trim(),
        phoneNumber: phoneNumber.trim(),
        accessCode: accessCode.trim(),
      });
      const examId = res.data.examinationId;
      navigate(`/student/instructions/${examId}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Unable to verify student access. Please check your details.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      <header className="bg-[#14336B] text-white px-6 py-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/vvit-logo.png"
              alt="VVIT University"
              className="h-10 w-auto bg-white rounded p-1"
            />
            <div>
              <h1 className="text-lg font-semibold tracking-tight">VVIT University</h1>
              <p className="text-xs text-slate-200">JEE Mock Examination Portal</p>
            </div>
          </div>
          <Link
            to="/admin/login"
            className="text-xs font-medium text-slate-200 hover:text-white underline underline-offset-4"
          >
            Admin Portal
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#D5DAE2] rounded-lg shadow-sm p-8">
          <div className="flex items-center gap-2 text-[#14336B] mb-2">
            <ShieldCheck className="w-5 h-5" />
            <h2 className="text-xl font-semibold">Student Examination Access</h2>
          </div>
          <p className="text-sm text-slate-600 mb-6">
            Enter your registered details and examination access code to begin.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded bg-red-50 border border-[#B3261E]/30 text-[#B3261E] text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#17202E] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="As per university records"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#17202E] mb-1">Roll Number</label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 24BQ1A0501"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded uppercase focus:outline-none focus:ring-2 focus:ring-[#14336B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#17202E] mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#17202E] mb-1">
                Examination Access Code / PIN
              </label>
              <input
                type="password"
                required
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Enter access code"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#14336B] hover:bg-[#0f2752] text-white font-medium py-2.5 px-4 rounded flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{loading ? 'Verifying...' : 'Proceed to Instructions'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
