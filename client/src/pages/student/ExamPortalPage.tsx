import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  Wifi,
  WifiOff,
  Cloud,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  RotateCcw,
  Send,
} from 'lucide-react';
import { api } from '../../services/api';
import type { AuthUser, QuestionItem, ResponseItem, SubjectName } from '../../types';
import { formatCountdown } from '../../utils/time';
import {
  enqueuePendingResponse,
  getPendingResponses,
  removePendingResponse,
} from '../../utils/offlineQueue';

type SaveStatus = 'saved' | 'saving' | 'offline' | 'reconnecting';

export const ExamPortalPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [responses, setResponses] = useState<Record<string, ResponseItem>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(180 * 60);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load user, attempt, questions, and saved responses
  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;

    async function init() {
      try {
        const [meRes, attemptRes, qRes] = await Promise.all([
          api.get('/auth/me'),
          api.get(`/attempts/${attemptId}`),
          api.get(`/attempts/${attemptId}/questions`),
        ]);
        if (cancelled) return;

        setUser(meRes.data.user);
        if (attemptRes.data.attempt.status !== 'IN_PROGRESS') {
          navigate(`/student/result/${attemptId}`, { replace: true });
          return;
        }
        setRemainingSeconds(attemptRes.data.remainingSeconds);

        const qList: QuestionItem[] = qRes.data.questions;
        setQuestions(qList);

        const respMap: Record<string, ResponseItem> = {};
        for (const r of qRes.data.responses as ResponseItem[]) {
          respMap[r.questionId] = r;
        }
        setResponses(respMap);

        const savedQNum = attemptRes.data.attempt.currentQuestion || 1;
        const idx = Math.max(0, Math.min(qList.length - 1, savedQNum - 1));
        setCurrentIdx(idx);
      } catch {
        navigate('/', { replace: true });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [attemptId, navigate]);

  const flushOfflineQueue = useCallback(async () => {
    if (!attemptId || !navigator.onLine) return;
    const pending = await getPendingResponses(attemptId);
    if (pending.length === 0) return;

    setSaveStatus('reconnecting');
    for (const item of pending) {
      try {
        await api.put(`/attempts/${attemptId}/responses/${item.questionId}`, {
          selectedAnswer: item.selectedAnswer,
          isVisited: item.isVisited,
          isMarkedForReview: item.isMarkedForReview,
          currentQuestion: item.currentQuestion,
          revision: item.revision,
        });
        await removePendingResponse(item.key);
      } catch {
        setSaveStatus('offline');
        return;
      }
    }
    setSaveStatus('saved');
  }, [attemptId]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      flushOfflineQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
      setSaveStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOfflineQueue]);

  // Countdown tick + periodic server heartbeat sync
  useEffect(() => {
    if (loading) return;
    const tick = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(tick);
          navigate(`/student/result/${attemptId}`, { replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const heartbeat = setInterval(async () => {
      if (!attemptId || !navigator.onLine) return;
      try {
        const res = await api.post(`/attempts/${attemptId}/heartbeat`);
        setRemainingSeconds(res.data.remainingSeconds);
        if (res.data.status !== 'IN_PROGRESS') {
          navigate(`/student/result/${attemptId}`, { replace: true });
        }
      } catch {
        // ignore transient heartbeat failure
      }
    }, 30_000);

    return () => {
      clearInterval(tick);
      clearInterval(heartbeat);
    };
  }, [attemptId, loading, navigate]);

  const currentQuestion = questions[currentIdx];

  const persistResponse = useCallback(
    async (
      qId: string,
      selectedAnswer: string | null,
      isMarkedForReview: boolean,
      qNum: number,
      revision: number
    ) => {
      if (!attemptId) return;
      setSaveStatus('saving');
      const payload = {
        selectedAnswer,
        isVisited: true,
        isMarkedForReview,
        currentQuestion: qNum,
        revision,
      };
      try {
        await api.put(`/attempts/${attemptId}/responses/${qId}`, payload);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('offline');
        await enqueuePendingResponse({
          key: `${attemptId}:${qId}`,
          attemptId,
          questionId: qId,
          ...payload,
          queuedAt: Date.now(),
        });
      }
    },
    [attemptId]
  );

  const updateLocalAndSave = (
    q: QuestionItem,
    nextAnswer: string | null,
    nextReview: boolean,
    debounce = false
  ) => {
    const prev = responses[q._id];
    const nextRev = (prev?.revision ?? 0) + 1;
    setResponses((old) => ({
      ...old,
      [q._id]: {
        questionId: q._id,
        selectedAnswer: nextAnswer,
        isVisited: true,
        isMarkedForReview: nextReview,
        revision: nextRev,
      },
    }));

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (debounce) {
      debounceRef.current = setTimeout(() => {
        persistResponse(q._id, nextAnswer, nextReview, q.questionNumber, nextRev);
      }, 450);
    } else {
      persistResponse(q._id, nextAnswer, nextReview, q.questionNumber, nextRev);
    }
  };

  const goToQuestion = (idx: number) => {
    if (idx < 0 || idx >= questions.length) return;
    const target = questions[idx];
    setCurrentIdx(idx);
    const existing = responses[target._id];
    if (!existing?.isVisited) {
      updateLocalAndSave(target, existing?.selectedAnswer ?? null, existing?.isMarkedForReview ?? false);
    }
  };

  const handleSubjectTab = (subject: SubjectName) => {
    const idx = questions.findIndex((q) => q.subject === subject);
    if (idx !== -1) goToQuestion(idx);
  };

  const handleSubmit = async () => {
    if (!attemptId) return;
    setSubmitting(true);
    try {
      await flushOfflineQueue();
      await api.post(`/attempts/${attemptId}/submit`);
      navigate(`/student/result/${attemptId}`, { replace: true });
    } catch {
      setSubmitting(false);
    }
  };

  const counts = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let answeredAndMarked = 0;
    let notAnswered = 0;
    let notVisited = 0;

    for (const q of questions) {
      const r = responses[q._id];
      if (!r || !r.isVisited) {
        notVisited += 1;
      } else if (r.selectedAnswer && r.isMarkedForReview) {
        answeredAndMarked += 1;
      } else if (r.selectedAnswer) {
        answered += 1;
      } else if (r.isMarkedForReview) {
        marked += 1;
      } else {
        notAnswered += 1;
      }
    }
    return { answered, marked, answeredAndMarked, notAnswered, notVisited };
  }, [questions, responses]);

  if (loading || !currentQuestion) {
    return <div className="p-8 text-center text-slate-600">Loading examination interface...</div>;
  }

  const currentResp = responses[currentQuestion._id];
  const subjects: SubjectName[] = ['Mathematics', 'Physics', 'Chemistry'];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      {/* Header */}
      <header className="bg-[#14336B] text-white px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/vvit-logo.png"
            alt="VVIT University"
            className="h-9 w-auto bg-white rounded p-0.5"
          />
          <div>
            <div className="font-semibold text-sm">VVIT JEE Main Mock Test</div>
            <div className="text-xs text-slate-200">
              {user?.fullName} ({user?.rollNumber})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-xs bg-white/10 px-2.5 py-1 rounded">
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {saveStatus === 'saving' && 'Saving...'}
              {saveStatus === 'saved' && 'All changes saved'}
              {saveStatus === 'offline' && 'Connection lost'}
              {saveStatus === 'reconnecting' && 'Reconnecting...'}
            </span>
          </div>

          <div className="flex items-center gap-1 text-xs">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-300" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-300" />
            )}
          </div>

          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded font-mono font-semibold text-sm ${
              remainingSeconds <= 300 ? 'bg-[#B3261E] text-white' : 'bg-white text-[#14336B]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatCountdown(remainingSeconds)}</span>
          </div>
        </div>
      </header>

      {/* Subject Tabs */}
      <div className="bg-white border-b border-[#D5DAE2] px-4 flex items-center justify-between">
        <div className="flex gap-1">
          {subjects.map((subj) => {
            const active = currentQuestion.subject === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => handleSubjectTab(subj)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  active
                    ? 'border-[#14336B] text-[#14336B]'
                    : 'border-transparent text-slate-600 hover:text-[#17202E]'
                }`}
              >
                {subj}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setShowSubmitModal(true)}
          className="bg-[#B5492F] hover:bg-[#9b3d26] text-white text-xs font-medium px-4 py-1.5 rounded flex items-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Submit Examination</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 max-w-[1440px] w-full mx-auto">
        {/* Question Area */}
        <div className="lg:col-span-9 bg-white border border-[#D5DAE2] rounded-lg flex flex-col">
          <div className="px-4 py-2.5 border-b border-[#D5DAE2] flex items-center justify-between bg-[#F6F7F9]">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-sm text-[#14336B]">
                Question {currentQuestion.questionNumber}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-[#17202E]">
                {currentQuestion.questionType === 'MCQ' ? 'Single Choice MCQ' : 'Numerical Value'}
              </span>
              {currentQuestion.isDeleted && (
                <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                  Deleted (+1 awarded)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.25))}
                className="p-1.5 rounded hover:bg-slate-200"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono w-10 text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(2, z + 0.25))}
                className="p-1.5 rounded hover:bg-slate-200"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 overflow-auto">
            <div className="mb-6 overflow-auto border border-[#D5DAE2] rounded p-3 bg-white">
              <img
                src={currentQuestion.imageUrl}
                alt={`Question ${currentQuestion.questionNumber}`}
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top left' }}
                className="max-w-full h-auto"
              />
            </div>

            {currentQuestion.questionType === 'MCQ' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
                {['A', 'B', 'C', 'D'].map((opt) => {
                  const selected = currentResp?.selectedAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        updateLocalAndSave(
                          currentQuestion,
                          opt,
                          currentResp?.isMarkedForReview ?? false
                        )
                      }
                      className={`py-2.5 px-4 rounded border text-sm font-medium transition-colors ${
                        selected
                          ? 'bg-[#14336B] text-white border-[#14336B]'
                          : 'bg-white text-[#17202E] border-[#D5DAE2] hover:bg-[#F6F7F9]'
                      }`}
                    >
                      Option {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="max-w-xs">
                <label className="block text-sm font-medium mb-1">
                  Enter Numerical Answer
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={currentResp?.selectedAnswer ?? ''}
                  onChange={(e) =>
                    updateLocalAndSave(
                      currentQuestion,
                      e.target.value,
                      currentResp?.isMarkedForReview ?? false,
                      true
                    )
                  }
                  placeholder="e.g. 15"
                  className="w-full px-3 py-2 border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
                />
              </div>
            )}
          </div>

          {/* Bottom Navigation */}
          <div className="px-4 py-3 border-t border-[#D5DAE2] bg-[#F6F7F9] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => goToQuestion(currentIdx - 1)}
                className="px-3 py-1.5 rounded border border-[#D5DAE2] bg-white text-sm flex items-center gap-1 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLocalAndSave(currentQuestion, null, currentResp?.isMarkedForReview ?? false)
                }
                className="px-3 py-1.5 rounded border border-[#D5DAE2] bg-white text-sm flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLocalAndSave(
                    currentQuestion,
                    currentResp?.selectedAnswer ?? null,
                    !(currentResp?.isMarkedForReview ?? false)
                  )
                }
                className={`px-3 py-1.5 rounded border text-sm flex items-center gap-1 ${
                  currentResp?.isMarkedForReview
                    ? 'bg-[#6B3FA0] text-white border-[#6B3FA0]'
                    : 'bg-white border-[#D5DAE2]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {currentResp?.isMarkedForReview ? 'Marked for Review' : 'Mark for Review'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => goToQuestion(Math.min(questions.length - 1, currentIdx + 1))}
              className="px-4 py-1.5 rounded bg-[#14336B] text-white text-sm font-medium flex items-center gap-1"
            >
              <span>Save & Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Question Palette */}
        <aside className="lg:col-span-3 bg-white border border-[#D5DAE2] rounded-lg p-4 flex flex-col">
          <h3 className="font-semibold text-sm text-[#14336B] mb-3">Question Palette</h3>
          <div className="grid grid-cols-2 gap-2 text-xs mb-4">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#1D7A46] inline-block" />
              <span>Answered ({counts.answered})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#B3261E] inline-block" />
              <span>Not Answered ({counts.notAnswered})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#6B3FA0] inline-block" />
              <span>Marked ({counts.marked})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-300 inline-block" />
              <span>Not Visited ({counts.notVisited})</span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 overflow-y-auto max-h-[420px] pr-1">
            {questions.map((q, idx) => {
              const r = responses[q._id];
              let colorClass = 'bg-slate-200 text-[#17202E]';
              if (r?.isVisited) {
                if (r.selectedAnswer && r.isMarkedForReview) {
                  colorClass = 'bg-[#1D7A46] text-white ring-2 ring-[#6B3FA0]';
                } else if (r.selectedAnswer) {
                  colorClass = 'bg-[#1D7A46] text-white';
                } else if (r.isMarkedForReview) {
                  colorClass = 'bg-[#6B3FA0] text-white';
                } else {
                  colorClass = 'bg-[#B3261E] text-white';
                }
              }
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q._id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-8 rounded text-xs font-medium ${colorClass} ${
                    isCurrent ? 'ring-2 ring-[#14336B] ring-offset-1' : ''
                  }`}
                >
                  {q.questionNumber}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-lg border border-[#D5DAE2]">
            <h3 className="text-lg font-semibold text-[#14336B] mb-2">Confirm Submission</h3>
            <p className="text-sm text-slate-600 mb-4">
              Once submitted, you cannot change your responses.
            </p>
            <div className="bg-[#F6F7F9] rounded p-3 text-sm space-y-1.5 mb-5 border border-[#D5DAE2]">
              <div className="flex justify-between">
                <span>Total Questions:</span>
                <strong>{questions.length}</strong>
              </div>
              <div className="flex justify-between">
                <span>Answered:</span>
                <strong className="text-[#1D7A46]">
                  {counts.answered + counts.answeredAndMarked}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Unanswered:</span>
                <strong className="text-[#B3261E]">
                  {counts.notAnswered + counts.notVisited + counts.marked}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Marked for Review:</span>
                <strong className="text-[#6B3FA0]">
                  {counts.marked + counts.answeredAndMarked}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Remaining Time:</span>
                <strong className="font-mono">{formatCountdown(remainingSeconds)}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 rounded border border-[#D5DAE2] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-4 py-2 rounded bg-[#B5492F] text-white text-sm font-medium disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
