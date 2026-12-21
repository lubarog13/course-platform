"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { LessonFullDto } from "@/app/lib/lessons";
import LessonEdit from "../lessons/LessonEdit";
import Loading from "../layout/loading";
import NotFound from "../layout/not-found";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import type { CourseFullDto } from "@/app/lib/courses";
import CourseEdit from "../courses/CourseEdit";
import ErrorView from "../layout/error-view";
import { COURSE_DEFAULT_DESCRIPTION } from "@/lib/consts";
import { Toggle } from "../ui/toggle";
import { CourseGrid } from "../courses/CourseGrid";

function createDefaultLesson(overrides?: Partial<LessonFullDto>): LessonFullDto {
  return {
    id: -1,
    name: "",
    description: "",
    textContent: "",
    type: "text",
    video: null,
    attachment: null,
    attachmentId: null,
    coursePartId: null,
    sortOrder: 1,
    videoId: null,
    points: 0,
    durationSeconds: null,
    timeLimitSeconds: null,
    passingScore: null,
    reviewEnabled: true,
    manualGrading: false,
    maxAttempts: null,
    publishedAt: null,
    required: false,
    deletedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    testQuestions: [],
    ...overrides,
  };
}

function createDefaultCourse(teacherId: number): CourseFullDto {
  return {
    id: -1,
    name: "",
    description: COURSE_DEFAULT_DESCRIPTION,
    tags: [],
    categoryId: null,
    deadlineDays: null,
    needEnrollment: false,
    durationSeconds: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    publishedAt: null,
    deletedAt: null,
    slug: "",
    language: "ru",
    level: "beginner",
    coverFile: null,
    coverFileId: null,
    rating: null,
    ratingCount: 0,
    courseParts: [],
    certificateTemplate: null,
    certificateProgress: 100,
    teachers:[{id: -1, createdAt: new Date(0), userId: teacherId, courseId: -1, role: "owner", user: {id: teacherId, name: "", surname: "", patronymic: null, email: "", role: "teacher", createdAt: new Date(0), updatedAt: new Date(0), deletedAt: null, userDetails: null, phone: null, emailVerifiedAt: null, signatureId: null, avatarFileId: null}}],
  };
}

export default function EditorView({ certificateTemplates }: { certificateTemplates: string[] }) {
  const [lesson, setLesson] = useState<LessonFullDto | null>(null);
  const [course, setCourse] = useState<CourseFullDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, status } = useSession();

  const lessonIdParam = searchParams?.get("lessonId");
  const courseIdParam = searchParams?.get("courseId");
  const coursePartIdParam = searchParams?.get("coursePartId");
  const type = searchParams?.get("type") ?? "";
  const lessonId = lessonIdParam && /^\d+$/.test(lessonIdParam) ? Number(lessonIdParam) : -1;
  const courseId = courseIdParam && /^\d+$/.test(courseIdParam) ? Number(courseIdParam) : -1;
  const coursePartId = coursePartIdParam && /^\d+$/.test(coursePartIdParam) ? Number(coursePartIdParam) : undefined;
  const userId = useMemo(() => {
    if (status !== "authenticated" || !session?.user?.id) return null;
    const parsed = Number(session.user.id);
    return Number.isFinite(parsed) ? parsed : null;
  }, [session?.user?.id, status]);

  useEffect(() => {
    if (status === "loading") return;

    if (status !== "authenticated") {
      router.push("/auth/signin");
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setLesson(null);
    setCourse(null);

    const run = async () => {
      try {
        if (lessonId === -1 && courseId === -1) {
          if (type === "lesson") {
            const coursePartIdRaw = searchParams?.get("coursePartId");
            const sortOrderRaw = searchParams?.get("sortOrder");
            setLesson(
              createDefaultLesson({
                coursePartId:
                  coursePartIdRaw && /^\d+$/.test(coursePartIdRaw)
                    ? Number(coursePartIdRaw)
                    : undefined,
                sortOrder:
                  sortOrderRaw && /^\d+$/.test(sortOrderRaw)
                    ? Number(sortOrderRaw)
                    : 1,
              }),
            );
            return;
          }
          if (type === "course") {
            setCourse(createDefaultCourse(userId ?? 0));
            return;
          }
          return;
        }

        if (lessonId === -1 && courseId > 0) {
          const res = await fetch(`/api/course/${courseId}`, {
            signal: controller.signal,
          });
          if (res.status === 401) {
            setError("Этот курс доступен только для преподавателей");
            return;
          }
          if (!res.ok) {
            throw new Error("Не удалось загрузить курс");
          }
          const data = (await res.json()) as CourseFullDto & {
            parts?: CourseFullDto["courseParts"];
          };
          setCourse({
            ...data,
            courseParts: data.courseParts ?? data.parts ?? [],
          });
          return;
        }

        const res = await fetch(
          `/api/lesson/${lessonId}?includeCorrect=1&testIsTeacher=1`,
          { signal: controller.signal },
        );
        if (res.status === 401) {
          setError("Этот раздел доступен только для преподавателей");
          return;
        }
        if (!res.ok) {
          throw new Error("Не удалось загрузить урок");
        }
        setLesson((await res.json()) as LessonFullDto);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Ошибка загрузки");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void run();
    return () => controller.abort();
  }, [lessonId, courseId, type, status, router, searchParams]);

  if (status === "loading" || loading) {
    return <Loading text="Загрузка материала..." />;
  }

  if (userId === null) {
    return <ErrorView title="Ошибка доступа" text="Этот раздел доступен только для преподавателей" type="access_denied" showReloadButton={false} showBackButton={true} />;
  }

  return (
    <div className="py-2">
      {!error && lesson ? (
        <LessonEdit
          key={`lesson-${lesson.id < 1 ? "new" : lesson.id}`}
          lesson={lesson}
          isNew={lesson.id < 1}
          onSaved={(saved) => {
            setLesson(saved);
            // Не делаем replace при том же lessonId — иначе effect
            // сбрасывает урок и LessonEdit теряет статус «Сохранено».
            if (saved.id > 0 && saved.id !== lessonId) {
              router.replace(`/editor?lessonId=${saved.id}`);
            }
          }}
          onDeleted={(_lessonId, courseId) => {
            setLesson(null);
            if (courseId) {
              router.replace(`/editor?courseId=${courseId}`);
              return;
            }
            router.replace("/editor");
          }}
          userId={userId}
        />
      ) : !error && course ? (
        <CourseEdit
          key={`course-${course.id < 1 ? "new" : course.id}`}
          course={course}
          isNew={course.id < 1}
          onSaved={(saved) => {
            setCourse(saved);
            // Не делаем replace при том же courseId — иначе effect
            // сбрасывает курс и CourseEdit теряет статус «Сохранено».
            if (saved.id > 0 && saved.id !== courseId) {
              router.replace(`/editor?courseId=${saved.id}`);
            }
          }}
          userId={userId}
          certificateTemplates={certificateTemplates}
          partsOnly={type === "coursePart"}
          partId={coursePartId ?? undefined}
        />
      ) : (
        
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
          {error && (
            <div className="border border-border rounded-lg p-4 bg-destructive/5 text-destructive border-destructive">
              {error}
            </div>)}
          <h2 className="text-2xl font-bold">Создайте новый</h2>
          <div className="flex gap-2">
            <a href="/editor?type=lesson"><Toggle size="lg" variant="outline"  value="lesson">Урок</Toggle></a>
            <a href="/editor?type=course"><Toggle size="lg" variant="outline" value="course">Курс</Toggle></a>
          </div>
          <h2 className="text-2xl font-bold">Или выберите существующий курс</h2>
          <CourseGrid action="edit" />
          </div>
      )}
    </div>
  );
}
