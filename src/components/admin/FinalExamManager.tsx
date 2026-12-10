
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  ClipboardList,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";

import { createClient } from "@/lib/supabase";
import "../../styles/admin/FinalExamManager.css";

type Course = {
  id: string;
  title: string;
  slug: string;
};

type Exam = {
  id: string;
  course_id: string;
  title: string;
  instructions: string | null;
  passing_score: number;
  max_attempts: number;
  is_published: boolean;
};

type Option = {
  id: string;
  option_text: string;
  position: number;
};

type Question = {
  id: string;
  question_text: string;
  position: number;
  options: Option[];
  correct_option_id: string;
};

type QuestionRow = {
  id: string;
  question_text: string;
  position: number;
};

type OptionRow = {
  id: string;
  question_id: string;
  option_text: string;
  position: number;
};

type AnswerRow = {
  question_id: string;
  correct_option_id: string;
};

const emptyOptions = ["", "", "", ""];

export default function FinalExamManager({
  slug,
}: {
  slug: string;
}) {
  const [course, setCourse] = useState<Course | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);

  const [title, setTitle] = useState("Final Examination");
  const [instructions, setInstructions] = useState(
    "Answer all questions carefully. You must score at least 80% to pass."
  );
  const [passingScore, setPassingScore] = useState(80);
  const [maxAttempts, setMaxAttempts] = useState(3);

  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState<string[]>(emptyOptions);
  const [correctOption, setCorrectOption] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchExam = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data: courseData, error: courseError } =
        await supabase
          .from("courses")
          .select("id, title, slug")
          .eq("slug", slug)
          .single();

      if (courseError) throw courseError;

      setCourse(courseData as Course);

      const { data: examData, error: examError } =
        await supabase
          .from("course_final_exams")
          .select("*")
          .eq("course_id", courseData.id)
          .maybeSingle();

      if (examError) throw examError;

      if (!examData) {
        setExam(null);
        setQuestions([]);
        return;
      }

      const loadedExam = examData as Exam;

      setExam(loadedExam);
      setTitle(loadedExam.title);
      setInstructions(loadedExam.instructions || "");
      setPassingScore(loadedExam.passing_score);
      setMaxAttempts(loadedExam.max_attempts);

      const { data: questionData, error: questionError } =
        await supabase
          .from("final_exam_questions")
          .select("id, question_text, position")
          .eq("exam_id", loadedExam.id)
          .order("position", { ascending: true });

      if (questionError) throw questionError;

      const loadedQuestions = (questionData || []) as QuestionRow[];

      if (loadedQuestions.length === 0) {
        setQuestions([]);
        return;
      }

      const questionIds = loadedQuestions.map((q) => q.id);

      const { data: optionData, error: optionError } =
        await supabase
          .from("final_exam_options")
          .select("id, question_id, option_text, position")
          .in("question_id", questionIds)
          .order("position", { ascending: true });

      if (optionError) throw optionError;

      const { data: answerData, error: answerError } =
        await supabase
          .from("final_exam_answers")
          .select("question_id, correct_option_id")
          .in("question_id", questionIds);

      if (answerError) throw answerError;

      const loadedOptions = (optionData || []) as OptionRow[];
      const loadedAnswers = (answerData || []) as AnswerRow[];

      const combined: Question[] = loadedQuestions.map((question) => ({
        ...question,
        options: loadedOptions
          .filter((option) => option.question_id === question.id)
          .map((option) => ({
            id: option.id,
            option_text: option.option_text,
            position: option.position,
          })),
        correct_option_id:
          loadedAnswers.find(
            (answer) => answer.question_id === question.id
          )?.correct_option_id || "",
      }));

      setQuestions(combined);
    } catch (err) {
      console.error("Final exam loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the examination."
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchExam();
  }, [fetchExam]);

  const saveExam = async () => {
    if (!course) return;

    if (!title.trim()) {
      setError("Please enter an examination title.");
      return;
    }

    if (passingScore < 1 || passingScore > 100) {
      setError("Passing score must be between 1 and 100.");
      return;
    }

    if (maxAttempts < 1 || maxAttempts > 10) {
      setError("Maximum attempts must be between 1 and 10.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      const examValues = {
        course_id: course.id,
        title: title.trim(),
        instructions: instructions.trim(),
        passing_score: passingScore,
        max_attempts: maxAttempts,
      };

      if (exam) {
        const { data, error } = await supabase
          .from("course_final_exams")
          .update(examValues)
          .eq("id", exam.id)
          .select()
          .single();

        if (error) throw error;

        setExam(data as Exam);
      } else {
        const { data, error } = await supabase
          .from("course_final_exams")
          .insert(examValues)
          .select()
          .single();

        if (error) throw error;

        setExam(data as Exam);
      }

      setSuccess("Examination settings saved successfully.");
    } catch (err) {
      console.error("Exam saving error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save examination."
      );
    } finally {
      setSaving(false);
    }
  };

  const addQuestion = async () => {
    if (!exam) {
      setError("Save the examination settings first.");
      return;
    }

    if (!questionText.trim()) {
      setError("Enter the question.");
      return;
    }

    if (options.some((option) => !option.trim())) {
      setError("Please fill in all four options.");
      return;
    }

    setAddingQuestion(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      const { data: questionData, error: questionError } =
        await supabase
          .from("final_exam_questions")
          .insert({
            exam_id: exam.id,
            question_text: questionText.trim(),
            position: questions.length + 1,
          })
          .select()
          .single();

      if (questionError) throw questionError;

      const questionId = questionData.id as string;

      const { data: optionData, error: optionError } =
        await supabase
          .from("final_exam_options")
          .insert(
            options.map((option, index) => ({
              question_id: questionId,
              option_text: option.trim(),
              position: index + 1,
            }))
          )
          .select();

      if (optionError) {
        await supabase
          .from("final_exam_questions")
          .delete()
          .eq("id", questionId);

        throw optionError;
      }

      const insertedOptions = (optionData || []) as OptionRow[];

      if (insertedOptions.length !== 4) {
        throw new Error("Could not save all four options.");
      }

      const correctOptionId = insertedOptions.find(
        (option) => option.position === correctOption + 1
      )?.id;

      if (!correctOptionId) {
        throw new Error("Could not identify the correct option.");
      }

      const { error: answerError } = await supabase
        .from("final_exam_answers")
        .insert({
          question_id: questionId,
          correct_option_id: correctOptionId,
        });

      if (answerError) throw answerError;

      setQuestionText("");
      setOptions(emptyOptions);
      setCorrectOption(0);

      setSuccess("Question added successfully.");

      await fetchExam();
    } catch (err) {
      console.error("Question creation error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to add question."
      );
    } finally {
      setAddingQuestion(false);
    }
  };

  const deleteQuestion = async (question: Question) => {
    const confirmed = window.confirm(
      "Delete this question and all its options?"
    );

    if (!confirmed) return;

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("final_exam_questions")
        .delete()
        .eq("id", question.id);

      if (error) throw error;

      setQuestions((current) =>
        current.filter((item) => item.id !== question.id)
      );

      setSuccess("Question deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete question."
      );
    }
  };

  const togglePublish = async () => {
    if (!exam) return;

    if (!exam.is_published && questions.length === 0) {
      setError("Add at least one question before publishing.");
      return;
    }

    const confirmed = window.confirm(
      exam.is_published
        ? "Unpublish this examination?"
        : "Publish this examination for students?"
    );

    if (!confirmed) return;

    setPublishing(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("course_final_exams")
        .update({ is_published: !exam.is_published })
        .eq("id", exam.id)
        .select()
        .single();

      if (error) throw error;

      setExam(data as Exam);

      setSuccess(
        data.is_published
          ? "Examination published successfully."
          : "Examination unpublished successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update publication status."
      );
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="final-manager-loading">
        <Loader2 className="final-manager-spinner" size={32} />
        Loading examination...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="final-manager-page">
        <div className="final-manager-error">
          Course not found.
        </div>
      </div>
    );
  }

  return (
    <div className="final-manager-page">
      <Link
        href="/admin/final-exams"
        className="final-manager-back"
      >
        <ArrowLeft size={17} />
        Back to final exams
      </Link>

      <div className="final-manager-heading">
        <div>
          <span>EXAMINATION BUILDER</span>
          <h1>{course.title}</h1>
          <p>
            Configure and manage the course final examination.
          </p>
        </div>

        {exam && (
          <span
            className={`final-manager-status ${
              exam.is_published ? "published" : "draft"
            }`}
          >
            {exam.is_published ? "Published" : "Draft"}
          </span>
        )}
      </div>

      {error && (
        <div className="final-manager-error">{error}</div>
      )}

      {success && (
        <div className="final-manager-success">{success}</div>
      )}

      <section className="final-manager-panel">
        <div className="final-manager-panel-heading">
          <ClipboardList size={22} />
          <div>
            <h2>Examination settings</h2>
            <p>Set the rules students must follow.</p>
          </div>
        </div>

        <div className="final-manager-form">
          <label>
            Examination title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Final Examination"
            />
          </label>

          <label>
            Instructions
            <textarea
              value={instructions}
              onChange={(event) =>
                setInstructions(event.target.value)
              }
              rows={4}
              placeholder="Instructions for students..."
            />
          </label>

          <div className="final-manager-settings-grid">
            <label>
              Passing score (%)
              <input
                type="number"
                min={1}
                max={100}
                value={passingScore}
                onChange={(event) =>
                  setPassingScore(Number(event.target.value))
                }
              />
            </label>

            <label>
              Maximum attempts
              <input
                type="number"
                min={1}
                max={10}
                value={maxAttempts}
                onChange={(event) =>
                  setMaxAttempts(Number(event.target.value))
                }
              />
            </label>
          </div>

          <button
            type="button"
            onClick={saveExam}
            disabled={saving}
            className="final-manager-save-btn"
          >
            {saving ? (
              <Loader2 className="final-manager-spinner" size={18} />
            ) : (
              <Save size={18} />
            )}
            {exam ? "Save settings" : "Create examination"}
          </button>
        </div>
      </section>

      {exam && (
        <>
          <section className="final-manager-panel">
            <div className="final-manager-panel-heading">
              <Plus size={22} />
              <div>
                <h2>Add MCQ question</h2>
                <p>
                  Add a question with four options and one correct answer.
                </p>
              </div>
            </div>

            <div className="final-manager-form">
              <label>
                Question
                <textarea
                  value={questionText}
                  onChange={(event) =>
                    setQuestionText(event.target.value)
                  }
                  rows={3}
                  placeholder="Enter your question..."
                />
              </label>

              <div className="final-manager-options">
                {options.map((option, index) => (
                  <div
                    className="final-manager-option-input"
                    key={index}
                  >
                    <label className="final-manager-correct-choice">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={correctOption === index}
                        onChange={() => setCorrectOption(index)}
                      />
                      Correct
                    </label>

                    <input
                      value={option}
                      onChange={(event) => {
                        const updated = [...options];
                        updated[index] = event.target.value;
                        setOptions(updated);
                      }}
                      placeholder={`Option ${index + 1}`}
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addQuestion}
                disabled={addingQuestion}
                className="final-manager-save-btn"
              >
                {addingQuestion ? (
                  <Loader2
                    className="final-manager-spinner"
                    size={18}
                  />
                ) : (
                  <Plus size={18} />
                )}
                Add question
              </button>
            </div>
          </section>

          <section className="final-manager-panel">
            <div className="final-manager-panel-heading">
              <ClipboardList size={22} />
              <div>
                <h2>Examination questions</h2>
                <p>{questions.length} questions added.</p>
              </div>
            </div>

            {questions.length === 0 ? (
              <div className="final-manager-empty">
                No questions added yet.
              </div>
            ) : (
              <div className="final-manager-question-list">
                {questions.map((question, index) => (
                  <article
                    className="final-manager-question"
                    key={question.id}
                  >
                    <div className="final-manager-question-top">
                      <div>
                        <span>QUESTION {index + 1}</span>
                        <h3>{question.question_text}</h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteQuestion(question)}
                        className="final-manager-delete-btn"
                        title="Delete question"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="final-manager-question-options">
                      {question.options.map((option) => {
                        const isCorrect =
                          option.id === question.correct_option_id;

                        return (
                          <div
                            key={option.id}
                            className={
                              isCorrect
                                ? "final-manager-answer correct"
                                : "final-manager-answer"
                            }
                          >
                            {isCorrect ? (
                              <CheckCircle2 size={16} />
                            ) : (
                              <span className="final-manager-answer-dot" />
                            )}

                            {option.option_text}

                            {isCorrect && (
                              <strong>Correct answer</strong>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="final-manager-publish-panel">
            <div>
              <h2>Examination visibility</h2>
              <p>
                {exam.is_published
                  ? "Students can access this examination when eligible."
                  : "This examination is currently hidden from students."}
              </p>
            </div>

            <button
              type="button"
              onClick={togglePublish}
              disabled={publishing}
              className={
                exam.is_published
                  ? "final-manager-unpublish-btn"
                  : "final-manager-publish-btn"
              }
            >
              {publishing ? (
                <Loader2
                  className="final-manager-spinner"
                  size={18}
                />
              ) : exam.is_published ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}

              {exam.is_published
                ? "Unpublish"
                : "Publish examination"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
