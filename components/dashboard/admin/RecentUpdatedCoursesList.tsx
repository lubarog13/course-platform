"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CourseListResponse } from "@/app/lib/courses";
import { Empty, EmptyContent, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { CourseCard } from "@/components/courses/CourseCard";
import { Skeleton } from "@/components/ui/skeleton";

const COURSES_LIMIT = 10;

function RecentUpdatedCoursesSkeleton() {
  return (
    <div className="flex flex-col gap-4 mt-2 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Последние обновлённые курсы</h2>
        <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
          Все курсы
        </Link>
      </div>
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

export function RecentUpdatedCoursesList() {
  const [data, setData] = useState<CourseListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourses() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          limit: String(COURSES_LIMIT),
          sort: "updatedAt",
          order: "desc",
        });
        const response = await fetch(`/api/course?${params}`, {
          signal: controller.signal,
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить курсы";
          throw new Error(message);
        }
        if (!body || typeof body !== "object" || !("items" in body)) {
          throw new Error("Не удалось загрузить курсы");
        }
        setData(body as CourseListResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Не удалось загрузить курсы",
        );
        setData(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCourses();
    return () => controller.abort();
  }, []);

  if (loading && !data) {
    return <RecentUpdatedCoursesSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4 mt-2 border-t pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Последние обновлённые курсы</h2>
          <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
            Все курсы
          </Link>
        </div>
        <Empty className="border border-dashed">
          <EmptyContent className="items-start">
            <EmptyTitle className="text-left text-lg font-bold">Ошибка</EmptyTitle>
            <EmptyDescription className="text-left text-sm text-muted-foreground">
              {error}
            </EmptyDescription>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  if (!data?.items.length) {
    return (
      <div className="flex flex-col gap-4 mt-2 border-t pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Последние обновлённые курсы</h2>
          <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
            Все курсы
          </Link>
        </div>
        <Empty className="border border-dashed items-start">
          <EmptyContent className="items-start">
            <EmptyTitle className="text-left text-lg font-bold">Нет курсов</EmptyTitle>
            <EmptyDescription className="text-left text-sm text-muted-foreground">
              На платформе пока нет курсов
            </EmptyDescription>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 mt-2 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Последние обновлённые курсы</h2>
        <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
          Все курсы
        </Link>
      </div>
      <Carousel className="w-full">
        <CarouselContent className="-ml-1">
          {data.items.map((course) => (
            <CarouselItem key={course.id} className="sm:basis-1/2 pl-1 lg:basis-1/3">
              <div className="p-1">
                <CourseCard course={course} updateFilters={() => {}} />
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  );
}
