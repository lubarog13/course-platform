"use client";

import { useCallback, useEffect, useState } from "react";
import type { CoursePartDto } from "@/app/lib/courseParts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import PointsTable from "../../lessons/PointsTable";

type PartsResponse = {
  parts?: CoursePartDto[];
  courseName?: string;
  error?: string;
};

type PartRow = {
  id: number;
  name: string;
  completed: boolean;
  progress: number;
  earnedPoints: number;
  maxPoints: number;
  completedLessons: number;
  totalLessons: number;
  deadline: Date | string | null;
};

function formatDeadline(deadline: Date | string | null) {
  if (!deadline) return "—";
  const date = deadline instanceof Date ? deadline : new Date(deadline);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU");
}

function deadlineClass(row: PartRow) {
  if (!row.deadline || row.completed) return "text-muted-foreground";
  const date = row.deadline instanceof Date ? row.deadline : new Date(row.deadline);
  if (Number.isNaN(date.getTime())) return "text-muted-foreground";
  return date.getTime() < Date.now() ? "text-destructive" : "text-muted-foreground";
}

function toPartRows(parts: CoursePartDto[]): PartRow[] {
  return parts.map((part) => {
    const totalLessons = part.lessons.length;
    const completedLessons = part.lessons.filter(
      (lesson) => lesson.userProgress?.completed,
    ).length;
    const maxPoints = part.lessons.reduce(
      (sum, lesson) => sum + (lesson.points ?? 0),
      0,
    );
    const earnedPoints = part.lessons.reduce(
      (sum, lesson) => sum + (lesson.userProgress?.points ?? 0),
      0,
    );
    const progress =
      part.userProgress?.progress ??
      (totalLessons > 0
        ? Math.round((completedLessons / totalLessons) * 100)
        : 0);

    return {
      id: part.id,
      name: part.name,
      completed: Boolean(part.userProgress?.completed) || progress >= 100,
      progress,
      earnedPoints,
      maxPoints,
      completedLessons,
      totalLessons,
      deadline: part.userProgress?.deadline ?? null,
    };
  });
}

export default function CoursePoints({ courseSlug }: { courseSlug: string }) {
  const [courseParts, setCourseParts] = useState<CoursePartDto[]>([]);
  const [courseName, setCourseName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadParts = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/course/${encodeURIComponent(courseSlug)}/parts`,
          { signal },
        );
        const body = (await response.json().catch(() => null)) as PartsResponse | null;
        if (!response.ok) {
          throw new Error(body?.error ?? "Не удалось загрузить части курса");
        }
        setCourseParts(body?.parts ?? []);
        setCourseName(body?.courseName ?? null);
      } catch (err) {
        if (signal?.aborted) return;
        setCourseParts([]);
        setCourseName(null);
        setError(
          err instanceof Error ? err.message : "Не удалось загрузить части курса",
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [courseSlug],
  );

  useEffect(() => {
    const abortController = new AbortController();
    void loadParts(abortController.signal);
    return () => abortController.abort();
  }, [loadParts]);

  const rows = toPartRows(courseParts);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Части курса</CardTitle>
        <CardDescription>
          {courseName ?? "Прогресс и баллы по модулям"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            В курсе пока нет частей
          </p>
        ) : (
          <PointsTable courseParts={courseParts} />
        )}
      </CardContent>
    </Card>
  );
}
