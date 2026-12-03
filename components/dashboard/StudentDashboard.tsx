"use client";

import { useEffect, useState } from "react";
import type { CoursePieStats } from "@/app/lib/dashboard";
import { CoursesPie } from "./student/CoursesPie";
import {
  dashboardGridClass,
  StudentDashboardSkeleton,
} from "./student/StudentDashboardSkeleton";

export default function StudentDashboard() {
  const [stats, setStats] = useState<CoursePieStats | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        if (!cancelled) setStats(body as CoursePieStats);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Не удалось загрузить статистику",
          );
        }
      }
    }

    void load();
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
          <CoursesPie stats={stats} />
        ) : null}
      </div>
      <div className="flex flex-col gap-4">
        {/* Список курсов с прогрессом и дедлайном */}
        {/* Bar chart со временем в курсах */}
        {/* Выбор курса */}
        {/* Подробная информация о тестах на курсе */}
      </div>
    </div>
  );
}
