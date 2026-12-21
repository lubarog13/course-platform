"use client";

import { useCallback, useEffect, useState } from "react";
import type { CourseListResponse } from "@/app/lib/courses";
import { Empty, EmptyContent, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { CourseCard } from "@/components/courses/CourseCard";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";

const PAGE_LIMIT = 10;

function DeletedCoursesSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Удалённые курсы</h2>
      <div className="flex gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index} className="w-full max-w-sm">
            <CardContent>
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="mt-2 h-20" />
            </CardContent>
            <CardFooter>
              <Skeleton className="h-9 w-full" />
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DeletedCoursesList() {
  const [data, setData] = useState<CourseListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [restoringId, setRestoringId] = useState<number | null>(null);

  const loadCourses = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
        sort: "deletedAt",
        order: "desc",
      });
      const response = await fetch(
        `/api/dashboard/admin/deleted-courses?${params}`,
        { signal },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Не удалось загрузить удалённые курсы";
        throw new Error(message);
      }
      if (!body || typeof body !== "object" || !("items" in body)) {
        throw new Error("Не удалось загрузить удалённые курсы");
      }
      setData(body as CourseListResponse);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof Error ? err.message : "Не удалось загрузить удалённые курсы",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const controller = new AbortController();
    void loadCourses(controller.signal);
    return () => controller.abort();
  }, [loadCourses]);

  const restoreCourse = async (courseId: number) => {
    setRestoringId(courseId);
    try {
      const response = await fetch(
        `/api/dashboard/admin/deleted-courses/${courseId}/restore`,
        { method: "POST" },
      );
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.add({
          title: "Ошибка",
          description: body?.error ?? "Не удалось восстановить курс",
          type: "error",
        });
        return;
      }
      toast.add({
        title: "Курс восстановлен",
        description: "Курс снова доступен",
        type: "success",
      });
      if ((data?.items.length ?? 0) <= 1 && page > 1) {
        setPage((current) => current - 1);
        return;
      }
      await loadCourses();
    } catch {
      toast.add({
        title: "Ошибка",
        description: "Не удалось восстановить курс",
        type: "error",
      });
    } finally {
      setRestoringId(null);
    }
  };

  if (loading && !data) {
    return <DeletedCoursesSkeleton />;
  }

  if (error) {
    return <Empty className="border border-dashed">
    <EmptyContent className="items-start">
        <EmptyTitle className="text-left text-lg font-bold">Ошибка</EmptyTitle>
        <EmptyDescription className="text-left text-sm text-muted-foreground">
            {error}
        </EmptyDescription>
    </EmptyContent>
    </Empty>
  }

  if (!data?.items.length) {
    return <Empty className="border border-dashed items-start">
    <EmptyContent className="items-start">
        <EmptyTitle className="text-left text-lg font-bold">Нет удалённых курсов</EmptyTitle>
        <EmptyDescription className="text-left text-sm text-muted-foreground">
            На платформе нет удалённых курсов
        </EmptyDescription>
    </EmptyContent>
    </Empty>
  }

  const from = (data.page - 1) * data.limit + 1;
  const to = Math.min(data.page * data.limit, data.total);

  return (
    <div className="flex flex-col gap-4 mt-2 border-t pt-4">
      <h2 className="text-xl font-bold">Удалённые курсы</h2>
      <div className="flex flex-col gap-3">
      <Carousel className="w-full">
      <CarouselContent className="-ml-1">
        {data.items.map((course) => (
          <CarouselItem key={course.id} className="sm:basis-1/2 pl-1 lg:basis-1/3">
            <div className="p-1">
              <CourseCard
                course={course}
                action="restore"
                updateFilters={() => {}}
                onRestore={() => {
                  if (restoringId == null) void restoreCourse(course.id);
                }}
              />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
    <div className="flex flex-col items-center gap-3">
        <p className="text-muted-foreground text-sm">
          {from}–{to} из {data.total}
        </p>
        {data.pageCount > 1 && (
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  text="Назад"
                  aria-disabled={data.page <= 1 || loading}
                  className={
                    data.page <= 1 || loading
                      ? "pointer-events-none opacity-50"
                      : undefined
                  }
                  onClick={(event) => {
                    event.preventDefault();
                    if (data.page > 1 && !loading) {
                      setPage((current) => current - 1);
                    }
                  }}
                />
              </PaginationItem>
              {Array.from({ length: data.pageCount }, (_, index) => index + 1).map(
                (pageNumber) => (
                  <PaginationItem key={pageNumber}>
                    <PaginationLink
                      href="#"
                      isActive={pageNumber === data.page}
                      onClick={(event) => {
                        event.preventDefault();
                        if (!loading) setPage(pageNumber);
                      }}
                    >
                      {pageNumber}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  text="Вперёд"
                  aria-disabled={data.page >= data.pageCount || loading}
                  className={
                    data.page >= data.pageCount || loading
                      ? "pointer-events-none opacity-50"
                      : undefined
                  }
                  onClick={(event) => {
                    event.preventDefault();
                    if (data.page < data.pageCount && !loading) {
                      setPage((current) => current + 1);
                    }
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </div>
      </div>
    </div>
  );
}
