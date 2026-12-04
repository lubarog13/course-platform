"use client";

import Link from "next/link";
import { Clock, FileBadge, X } from "lucide-react";
import type { CourseTableItem as CourseTableRow } from "@/app/lib/dashboard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function hasActiveCertificate(
  certificate: CourseTableRow["certificate"],
): boolean {
  return certificate != null && certificate.revokedAt == null;
}

export function CourseTableItem({ item }: { item: CourseTableRow }) {
  const isDeadlinePassed =
    item.deadline != null && new Date(item.deadline).getTime() < Date.now();
  const showCertificate = hasActiveCertificate(item.certificate);
  const isExpired =
    item.status === "expired" ||
    (isDeadlinePassed && item.status !== "completed");

  return (
    <Link
      href={`/courses/${item.slug}`}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem_2.5rem]"
    >
      <div className="min-w-0 flex flex-col gap-0.5">
        <h3 className="truncate text-sm font-medium">{item.name}</h3>
        <p className="text-xs text-muted-foreground">
          Дедлайн:{" "}
          <span
            className={cn(
              isDeadlinePassed && item.status !== "completed"
                ? "text-destructive"
                : "text-foreground",
            )}
          >
            {item.deadline
              ? new Date(item.deadline).toLocaleDateString("ru-RU")
              : "не установлен"}
          </span>
        </p>
      </div>

      <div
        className={cn(
          "text-sm tabular-nums sm:text-center",
          item.status === "completed"
            ? "text-green-600 dark:text-green-500"
            : "text-foreground",
        )}
      >
        {item.earnedPoints}/{item.maxPoints}
      </div>

      <div className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground sm:justify-center">
        <Clock className="size-3.5 shrink-0" />
        {item.timeSpent} мин
      </div>

      <div className="flex items-center justify-end gap-1 sm:justify-center">
        {showCertificate ? (
          <FileBadge
            className="size-4 text-chart-2"
            aria-label="Сертификат получен"
          />
        ) : null}
        {isExpired ? (
          <X className="size-4 text-destructive" aria-label="Срок истёк" />
        ) : null}
      </div>
    </Link>
  );
}

export function CourseTable({ items }: { items: CourseTableRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Мои курсы</CardTitle>
        <CardDescription>Баллы, время обучения и статусы</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Нет записанных курсов
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            <div className="mb-1 hidden grid-cols-[minmax(0,1fr)_7rem_6.5rem_2.5rem] gap-x-3 p-2 text-xs text-muted-foreground sm:grid">
              <span>Курс</span>
              <span className="text-center">Баллы</span>
              <span className="text-center">Время</span>
              <span className="sr-only">Статус</span>
            </div>
            {items.map((item) => (
              <CourseTableItem key={item.id} item={item} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
