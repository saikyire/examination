import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, FileText, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { formatKolkataDateTime } from '../../utils/time';

interface PublicExamResponse {
  status: 'VALID' | 'INVALID' | 'SCHEDULED' | 'EXPIRED' | 'DISABLED';
  message?: string;
  title?: string;
  examination?: {
    _id: string;
    publicExamId?: string;
    title: string;
    description?: string;
    durationMinutes: number;
    totalQuestions: number;
    maximumMarks: number;
    startDate?: string;
    endDate?: string;
  };
}

export const PublicExamAccessPage: React.FC = () => {
  const { publicExamId } = useParams<{ publicExamId: string }>();
  const navigate = useNavigate();

  const [info, setInfo] = useState<PublicExamResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get(`/public/exams/${publicExamId}`)
      .then((res) => setInfo(res.data))
      .catch((err) => {
        if (err?.response?.data) {
          setInfo(err.response.data);
        } else {
          setInfo({ status: 'INVALID', message: 'Examination not found' });
        }
      })
      .finally(() => setLoading(false));
  }, [publicExamId]);

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const accessRes = await api.post(`/public/exams/${publicExamId}/access`, {
        fullName: fullName.trim(),
        rollNumber: rollNumber.trim(),
        phoneNumber: phoneNumber.trim(),
      });

      if (accessRes.data.existingAttemptStatus === 'SUBMITTED' || accessRes.data.existingAttemptStatus === 'AUTO_SUBMITTED') {
        navigate(`/student/result/${accessRes.data.existingAttemptId}`);
        return;
      }

      if (accessRes.data.existingAttemptId && accessRes.data.existingAttemptStatus === 'IN_PROGRESS') {
        navigate(`/student/exam/${accessRes.data.existingAttemptId}`);
        return;
      }

      const startRes = await api.post(`/public/exams/${publicExamId}/start`);
      navigate(`/student/exam/${startRes.data.attempt._id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Unable to start examination';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-600">Loading examination...</div>;
  }

  if (!info || info.status !== 'VALID' || !info.examination) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
        <div className="max-w-md w-full bg-white border border-[#D5DAE2] rounded-lg p-8 text-center space-y-3 shadow-sm">
          <img src="/vvit-logo.png" alt="VVIT University" className="h-12 mx-auto" />
          <h1 className="text-lg font-semibold text-[#14336B]">
            {info?.title || 'VVIT University Examination'}
          </h1>
          <p className="text-sm text-[#B3261E] font-medium">
            {info?.message || 'Examination not found'}
          </p>
          {info?.status === 'SCHEDULED' && info.examination?.startDate && (
            <p className="text-xs text-slate-600">
              Starts at: {formatKolkataDateTime(info.examination.startDate)} (IST)
            </p>
          )}
        </div>
      </div>
    );
  }

  const exam = info.examination;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      <header className="bg-[#14336B] text-white px-6 py-4 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <img
            src="/vvit-logo.png"
            alt="VVIT University"
            className="h-10 w-auto bg-white rounded p-1"
          />
          <div>
            <h1 className="text-lg font-semibold">{exam.title}</h1>
            <p className="text-xs text-slate-200">VVIT University – Online Examination</p>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-[#D5DAE2] rounded-lg shadow-sm p-6 space-y-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-2.5 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <Clock className="w-4 h-4 text-[#14336B] mx-auto mb-1" />
              <div className="text-[11px] text-slate-500">Duration</div>
              <div className="text-sm font-semibold">{exam.durationMinutes} min</div>
            </div>
            <div className="p-2.5 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <FileText className="w-4 h-4 text-[#14336B] mx-auto mb-1" />
              <div className="text-[11px] text-slate-500">Questions</div>
              <div className="text-sm font-semibold">{exam.totalQuestions}</div>
            </div>
            <div className="p-2.5 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <CheckCircle2 className="w-4 h-4 text-[#1D7A46] mx-auto mb-1" />
              <div className="text-[11px] text-slate-500">Max Marks</div>
              <div className="text-sm font-semibold">{exam.maximumMarks}</div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded bg-red-50 border border-[#B3261E]/30 text-[#B3261E] text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleProceed} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Roll Number</label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 24BQ1A0501"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded uppercase"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3 py-2 border border-[#D5DAE2] rounded"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#1D7A46] hover:bg-[#166036] text-white font-medium py-2.5 rounded flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{submitting ? 'Starting...' : 'Start / Resume Examination'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
