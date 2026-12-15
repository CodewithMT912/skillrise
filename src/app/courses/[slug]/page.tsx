
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  BookOpen,
  CheckCircle2,
  Lock,
  Clock,
  GraduationCap,
  Loader2,
  Play,
  ShieldAlert,
  ClipboardList,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase";
import "@/styles/pages/StudentCoursePage.css";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  category: string | null;
  level: string | null;
  instructor: string | null;
  thumbnail_url: string | null;
  status: string;
};

type Section = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  position: number;
};

type Lesson = {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  video_url: string;
  duration_minutes: number;
  position: number;
};

type LessonQuiz = {
  id: string;
  lesson_id: string;
  title: string;
  instructions: string | null;
  is_published: boolean;
};

type QuizOption = {
  id: string;
  question_id: string;
  option_text: string;
  position: number;
};

type QuizQuestion = {
  id: string;
  quiz_id: string;
  question_text: string;
  position: number;
  options: QuizOption[];
};

type QuizAttempt = {
  score: number;
  total_questions: number;
  correct_answers: number;
  passed: boolean;
};

type QuizSubmissionResult = QuizAttempt & {
  success: boolean;
};

type AnswerCheckResult = {
  success: boolean;
  is_correct: boolean;
};

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    let videoId = "";

    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/")[1] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") || "";
      } else {
        const match = parsed.pathname.match(
          /^\/(embed|shorts|live)\/([^/]+)/
        );

        videoId = match?.[2] || "";
      }
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return null;
    }

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

function StudentCourseContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLesson, setSelectedLesson] =
    useState<Lesson | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [studentId, setStudentId] = useState("");

  // Lesson quiz states
  const [lessonQuiz, setLessonQuiz] =
    useState<LessonQuiz | null>(null);

  const [quizQuestions, setQuizQuestions] =
    useState<QuizQuestion[]>([]);

  // Selected option ID for each question.
  const [quizAnswers, setQuizAnswers] =
    useState<Record<string, string>>({});

  // Correct or incorrect result for each question.
  const [quizAnswerResults, setQuizAnswerResults] =
    useState<Record<string, boolean>>({});

  const [quizAnswerErrors, setQuizAnswerErrors] =
    useState<Record<string, string>>({});

  const [checkingQuestions, setCheckingQuestions] =
    useState<Record<string, boolean>>({});

  // Prevents rapid clicks before React updates the screen.
  const answerLocksRef = useRef<Set<string>>(new Set());

  const [quizAttempt, setQuizAttempt] =
    useState<QuizAttempt | null>(null);

  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizError, setQuizError] = useState("");
  const [quizSubmitError, setQuizSubmitError] = useState("");

  const quizAnswersCount = Object.keys(quizAnswers).length;

  const allAnswersChecked =
    quizAnswersCount === quizQuestions.length &&
    Object.keys(quizAnswerResults).length ===
      quizQuestions.length;

  const fetchCourse = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      setIsLoggedIn(Boolean(user));

      if (!user) {
        setLoading(false);
        return;
      }

      setStudentId(user.id);

      const { data: courseData, error: courseError } =
        await supabase
          .from("courses")
          .select("*")
          .eq("slug", slug)
          .eq("status", "published")
          .single();

      if (courseError) throw courseError;

      setCourse(courseData as Course);

      const { data: sectionData, error: sectionError } =
        await supabase
          .from("course_sections")
          .select("*")
          .eq("course_id", courseData.id)
          .order("position", { ascending: true });

      if (sectionError) throw sectionError;

      const loadedSections = (sectionData || []) as Section[];

      setSections(loadedSections);

      if (loadedSections.length === 0) {
        setLessons([]);
        setSelectedLesson(null);
        return;
      }

      const sectionIds = loadedSections.map(
        (section) => section.id
      );

      const { data: lessonData, error: lessonError } =
        await supabase
          .from("lessons")
          .select("*")
          .in("section_id", sectionIds)
          .order("position", { ascending: true });

      if (lessonError) throw lessonError;

      const loadedLessons = (lessonData || []) as Lesson[];

      setLessons(loadedLessons);
      setSelectedLesson(loadedLessons[0] || null);
    } catch (err) {
      console.error("Student course page error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this course."
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  // Load published quiz for selected lesson.
  useEffect(() => {
    let active = true;

    async function loadLessonQuiz() {
      if (!selectedLesson || !studentId) {
        setLessonQuiz(null);
        setQuizQuestions([]);
        setQuizAnswers({});
        setQuizAnswerResults({});
        setQuizAnswerErrors({});
        setCheckingQuestions({});
        answerLocksRef.current.clear();
        setQuizAttempt(null);
        return;
      }

      setQuizLoading(true);
      setQuizError("");
      setQuizSubmitError("");
      setLessonQuiz(null);
      setQuizQuestions([]);
      setQuizAnswers({});
      setQuizAnswerResults({});
      setQuizAnswerErrors({});
      setCheckingQuestions({});
      answerLocksRef.current.clear();
      setQuizAttempt(null);

      try {
        const supabase = createClient();

        const { data: quizData, error: quizFetchError } =
          await supabase
            .from("lesson_quizzes")
            .select(
              "id, lesson_id, title, instructions, is_published"
            )
            .eq("lesson_id", selectedLesson.id)
            .eq("is_published", true)
            .maybeSingle();

        if (quizFetchError) throw quizFetchError;
        if (!active) return;

        if (!quizData) {
          setLessonQuiz(null);
          setQuizLoading(false);
          return;
        }

        const loadedQuiz = quizData as LessonQuiz;

        setLessonQuiz(loadedQuiz);

        const [
          { data: questionData, error: questionError },
          { data: attemptData, error: attemptError },
        ] = await Promise.all([
          supabase
            .from("quiz_questions")
            .select("id, quiz_id, question_text, position")
            .eq("quiz_id", loadedQuiz.id)
            .order("position", { ascending: true }),

          supabase
            .from("lesson_quiz_attempts")
            .select(
              "score, total_questions, correct_answers, passed"
            )
            .eq("student_id", studentId)
            .eq("quiz_id", loadedQuiz.id)
            .maybeSingle(),
        ]);

        if (questionError) throw questionError;
        if (attemptError) throw attemptError;
        if (!active) return;

        const loadedQuestions = questionData || [];

        if (loadedQuestions.length === 0) {
          setQuizQuestions([]);
          setQuizLoading(false);
          return;
        }

        const questionIds = loadedQuestions.map(
          (question) => question.id
        );

        // Only options are fetched. Correct answers remain on the server.
        const { data: optionData, error: optionError } =
          await supabase
            .from("quiz_options")
            .select("id, question_id, option_text, position")
            .in("question_id", questionIds)
            .order("position", { ascending: true });

        if (optionError) throw optionError;
        if (!active) return;

        const loadedOptions = (optionData || []) as QuizOption[];

        const questionsWithOptions: QuizQuestion[] =
          loadedQuestions.map((question) => ({
            ...question,
            options: loadedOptions.filter(
              (option) => option.question_id === question.id
            ),
          }));

        setQuizQuestions(questionsWithOptions);

        if (attemptData) {
          setQuizAttempt({
            score: Number(attemptData.score),
            total_questions: attemptData.total_questions,
            correct_answers: attemptData.correct_answers,
            passed: attemptData.passed,
          });
        }
      } catch (err) {
        console.error("Lesson quiz loading error:", err);

        if (active) {
          setQuizError(
            err instanceof Error
              ? err.message
              : "Unable to load this quiz."
          );
        }
      } finally {
        if (active) setQuizLoading(false);
      }
    }

    loadLessonQuiz();

    return () => {
      active = false;
    };
  }, [selectedLesson, studentId]);

  // Check and permanently lock the first selected option.
  const handleAnswerChange = async (
    questionId: string,
    optionId: string
  ) => {
    if (
      !lessonQuiz ||
      quizAttempt ||
      quizSubmitting ||
      answerLocksRef.current.has(questionId)
    ) {
      return;
    }

    // Lock immediately, before the server request.
    answerLocksRef.current.add(questionId);

    setQuizAnswers((previous) => ({
      ...previous,
      [questionId]: optionId,
    }));

    setCheckingQuestions((previous) => ({
      ...previous,
      [questionId]: true,
    }));

    setQuizAnswerErrors((previous) => ({
      ...previous,
      [questionId]: "",
    }));

    try {
      const supabase = createClient();

      const { data, error: checkError } = await supabase.rpc(
        "check_lesson_quiz_answer",
        {
          p_quiz_id: lessonQuiz.id,
          p_question_id: questionId,
          p_option_id: optionId,
        }
      );

      if (checkError) throw checkError;

      const result = data as AnswerCheckResult;

      if (!result?.success) {
        throw new Error("Unable to check this answer.");
      }

      setQuizAnswerResults((previous) => ({
        ...previous,
        [questionId]: result.is_correct,
      }));
    } catch (err) {
      console.error("Answer checking error:", err);

      setQuizAnswerErrors((previous) => ({
        ...previous,
        [questionId]:
          err instanceof Error
            ? err.message
            : "Unable to check this answer.",
      }));
    } finally {
      setCheckingQuestions((previous) => ({
        ...previous,
        [questionId]: false,
      }));
    }
  };

  const selectLesson = (
    lesson: Lesson,
    index: number
  ) => {
    if (index !== 0) return;
    setSelectedLesson(lesson);
  };

  const submitQuiz = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!lessonQuiz || quizAttempt || quizSubmitting) return;

    if (quizAnswersCount !== quizQuestions.length) {
      setQuizSubmitError(
        "Please answer every question before submitting."
      );
      return;
    }

    if (!allAnswersChecked) {
      setQuizSubmitError(
        "Please wait until all answers have been checked."
      );
      return;
    }

    setQuizSubmitting(true);
    setQuizSubmitError("");

    try {
      const supabase = createClient();

      const answers = quizQuestions.map((question) => ({
        question_id: question.id,
        option_id: quizAnswers[question.id],
      }));

      const { data, error: submitError } = await supabase.rpc(
        "submit_lesson_quiz",
        {
          p_quiz_id: lessonQuiz.id,
          p_answers: answers,
        }
      );

      if (submitError) throw submitError;

      const result = data as QuizSubmissionResult;

      if (!result?.success) {
        throw new Error(
          "The quiz submission could not be completed."
        );
      }

      setQuizAttempt({
        score: Number(result.score),
        total_questions: result.total_questions,
        correct_answers: result.correct_answers,
        passed: result.passed,
      });
    } catch (err) {
      console.error("Quiz submission error:", err);

      setQuizSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to submit your quiz. Please try again."
      );
    } finally {
      setQuizSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="student-course-state">
        <Loader2 className="student-course-spinner" size={34} />
        <p>Loading your course...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="student-course-state">
        <div className="student-course-state-icon">
          <ShieldAlert size={32} />
        </div>

        <h2>Login required</h2>
        <p>Please log in to access your course and lessons.</p>

        <Link
          href="/login"
          className="student-course-primary-btn"
        >
          Login to SkillRise
        </Link>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="student-course-state">
        <div className="student-course-state-icon">
          <BookOpen size={32} />
        </div>

        <h2>Course unavailable</h2>
        <p>
          {error ||
            "This course could not be found or is not published."}
        </p>

        <Link
          href="/courses"
          className="student-course-primary-btn"
        >
          Browse courses
        </Link>
      </div>
    );
  }

  const selectedEmbedUrl = selectedLesson
    ? getYouTubeEmbedUrl(selectedLesson.video_url)
    : null;

  let lessonNumber = 0;

  return (
    <div className="student-course-page">
      <div className="student-course-container">
        <Link href="/courses" className="student-course-back">
          ← Back to courses
        </Link>

        {/* Course Header */}
        <header className="student-course-hero">
          {course.thumbnail_url && (
            <img
              src={course.thumbnail_url}
              alt={course.title}
              className="student-course-thumbnail"
            />
          )}

          <div className="student-course-hero-content">
            <span className="student-course-eyebrow">
              {course.category || "SKILLRISE COURSE"}
            </span>

            <h1>{course.title}</h1>

            <p>
              {course.description ||
                "Start learning this skill with SkillRise."}
            </p>

            <div className="student-course-meta">
              {course.level && <span>{course.level}</span>}

              {course.instructor && (
                <span>Instructor: {course.instructor}</span>
              )}

              <span>
                <BookOpen size={15} />
                {lessons.length} lessons
              </span>
            </div>
          </div>
        </header>

        <div className="student-course-layout">
          <main className="student-course-main">
            {/* Video Player */}
            <section className="student-course-player-section">
              <div className="student-course-section-heading">
                <div>
                  <span className="student-course-eyebrow">
                    NOW LEARNING
                  </span>

                  <h2>
                    {selectedLesson?.title ||
                      "No lessons available yet"}
                  </h2>
                </div>
              </div>

              {selectedLesson && selectedEmbedUrl ? (
                <div className="student-course-video">
                  <iframe
                    src={selectedEmbedUrl}
                    title={selectedLesson.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="student-course-empty-player">
                  <Play size={38} />
                  <p>
                    {selectedLesson
                      ? "This lesson has an unsupported video URL."
                      : "Your instructor has not added any lessons yet."}
                  </p>
                </div>
              )}

              {selectedLesson?.description && (
                <p className="student-course-lesson-description">
                  {selectedLesson.description}
                </p>
              )}
            </section>

            {/* Lesson Quiz */}
            {selectedLesson && (
              <section className="student-course-quiz">
                <div className="student-course-quiz-header">
                  <div className="student-course-quiz-icon">
                    <ClipboardList size={23} />
                  </div>

                  <div>
                    <span className="student-course-eyebrow">
                      TEST YOUR KNOWLEDGE
                    </span>

                    <h2>
                      {lessonQuiz?.title || "Lesson Quiz"}
                    </h2>
                  </div>
                </div>

                {quizLoading ? (
                  <div className="student-course-quiz-state">
                    <Loader2
                      className="student-course-spinner"
                      size={28}
                    />
                    <p>Loading lesson quiz...</p>
                  </div>
                ) : quizError ? (
                  <div className="student-course-quiz-message error">
                    <ShieldAlert size={20} />
                    <p>{quizError}</p>
                  </div>
                ) : !lessonQuiz ? (
                  <div className="student-course-quiz-state">
                    <ClipboardList size={30} />
                    <h3>No quiz available yet</h3>
                    <p>
                      Your instructor has not published a quiz
                      for this lesson.
                    </p>
                  </div>
                ) : quizQuestions.length === 0 ? (
                  <div className="student-course-quiz-state">
                    <p>
                      This quiz does not have any questions yet.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="student-course-quiz-details">
                      <p>
                        {lessonQuiz.instructions ||
                          "Choose one answer for each question."}
                      </p>

                      <div className="student-course-quiz-meta">
                        <span>
                          <ClipboardList size={14} />
                          {quizQuestions.length} questions
                        </span>

                        <span>
                          <Trophy size={14} />
                          80% required to pass
                        </span>

                        <span>
                          <Lock size={14} />
                          One attempt only
                        </span>
                      </div>
                    </div>

                    {quizAttempt ? (
                      <div
                        className={`student-course-quiz-result ${
                          quizAttempt.passed ? "passed" : "failed"
                        }`}
                      >
                        <div className="student-course-result-icon">
                          {quizAttempt.passed ? (
                            <CheckCircle2 size={34} />
                          ) : (
                            <XCircle size={34} />
                          )}
                        </div>

                        <div className="student-course-result-content">
                          <span className="student-course-eyebrow">
                            QUIZ RESULT
                          </span>

                          <h3>
                            {quizAttempt.passed
                              ? "Congratulations! You passed."
                              : "Quiz not passed"}
                          </h3>

                          <div className="student-course-result-score">
                            {quizAttempt.score}%
                          </div>

                          <p>
                            You answered{" "}
                            <strong>
                              {quizAttempt.correct_answers}
                            </strong>{" "}
                            out of{" "}
                            <strong>
                              {quizAttempt.total_questions}
                            </strong>{" "}
                            questions correctly.
                          </p>

                          <span className="student-course-result-status">
                            {quizAttempt.passed
                              ? "You achieved the required 80% score."
                              : "The required passing score is 80%."}
                          </span>

                          <div className="student-course-one-attempt">
                            <Lock size={14} />
                            Your attempt has been submitted. Retakes
                            are not available.
                          </div>
                        </div>
                      </div>
                    ) : (
                      <form
                        className="student-course-quiz-form"
                        onSubmit={submitQuiz}
                      >
                        {quizQuestions.map((question, index) => {
                          const selectedOptionId =
                            quizAnswers[question.id];

                          const hasSelected =
                            Boolean(selectedOptionId);

                          const isChecking =
                            checkingQuestions[question.id];

                          const isCorrect =
                            quizAnswerResults[question.id] === true;

                          const isIncorrect =
                            quizAnswerResults[question.id] === false;

                          return (
                            <div
                              className="student-course-question"
                              key={question.id}
                            >
                              <div className="student-course-question-heading">
                                <span>
                                  Question {index + 1}
                                </span>

                                <small>
                                  {index + 1} / {quizQuestions.length}
                                </small>
                              </div>

                              <h3>{question.question_text}</h3>

                              <div className="student-course-options">
                                {question.options.map(
                                  (option, optionIndex) => {
                                    const isSelected =
                                      selectedOptionId === option.id;

                                    const optionClass = isSelected
                                      ? isChecking
                                        ? "checking"
                                        : isCorrect
                                          ? "correct"
                                          : isIncorrect
                                            ? "incorrect"
                                            : "selected"
                                      : "";

                                    return (
                                      <button
                                        type="button"
                                        key={option.id}
                                        className={`student-course-option ${optionClass}`}
                                        onClick={() =>
                                          handleAnswerChange(
                                            question.id,
                                            option.id
                                          )
                                        }
                                        disabled={hasSelected || quizSubmitting}
                                        aria-pressed={isSelected}
                                      >
                                        <span className="student-course-option-letter">
                                          {String.fromCharCode(
                                            65 + optionIndex
                                          )}
                                        </span>

                                        <span className="student-course-option-text">
                                          {option.option_text}
                                        </span>

                                        {isSelected && isChecking && (
                                          <Loader2
                                            size={18}
                                            className="student-course-spinner"
                                          />
                                        )}

                                        {isSelected && isCorrect && (
                                          <CheckCircle2
                                            size={19}
                                            className="student-course-option-check"
                                          />
                                        )}

                                        {isSelected && isIncorrect && (
                                          <XCircle
                                            size={19}
                                            className="student-course-option-cross"
                                          />
                                        )}
                                      </button>
                                    );
                                  }
                                )}
                              </div>

                              {quizAnswerErrors[question.id] && (
                                <p className="student-course-answer-error">
                                  <ShieldAlert size={15} />
                                  {quizAnswerErrors[question.id]}
                                </p>
                              )}

                              {isCorrect && (
                                <p className="student-course-answer-feedback correct">
                                  <CheckCircle2 size={15} />
                                  Correct answer!
                                </p>
                              )}

                              {isIncorrect && (
                                <p className="student-course-answer-feedback incorrect">
                                  <XCircle size={15} />
                                  Incorrect answer.
                                </p>
                              )}
                            </div>
                          );
                        })}

                        <div className="student-course-quiz-footer">
                          <span>
                            {quizAnswersCount} of{" "}
                            {quizQuestions.length} answered
                          </span>

                          <button
                            type="submit"
                            className="student-course-submit-quiz"
                            disabled={
                              quizSubmitting ||
                              !allAnswersChecked
                            }
                          >
                            {quizSubmitting ? (
                              <>
                                <Loader2
                                  size={17}
                                  className="student-course-spinner"
                                />
                                Submitting...
                              </>
                            ) : (
                              <>
                                <Send size={17} />
                                Submit Quiz
                              </>
                            )}
                          </button>
                        </div>

                        {quizSubmitError && (
                          <div className="student-course-quiz-message error">
                            <ShieldAlert size={19} />
                            <p>{quizSubmitError}</p>
                          </div>
                        )}

                        <p className="student-course-quiz-warning">
                          <Lock size={13} />
                          Your first selection for each question is
                          permanent. You cannot change your answers.
                        </p>
                      </form>
                    )}
                  </>
                )}
              </section>
            )}

            {/* Final Examination Preview */}
            <section className="student-course-exam-preview">
              <div className="student-course-exam-icon">
                <GraduationCap size={25} />
              </div>

              <div>
                <span className="student-course-eyebrow">
                  COURSE COMPLETION
                </span>

                <h3>Final Examination</h3>

                <p>
                  Complete all lessons and their quizzes to
                  become eligible for the comprehensive
                  course examination.
                </p>

                <span className="student-course-locked-label">
                  <Lock size={14} />
                  Locked until all lessons are passed
                </span>
              </div>
            </section>
          </main>

          {/* Course Curriculum */}
          <aside className="student-course-sidebar">
            <div className="student-course-sidebar-heading">
              <div>
                <span className="student-course-eyebrow">
                  YOUR CURRICULUM
                </span>

                <h2>Course content</h2>
              </div>

              <span className="student-course-lesson-count">
                {lessons.length}
              </span>
            </div>

            {sections.length === 0 ? (
              <div className="student-course-sidebar-empty">
                No sections have been added yet.
              </div>
            ) : (
              sections.map((section, sectionIndex) => {
                const sectionLessons = lessons.filter(
                  (lesson) => lesson.section_id === section.id
                );

                return (
                  <div
                    className="student-course-section"
                    key={section.id}
                  >
                    <div className="student-course-section-title">
                      <span>{sectionIndex + 1}</span>

                      <div>
                        <h3>{section.title}</h3>
                        <small>
                          {sectionLessons.length} lessons
                        </small>
                      </div>
                    </div>

                    {sectionLessons.map((lesson) => {
                      const currentIndex = lessonNumber++;

                      const isFirstLesson = currentIndex === 0;
                      const isSelected =
                        selectedLesson?.id === lesson.id;

                      return (
                        <button
                          type="button"
                          key={lesson.id}
                          className={`student-course-lesson-item ${
                            isSelected ? "active" : ""
                          } ${
                            !isFirstLesson ? "locked" : ""
                          }`}
                          onClick={() =>
                            selectLesson(lesson, currentIndex)
                          }
                          disabled={!isFirstLesson}
                        >
                          <span className="student-course-lesson-item-icon">
                            {isFirstLesson ? (
                              isSelected ? (
                                <Play size={16} />
                              ) : (
                                <CheckCircle2 size={16} />
                              )
                            ) : (
                              <Lock size={16} />
                            )}
                          </span>

                          <span className="student-course-lesson-item-info">
                            <strong>{lesson.title}</strong>

                            <small>
                              <Clock size={12} />
                              {lesson.duration_minutes || 0} min
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function StudentCoursePage() {
  return (
    <Suspense
      fallback={
        <div className="student-course-state">
          <Loader2
            className="student-course-spinner"
            size={34}
          />
          <p>Loading your course...</p>
        </div>
      }
    >
      <StudentCourseContent />
    </Suspense>
  );
}
