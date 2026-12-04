"use client";

import { useEffect, useState } from "react";
import type { StudentCourseDashboardStats } from "@/app/lib/dashboard";
import { CoursesPie } from "./student/CoursesPie";
import { ProgressBars } from "./student/ProgressBars";
import { ProgressFull } from "./student/ProgressFull";
import {
  dashboardGridClass,
  StudentDashboardSkeleton,
} from "./student/StudentDashboardSkeleton";
import { CourseTable } from "./student/CourseTableItem";
import type { CourseListResponse, CourseRecord } from "@/app/lib/courses";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
} from "@/components/ui/select";
import CoursePoints from "./student/CoursePoints";

export default function StudentDashboard() {
  const [stats, setStats] = useState<StudentCourseDashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const courseSelectItems = courses.map((course) => ({
    value: course.slug,
    label: course.name,
  }));
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/dashboard/student/courses");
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
        if (!cancelled) setStats(body as StudentCourseDashboardStats);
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

  if (!stats && !error) {
    return <StudentDashboardSkeleton />;
  }

  return (
    <div className={dashboardGridClass}>
      <div className="flex flex-col gap-4">
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : stats ? (
          <>
            <CoursesPie stats={stats.pie} />
            <ProgressBars stats={stats.progress} />
          </>
        ) : null}
      </div>
      <div className="flex flex-col gap-4">
        {stats ? <ProgressFull stats={stats.courses} /> : null}
        {stats ? <CourseTable items={stats.courseTable} /> : null}
        <div className="w-full p-4">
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
        {selectedCourse ? <CoursePoints courseSlug={selectedCourse} /> : null}
        {/* Bar chart со временем в курсах */}
        {/* Выбор курса */}
        {/* Подробная информация о тестах на курсе */}
      </div>
    </div>
  );
}
