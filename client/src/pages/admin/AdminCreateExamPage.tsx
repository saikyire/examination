import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, CheckCircle2, AlertTriangle, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../services/api';

interface ExtractedQuestion {
  questionNumber: number;
  subject: 'Mathematics' | 'Physics' | 'Chemistry';
  questionType: 'MCQ' | 'NUMERICAL';
  previewText: string;
  correctAnswer: string;
  isDeleted: boolean;
  status: 'VERIFIED' | 'NEEDS_REVIEW';
}

export const AdminCreateExamPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 3>(1);
  const [title, setTitle] = useState('VVIT JEE Main Mock Test');
  const [durationMinutes, setDurationMinutes] = useState(180);
  const [totalQuestions, setTotalQuestions] = useState(75);
  const [maximumMarks, setMaximumMarks] = useState(75);
  const [questionPdf, setQuestionPdf] = useState<File | null>(null);
  const [answerKeyPdf, setAnswerKeyPdf] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<ExtractedQuestion[]>([]);
  const [selectedQNum, setSelectedQNum] = useState(1);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const handleExtract = async () => {
    setExtracting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('durationMinutes', String(durationMinutes));
      formData.append('totalQuestions', String(totalQuestions));
      formData.append('maximumMarks', String(maximumMarks));
      if (questionPdf) formData.append('questionPaper', questionPdf);
      if (answerKeyPdf) formData.append('answerKey', answerKeyPdf);

      const res = await api.post('/admin/exams/extract-pdfs', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setQuestions(res.data.questions);
      setSelectedQNum(1);
      setStep(3);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Failed to extract PDFs. Please check your login session and try again.';
      setError(msg);
    } finally {
      setExtracting(false);
    }
  };

  const stats = useMemo(() => {
    const matched = questions.filter((q) => q.correctAnswer && !q.isDeleted).length;
    const mcq = questions.filter((q) => q.questionType === 'MCQ').length;
    const numerical = questions.filter((q) => q.questionType === 'NUMERICAL').length;
    const deleted = questions.filter((q) => q.isDeleted).length;
    const needsReview = questions.filter((q) => q.status === 'NEEDS_REVIEW').length;
    return { matched, mcq, numerical, deleted, needsReview };
  }, [questions]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return questions;
    return questions.filter(
      (q) =>
        `q${q.questionNumber}`.includes(s) ||
        q.subject.toLowerCase().includes(s) ||
        q.previewText.toLowerCase().includes(s)
    );
  }, [questions, search]);

  const activeQ = questions.find((q) => q.questionNumber === selectedQNum) || questions[0];

  const updateQuestion = (qNum: number, patch: Partial<ExtractedQuestion>) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.questionNumber !== qNum) return q;
        const updated = { ...q, ...patch };
        updated.status = updated.correctAnswer || updated.isDeleted ? 'VERIFIED' : 'NEEDS_REVIEW';
        return updated;
      })
    );
  };

  const handleSaveExam = async (publish: boolean) => {
    setSaving(true);
    try {
      const examRes = await api.post('/admin/exams', {
        title,
        durationMinutes,
        totalQuestions,
        maximumMarks,
      });
      const examId = examRes.data.exam._id;

      await api.post(`/admin/exams/${examId}/questions/import`, {
        questions: questions.map((q) => ({
          questionNumber: q.questionNumber,
          subject: q.subject,
          questionType: q.questionType,
          correctAnswer: q.isDeleted ? 'del' : q.correctAnswer || 'A',
          isDeleted: q.isDeleted,
        })),
      });

      if (publish) {
        await api.post(`/admin/exams/${examId}/publish`);
      }
      navigate('/admin/exams');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#14336B]">
            {step === 1 ? 'Create Examination' : 'Review Extracted Examination'}
          </h1>
          <p className="text-xs text-slate-500">
            Import a question paper PDF and answer key PDF, review, and publish.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded ${step === 1 ? 'bg-[#14336B] text-white' : 'bg-emerald-100 text-[#1D7A46]'}`}>
            1. Upload PDFs
          </span>
          <span className={`px-2.5 py-1 rounded ${step === 3 ? 'bg-[#14336B] text-white' : 'bg-slate-200'}`}>
            2. Review & Publish
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded bg-red-50 border border-[#B3261E]/30 text-[#B3261E] text-sm">
          {error}
        </div>
      )}

      {step === 1 ? (
        <div className="bg-white border border-[#D5DAE2] rounded-lg p-6 space-y-5 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Exam Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D5DAE2] rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Duration (min) *</label>
              <input
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#D5DAE2] rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Questions / Marks *</label>
              <input
                type="number"
                value={totalQuestions}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTotalQuestions(v);
                  setMaximumMarks(v);
                }}
                className="w-full px-3 py-2 text-sm border border-[#D5DAE2] rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="border-2 border-dashed border-[#D5DAE2] rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer hover:bg-[#F6F7F9]">
              <Upload className="w-6 h-6 text-[#14336B] mb-2" />
              <span className="text-sm font-medium">Question Paper PDF</span>
              <span className="text-xs text-slate-500 mt-1">
                {questionPdf ? questionPdf.name : 'Click to select PDF'}
              </span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setQuestionPdf(e.target.files?.[0] ?? null)}
              />
            </label>

            <label className="border-2 border-dashed border-[#D5DAE2] rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer hover:bg-[#F6F7F9]">
              <Upload className="w-6 h-6 text-[#1D7A46] mb-2" />
              <span className="text-sm font-medium">Answer Key PDF</span>
              <span className="text-xs text-slate-500 mt-1">
                {answerKeyPdf ? answerKeyPdf.name : 'Click to select PDF'}
              </span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setAnswerKeyPdf(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={extracting}
              onClick={handleExtract}
              className="px-5 py-2.5 rounded bg-[#B5492F] text-white text-sm font-medium disabled:opacity-60"
            >
              {extracting ? 'Extracting & Validating...' : 'Extract & Validate'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white border border-[#D5DAE2] rounded p-3">
              <div className="text-xs text-slate-500">Questions</div>
              <div className="text-xl font-bold">{questions.length}</div>
            </div>
            <div className="bg-white border border-[#D5DAE2] rounded p-3">
              <div className="text-xs text-slate-500">Matched Keys</div>
              <div className="text-xl font-bold text-[#1D7A46]">{stats.matched}</div>
            </div>
            <div className="bg-white border border-[#D5DAE2] rounded p-3">
              <div className="text-xs text-slate-500">MCQ</div>
              <div className="text-xl font-bold">{stats.mcq}</div>
            </div>
            <div className="bg-white border border-[#D5DAE2] rounded p-3">
              <div className="text-xs text-slate-500">Numerical</div>
              <div className="text-xl font-bold">{stats.numerical}</div>
            </div>
            <div className="bg-white border border-[#D5DAE2] rounded p-3">
              <div className="text-xs text-slate-500">Deleted</div>
              <div className="text-xl font-bold text-[#B3261E]">{stats.deleted}</div>
            </div>
          </div>

          {stats.needsReview > 0 && (
            <div className="p-3 rounded bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{stats.needsReview} item(s) need review before publishing.</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 bg-white border border-[#D5DAE2] rounded-lg overflow-hidden">
              <div className="p-3 border-b border-[#D5DAE2] flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by question number, subject..."
                  className="w-full text-xs focus:outline-none"
                />
              </div>
              <div className="max-h-[400px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F6F7F9] sticky top-0 border-b border-[#D5DAE2]">
                    <tr>
                      <th className="p-2.5">Q.No</th>
                      <th className="p-2.5">Subject</th>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">Preview</th>
                      <th className="p-2.5">Answer</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((q) => (
                      <tr
                        key={q.questionNumber}
                        onClick={() => setSelectedQNum(q.questionNumber)}
                        className={`border-b border-[#D5DAE2] cursor-pointer ${
                          q.questionNumber === selectedQNum ? 'bg-blue-50' : 'hover:bg-[#F6F7F9]'
                        }`}
                      >
                        <td className="p-2.5 font-medium">Q{q.questionNumber}</td>
                        <td className="p-2.5">{q.subject}</td>
                        <td className="p-2.5">{q.questionType}</td>
                        <td className="p-2.5 truncate max-w-[220px]">{q.previewText}</td>
                        <td className="p-2.5 font-semibold">{q.correctAnswer || '—'}</td>
                        <td className="p-2.5">
                          {q.status === 'VERIFIED' ? (
                            <span className="text-[#1D7A46] flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                            </span>
                          ) : (
                            <span className="text-[#B3261E]">Needs review</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {activeQ && (
              <div className="lg:col-span-4 bg-white border border-[#D5DAE2] rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-[#D5DAE2] pb-2">
                  <span className="font-semibold text-sm text-[#14336B]">
                    Q{activeQ.questionNumber} of {questions.length}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={activeQ.questionNumber <= 1}
                      onClick={() => setSelectedQNum((n) => Math.max(1, n - 1))}
                      className="p-1 border rounded disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={activeQ.questionNumber >= questions.length}
                      onClick={() => setSelectedQNum((n) => Math.min(questions.length, n + 1))}
                      className="p-1 border rounded disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{activeQ.previewText}</p>

                <div>
                  <label className="block text-xs font-medium mb-1">Answer (editable)</label>
                  <input
                    type="text"
                    value={activeQ.correctAnswer}
                    disabled={activeQ.isDeleted}
                    onChange={(e) =>
                      updateQuestion(activeQ.questionNumber, { correctAnswer: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-sm border border-[#D5DAE2] rounded"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeQ.isDeleted}
                    onChange={(e) =>
                      updateQuestion(activeQ.questionNumber, {
                        isDeleted: e.target.checked,
                        correctAnswer: e.target.checked ? 'del' : '',
                      })
                    }
                  />
                  <span>Mark as deleted</span>
                </label>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveExam(false)}
              className="px-4 py-2 rounded border border-[#D5DAE2] bg-white text-sm font-medium"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveExam(true)}
              className="px-5 py-2 rounded bg-[#1D7A46] text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? 'Publishing...' : 'Publish Examination'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
