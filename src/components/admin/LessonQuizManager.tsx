
"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Save, Loader2, ClipboardList, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase";
import "../../styles/admin/LessonQuizManager.css";

type Question = {
  id: string;
  question_text: string;
  position: number;
  options: {
    id: string;
    option_text: string;
    position: number;
  }[];
  correct_option_id: string;
};

type Quiz = {
  id: string;
  title: string;
  instructions: string | null;
  is_published: boolean;
};

export default function LessonQuizManager({
  lessonId,
  lessonTitle,
}: {
  lessonId: string;
  lessonTitle: string;
}) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [quizTitle, setQuizTitle] = useState("Lesson Quiz");
  const [instructions, setInstructions] = useState(
    "Answer all questions carefully. You have one attempt."
  );

  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState("0");
  const [showForm, setShowForm] = useState(false);

  const supabase = createClient();

  async function loadQuiz() {
    setLoading(true);
    setError("");

    try {
      const { data: quizData, error: quizError } = await supabase
        .from("lesson_quizzes")
        .select("*")
        .eq("lesson_id", lessonId)
        .maybeSingle();

      if (quizError) throw quizError;

      if (!quizData) {
        setQuiz(null);
        setQuestions([]);
        return;
      }

      setQuiz(quizData as Quiz);
      setQuizTitle(quizData.title);
      setInstructions(
        quizData.instructions || "Answer all questions carefully."
      );

      const { data: questionData, error: questionError } =
        await supabase
          .from("quiz_questions")
          .select("*")
          .eq("quiz_id", quizData.id)
          .order("position", { ascending: true });

      if (questionError) throw questionError;

      const loadedQuestions: Question[] = [];

      for (const question of questionData || []) {
        const { data: optionData, error: optionError } =
          await supabase
            .from("quiz_options")
            .select("*")
            .eq("question_id", question.id)
            .order("position", { ascending: true });

        if (optionError) throw optionError;

        const { data: answerData, error: answerError } =
          await supabase
            .from("quiz_answers")
            .select("correct_option_id")
            .eq("question_id", question.id)
            .maybeSingle();

        if (answerError) throw answerError;

        loadedQuestions.push({
          ...question,
          options: optionData || [],
          correct_option_id: answerData?.correct_option_id || "",
        });
      }

      setQuestions(loadedQuestions);
    } catch (err) {
      console.error("Quiz loading error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to load quiz."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  async function createQuiz() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("lesson_quizzes")
        .insert({
          lesson_id: lessonId,
          title: quizTitle.trim() || "Lesson Quiz",
          instructions: instructions.trim() || null,
        })
        .select()
        .single();

      if (error) throw error;

      setQuiz(data as Quiz);
      setMessage("Quiz created successfully!");
      await loadQuiz();
    } catch (err) {
      console.error("Quiz creation error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to create quiz."
      );
    } finally {
      setSaving(false);
    }
  }

  async function addQuestion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!quiz || !questionText.trim()) {
      setError("Please enter a question.");
      return;
    }

    if (options.some((option) => !option.trim())) {
      setError("Please fill in all four answer options.");
      return;
    }

    if (
      Number(correctIndex) < 0 ||
      Number(correctIndex) > 3
    ) {
      setError("Please select the correct answer.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    let questionId: string | null = null;

    try {
      const { data: question, error: questionError } =
        await supabase
          .from("quiz_questions")
          .insert({
            quiz_id: quiz.id,
            question_text: questionText.trim(),
            position: questions.length + 1,
          })
          .select()
          .single();

      if (questionError) throw questionError;

      questionId = question.id;

      const { data: savedOptions, error: optionsError } =
        await supabase
          .from("quiz_options")
          .insert(
            options.map((option, index) => ({
              question_id: question.id,
              option_text: option.trim(),
              position: index + 1,
            }))
          )
          .select();

      if (optionsError) throw optionsError;

      if (!savedOptions || savedOptions.length !== 4) {
        throw new Error("Could not save all four options.");
      }

      const correctOption = savedOptions.find(
        (option) =>
          option.position === Number(correctIndex) + 1
      );

      if (!correctOption) {
        throw new Error("Could not identify the correct answer.");
      }

      const { error: answerError } = await supabase
        .from("quiz_answers")
        .insert({
          question_id: question.id,
          correct_option_id: correctOption.id,
        });

      if (answerError) throw answerError;

      setQuestionText("");
      setOptions(["", "", "", ""]);
      setCorrectIndex("0");
      setShowForm(false);

      setMessage("MCQ question added successfully!");
      await loadQuiz();
    } catch (err) {
      console.error("Question creation error:", err);

      if (questionId) {
        await supabase
          .from("quiz_questions")
          .delete()
          .eq("id", questionId);
      }

      setError(
        err instanceof Error ? err.message : "Unable to add question."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuestion(questionId: string) {
    if (!window.confirm("Delete this question?")) return;

    setError("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("quiz_questions")
        .delete()
        .eq("id", questionId);

      if (error) throw error;

      setMessage("Question deleted successfully.");
      await loadQuiz();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete question."
      );
    }
  }

  async function togglePublish() {
    if (!quiz) return;

    if (!quiz.is_published) {
      const incompleteQuestion = questions.find(
        (question) =>
          question.options.length !== 4 ||
          !question.correct_option_id ||
          !question.options.some(
            (option) => option.id === question.correct_option_id
          )
      );

      if (incompleteQuestion) {
        setError(
          "Every question must have four options and one correct answer before publishing."
        );
        return;
      }
    }

    if (questions.length === 0) {
      setError("Add at least one question before publishing.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error } = await supabase
        .from("lesson_quizzes")
        .update({ is_published: !quiz.is_published })
        .eq("id", quiz.id);

      if (error) throw error;

      setMessage(
        quiz.is_published
          ? "Quiz unpublished."
          : "Quiz published successfully!"
      );

      await loadQuiz();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update quiz."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="lesson-quiz-loading">
        <Loader2 className="lesson-quiz-spinner" size={23} />
        Loading quiz...
      </div>
    );
  }

  return (
    <div className="lesson-quiz-manager">
      <div className="lesson-quiz-heading">
        <div>
          <span className="lesson-quiz-eyebrow">MCQ MANAGEMENT</span>
          <h3>
            <ClipboardList size={20} />
            {lessonTitle} — Quiz
          </h3>
          <p>Create and manage questions for this lesson.</p>
        </div>
      </div>

      {error && (
        <div className="lesson-quiz-error">{error}</div>
      )}

      {message && (
        <div className="lesson-quiz-success">{message}</div>
      )}

      {!quiz ? (
        <div className="lesson-quiz-create">
          <h4>Create Lesson Quiz</h4>

          <label>Quiz Title</label>
          <input
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="e.g. HTML Lesson 1 Quiz"
          />

          <label>Instructions</label>
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
          />

          <button
            type="button"
            className="lesson-quiz-primary"
            onClick={createQuiz}
            disabled={saving}
          >
            {saving ? "Creating..." : "Create Quiz"}
          </button>
        </div>
      ) : (
        <>
          <div className="lesson-quiz-details">
            <div>
              <strong>{quiz.title}</strong>
              <p>{quiz.instructions}</p>
              <small>{questions.length} questions added</small>
            </div>

            <span
              className={
                quiz.is_published
                  ? "lesson-quiz-status published"
                  : "lesson-quiz-status draft"
              }
            >
              {quiz.is_published ? "Published" : "Draft"}
            </span>
          </div>

          <div className="lesson-quiz-actions">
            <button
              type="button"
              className="lesson-quiz-primary"
              onClick={() => setShowForm(!showForm)}
            >
              <Plus size={17} />
              Add MCQ Question
            </button>

            <button
              type="button"
              className="lesson-quiz-publish"
              onClick={togglePublish}
              disabled={saving || questions.length === 0}
            >
              <Save size={16} />
              {quiz.is_published ? "Unpublish Quiz" : "Publish Quiz"}
            </button>
          </div>

          {showForm && (
            <form
              className="lesson-quiz-question-form"
              onSubmit={addQuestion}
            >
              <h4>New MCQ Question</h4>

              <label>Question</label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Enter your question..."
                rows={3}
                required
              />

              <label>Answer Options</label>
              <p className="lesson-quiz-correct-hint">
                Select the radio button beside the correct answer.
              </p>

              {options.map((option, index) => (
                <div
                  className="lesson-quiz-option-input"
                  key={index}
                >
                  <label className="lesson-quiz-correct-radio">
                    <input
                      type="radio"
                      name={`correct-answer-${lessonId}`}
                      value={index}
                      checked={correctIndex === String(index)}
                      onChange={() => setCorrectIndex(String(index))}
                      aria-label={`Mark option ${index + 1} as correct`}
                    />
                  </label>

                  <span>{String.fromCharCode(65 + index)}</span>

                  <input
                    value={option}
                    onChange={(e) =>
                      setOptions((current) =>
                        current.map((item, i) =>
                          i === index ? e.target.value : item
                        )
                      )
                    }
                    placeholder={`Option ${index + 1}`}
                    required
                  />

                  {correctIndex === String(index) && (
                    <CheckCircle2
                      size={18}
                      className="lesson-quiz-correct-icon"
                    />
                  )}
                </div>
              ))}

              <div className="lesson-quiz-form-actions">
                <button
                  type="button"
                  className="lesson-quiz-cancel"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="lesson-quiz-primary"
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2
                      className="lesson-quiz-spinner"
                      size={17}
                    />
                  ) : (
                    <Plus size={17} />
                  )}
                  Save Question
                </button>
              </div>
            </form>
          )}

          <div className="lesson-quiz-question-list">
            {questions.length === 0 ? (
              <p className="lesson-quiz-empty">
                No questions yet. Add your first MCQ question.
              </p>
            ) : (
              questions.map((question, index) => (
                <div
                  className="lesson-quiz-question-card"
                  key={question.id}
                >
                  <div className="lesson-quiz-question-top">
                    <strong>
                      Question {index + 1}: {question.question_text}
                    </strong>

                    <button
                      type="button"
                      onClick={() => deleteQuestion(question.id)}
                      title="Delete question"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="lesson-quiz-options-preview">
                    {question.options.map((option) => (
                      <div
                        className={
                          option.id === question.correct_option_id
                            ? "lesson-quiz-option correct"
                            : "lesson-quiz-option"
                        }
                        key={option.id}
                      >
                        <span>
                          {String.fromCharCode(64 + option.position)}
                        </span>

                        {option.option_text}

                        {option.id === question.correct_option_id && (
                          <strong>Correct Answer</strong>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
