import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Flag, X, XCircle } from 'lucide-react';
import type { Activity, MoodleUser, Submission } from '../types/moodle';
import { gradeQuizAttempt, slugifyId } from '../utils/moodleLogic';

interface QuizPlayerModalProps {
  activity: Activity;
  currentUser: MoodleUser;
  existingSubmission?: Submission;
  onSubmitQuiz: (submission: Submission) => void;
  onClose: () => void;
}

export function QuizPlayerModal({
  activity,
  currentUser,
  existingSubmission,
  onSubmitQuiz,
  onClose,
}: QuizPlayerModalProps) {
  const questions = activity.questions;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() =>
    existingSubmission && existingSubmission.quizAnswers.length === questions.length
      ? [...existingSubmission.quizAnswers]
      : new Array(questions.length).fill(-1)
  );
  const [flagged, setFlagged] = useState<boolean[]>(() =>
    new Array(questions.length).fill(false)
  );
  const [reviewing, setReviewing] = useState<boolean>(Boolean(existingSubmission));
  const [secondsLeft, setSecondsLeft] = useState<number>(
    (activity.timeLimitMinutes || 10) * 60
  );

  useEffect(() => {
    if (reviewing || !activity.timeLimitMinutes) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [reviewing, activity.timeLimitMinutes]);

  const handleFinish = () => {
    const result = gradeQuizAttempt(questions, answers, activity.maxScore);
    const now = new Date().toISOString();
    const submission: Submission = {
      id: existingSubmission?.id || slugifyId('sub', `${activity.id}-${currentUser.username}`),
      activityId: activity.id,
      courseId: activity.courseId,
      studentUsername: currentUser.username,
      studentFullName: currentUser.fullName,
      quizAnswers: answers,
      score: result.score,
      maxScore: result.maxScore,
      status: 'graded',
      feedback: `Autoevaluación completada: ${result.correctCount}/${result.totalQuestions} aciertos (${result.percentage}%).`,
      createdAt: existingSubmission?.createdAt || now,
      updatedAt: now,
    };
    onSubmitQuiz(submission);
    setReviewing(true);
  };

  const handleRetry = () => {
    setAnswers(new Array(questions.length).fill(-1));
    setFlagged(new Array(questions.length).fill(false));
    setCurrentIdx(0);
    setSecondsLeft((activity.timeLimitMinutes || 10) * 60);
    setReviewing(false);
  };

  const gradeResult = gradeQuizAttempt(questions, answers, activity.maxScore);
  const currentQuestion = questions[currentIdx];

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-4xl w-full overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#DEE2E6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="quiz-modal-title" className="font-display text-lg font-bold text-[#1D2125] truncate">
              {activity.title}
            </h2>
            <p className="text-xs text-[#495057]">
              Cuestionario Moodle · {questions.length} preguntas · Puntuación máxima:{' '}
              <span className="tabular-nums font-semibold">{activity.maxScore}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!reviewing && activity.timeLimitMinutes ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#DEE2E6] bg-white text-xs font-mono font-semibold text-[#1D2125] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#007932]" aria-hidden="true" />
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
            ) : null}
            <button
              type="button"
              aria-label="Cerrar cuestionario"
              onClick={onClose}
              className="p-1.5 rounded text-[#495057] hover:bg-[#E9ECEF] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {questions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#495057]">
            Este cuestionario aún no tiene preguntas configuradas por el profesorado.
          </div>
        ) : reviewing ? (
          /* Review Results Screen */
          <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            <div className="p-4 rounded-lg bg-[#E8F5EE] border border-[#007932]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#005C25]">Resultado del cuestionario</p>
                <p className="font-display text-2xl font-bold text-[#1D2125] tabular-nums">
                  {gradeResult.score} / {gradeResult.maxScore}{' '}
                  <span className="text-sm font-medium text-[#495057]">
                    ({gradeResult.percentage}% · {gradeResult.correctCount} de {gradeResult.totalQuestions} correctas)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="px-3.5 py-2 text-xs font-semibold border border-[#007932] text-[#007932] hover:bg-white rounded-md transition-colors cursor-pointer"
                >
                  Reintentar cuestionario
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md transition-colors cursor-pointer"
                >
                  Finalizar revisión
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {questions.map((q, idx) => {
                const detail = gradeResult.perQuestion[idx];
                return (
                  <div key={q.id} className="border border-[#DEE2E6] rounded-lg p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <p className="text-sm font-semibold text-[#1D2125]">
                        <span className="tabular-nums mr-1.5">{idx + 1}.</span>
                        {q.prompt}
                      </p>
                      {detail.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#007932] shrink-0">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Correcta
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] shrink-0">
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          Incorrecta
                        </span>
                      )}
                    </div>

                    <ul className="space-y-1.5 text-xs">
                      {q.options.map((opt, oIdx) => {
                        const isSelected = detail.selectedIndex === oIdx;
                        const isAnswer = q.correctIndex === oIdx;
                        return (
                          <li
                            key={oIdx}
                            className={`px-3 py-2 rounded border ${
                              isAnswer
                                ? 'bg-[#E8F5EE] border-[#007932]/40 text-[#005C25] font-medium'
                                : isSelected
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-[#FAFBFD] border-[#E9ECEF] text-[#495057]'
                            }`}
                          >
                            <span className="font-mono mr-2">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            {opt}
                            {isSelected ? ' (Tu respuesta)' : ''}
                            {isAnswer ? ' (Respuesta correcta)' : ''}
                          </li>
                        );
                      })}
                    </ul>

                    {q.explanation && (
                      <p className="mt-2.5 text-xs text-[#495057] bg-[#F8F9FA] p-2.5 rounded">
                        <span className="font-semibold">Retroalimentación:</span> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Active Attempt Screen */
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Question Stage */}
            <div className="md:col-span-8 p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9ECEF]">
                <span className="text-xs font-semibold text-[#495057] tabular-nums">
                  Pregunta {currentIdx + 1} de {questions.length} · {currentQuestion.points} pts
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => prev.map((v, i) => (i === currentIdx ? !v : v)))
                  }
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded border cursor-pointer ${
                    flagged[currentIdx]
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-[#DEE2E6] text-[#495057]'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{flagged[currentIdx] ? 'Marcada' : 'Marcar pregunta'}</span>
                </button>
              </div>

              <p className="text-base font-semibold text-[#1D2125] leading-relaxed">
                {currentQuestion.prompt}
              </p>

              <fieldset className="space-y-2.5">
                <legend className="sr-only">Opciones de respuesta</legend>
                {currentQuestion.options.map((opt, optIdx) => {
                  const selected = answers[currentIdx] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex items-center gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#E8F5EE] border-[#007932] text-[#1D2125]'
                          : 'bg-white border-[#DEE2E6] hover:bg-[#F8F9FA] text-[#1D2125]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${currentQuestion.id}`}
                        checked={selected}
                        onChange={() =>
                          setAnswers((prev) =>
                            prev.map((v, i) => (i === currentIdx ? optIdx : v))
                          )
                        }
                        className="accent-[#007932]"
                      />
                      <span className="text-sm">
                        <span className="font-mono font-semibold mr-2">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <div className="flex items-center justify-between pt-4 border-t border-[#E9ECEF]">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-[#CED4DA] text-[#1D2125] disabled:opacity-40 cursor-pointer"
                >
                  Página anterior
                </button>

                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-[#007932] hover:bg-[#005C25] text-white cursor-pointer"
                  >
                    Siguiente página
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-[#007932] hover:bg-[#005C25] text-white cursor-pointer"
                  >
                    Enviar todo y terminar
                  </button>
                )}
              </div>
            </div>

            {/* Navigation Grid Drawer */}
            <aside className="md:col-span-4 bg-[#FAFBFD] border-t md:border-t-0 md:border-l border-[#DEE2E6] p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-[#1D2125] mb-3">
                  Navegación por el cuestionario
                </h3>
                <div className="grid grid-cols-5 gap-2">
                  {questions.map((q, idx) => {
                    const answered = answers[idx] !== -1;
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-9 rounded text-xs font-bold tabular-nums border transition-colors cursor-pointer relative ${
                          isCurrent
                            ? 'border-[#007932] ring-2 ring-[#007932]/30 bg-white text-[#007932]'
                            : answered
                            ? 'bg-[#007932] border-[#007932] text-white'
                            : 'bg-white border-[#CED4DA] text-[#495057] hover:bg-[#F1F3F5]'
                        }`}
                      >
                        {idx + 1}
                        {flagged[idx] && (
                          <span
                            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-6 space-y-2">
                <p className="text-xs text-[#6C757D] tabular-nums">
                  Respondidas: {answers.filter((a) => a !== -1).length} / {questions.length}
                </p>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-[#1D2125] hover:bg-black text-white cursor-pointer"
                >
                  Terminar intento y calificar
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
