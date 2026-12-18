import type { CoursePart, Lesson, Role, UserLesson } from "@prisma/client";

import {
  asOptionalInt,
  asOptionalString,
  asRequiredId,
  asRequiredInt,
  asRequiredString,
  requireObject,
} from "@/app/lib/api";
import { prisma } from "@/app/lib/prisma";
import { isCourseStaff } from "@/app/lib/enrollment";
import { refreshCourseEnrollmentsProgress } from "@/app/lib/lessons";
import { deriveCoursePartPublishStatus } from "@/app/lib/coursePartPublish";

export {
  coursePartPublishLabel,
  deriveCoursePartPublishStatus,
  type CoursePartPublishStatus,
} from "@/app/lib/coursePartPublish";

export type LessonDto = Pick<Lesson, "id" | "name" | "description" | "sortOrder" | "type" | "points" | "durationSeconds" | "required"> & {
  publishedAt?: Date | string | null;
  userProgress?: Pick<UserLesson, "completed" | "points"> | null;
};

export type CoursePartDto = CoursePart & {
  lessons: LessonDto[];
  /** Вычисляется по урокам: у части нет своего publishedAt. */
  publishedAt?: Date | null;
  lessonCount?: number;
  unpublishedLessonCount?: number;
  userProgress?: {
    completed: boolean;
    progress: number;
    deadline: Date | null;
  } | null;
};

export type CoursePartExtendedDto = CoursePartDto & {
  course: {
    id: number;
    name: string;
  };
};

export function coursePartsFromSql(response: any[]): CoursePartDto[] {
  const result = [] as CoursePartDto[];
  let counter = -1;
  for (const [index, item] of response.entries()) {
    if (index === 0 || item["course_part_id"] !== response[index - 1]["course_part_id"]) {
      result.push({
        id: item["course_part_id"],
        name: item["name"],
        description: item["description"],
        sortOrder: item["sort_order"],
        createdAt: item["created_at"],
        updatedAt: item["updated_at"],
        deletedAt: item["deleted_at"],
        courseId: item["course_id"],
        deadlineDays: item["deadline_days"],
        lessons: [],
        userProgress:
          item["part_completed"] != null || item["part_progress"] != null || item["part_deadline"] != null
            ? {
                completed: Boolean(item["part_completed"]),
                progress: Number(item["part_progress"] ?? 0),
                deadline: item["part_deadline"] != null ? new Date(item["part_deadline"]) : null,
              }
            : null,
      });
      counter++;
    }
    if (item["lesson_id"] != null) {
      result[counter].lessons.push({
        id: item["lesson_id"],
        name: item["lesson_name"],
        description: item["lesson_description"],
        sortOrder: item["lesson_sort_order"],
        type: item["lesson_type"],
        points: item["lesson_points"],
        durationSeconds: item["lesson_duration_seconds"],
        required: item["lesson_required"],
        publishedAt: item["lesson_published_at"] != null ? new Date(item["lesson_published_at"]) : null,
        userProgress:
          item["user_completed"] != null || item["user_points"] != null
            ? {
                completed: Boolean(item["user_completed"]),
                points: Number(item["user_points"] ?? 0),
              }
            : null,
      });
    }
  }
  for (const part of result) {
    Object.assign(part, deriveCoursePartPublishStatus(part.lessons));
  }
  return result;
}

export type CoursePartWriteData = {
  courseId?: number;
  name?: string;
  description?: string | null;
  sortOrder?: number;
  deadlineDays?: number | null;
};

export type CoursePartEditData = {
  id?: number;
  name?: string;
  description?: string | null;
  sortOrder?: number;
  deadlineDays?: number | null;
  publishedAt?: Date | string | null;
  lessonCount?: number;
  unpublishedLessonCount?: number;
};

export function parseCoursePartBody(
  body: unknown,
  mode: "create" | "update",
): CoursePartWriteData {
  const raw = requireObject(body);
  const name =
    mode === "create"
      ? asRequiredString(raw.name, "name")
      : asOptionalString(raw.name, "name") ?? undefined;
  const description = asOptionalString(raw.description, "description");
  const sortOrder =
    mode === "create"
      ? asRequiredInt(raw.sortOrder, "sortOrder", 0)
      : asOptionalInt(raw.sortOrder, "sortOrder", 0);
  const courseId =
    mode === "create"
      ? asRequiredId(raw.courseId, "courseId")
      : asOptionalIdNullable(raw.courseId, "courseId");
  const deadlineDays = asOptionalInt(raw.deadlineDays, "deadlineDays", 0);

  return {
    ...(courseId !== undefined && courseId !== null ? { courseId } : {}),
    ...(name !== undefined && name !== null ? { name } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(sortOrder !== undefined && sortOrder !== null ? { sortOrder } : {}),
    ...(deadlineDays !== undefined ? { deadlineDays } : {}),
  };
}

function asOptionalIdNullable(
  value: unknown,
  field: string,
): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return asRequiredId(value, field);
}

export async function findCoursePart(id: number, showDeleted: boolean = false, showDrafts: boolean = false) {
  return prisma.coursePart.findFirst({
    where: { id, deletedAt: showDeleted ? undefined : null },
    include: {
      lessons: {
        where: { deletedAt: showDeleted ? undefined : null, publishedAt: showDrafts ? undefined : { not: null } },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          sortOrder: true,
          type: true,
          points: true,
          durationSeconds: true,
          publishedAt: true,
        },
      },
    },
  });
}

export async function listCourseParts(courseId: number | null, userId: number | null) {
  return prisma.coursePart.findMany({
    where: {
      ...(courseId !== null ? { courseId } : {}),
      ...(userId !== null ? { course: { instructors: { some: { userId } } } } : {}),
      deletedAt: null,
    },
    orderBy: { sortOrder: "asc" },
    include: {
      lessons: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          sortOrder: true,
          type: true,
          points: true,
          durationSeconds: true,
          publishedAt: true,
        },
      },
      course: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

async function coursePartHasStudentFootprint(partId: number) {
  const lessons = await prisma.lesson.findMany({
    where: { coursePartId: partId, deletedAt: null },
    select: { id: true },
  });
  const lessonIds = lessons.map((lesson) => lesson.id);

  const [progress, attempts, partActivity] = await Promise.all([
    lessonIds.length
      ? prisma.userLesson.count({
          where: {
            lessonId: { in: lessonIds },
            OR: [
              { completed: true },
              { lastAccessedAt: { not: null } },
              { timeSpentSeconds: { gt: 0 } },
              { videoProgressSeconds: { gt: 0 } },
              { points: { gt: 0 } },
            ],
          },
        })
      : Promise.resolve(0),
    lessonIds.length
      ? prisma.testAttempt.count({
          where: { lessonId: { in: lessonIds } },
        })
      : Promise.resolve(0),
    prisma.userCoursePart.count({
      where: {
        coursePartId: partId,
        OR: [
          { completed: true },
          { progress: { gt: 0 } },
          { lastAccessedAt: { not: null } },
        ],
      },
    }),
  ]);

  return progress > 0 || attempts > 0 || partActivity > 0;
}

export type DeleteCoursePartResult =
  | { deleted: true; id: number; deletedAt: Date }
  | {
      deleted: false;
      canUnpublish: boolean;
      message: string;
    };

/**
 * Soft-delete части курса вместе с её уроками.
 * Черновик курса / часть без опубликованных уроков / без студенческого следа — сразу.
 * Если опубликованные уроки части уже проходили — только unpublish.
 */
export async function deleteCoursePart(
  partId: number,
  actor: { id: number; role: Role },
): Promise<DeleteCoursePartResult> {
  const part = await prisma.coursePart.findFirst({
    where: { id: partId, deletedAt: null },
    select: {
      id: true,
      courseId: true,
      course: { select: { publishedAt: true, deletedAt: true } },
      lessons: {
        where: { deletedAt: null },
        select: { id: true, publishedAt: true, required: true },
      },
    },
  });

  if (!part || part.course.deletedAt) {
    throw new Error("Часть курса не найдена", { cause: "not_found" });
  }

  const staff = await isCourseStaff(part.courseId, actor.id, actor.role);
  if (!staff) {
    throw new Error("Нет прав на удаление части курса", { cause: "forbidden" });
  }

  const coursePublished = part.course.publishedAt != null;
  const hasPublishedLessons = part.lessons.some((lesson) => lesson.publishedAt != null);
  const hasFootprint = await coursePartHasStudentFootprint(partId);

  if (
    actor.role !== "admin" &&
    coursePublished &&
    hasPublishedLessons &&
    hasFootprint
  ) {
    return {
      deleted: false,
      canUnpublish: true,
      message:
        "Уроки этой части уже проходили студенты. Снимите часть с публикации вместо удаления.",
    };
  }

  if (actor.role !== "admin" && coursePublished && hasFootprint) {
    const requiredLessonIds = part.lessons
      .filter((lesson) => lesson.required)
      .map((lesson) => lesson.id);
    if (requiredLessonIds.length > 0) {
      const certificates = await prisma.certificate.count({
        where: { revokedAt: null, userCourse: { courseId: part.courseId } },
      });
      if (certificates > 0) {
        return {
          deleted: false,
          canUnpublish: hasPublishedLessons,
          message: hasPublishedLessons
            ? "В части есть обязательные уроки, связанные с выданными сертификатами. Снимите часть с публикации вместо удаления."
            : "В части есть обязательные уроки, связанные с выданными сертификатами, удалить её нельзя.",
        };
      }
    }
  }

  const deletedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.coursePart.update({
      where: { id: partId },
      data: { deletedAt },
    });
    await tx.lesson.updateMany({
      where: { coursePartId: partId, deletedAt: null },
      data: { deletedAt },
    });
  });
  await refreshCourseEnrollmentsProgress(part.courseId);

  return { deleted: true, id: partId, deletedAt };
}

/** Скрывает часть от студентов: снимает с публикации все её уроки. */
export async function unpublishCoursePart(
  partId: number,
  actor: { id: number; role: Role },
) {
  const part = await prisma.coursePart.findFirst({
    where: { id: partId, deletedAt: null },
    select: {
      id: true,
      courseId: true,
      course: { select: { deletedAt: true } },
    },
  });

  if (!part || part.course.deletedAt) {
    throw new Error("Часть курса не найдена", { cause: "not_found" });
  }

  const staff = await isCourseStaff(part.courseId, actor.id, actor.role);
  if (!staff) {
    throw new Error("Нет прав на редактирование части курса", {
      cause: "forbidden",
    });
  }

  await prisma.lesson.updateMany({
    where: { coursePartId: partId, deletedAt: null, publishedAt: { not: null } },
    data: { publishedAt: null },
  });
  await refreshCourseEnrollmentsProgress(part.courseId);

  return findCoursePart(partId, false, true);
}
