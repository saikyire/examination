import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Award, Printer, CheckCircle, XCircle, MinusCircle } from 'lucide-react';
import { api } from '../../services/api';
import { formatKolkataDateTime } from '../../utils/time';

interface QuestionEval {
  questionNumber: number;
  subject: string;
  questionType: string;
  selectedAnswer: string | null;
  correctAnswer?: string;
  marksAwarded: number;
  status: 'CORRECT' | 'WRONG' | 'UNANSWERED' | 'DELETED';
}

interface ResultData {
  examination: {
    title: string;
    maximumMarks: number;
    totalQuestions: number;
    answerReviewRelease: boolean;
  };
  result: {
    mathematicsScore: number;
    physicsScore: number;
    chemistryScore: number;
    totalScore: number;
    maximumMarks: number;
    correctCount: number;
    wrongCount: number;
    unansweredCount: number;
    deletedCount: number;
    accuracy: number;
    scorePercentage: number;
    timeTakenSeconds: number;
    submittedAt: string;
    questionEvaluations: QuestionEval[];
  };
}

export const StudentResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<ResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/attempts/${attemptId}/result`)
      .then((res) => setData(res.data))
      .catch((err) => {
        setError(err?.response?.data?.error?.message || 'Unable to load result');
      })
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return <div className="p-8 text-center text-slate-600">Loading examination result...</div>;
  }

  if (!data) {
    return (
      <div className="p-8 max-w-lg mx-auto text-center">
        <p className="text-[#B3261E] font-medium mb-4">{error || 'Result not available'}</p>
        <Link to="/" className="text-[#14336B] underline text-sm">
          Return to Home
        </Link>
      </div>
    );
  }

  const { examination, result } = data;

  return (
    <div className="min-h-screen bg-[#F6F7F9] py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-[#D5DAE2] rounded-lg p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D5DAE2] pb-4 mb-4">
            <div className="flex items-center gap-3">
              <Award className="w-8 h-8 text-[#14336B]" />
              <div>
                <h1 className="text-xl font-semibold text-[#14336B]">{examination.title}</h1>
                <p className="text-xs text-slate-500">
                  Submitted on {formatKolkataDateTime(result.submittedAt)} (IST)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded border border-[#D5DAE2] text-sm flex items-center gap-1.5 hover:bg-[#F6F7F9]"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Download</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <div className="text-xs text-slate-500">Total Score</div>
              <div className="text-2xl font-bold text-[#14336B]">
                {result.totalScore} / {result.maximumMarks}
              </div>
            </div>
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <div className="text-xs text-slate-500">Accuracy</div>
              <div className="text-2xl font-bold text-[#1D7A46]">{result.accuracy}%</div>
            </div>
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <div className="text-xs text-slate-500">Time Taken</div>
              <div className="text-2xl font-bold text-[#17202E]">
                {Math.round(result.timeTakenSeconds / 60)} min
              </div>
            </div>
            <div className="p-3 bg-[#F6F7F9] rounded border border-[#D5DAE2]">
              <div className="text-xs text-slate-500">Deleted Questions</div>
              <div className="text-2xl font-bold text-amber-700">{result.deletedCount}</div>
            </div>
          </div>

          <h2 className="font-semibold text-sm text-[#14336B] mb-2">Subject-wise Performance</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-[#D5DAE2]">
              <thead className="bg-[#F6F7F9] text-left">
                <tr>
                  <th className="p-2.5 border-b border-[#D5DAE2]">Subject</th>
                  <th className="p-2.5 border-b border-[#D5DAE2]">Marks</th>
                  <th className="p-2.5 border-b border-[#D5DAE2]">Max Marks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-2.5 border-b border-[#D5DAE2]">Mathematics</td>
                  <td className="p-2.5 border-b border-[#D5DAE2] font-medium">
                    {result.mathematicsScore}
                  </td>
                  <td className="p-2.5 border-b border-[#D5DAE2]">25</td>
                </tr>
                <tr>
                  <td className="p-2.5 border-b border-[#D5DAE2]">Physics</td>
                  <td className="p-2.5 border-b border-[#D5DAE2] font-medium">
                    {result.physicsScore}
                  </td>
                  <td className="p-2.5 border-b border-[#D5DAE2]">25</td>
                </tr>
                <tr>
                  <td className="p-2.5">Chemistry</td>
                  <td className="p-2.5 font-medium">{result.chemistryScore}</td>
                  <td className="p-2.5">25</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-4 mt-4 text-sm">
            <span className="flex items-center gap-1 text-[#1D7A46]">
              <CheckCircle className="w-4 h-4" /> Correct: {result.correctCount}
            </span>
            <span className="flex items-center gap-1 text-[#B3261E]">
              <XCircle className="w-4 h-4" /> Wrong: {result.wrongCount}
            </span>
            <span className="flex items-center gap-1 text-slate-600">
              <MinusCircle className="w-4 h-4" /> Unanswered: {result.unansweredCount}
            </span>
          </div>
        </div>

        {examination.answerReviewRelease && (
          <div className="bg-white border border-[#D5DAE2] rounded-lg p-6 shadow-sm">
            <h2 className="font-semibold text-base text-[#14336B] mb-3">
              Question-wise Answer Review
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-[#D5DAE2]">
                <thead className="bg-[#F6F7F9] text-left">
                  <tr>
                    <th className="p-2 border-b border-[#D5DAE2]">Q.No</th>
                    <th className="p-2 border-b border-[#D5DAE2]">Subject</th>
                    <th className="p-2 border-b border-[#D5DAE2]">Your Answer</th>
                    <th className="p-2 border-b border-[#D5DAE2]">Correct Answer</th>
                    <th className="p-2 border-b border-[#D5DAE2]">Status</th>
                    <th className="p-2 border-b border-[#D5DAE2]">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {result.questionEvaluations.map((qe) => (
                    <tr key={qe.questionNumber} className="border-b border-[#D5DAE2]">
                      <td className="p-2 font-medium">{qe.questionNumber}</td>
                      <td className="p-2">{qe.subject}</td>
                      <td className="p-2">{qe.selectedAnswer ?? '-'}</td>
                      <td className="p-2 font-medium">{qe.correctAnswer}</td>
                      <td className="p-2">{qe.status}</td>
                      <td className="p-2 font-semibold">{qe.marksAwarded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
