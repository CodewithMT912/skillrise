
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Plus,
  Trash2,
  Video,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2,
  ArrowLeft,
  Play,
  X,
  ClipboardList,
} from "lucide-react";
import Link from "next/link";

import { createClient } from "@/lib/supabase";
import LessonQuizManager from "./LessonQuizManager";
import "../../styles/admin/CourseManager.css";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  level: string;
  instructor: string;
  thumbnail_url: string | null;
  status: "draft" | "published";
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

// Convert normal YouTube URLs into embed URLs.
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

function getErrorMessage(err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err
  ) {
    return String(err.message);
  }

  return "Something went wrong.";
}

export default function CourseManager({ slug }: { slug: string }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionDescription, setSectionDescription] = useState("");
  const [showSectionForm, setShowSectionForm] = useState(false);

  const [activeSection, setActiveSection] = useState<string | null>(null);

  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDescription, setLessonDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [duration, setDuration] = useState("0");

  const [expandedSections, setExpandedSections] = useState<string[]>([]);
  const [playingLesson, setPlayingLesson] = useState<string | null>(null);

  // Controls which lesson's quiz manager is open.
  const [managingQuizLesson, setManagingQuizLesson] = useState<string | null>(
    null
  );

  const fetchCourseData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .single();

      if (courseError) throw courseError;

      setCourse(courseData as Course);

      const { data: sectionData, error: sectionError } = await supabase
        .from("course_sections")
        .select("*")
        .eq("course_id", courseData.id)
        .order("position", { ascending: true });

      if (sectionError) throw sectionError;

      const loadedSections = (sectionData || []) as Section[];
      setSections(loadedSections);

      if (loadedSections.length === 0) {
        setLessons([]);
        return;
      }

      const sectionIds = loadedSections.map((section) => section.id);

      const { data: lessonData, error: lessonError } = await supabase
        .from("lessons")
        .select("*")
        .in("section_id", sectionIds)
        .order("position", { ascending: true });

      if (lessonError) throw lessonError;

      setLessons((lessonData || []) as Lesson[]);
    } catch (err: unknown) {
      console.error("Course manager error:", err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchCourseData();
  }, [fetchCourseData]);

  // Add section
  const addSection = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!course || !sectionTitle.trim()) return;

    setSaving(true);
    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase.from("course_sections").insert({
        course_id: course.id,
        title: sectionTitle.trim(),
        description: sectionDescription.trim() || null,
        position: sections.length + 1,
      });

      if (error) throw error;

      setSectionTitle("");
      setSectionDescription("");
      setShowSectionForm(false);

      await fetchCourseData();
      alert("Section added successfully!");
    } catch (err: unknown) {
      console.error("Section creation error:", err);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // Add lecture
  const addLesson = async (
    e: React.FormEvent<HTMLFormElement>,
    sectionId: string
  ) => {
    e.preventDefault();

    if (!lessonTitle.trim() || !videoUrl.trim()) {
      setError("Please enter a lecture title and video URL.");
      return;
    }

    try {
      const parsedUrl = new URL(videoUrl.trim());

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      setError("Please enter a valid video URL, including https://");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const supabase = createClient();

      const sectionLessons = lessons.filter(
        (lesson) => lesson.section_id === sectionId
      );

      const { error } = await supabase.from("lessons").insert({
        section_id: sectionId,
        title: lessonTitle.trim(),
        description: lessonDescription.trim() || null,
        video_url: videoUrl.trim(),
        duration_minutes: Math.max(0, Number(duration) || 0),
        position: sectionLessons.length + 1,
      });

      if (error) throw error;

      setLessonTitle("");
      setLessonDescription("");
      setVideoUrl("");
      setDuration("0");
      setActiveSection(null);

      await fetchCourseData();
      alert("Lecture added successfully!");
    } catch (err: unknown) {
      console.error("Lecture creation error:", err);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // Delete section
  const deleteSection = async (section: Section) => {
    if (!window.confirm(`Delete "${section.title}" and all its lectures?`)) {
      return;
    }

    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("course_sections")
        .delete()
        .eq("id", section.id);

      if (error) throw error;

      setPlayingLesson(null);
      setManagingQuizLesson(null);

      await fetchCourseData();
    } catch (err: unknown) {
      console.error("Section deletion error:", err);
      setError(getErrorMessage(err));
    }
  };

  // Delete lecture
  const deleteLesson = async (lesson: Lesson) => {
    if (!window.confirm(`Delete lecture "${lesson.title}"?`)) return;

    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("lessons")
        .delete()
        .eq("id", lesson.id);

      if (error) throw error;

      if (playingLesson === lesson.id) {
        setPlayingLesson(null);
      }

      if (managingQuizLesson === lesson.id) {
        setManagingQuizLesson(null);
      }

      await fetchCourseData();
    } catch (err: unknown) {
      console.error("Lecture deletion error:", err);
      setError(getErrorMessage(err));
    }
  };

  const toggleSection = (id: string) => {
    setExpandedSections((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  if (loading) {
    return (
      <div className="course-manager-loading">
        <Loader2 className="course-manager-spinner" size={30} />
        <p>Loading course manager...</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="course-manager-page">
        <div className="course-manager-error">
          {error || "Course not found."}
        </div>

        <Link href="/admin/courses" className="course-manager-back">
          <ArrowLeft size={17} /> Back to Courses
        </Link>
      </div>
    );
  }

  return (
    <div className="course-manager-page">
      <div className="course-manager-top">
        <Link href="/admin/courses" className="course-manager-back">
          <ArrowLeft size={17} /> Back to Courses
        </Link>

        <span className={`course-manager-status ${course.status}`}>
          {course.status}
        </span>
      </div>

      <div className="course-manager-heading">
        {course.thumbnail_url && (
          <img
            src={course.thumbnail_url}
            alt={course.title}
            className="course-manager-thumbnail"
          />
        )}

        <div>
          <span className="course-manager-eyebrow">
            COURSE MANAGEMENT
          </span>

          <h1>{course.title}</h1>
          <p>{course.description}</p>

          <div className="course-manager-details">
            <span>{course.instructor}</span>
            <span>{course.level}</span>
            <span>{course.category}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="course-manager-error">
          {error}
        </div>
      )}

      <div className="course-manager-summary">
        <div>
          <BookOpen size={22} />
          <span>Sections</span>
          <strong>{sections.length}</strong>
        </div>

        <div>
          <Video size={22} />
          <span>Total Lectures</span>
          <strong>{lessons.length}</strong>
        </div>
      </div>

      <div className="course-manager-content">
        <div className="course-manager-section-heading">
          <div>
            <h2>Course Curriculum</h2>
            <p>Organize your course into sections and lectures.</p>
          </div>

          <button
            type="button"
            className="course-manager-primary-btn"
            onClick={() => setShowSectionForm(!showSectionForm)}
          >
            <Plus size={18} /> Add Section
          </button>
        </div>

        {showSectionForm && (
          <form className="course-manager-form" onSubmit={addSection}>
            <h3>Create New Section</h3>

            <label>Section Title</label>
            <input
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              placeholder="e.g. HTML Fundamentals"
              required
            />

            <label>Description</label>
            <textarea
              value={sectionDescription}
              onChange={(e) => setSectionDescription(e.target.value)}
              placeholder="What will students learn in this section?"
              rows={3}
            />

            <div className="course-manager-form-actions">
              <button
                type="button"
                className="course-manager-cancel-btn"
                onClick={() => setShowSectionForm(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="course-manager-primary-btn"
                disabled={saving}
              >
                {saving ? "Saving..." : "Create Section"}
              </button>
            </div>
          </form>
        )}

        {sections.length === 0 ? (
          <div className="course-manager-empty">
            <BookOpen size={40} />
            <h3>No sections yet</h3>
            <p>Create your first section to start adding lectures.</p>
          </div>
        ) : (
          <div className="course-manager-sections">
            {sections.map((section, index) => {
              const sectionLessons = lessons.filter(
                (lesson) => lesson.section_id === section.id
              );

              const expanded = expandedSections.includes(section.id);

              return (
                <div className="course-manager-section" key={section.id}>
                  <div className="course-manager-section-top">
                    <button
                      type="button"
                      className="course-manager-section-toggle"
                      onClick={() => toggleSection(section.id)}
                    >
                      {expanded ? (
                        <ChevronUp size={20} />
                      ) : (
                        <ChevronDown size={20} />
                      )}

                      <span className="course-manager-section-number">
                        {index + 1}
                      </span>

                      <span className="course-manager-section-info">
                        <strong>{section.title}</strong>
                        <small>{sectionLessons.length} Lectures</small>
                      </span>
                    </button>

                    <button
                      type="button"
                      className="course-manager-delete-btn"
                      onClick={() => deleteSection(section)}
                      title="Delete section"
                      aria-label={`Delete ${section.title}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  {expanded && (
                    <div className="course-manager-section-body">
                      {section.description && (
                        <p className="course-manager-section-description">
                          {section.description}
                        </p>
                      )}

                      {sectionLessons.map((lesson, lessonIndex) => {
                        const embedUrl = getYouTubeEmbedUrl(lesson.video_url);
                        const isPlaying = playingLesson === lesson.id;
                        const isManagingQuiz =
                          managingQuizLesson === lesson.id;

                        return (
                          <div key={lesson.id}>
                            <div className="course-manager-lesson">
                              <div className="course-manager-lesson-icon">
                                <Video size={19} />
                              </div>

                              <div className="course-manager-lesson-info">
                                <strong>
                                  {lessonIndex + 1}. {lesson.title}
                                </strong>

                                <small>
                                  <Clock size={13} />
                                  {lesson.duration_minutes} minutes
                                </small>
                              </div>

                              <button
                                type="button"
                                className="course-manager-watch-link"
                                onClick={() =>
                                  setPlayingLesson(
                                    isPlaying ? null : lesson.id
                                  )
                                }
                                disabled={!embedUrl}
                                title={
                                  embedUrl
                                    ? "Play video inside SkillRise"
                                    : "This URL is not a supported YouTube video"
                                }
                              >
                                {isPlaying ? (
                                  <>
                                    <X size={15} /> Close
                                  </>
                                ) : (
                                  <>
                                    <Play size={15} /> Play Video
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                className="course-manager-watch-link"
                                onClick={() =>
                                  setManagingQuizLesson(
                                    isManagingQuiz ? null : lesson.id
                                  )
                                }
                              >
                                <ClipboardList size={15} />
                                {isManagingQuiz ? "Close Quiz" : "Manage Quiz"}
                              </button>

                              <button
                                type="button"
                                className="course-manager-delete-btn"
                                onClick={() => deleteLesson(lesson)}
                                title="Delete lecture"
                                aria-label={`Delete ${lesson.title}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>

                            {isPlaying && embedUrl && (
                              <div className="course-manager-video-player">
                                <iframe
                                  src={embedUrl}
                                  title={lesson.title}
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                  referrerPolicy="strict-origin-when-cross-origin"
                                  allowFullScreen
                                />
                              </div>
                            )}

                            {isManagingQuiz && (
                              <LessonQuizManager
                                lessonId={lesson.id}
                                lessonTitle={lesson.title}
                              />
                            )}
                          </div>
                        );
                      })}

                      {activeSection === section.id ? (
                        <form
                          className="course-manager-form lesson-form"
                          onSubmit={(e) => addLesson(e, section.id)}
                        >
                          <h3>Add New Lecture</h3>

                          <label>Lecture Title</label>
                          <input
                            value={lessonTitle}
                            onChange={(e) => setLessonTitle(e.target.value)}
                            placeholder="e.g. Introduction to HTML"
                            required
                          />

                          <label>Lecture Description</label>
                          <textarea
                            value={lessonDescription}
                            onChange={(e) =>
                              setLessonDescription(e.target.value)
                            }
                            placeholder="What will students learn?"
                            rows={3}
                          />

                          <label>YouTube Video URL</label>
                          <input
                            type="url"
                            value={videoUrl}
                            onChange={(e) => setVideoUrl(e.target.value)}
                            placeholder="https://www.youtube.com/watch?v=..."
                            required
                          />

                          {videoUrl && (
                            <p className="course-manager-video-hint">
                              {getYouTubeEmbedUrl(videoUrl)
                                ? "Valid YouTube video link."
                                : "Enter a valid YouTube video URL."}
                            </p>
                          )}

                          <label>Duration (minutes)</label>
                          <input
                            type="number"
                            min="0"
                            value={duration}
                            onChange={(e) => setDuration(e.target.value)}
                          />

                          <div className="course-manager-form-actions">
                            <button
                              type="button"
                              className="course-manager-cancel-btn"
                              onClick={() => setActiveSection(null)}
                            >
                              Cancel
                            </button>

                            <button
                              type="submit"
                              className="course-manager-primary-btn"
                              disabled={saving}
                            >
                              {saving ? "Saving..." : "Save Lecture"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="course-manager-add-lesson"
                          onClick={() => {
                            setActiveSection(section.id);
                            setError("");
                          }}
                        >
                          <Plus size={17} /> Add Lecture
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
