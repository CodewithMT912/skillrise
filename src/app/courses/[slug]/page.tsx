
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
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

  const fetchCourse = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      setIsLoggedIn(Boolean(user));

      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch published course
      const { data: courseData, error: courseError } =
        await supabase
          .from("courses")
          .select("*")
          .eq("slug", slug)
          .eq("status", "published")
          .single();

      if (courseError) {
        throw courseError;
      }

      setCourse(courseData as Course);

      // Fetch course sections
      const { data: sectionData, error: sectionError } =
        await supabase
          .from("course_sections")
          .select("*")
          .eq("course_id", courseData.id)
          .order("position", { ascending: true });

      if (sectionError) {
        throw sectionError;
      }

      const loadedSections = (sectionData || []) as Section[];

      setSections(loadedSections);

      if (loadedSections.length === 0) {
        setLessons([]);
        setSelectedLesson(null);
        return;
      }

      // Fetch lessons
      const sectionIds = loadedSections.map(
        (section) => section.id
      );

      const { data: lessonData, error: lessonError } =
        await supabase
          .from("lessons")
          .select("*")
          .in("section_id", sectionIds)
          .order("position", { ascending: true });

      if (lessonError) {
        throw lessonError;
      }

      const loadedLessons = (lessonData || []) as Lesson[];

      setLessons(loadedLessons);

      // Temporary rule: only the first lesson is selectable.
      // Sequential unlocking will be connected to Supabase progress.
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

  const selectLesson = (
    lesson: Lesson,
    index: number
  ) => {
    // Temporary interface rule:
    // Only the first lesson can currently be opened.
    if (index !== 0) {
      return;
    }

    setSelectedLesson(lesson);
  };

  if (loading) {
    return (
      <div className="student-course-state">
        <Loader2
          className="student-course-spinner"
          size={34}
        />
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

        <p>
          Please log in to access your course and lessons.
        </p>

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

        <Link
          href="/courses"
          className="student-course-back"
        >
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
              {course.level && (
                <span>{course.level}</span>
              )}

              {course.instructor && (
                <span>
                  Instructor: {course.instructor}
                </span>
              )}

              <span>
                <BookOpen size={15} />
                {lessons.length} lessons
              </span>
            </div>
          </div>
        </header>

        {/* Main Course Layout */}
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
                  (lesson) =>
                    lesson.section_id === section.id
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

                      const isFirstLesson =
                        currentIndex === 0;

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
                            selectLesson(
                              lesson,
                              currentIndex
                            )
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

// Suspense wrapper for Next.js prerendering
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
