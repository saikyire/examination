import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, FileText, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import type { ExaminationInfo } from '../../types';

export const InstructionsPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const [exam, setExam] = useState<ExaminationInfo | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get(`/exams/${examId}/instructions`)
      .then((res) => setExam(res.data.examination))
      .catch((err) => {
        setError(err?.response?.data?.error?.message || 'Failed to load instructions');
      })
      .finally(() => setLoading(false));
  }, [examId]);

  const handleStart = async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await api.post(`/exams/${examId}/start`);
      navigate(`/student/exam/${res.data.attempt._id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Unable to start examination';
      setError(msg);
      setStarting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-600">Loading examination instructions...</div>;
  }

  if (!exam) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center">
        <p className="text-[#B3261E] font-medium">{error || 'Examination not found'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] py-8 px-4">
      <div className="max-w-3xl mx-auto bg-white border border-[#D5DAE2] rounded-lg shadow-sm overflow-hidden">
        <div className="bg-[#14336B] text-white px-6 py-4 flex items-center gap-3">
          <img
            src="/vvit-logo.png"
            alt="VVIT University"
            className="h-9 w-auto bg-white rounded p-1"
          />
          <div>
            <h1 className="text-lg font-semibold">{exam.title}</h1>
            <p className="text-xs text-slate-200">General Instructions & Marking Scheme</p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <Clock className="w-5 h-5 text-[#14336B] mx-auto mb-1" />
              <div className="text-xs text-slate-500">Duration</div>
              <div className="font-semibold">{exam.durationMinutes} Minutes</div>
            </div>
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <FileText className="w-5 h-5 text-[#14336B] mx-auto mb-1" />
              <div className="text-xs text-slate-500">Total Questions</div>
              <div className="font-semibold">{exam.totalQuestions}</div>
            </div>
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <CheckCircle2 className="w-5 h-5 text-[#1D7A46] mx-auto mb-1" />
              <div className="text-xs text-slate-500">Maximum Marks</div>
              <div className="font-semibold">{exam.maximumMarks}</div>
            </div>
          </div>

          <div className="space-y-3 text-sm text-[#17202E] leading-relaxed">
            <h2 className="font-semibold text-base text-[#14336B]">Examination Rules</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                The examination consists of <strong>Mathematics (Q1–25)</strong>,{' '}
                <strong>Physics (Q26–50)</strong>, and <strong>Chemistry (Q51–75)</strong>.
              </li>
              <li>Each subject has 20 Multiple Choice Questions (MCQs) and 5 Numerical questions.</li>
              <li>
                <strong>Marking Scheme:</strong> +1 mark for each correct answer, and 0 marks for
                wrong or unanswered questions (no negative marking).
              </li>
              <li>
                The countdown timer is controlled by the server. Refreshing the browser will resume
                your attempt without resetting the timer.
              </li>
              <li>
                Your responses are automatically saved to the cloud. When the timer reaches zero,
                your examination will be submitted automatically.
              </li>
            </ul>
          </div>

          {error && (
            <div className="p-3 rounded bg-red-50 border border-[#B3261E]/30 text-[#B3261E] text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-sm cursor-pointer select-none pt-2 border-t border-[#D5DAE2]">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#14336B]"
            />
            <span>
              I have read and understood all instructions and agree to abide by the VVIT University
              examination rules.
            </span>
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!agreed || starting}
              onClick={handleStart}
              className="bg-[#1D7A46] hover:bg-[#166036] text-white font-medium px-6 py-2.5 rounded disabled:opacity-50 transition-colors"
            >
              {starting ? 'Starting Examination...' : 'Start / Resume Examination'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
