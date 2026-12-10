
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  Search,
  RefreshCw,
  ClipboardList,
  CheckCircle2,
  Clock,
  Plus,
} from "lucide-react";

import { createClient } from "@/lib/supabase";
import "../../styles/admin/FinalExamCourses.css";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string;
};

type FinalExam = {
  id: string;
  course_id: string;
  title: string;
  passing_score: number;
  max_attempts: number;
  is_published: boolean;
};

export default function FinalExamCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [exams, setExams] = useState<FinalExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data: courseData, error: courseError } =
        await supabase
          .from("courses")
          .select("id, title, slug, description, thumbnail_url, status")
          .order("created_at", { ascending: false });

      if (courseError) throw courseError;

      const loadedCourses = (courseData || []) as Course[];
      setCourses(loadedCourses);

      if (loadedCourses.length === 0) {
        setExams([]);
        return;
      }

      const courseIds = loadedCourses.map((course) => course.id);

      const { data: examData, error: examError } =
        await supabase
          .from("course_final_exams")
          .select("id, course_id, title, passing_score, max_attempts, is_published")
          .in("course_id", courseIds);

      if (examError) throw examError;

      setExams((examData || []) as FinalExam[]);
    } catch (err) {
      console.error("Final exam loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load final exams."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(search.toLowerCase())
  );

  const publishedExams = exams.filter(
    (exam) => exam.is_published
  ).length;

  return (
    <div className="final-exam-page">
      <div className="final-exam-heading">
        <div>
          <span className="final-exam-eyebrow">
            ASSESSMENT MANAGEMENT
          </span>
          <h1>Final Exam Management</h1>
          <p>
            Create and manage final examinations for your courses.
          </p>
        </div>
      </div>

      <div className="final-exam-stats">
        <div className="final-exam-stat">
          <div className="final-exam-stat-icon blue">
            <BookOpen size={22} />
          </div>
          <div>
            <span>Total Courses</span>
            <strong>{courses.length}</strong>
          </div>
        </div>

        <div className="final-exam-stat">
          <div className="final-exam-stat-icon green">
            <CheckCircle2 size={22} />
          </div>
          <div>
            <span>Published Exams</span>
            <strong>{publishedExams}</strong>
          </div>
        </div>

        <div className="final-exam-stat">
          <div className="final-exam-stat-icon orange">
            <ClipboardList size={22} />
          </div>
          <div>
            <span>Total Exams</span>
            <strong>{exams.length}</strong>
          </div>
        </div>
      </div>

      <div className="final-exam-toolbar">
        <div className="final-exam-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search courses..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <button
          type="button"
          onClick={fetchData}
          disabled={loading}
          className="final-exam-refresh"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="final-exam-error">{error}</div>
      )}

      {loading ? (
        <div className="final-exam-empty">
          Loading courses and examinations...
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="final-exam-empty">
          <BookOpen size={36} />
          <h3>No courses found</h3>
          <p>Create a course or try another search.</p>
        </div>
      ) : (
        <div className="final-exam-grid">
          {filteredCourses.map((course) => {
            const exam = exams.find(
              (item) => item.course_id === course.id
            );

            return (
              <article
                className="final-exam-card"
                key={course.id}
              >
                <div className="final-exam-card-image">
                  {course.thumbnail_url ? (
                    <img
                      src={course.thumbnail_url}
                      alt={course.title}
                    />
                  ) : (
                    <GraduationCap size={38} />
                  )}
                </div>

                <div className="final-exam-card-content">
                  <span className="final-exam-course-label">
                    {course.status}
                  </span>

                  <h3>{course.title}</h3>

                  <p>
                    {course.description ||
                      "Manage the final examination for this course."}
                  </p>

                  {exam ? (
                    <div className="final-exam-details">
                      <div>
                        <CheckCircle2 size={15} />
                        <span>
                          {exam.is_published
                            ? "Published"
                            : "Draft"}
                        </span>
                      </div>

                      <div>
                        <ClipboardList size={15} />
                        <span>
                          Passing score: {exam.passing_score}%
                        </span>
                      </div>

                      <div>
                        <Clock size={15} />
                        <span>
                          {exam.max_attempts} attempts
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="final-exam-not-created">
                      <Clock size={16} />
                      No final exam created yet
                    </div>
                  )}

                  <Link
                    href={`/admin/final-exams/${course.slug}`}
                    className="final-exam-manage-btn"
                  >
                    {exam ? (
                      <>
                        <ClipboardList size={17} />
                        Manage Exam
                      </>
                    ) : (
                      <>
                        <Plus size={17} />
                        Create Final Exam
                      </>
                    )}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
