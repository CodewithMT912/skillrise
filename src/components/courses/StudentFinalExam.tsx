
"use client";

import "@/styles/pages/StudentFinalExam.css";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Exam = {
  id: string;
  title: string;
  instructions: string | null;
  passing_score: number;
  max_attempts: number;
};

type Question = {
  id: string;
  question_text: string;
  position: number;
};

type Option = {
  id: string;
  question_id: string;
  option_text: string;
  position: number;
};

type ExamResult = {
  success: boolean;
  attempt_id: string;
  attempt_number: number;
  attempts_remaining: number;
  score: number;
  total_questions: number;
  correct_answers: number;
  passed: boolean;
};

type Props = {
  courseId: string;
};

export default function StudentFinalExam({ courseId }: Props) {
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [alreadyPassed, setAlreadyPassed] = useState(false);

  const [result, setResult] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchExam = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data: examData, error: examError } = await supabase
        .from("course_final_exams")
        .select("id, title, instructions, passing_score, max_attempts")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .maybeSingle();

      if (examError) throw examError;

      if (!examData) {
        setExam(null);
        return;
      }

      setExam(examData as Exam);

      const { data: questionData, error: questionError } =
        await supabase
          .from("final_exam_questions")
          .select("id, question_text, position")
          .eq("exam_id", examData.id)
          .order("position", { ascending: true });

      if (questionError) throw questionError;

      const loadedQuestions = (questionData || []) as Question[];
      setQuestions(loadedQuestions);

      if (loadedQuestions.length > 0) {
        const questionIds = loadedQuestions.map((q) => q.id);

        const { data: optionData, error: optionError } = await supabase
          .from("final_exam_options")
          .select("id, question_id, option_text, position")
          .in("question_id", questionIds)
          .order("position", { ascending: true });

        if (optionError) throw optionError;

        setOptions((optionData || []) as Option[]);
      } else {
        setOptions([]);
      }

      const { data: attemptData, error: attemptError } = await supabase
        .from("final_exam_attempts")
        .select("attempt_number, passed")
        .eq("exam_id", examData.id)
        .order("attempt_number", { ascending: true });

      if (attemptError) throw attemptError;

      const ownAttempts = attemptData || [];

      setAttemptsUsed(ownAttempts.length);
      setAlreadyPassed(ownAttempts.some((attempt) => attempt.passed));
    } catch (err) {
      console.error("Final exam loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the final examination."
      );
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchExam();
  }, [fetchExam]);

  function selectAnswer(questionId: string, optionId: string) {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: optionId,
    }));
  }

  async function submitExam() {
    if (!exam || submitting) return;

    if (Object.keys(answers).length !== questions.length) {
      setError("Please answer every question before submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    setResult(null);

    try {
      const supabase = createClient();

      const { data, error: submitError } = await supabase.rpc(
        "submit_course_final_exam",
        {
          p_exam_id: exam.id,
          p_answers: answers,
        }
      );

      if (submitError) throw submitError;

      const examResult = data as ExamResult;

      setResult(examResult);
      setAttemptsUsed(examResult.attempt_number);
      setAlreadyPassed(examResult.passed);
      setAnswers({});
    } catch (err) {
      console.error("Final exam submission error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your examination."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="student-final-exam-state">Loading examination...</div>;
  }

  if (error && !exam) {
    return (
      <div className="student-final-exam-state">
        <p>{error}</p>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="student-final-exam-state">
        <h3>Final examination not available</h3>
        <p>Your instructor has not published the final examination yet.</p>
      </div>
    );
  }

  const attemptsRemaining = Math.max(0, 3 - attemptsUsed);
  const cannotAttempt =
    alreadyPassed || attemptsRemaining === 0 || questions.length === 0;

  return (
    <section className="student-final-exam">
      <div className="student-final-exam-header">
        <span>COURSE COMPLETION</span>
        <h2>{exam.title}</h2>
        <p>
          {exam.instructions ||
            "Answer all questions and submit your final examination."}
        </p>

        <div className="student-final-exam-meta">
          <span>{questions.length} Questions</span>
          <span>Passing score: {exam.passing_score}%</span>
          <span>Attempts remaining: {attemptsRemaining}</span>
        </div>
      </div>

      {alreadyPassed ? (
        <div className="student-final-exam-result passed">
          <h3>Examination passed!</h3>
          <p>You have already passed this course examination.</p>
          {result && <strong>Your score: {result.score}%</strong>}
        </div>
      ) : attemptsRemaining === 0 ? (
        <div className="student-final-exam-result failed">
          <h3>Attempts exhausted</h3>
          <p>You have used all 3 examination attempts.</p>
        </div>
      ) : result ? (
        <div
          className={`student-final-exam-result ${
            result.passed ? "passed" : "failed"
          }`}
        >
          <h3>{result.passed ? "Congratulations! You passed." : "Not passed"}</h3>

          <strong>Your score: {result.score}%</strong>

          <p>
            Correct answers: {result.correct_answers} /{" "}
            {result.total_questions}
          </p>

          <p>Attempt: {result.attempt_number} of 3</p>
          <p>Attempts remaining: {result.attempts_remaining}</p>

          {!result.passed && result.attempts_remaining > 0 && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setAnswers({});
                setError("");
              }}
            >
              Try again
            </button>
          )}
        </div>
      ) : cannotAttempt ? (
        <p>This examination is currently unavailable.</p>
      ) : (
        <>
          <div className="student-final-exam-questions">
            {questions.map((question, index) => {
              const questionOptions = options.filter(
                (option) => option.question_id === question.id
              );

              return (
                <article
                  className="student-final-exam-question"
                  key={question.id}
                >
                  <h3>
                    Question {index + 1}: {question.question_text}
                  </h3>

                  <div className="student-final-exam-options">
                    {questionOptions.map((option) => (
                      <label
                        key={option.id}
                        className={
                          answers[question.id] === option.id ? "selected" : ""
                        }
                      >
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          value={option.id}
                          checked={answers[question.id] === option.id}
                          onChange={() =>
                            selectAnswer(question.id, option.id)
                          }
                        />
                        <span>{option.option_text}</span>
                      </label>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          {error && (
            <p className="student-final-exam-error">{error}</p>
          )}

          <button
            type="button"
            className="student-final-exam-submit"
            onClick={submitExam}
            disabled={
              submitting ||
              questions.length === 0 ||
              Object.keys(answers).length !== questions.length
            }
          >
            {submitting ? "Submitting..." : "Submit Final Examination"}
          </button>
        </>
      )}
    </section>
  );
}
