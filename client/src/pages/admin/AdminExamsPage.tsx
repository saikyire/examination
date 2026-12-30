import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Upload, X, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import type { ExaminationInfo } from '../../types';

interface AdminQuestion {
  _id: string;
  questionNumber: number;
  subject: string;
  questionType: string;
  imageUrl: string;
  correctAnswer: string;
  positiveMarks: number;
  negativeMarks: number;
  isDeleted: boolean;
}

export const AdminExamsPage: React.FC = () => {
  const navigate = useNavigate();
  const [exams, setExams] = useState<ExaminationInfo[]>([]);
  const [selectedExam, setSelectedExam] = useState<ExaminationInfo | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [uploadExam, setUploadExam] = useState<ExaminationInfo | null>(null);
  const [uploadJson, setUploadJson] = useState('');
  const [questionPdf, setQuestionPdf] = useState<File | null>(null);
  const [answerKeyPdf, setAnswerKeyPdf] = useState<File | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const load = () => {
    api
      .get('/admin/exams')
      .then((res) => setExams(res.data.exams))
      .catch((err) => {
        if (err?.response?.status === 401) {
          navigate('/admin/login');
        }
      });
  };

  useEffect(() => {
    load();
  }, []);

  const toggleField = async (id: string, patch: Record<string, unknown>) => {
    await api.patch(`/admin/exams/${id}`, patch);
    load();
  };

  const openQuestionPaper = async (exam: ExaminationInfo) => {
    setSelectedExam(exam);
    setLoadingQuestions(true);
    try {
      const res = await api.get(`/admin/exams/${exam._id}/questions`);
      setQuestions(res.data.questions);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleUploadQuestions = async () => {
    if (!uploadExam) return;
    setUploadMsg(null);
    try {
      if (questionPdf || answerKeyPdf) {
        const formData = new FormData();
        if (questionPdf) formData.append('questionPaper', questionPdf);
        if (answerKeyPdf) formData.append('answerKey', answerKeyPdf);
        const res = await api.post(`/admin/exams/${uploadExam._id}/upload-pdfs`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setUploadMsg(
          `Uploaded PDFs. Parsed ${res.data.parsedKeysCount} answer keys from Answer Key PDF.`
        );
        setQuestionPdf(null);
        setAnswerKeyPdf(null);
        load();
        return;
      }

      if (!uploadJson.trim()) return;
      const parsed = JSON.parse(uploadJson);
      const res = await api.post(`/admin/exams/${uploadExam._id}/questions/import`, parsed);
      setUploadMsg(`Imported ${res.data.importedCount} questions (Total: ${res.data.totalQuestions}).`);
      setUploadJson('');
      load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Upload failed';
      setUploadMsg(msg);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-[#14336B]">Examinations</h1>
        <button
          type="button"
          onClick={() => navigate('/admin/exams/create')}
          className="px-4 py-2 rounded bg-[#B5492F] text-white text-xs font-medium"
        >
          + Create Examination (PDF)
        </button>
      </div>
      <div className="bg-white border border-[#D5DAE2] rounded-lg overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F6F7F9] border-b border-[#D5DAE2]">
            <tr>
              <th className="p-3">Title</th>
              <th className="p-3">Duration</th>
              <th className="p-3">Questions</th>
              <th className="p-3">Status</th>
              <th className="p-3">Result Release</th>
              <th className="p-3">Answer Review</th>
              <th className="p-3">Exam Link</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {exams.map((exam) => (
              <tr key={exam._id} className="border-b border-[#D5DAE2]">
                <td className="p-3 font-medium">{exam.title}</td>
                <td className="p-3">{exam.durationMinutes} min</td>
                <td className="p-3">{exam.totalQuestions}</td>
                <td className="p-3">
                  <select
                    value={exam.status}
                    onChange={(e) => toggleField(exam._id, { status: e.target.value })}
                    className="px-2 py-1 border border-[#D5DAE2] rounded text-xs"
                  >
                    {['Draft', 'Scheduled', 'Active', 'Closed', 'Archived'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={exam.resultRelease}
                    onChange={(e) => toggleField(exam._id, { resultRelease: e.target.checked })}
                  />
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={exam.answerReviewRelease}
                    onChange={(e) =>
                      toggleField(exam._id, { answerReviewRelease: e.target.checked })
                    }
                  />
                </td>
                <td className="p-3">
                  {exam.publicExamId ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `${window.location.origin}/exam/${exam.publicExamId}`
                          );
                        }}
                        className="px-2 py-1 rounded border border-[#D5DAE2] text-xs flex items-center gap-1 hover:bg-[#F6F7F9]"
                        title="Copy Examination Link"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                      <a
                        href={`/exam/${exam.publicExamId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded border border-[#D5DAE2] hover:bg-[#F6F7F9]"
                        title="Open Link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          if (window.confirm('Regenerate link? Old link will stop working.')) {
                            await api.post(`/admin/exams/${exam._id}/link/regenerate`);
                            load();
                          }
                        }}
                        className="p-1 rounded border border-[#D5DAE2] hover:bg-[#F6F7F9]"
                        title="Regenerate Link"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.post(`/admin/exams/${exam._id}/publish`);
                        load();
                      }}
                      className="px-2.5 py-1 rounded bg-[#14336B] text-white text-xs"
                    >
                      Publish & Get Link
                    </button>
                  )}
                </td>
                <td className="p-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openQuestionPaper(exam)}
                    className="px-2.5 py-1 rounded bg-[#14336B] text-white text-xs font-medium flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Paper & Key</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadExam(exam);
                      setUploadMsg(null);
                    }}
                    className="px-2.5 py-1 rounded bg-[#1D7A46] text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Questions</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedExam && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-5xl w-full max-h-[88vh] flex flex-col shadow-xl border border-[#D5DAE2]">
            <div className="px-5 py-3 border-b border-[#D5DAE2] flex items-center justify-between bg-[#F6F7F9]">
              <div>
                <h2 className="font-semibold text-[#14336B]">
                  {selectedExam.title} — Question Paper & Answer Key
                </h2>
                <p className="text-xs text-slate-500">
                  {questions.length} questions loaded
                </p>
              </div>
              <button type="button" onClick={() => setSelectedExam(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingQuestions ? (
                <div className="text-center text-slate-500 py-8">Loading questions...</div>
              ) : (
                questions.map((q) => (
                  <div
                    key={q._id}
                    className="border border-[#D5DAE2] rounded-lg p-4 bg-white space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#14336B] text-sm">
                          Q{q.questionNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100">{q.subject}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100">{q.questionType}</span>
                        {q.isDeleted && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            Deleted (+{q.positiveMarks})
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-[#1D7A46] bg-emerald-50 px-2.5 py-1 rounded border border-[#1D7A46]/30">
                        Answer Key: {q.correctAnswer}
                      </div>
                    </div>
                    <img
                      src={q.imageUrl}
                      alt={`Question ${q.questionNumber}`}
                      className="max-w-full h-auto border border-[#D5DAE2] rounded p-2"
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {uploadExam && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6 shadow-xl border border-[#D5DAE2] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5DAE2] pb-3">
              <h2 className="font-semibold text-[#14336B]">
                Upload Questions & Answer Key — {uploadExam.title}
              </h2>
              <button type="button" onClick={() => setUploadExam(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {uploadMsg && (
              <div className="p-2.5 rounded bg-slate-100 text-xs text-[#17202E]">{uploadMsg}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Question Paper (PDF)</label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setQuestionPdf(e.target.files?.[0] ?? null)}
                  className="w-full text-xs border border-[#D5DAE2] rounded p-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Answer Key (PDF)</label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setAnswerKeyPdf(e.target.files?.[0] ?? null)}
                  className="w-full text-xs border border-[#D5DAE2] rounded p-1.5"
                />
              </div>
            </div>

            <div className="text-xs text-slate-500">Or paste structured JSON:</div>
            <textarea
              rows={6}
              value={uploadJson}
              onChange={(e) => setUploadJson(e.target.value)}
              placeholder='{"questions":[{"questionNumber":1,"subject":"Mathematics","questionType":"MCQ","imageBase64":"...","correctAnswer":"A"}]}'
              className="w-full p-3 text-xs font-mono border border-[#D5DAE2] rounded"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadExam(null)}
                className="px-4 py-2 rounded border border-[#D5DAE2] text-sm"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleUploadQuestions}
                className="px-4 py-2 rounded bg-[#1D7A46] text-white text-sm font-medium"
              >
                Upload & Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
