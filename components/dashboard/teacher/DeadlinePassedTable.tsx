"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  TeacherDeadlineFilter,
  TeacherDeadlineSort,
  TeacherDeadlineStudentItem,
  TeacherDeadlineStudentsPage,
} from "@/app/lib/dashboard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { MessageCircle } from "lucide-react";

const FILTER_OPTIONS: { value: TeacherDeadlineFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "upcoming", label: "Скоро дедлайн (≤ 2 дн.)" },
  { value: "overdue", label: "Только просроченные" },
];

const SORT_OPTIONS: { value: TeacherDeadlineSort; label: string }[] = [
  { value: "deadline", label: "По сроку сдачи" },
  { value: "name", label: "По имени" },
];

function studentName(user: TeacherDeadlineStudentItem["user"]) {
  return [user.surname, user.name, user.patronymic].filter(Boolean).join(" ");
}

function formatDeadlineDate(deadline: string) {
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDelta(deadline: string, isOverdue: boolean) {
  const diffMs = Math.abs(new Date(deadline).getTime() - Date.now());
  const totalMinutes = Math.max(1, Math.round(diffMs / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  let span: string;
  if (days > 0) {
    span = hours > 0 ? `${days} дн. ${hours} ч.` : `${days} дн.`;
  } else if (hours > 0) {
    span = minutes > 0 ? `${hours} ч. ${minutes} мин.` : `${hours} ч.`;
  } else {
    span = `${minutes} мин.`;
  }

  return isOverdue ? `Просрочено на ${span}` : `Осталось ${span}`;
}

export default function DeadlinePassedTable({
  courseSlug,
  className,
}: {
  courseSlug: string;
  className?: string;
}) {
  const [filter, setFilter] = useState<TeacherDeadlineFilter>("all");
  const [sort, setSort] = useState<TeacherDeadlineSort>("deadline");
  const [items, setItems] = useState<TeacherDeadlineStudentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 20;

  const load = useCallback(
    async (
      nextOffset: number,
      nextFilter: TeacherDeadlineFilter,
      nextSort: TeacherDeadlineSort,
      signal?: AbortSignal,
    ) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          course: courseSlug,
          filter: nextFilter,
          sort: nextSort,
          limit: String(limit),
          offset: String(nextOffset),
        });
        const response = await fetch(
          `/api/dashboard/teacher/deadlines?${params.toString()}`,
          { signal },
        );
        const body = (await response.json().catch(() => null)) as
          | (TeacherDeadlineStudentsPage & { error?: string })
          | null;
        if (!response.ok) {
          throw new Error(body?.error ?? "Не удалось загрузить дедлайны");
        }
        setItems(body?.items ?? []);
        setTotal(body?.total ?? 0);
        setOffset(body?.offset ?? nextOffset);
      } catch (err) {
        if (signal?.aborted) return;
        setItems([]);
        setTotal(0);
        setError(err instanceof Error ? err.message : "Ошибка загрузки");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [courseSlug],
  );

  useEffect(() => {
    const abortController = new AbortController();
    void load(0, filter, sort, abortController.signal);
    return () => abortController.abort();
  }, [load, filter, sort]);

  const handleRemind = useCallback(async (studentId: number, partId: number) => {
    const response = await fetch(`/api/dashboard/teacher/deadlines/${studentId}/remind`, {
      method: "POST",
      body: JSON.stringify({ studentId, partId }),
    });
    if (!response.ok) {
        toast.add({
          title: "Не удалось отправить напоминание",
          description: "Не удалось отправить напоминание студенту",
          type: "error",
        });
        return;
    }
    const body = await response.json();
    if (body.error) {
        toast.add({
          title: "Не удалось отправить напоминание",
          description: body.error,
          type: "error",
        });
        return;
    }
    toast.add({
      title: "Напоминание отправлено",
      description: "Напоминание отправлено студенту",
      type: "success",
    });
    void load(0, filter, sort);
  }, [load, filter, sort]);

  return (
    <Card className={className}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Дедлайны по тестам</CardTitle>
          <CardDescription>
            Просроченные и со сроком сдачи менее 2 дней
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filter}
            onValueChange={(value) => {
              if (value) setFilter(value as TeacherDeadlineFilter);
            }}
            items={FILTER_OPTIONS}
          >
            <SelectTrigger className="w-[210px]">
              <SelectValue placeholder="Фильтр" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {FILTER_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    label={opt.label}
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            value={sort}
            onValueChange={(value) => {
              if (value) setSort(value as TeacherDeadlineSort);
            }}
            items={SORT_OPTIONS}
          >
            <SelectTrigger className="w-[175px]">
              <SelectValue placeholder="Сортировка" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    label={opt.label}
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        {loading && items.length === 0 ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Нет студентов с просроченным или ближайшим дедлайном по тестам
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Студент</TableHead>
                  <TableHead>Тест</TableHead>
                  <TableHead>Дедлайн</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-[220px] whitespace-normal font-medium">
                      <div>{studentName(row.user)}</div>
                      <div className="text-xs font-normal text-muted-foreground">
                        {row.user.email}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[220px] whitespace-normal">
                      <div className="font-medium">{row.lessonName}</div>
                      <div className="text-xs text-muted-foreground">
                        {row.partName}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {formatDeadlineDate(row.deadline)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-sm font-medium",
                        row.isOverdue
                          ? "text-destructive"
                          : "text-amber-600 dark:text-amber-500",
                      )}
                    >
                      {formatDelta(row.deadline, row.isOverdue)}
                    </TableCell>
                    <TableCell>
                      <Button size="sm" onClick={() => handleRemind(row.user.id, row.partId)}>
                        <MessageCircle className="h-4 w-4" /> Напомнить
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {total > limit && (
              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || offset <= 0}
                  onClick={() =>
                    void load(Math.max(0, offset - limit), filter, sort)
                  }
                >
                  Назад
                </Button>
                <span className="text-xs text-muted-foreground">
                  {offset + 1}–{Math.min(offset + limit, total)} из {total}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || offset + limit >= total}
                  onClick={() => void load(offset + limit, filter, sort)}
                >
                  Далее
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
