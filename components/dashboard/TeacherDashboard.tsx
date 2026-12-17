"use client";

import { useEffect, useState } from "react";
import type {
  TeacherStudentStatusStats,
  TeacherTestDifficultyStats,
  TeacherTotalStats,
} from "@/app/lib/dashboard";
import { dashboardGridClass } from "./student/StudentDashboardSkeleton";
import { ProgressBars } from "./teacher/ProgressBars";
import { TestArea } from "./teacher/TestArea";
import TotalStats from "./teacher/TotalStats";
import { CourseRecord, CourseListResponse } from "@/app/lib/courses";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "../ui/select";
import { Label } from "../ui/label";
import StudentPointsTable from "../lessons/StudentPointsTable";
import DeadlinePassedTable from "./teacher/DeadlinePassedTable";
import EnrollmentList from "@/components/enrollments/EnrollmentList";
import { useSession } from "next-auth/react";

export default function TeacherDashboard() {
  const [stats, setStats] = useState<TeacherStudentStatusStats | null>(null);
  const [totalStats, setTotalStats] = useState<TeacherTotalStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totalError, setTotalError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [testStats, setTestStats] = useState<TeacherTestDifficultyStats | null>(
    null,
  );
  const [testLoading, setTestLoading] = useState(false);
  const { data: session } = useSession();
  const [testError, setTestError] = useState<string | null>(null);
  const taughtCourses = courses.filter((course) =>
    course.instructors.some(
      (instructor) => instructor.userId === Number(session?.user?.id),
    ),
  );
  const courseSelectItems = taughtCourses.map((course) => ({
    value: course.slug,
    label: course.name,
  }));

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/dashboard/teacher/students");
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить статистику";
          throw new Error(message);
        }
        if (!cancelled) setStats(body as TeacherStudentStatusStats);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Не удалось загрузить статистику",
          );
        }
      }
    }

    async function loadTotal() {
      try {
        const response = await fetch("/api/dashboard/teacher/total");
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить сводку";
          throw new Error(message);
        }
        if (!cancelled) setTotalStats(body as TeacherTotalStats);
      } catch (err) {
        if (!cancelled) {
          setTotalError(
            err instanceof Error ? err.message : "Не удалось загрузить сводку",
          );
        }
      }
    }

    async function loadCourses() {
      const response = await fetch("/api/course?limit=100&enrolled=true");
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error("Не удалось загрузить курсы");
      }
      if (!body) {
        setCourses([]);
        return;
      }
      const items = (body as CourseListResponse).items as CourseRecord[];
      setCourses(items);
      const taught = items.filter((course) =>
        course.instructors.some(
          (instructor) => instructor.userId === Number(session?.user?.id),
        ),
      );
      if (taught.length > 0) {
        setSelectedCourse(taught[0].slug);
      }
    }

    void load();
    void loadTotal();
    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!selectedCourse) {
      setTestStats(null);
      setTestError(null);
      return;
    }

    let cancelled = false;

    async function loadTests() {
      setTestLoading(true);
      setTestError(null);
      try {
        const response = await fetch(
          `/api/dashboard/teacher/tests?course=${encodeURIComponent(selectedCourse!)}`,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить статистику тестов";
          throw new Error(message);
        }
        if (!cancelled) setTestStats(body as TeacherTestDifficultyStats);
      } catch (err) {
        if (!cancelled) {
          setTestStats(null);
          setTestError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить статистику тестов",
          );
        }
      } finally {
        if (!cancelled) setTestLoading(false);
      }
    }

    void loadTests();
    return () => {
      cancelled = true;
    };
  }, [selectedCourse]);

  return (
    <div className={dashboardGridClass}>
      <div className="flex flex-col gap-4">
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : (
          <ProgressBars stats={stats} isAdmin={false} />
        )}
        {totalError ? (
          <p className="text-sm text-destructive">{totalError}</p>
        ) : totalStats ? (
          <TotalStats {...totalStats} />
        ) : null}
      </div>
      <div className="flex flex-col gap-4">
        <div className="w-full p-4">
          <Label className="mb-2">Выберите курс</Label>
          <Select
            value={selectedCourse}
            onValueChange={setSelectedCourse}
            items={courseSelectItems}
          >
            <SelectTrigger className="w-full max-w-xs">
              <SelectValue placeholder="Выберите курс" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {taughtCourses.map((course) => (
                  <SelectItem
                    key={course.id}
                    value={course.slug}
                    label={course.name}
                    className="truncate"
                  >
                    <span className="truncate">{course.name}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {testError ? (
          <p className="text-sm text-destructive">{testError}</p>
        ) : (
          <TestArea stats={testStats} loading={testLoading} />
        )}
        {selectedCourse && <StudentPointsTable courseSlug={selectedCourse} className="mt-4" />}
        {selectedCourse && <DeadlinePassedTable courseSlug={selectedCourse} />}
        {selectedCourse &&  <div className="my-4">
          <EnrollmentList courseId={courses.find(course => course.slug === selectedCourse)?.id} />
        </div>}
      </div>
    </div>
  );
}
