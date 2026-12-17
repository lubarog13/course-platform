"use client";

import { useEffect, useState } from "react";
import type {
  TeacherStudentStatusStats,
  TeacherTestDifficultyStats,
} from "@/app/lib/dashboard";
import { dashboardGridClass } from "./student/StudentDashboardSkeleton";
import { ProgressBars } from "./teacher/ProgressBars";
import { TestArea } from "./teacher/TestArea";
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

export default function TeacherDashboard() {
  const [stats, setStats] = useState<TeacherStudentStatusStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [testStats, setTestStats] = useState<TeacherTestDifficultyStats | null>(
    null,
  );
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const courseSelectItems = courses.map((course) => ({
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
      setCourses((body as CourseListResponse).items as CourseRecord[]);
      if ((body as CourseListResponse).items.length > 0) {
        setSelectedCourse((body as CourseListResponse).items[0].slug);
      }
    }

    void load();
    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, []);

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
                {courses.map((course) => (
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
        {/* Таблица отстающих студентов */}
        {/* Таблица прохождения студентов */}
        {/* Список заявок на курс */}
      </div>
    </div>
  );
}
