"use client";

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardFooter,
  CardHeader,
  CardTitle,
  CardContent
} from "@/components/ui/card"
import { CourseDto, CourseListQuery } from "@/app/lib/courses"
import { CourseLevelValues } from "@/lib/models"
import { useRouter } from "next/navigation";
import { Star, StarOff, StarHalf, Clock, Unlock, Lock } from 'lucide-react';
import { cn } from "@/lib/utils";

export function CourseCard({
  course,
  action,
  updateFilters,
  isEnrolled,
  onRestore,
}: {
  course: CourseDto;
  action?: string;
  updateFilters: (filters: { tag?: string } & CourseListQuery) => void;
  isEnrolled?: boolean;
  onRestore?: () => void;
}) {
  const router = useRouter();
  let imageFile: string;
  if (course.coverFile?.url) {
    const filename =
      typeof course.coverFile?.url === "string"
        ? course.coverFile?.url.split(/[/\\]/).pop()
        : undefined;
    imageFile = filename
      ? `/api/uploads/${encodeURIComponent(filename)}`
      : "/images/course-placeholder.jpeg";
  } else {
    imageFile = "/images/course-placeholder.jpeg";
  }
  const levelLabel = course.level ? CourseLevelValues[course.level] : "Без уровня";
  const duration = course.durationSeconds
    ? formatDuration(course.durationSeconds)
    : "не указано";

  function formatDuration(seconds: number) {
    const hours = Math.floor(seconds / 3600);
    return `${hours}ч`;
  }

  function goToCourse(toLearn: boolean) {
    if (toLearn && isEnrolled) {
      router.push(`/course/${course.slug}/learn`);
      return;
    }
    router.push(`/course/${course.slug}`);
  }

  function restoreCourse() {
    onRestore?.();
  }

  return (
    <Card
      className="h-full relative mx-auto w-full max-w-sm pt-0 cursor-pointer"
      onClick={() => goToCourse(true)}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 aspect-video dark:bg-black/35" />
      <img
        src={imageFile}
        alt={course.coverFile?.originalName || "Курс обложка"}
        className={cn("relative z-20 aspect-video w-full object-cover ", course.deletedAt && "bg-muted/50")}
      />
      <CardHeader className="flex flex-col gap-3">
        <CardAction className="flex items-center flex-wrap gap-1">
          {course.publishedAt === null ? (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Черновик
            </Badge>
          ) : (
            ""
          )}
          {course.deletedAt && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Удалён {new Date(course.deletedAt).toLocaleDateString("ru-RU")}
            </Badge>
          )}
          {course.category?.slug && (
            <Badge
              variant="outline"
              onClick={(event) => {
                event.stopPropagation();
                updateFilters({ category: course.category?.slug });
              }}
            >
              {course.category?.name}
            </Badge>
          )}
          <Badge
            variant="secondary"
            onClick={(event) => {
              event.stopPropagation();
              updateFilters({ level: course.level });
            }}
          >
            {levelLabel}
          </Badge>
        </CardAction>
        <CardTitle className="text-lg">{course.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col flex-1">
        {action !== "edit" && <p className="text-zinc-500 dark:text-zinc-300 text-sm">
          <span className="underline mr-1">Преподаватель:</span>
          {course.instructors.length > 0
            ? course.instructors
                .map((item) =>
                  [item.user.surname, item.user.name, item.user.patronymic]
                    .filter(Boolean)
                    .join(" "),
                )
                .join(", ")
            : "не указан"}
        </p>}
        <div className="flex items-center gap-3 mt-auto pt-2">
          <div className="flex items-center gap-1">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{duration}</span>
          </div>
          <div className="flex items-center gap-1">
            {course.needEnrollment ? (
              <Lock className="w-4 h-4 text-muted-foreground" />
            ) : (
              <Unlock className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="text-sm text-muted-foreground">
              {course.needEnrollment ? "Нужна регистрация" : "Без регистрации"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3">
          {course.tags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="text-xs capitalize bg-muted cursor-pointer text-muted-foreground hover:bg-muted hover:text-muted-foreground"
              onClick={(event) => {
                event.stopPropagation();
                updateFilters({ tag });
              }}
            >
              {tag}
            </Badge>
          ))}
        </div>
      </CardContent>
      <CardFooter className="gap-3">
        {!action && <Button
          className="flex-1"
          onClick={(event) => {
            event.stopPropagation();
            goToCourse(false);
          }}
        >
          Посмотреть курс
        </Button>}
        {action === "edit" && <Button
          className="flex-1"
          onClick={(event) => {
            event.stopPropagation();
            router.push(`/editor?courseId=${course.id}`);
          }}
        >
          Редактировать
        </Button>}
        {action === "restore" && <Button
          className="flex-1"
          onClick={(event) => {
            event.stopPropagation();
            restoreCourse();
          }}
        >
          Восстановить
        </Button>}
        <div className="flex items-center gap-2">
          {course.rating && course.rating > 0 ? (
            <Star className="w-4 h-4 text-yellow-500" />
          ) : course.rating && course.rating > 4 ? (
            <StarHalf className="w-4 h-4 text-yellow-500" />
          ) : (
            <StarOff className="w-4 h-4 text-zinc-500" />
          )}
          <p
            className={`text-sm ${course.rating && course.rating > 0 ? "text-yellow-500" : "text-zinc-500"}`}
          >
            {course.rating || 0}
          </p>
        </div>
      </CardFooter>
    </Card>
  );
}
