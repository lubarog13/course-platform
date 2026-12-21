import type { EnrollmentStatus, Prisma, Role } from "@prisma/client";

import {
  asBoolean,
  asOptionalInt,
  asRequiredString,
  requireObject,
} from "@/app/lib/api";
import { USER_COURSE_STATUS_VALUES } from "@/app/lib/models";
import { prisma } from "@/app/lib/prisma";
import { UserCourse } from "@prisma/client";
import { isCourseCompleted } from "./certificate";

const STUDENT_ALLOWED_STATUSES = ["dropped"] as const;
const STAFF_ALLOWED_STATUSES = USER_COURSE_STATUS_VALUES;

export type EnrollmentUpdateData = {
  status?: EnrollmentStatus;
  progress?: number;
  deadline?: Date | null;
  endDate?: Date | null;
  lastAccessedAt?: Date | null;
};

export type UserCoursePartUpdateData = {
  completed?: boolean;
  progress?: number;
  deadline?: Date | null;
  endDate?: Date | null;
  lastAccessedAt?: Date | null;
};

export type UserLessonUpdateData = {
  completed?: boolean;
  completedAt?: Date | null;
  points?: number;
  timeSpentSeconds?: number;
  videoProgressSeconds?: number;
  lastAccessedAt?: Date | null;
};

export type EnrollmentDto =  UserCourse & {
  courseId: number;
  courseName: string;
  userId: number;
  userName: string;
  userSurname: string;
  userPatronymic: string | null;
};

export type EnrollmentListQuery = {
  page?: string | number | null;
  limit?: string | number | null;
  order?: string | null;
  sort?: string | null;
  courseId?: string | number | null;
  userId?: string | number | null;
  status?: string | null;
};

export type EnrollmentListResponse = {
  items: EnrollmentDto[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

function parseEnrollmentListInt(
  value: string | number | null | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function toEnrollmentDto(
  enrollment: UserCourse & {
    course: { id: number; name: string };
    user: {
      id: number;
      name: string;
      surname: string;
      patronymic: string | null;
    };
  },
): EnrollmentDto {
  return {
    ...enrollment,
    courseId: enrollment.course.id,
    userId: enrollment.user.id,
    courseName: enrollment.course.name,
    userName: enrollment.user.name,
    userSurname: enrollment.user.surname,
    userPatronymic: enrollment.user.patronymic,
  };
}

/** Список заявок/записей с пагинацией для admin / teacher / student. */
export async function listEnrollments(
  actor: { id: number; role: Role },
  query: EnrollmentListQuery = {},
): Promise<EnrollmentListResponse> {
  const limit = parseEnrollmentListInt(query.limit, 9, 1, 50);
  const page = parseEnrollmentListInt(query.page, 1, 1, 10_000);
  const offset = (page - 1) * limit;
  const order = query.order === "asc" ? "asc" : "desc";
  console.log("query", query);
  const statuses = query.status != null && query.status !== "" ? query.status.split(",").map((status) => asEnrollmentStatus(status, "status")) : null;
  console.log("statuses", statuses);
  const sort =
    query.sort === "updatedAt" || query.sort === "createdAt"
      ? query.sort
      : "createdAt";

  const filterUserId =
    query.userId != null && query.userId !== ""
      ? parseEnrollmentListInt(query.userId, 0, 1, 1_000_000_000)
      : null;
  const filterCourseId =
    query.courseId != null && query.courseId !== ""
      ? parseEnrollmentListInt(query.courseId, 0, 1, 1_000_000_000)
      : null;

  if (filterUserId != null && actor.role === "student") {
    throw new Error("Нет доступа к заявкам других пользователей", {
      cause: "no_access",
    });
  }

  const where: Prisma.UserCourseWhereInput = {};

  if (filterUserId != null) {
    where.userId = filterUserId;
  } else if (actor.role === "student") {
    where.userId = actor.id;
  }

  if (filterCourseId != null) {
    where.courseId = filterCourseId;
  }

  if (statuses != null) {
    where.status = { in: statuses };
  }

  if (actor.role === "teacher") {
    where.course = {
      instructors: { some: { userId: actor.id } },
    };
  } else if (actor.role !== "admin" && actor.role !== "student") {
    throw new Error("Нет доступа к списку заявок", { cause: "no_access" });
  }

  const include = {
    course: { select: { name: true, id: true } },
    user: {
      select: {
        name: true,
        surname: true,
        patronymic: true,
        id: true,
      },
    },
  } as const;

  const [rows, total] = await prisma.$transaction([
    prisma.userCourse.findMany({
      where,
      include,
      orderBy: { [sort]: order },
      skip: offset,
      take: limit,
    }),
    prisma.userCourse.count({ where }),
  ]);

  return {
    items: rows.map(toEnrollmentDto),
    total,
    page,
    limit,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

const COURSE_STUDENT_STATUSES = [
  "enrolled",
  "in_progress",
  "completed",
] as const;

export type CourseStudentProgressItem = {
  userId: number;
  enrollmentId: number;
  user: {
    id: number;
    name: string;
    surname: string;
    patronymic: string | null;
    email: string;
  };
  status: EnrollmentStatus;
  progress: number;
  completedLessons: number;
  totalLessons: number;
  earnedPoints: number;
  maxPoints: number;
  deadline: Date | null;
};

export type CourseStudentProgressPage = {
  items: CourseStudentProgressItem[];
  total: number;
  limit: number;
  offset: number;
  totalLessons: number;
  maxPoints: number;
};

function asOptionalDate(value: unknown, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`Поле ${field} должно быть датой`, { cause: "invalid" });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Поле ${field} должно быть корректной датой`, { cause: "invalid" });
  }
  return date;
}

function asEnrollmentStatus(value: unknown, field: string): EnrollmentStatus {
  const status = asRequiredString(value, field);
  if (!USER_COURSE_STATUS_VALUES.includes(status as (typeof USER_COURSE_STATUS_VALUES)[number])
    && status !== "pending") {
    throw new Error(
      `Поле ${field} должно быть одним из: pending, ${USER_COURSE_STATUS_VALUES.join(", ")}`,
      { cause: "invalid" }
    );
  }
  return status as EnrollmentStatus;
}

export function parseEnrollmentUpdateBody(body: unknown): EnrollmentUpdateData {
  const raw = requireObject(body);
  const data: EnrollmentUpdateData = {};

  if (raw.status !== undefined) {
    data.status = asEnrollmentStatus(raw.status, "status");
  }
  if (raw.progress !== undefined) {
    const progress = asOptionalInt(raw.progress, "progress", 0);
    if (progress != null && progress > 100) {
      throw new Error("Поле progress должно быть от 0 до 100");
    }
    data.progress = progress ?? undefined;
  }
  if (raw.deadline !== undefined) {
    data.deadline = asOptionalDate(raw.deadline, "deadline");
  }
  if (raw.endDate !== undefined) {
    data.endDate = asOptionalDate(raw.endDate, "endDate");
  }
  if (raw.lastAccessedAt !== undefined) {
    data.lastAccessedAt = asOptionalDate(raw.lastAccessedAt, "lastAccessedAt");
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Нет полей для обновления", { cause: "invalid" });
  }
  return data;
}

export function parseUserCoursePartUpdateBody(body: unknown): UserCoursePartUpdateData {
  const raw = requireObject(body);
  const data: UserCoursePartUpdateData = {};

  if (raw.completed !== undefined) {
    data.completed = asBoolean(raw.completed, "completed");
  }
  if (raw.progress !== undefined) {
    const progress = asOptionalInt(raw.progress, "progress", 0);
    if (progress != null && progress > 100) {
      throw new Error("Поле progress должно быть от 0 до 100");
    }
    data.progress = progress ?? undefined;
  }
  if (raw.deadline !== undefined) {
    data.deadline = asOptionalDate(raw.deadline, "deadline");
  }
  if (raw.endDate !== undefined) {
    data.endDate = asOptionalDate(raw.endDate, "endDate");
  }
  if (raw.lastAccessedAt !== undefined) {
    data.lastAccessedAt = asOptionalDate(raw.lastAccessedAt, "lastAccessedAt");
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Нет полей для обновления", { cause: "invalid" });
  }
  return data;
}

export function parseUserLessonUpdateBody(body: unknown): UserLessonUpdateData {
  const raw = requireObject(body);
  const data: UserLessonUpdateData = {};

  if (raw.completed !== undefined) {
    data.completed = asBoolean(raw.completed, "completed");
  }
  if (raw.completedAt !== undefined) {
    data.completedAt = asOptionalDate(raw.completedAt, "completedAt");
  }
  if (raw.points !== undefined) {
    data.points = asOptionalInt(raw.points, "points", 0) ?? undefined;
  }
  if (raw.timeSpentSeconds !== undefined) {
    data.timeSpentSeconds =
      asOptionalInt(raw.timeSpentSeconds, "timeSpentSeconds", 0) ?? undefined;
  }
  if (raw.videoProgressSeconds !== undefined) {
    data.videoProgressSeconds =
      asOptionalInt(raw.videoProgressSeconds, "videoProgressSeconds", 0) ??
      undefined;
  }
  if (raw.lastAccessedAt !== undefined) {
    data.lastAccessedAt = asOptionalDate(raw.lastAccessedAt, "lastAccessedAt");
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Нет полей для обновления", { cause: "invalid" });
  }
  return data;
}

export async function findEnrollment(id: number) {
  return prisma.userCourse.findUnique({
    where: { id },
    include: {
      course: {
        select: {
          id: true,
          name: true,
          needEnrollment: true,
          deadlineDays: true,
          instructors: { select: { userId: true } },
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          surname: true,
          email: true,
          role: true,
        },
      },
    },
  });
}

export async function isCourseStaff(courseId: number, userId: number, role: Role) {
  if (role === "admin") return true;
  if (role !== "teacher") return false;
  const instructor = await prisma.courseInstructor.findFirst({
    where: { courseId, userId },
    select: { id: true },
  });
  return instructor != null;
}

function parseCourseKey(id: string): { id: number } | { slug: string } {
  if (/^\d+$/.test(id)) return { id: Number(id) };
  return { slug: id };
}

/** Студенты курса с общим прогрессом и дедлайном (для преподавателя). */
export async function listCourseStudentsForTeacher(
  courseKey: string,
  actor: { id: number; role: Role },
  limit = 20,
  offset = 0,
): Promise<CourseStudentProgressPage> {
  const pageLimit = Math.min(100, Math.max(1, limit));
  const pageOffset = Math.max(0, offset);

  const course = await prisma.course.findFirst({
    where: { deletedAt: null, ...parseCourseKey(courseKey) },
    select: { id: true },
  });
  if (!course) {
    throw new Error("Курс не найден", { cause: "not_found" });
  }

  const staff = await isCourseStaff(course.id, actor.id, actor.role);
  if (!staff) {
    throw new Error("Нет доступа к списку студентов", { cause: "no_access" });
  }

  const lessonWhere = {
    deletedAt: null,
    publishedAt: { not: null },
    coursePart: { courseId: course.id, deletedAt: null },
  } as const;

  const [totals, total, enrollments] = await Promise.all([
    prisma.lesson.aggregate({
      where: lessonWhere,
      _count: { _all: true },
      _sum: { points: true },
    }),
    prisma.userCourse.count({
      where: {
        courseId: course.id,
        status: { in: [...COURSE_STUDENT_STATUSES] },
      },
    }),
    prisma.userCourse.findMany({
      where: {
        courseId: course.id,
        status: { in: [...COURSE_STUDENT_STATUSES] },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            surname: true,
            patronymic: true,
            email: true,
          },
        },
      },
      orderBy: [{ user: { surname: "asc" } }, { user: { name: "asc" } }],
      skip: pageOffset,
      take: pageLimit,
    }),
  ]);

  const totalLessons = totals._count._all;
  const maxPoints = totals._sum.points ?? 0;
  const userIds = enrollments.map((row) => row.userId);

  const [completedByUser, pointsByUser] = userIds.length
    ? await Promise.all([
        prisma.userLesson.groupBy({
          by: ["userId"],
          where: {
            userId: { in: userIds },
            completed: true,
            lesson: lessonWhere,
          },
          _count: { _all: true },
        }),
        prisma.userLesson.groupBy({
          by: ["userId"],
          where: {
            userId: { in: userIds },
            lesson: lessonWhere,
          },
          _sum: { points: true },
        }),
      ])
    : [[], []];

  const completedMap = new Map(
    completedByUser.map((row) => [row.userId, row._count._all]),
  );
  const pointsMap = new Map(
    pointsByUser.map((row) => [row.userId, row._sum.points ?? 0]),
  );

  return {
    items: enrollments.map((row) => {
      const completedLessons = completedMap.get(row.userId) ?? 0;
      const computedProgress =
        totalLessons > 0
          ? Math.round((completedLessons / totalLessons) * 100)
          : 0;
      return {
        userId: row.userId,
        enrollmentId: row.id,
        user: row.user,
        status: row.status,
        progress: Math.max(row.progress, computedProgress),
        completedLessons,
        totalLessons,
        earnedPoints: pointsMap.get(row.userId) ?? 0,
        maxPoints,
        deadline: row.deadline,
      };
    }),
    total,
    limit: pageLimit,
    offset: pageOffset,
    totalLessons,
    maxPoints,
  };
}

/**
 * Пересчитывает прогресс курса и его частей по пройденным урокам
 * и записывает его в UserCourse / UserCoursePart.
 * Доля: уроки с completed / все опубликованные неудалённые уроки курса.
 */
export async function refreshCourseProgress(userId: number, courseId: number) {
  const [parts, enrollment] = await Promise.all([
    prisma.coursePart.findMany({
      where: { courseId, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        lessons: {
          where: { deletedAt: null, publishedAt: { not: null } },
          select: { id: true },
        },
      },
    }),
    prisma.userCourse.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true, status: true, endDate: true },
    }),
  ]);
  if (!enrollment) return;

  const lessonIds = parts.flatMap((part) => part.lessons.map((lesson) => lesson.id));
  const completedRows = lessonIds.length
    ? await prisma.userLesson.findMany({
        where: { userId, lessonId: { in: lessonIds }, completed: true },
        select: { lessonId: true },
      })
    : [];
  const completedIds = new Set(completedRows.map((row) => row.lessonId));
  const done = lessonIds.filter((id) => completedIds.has(id)).length;
  const progress = lessonIds.length === 0 ? 0 : Math.round((done / lessonIds.length) * 100);

  const partRecords = await prisma.userCoursePart.findMany({
    where: { userId, coursePartId: { in: parts.map((part) => part.id) } },
    select: { id: true, coursePartId: true, endDate: true },
  });
  const partById = new Map(partRecords.map((row) => [row.coursePartId, row]));
  const now = new Date();
  const status = nextEnrollmentStatus(enrollment.status, progress);

  await prisma.$transaction(async (tx) => {
    for (const part of parts) {
      const record = partById.get(part.id);
      if (!record) continue;
      const partTotal = part.lessons.length;
      const partDone = part.lessons.filter((lesson) => completedIds.has(lesson.id)).length;
      const partProgress =
        partTotal === 0 ? 0 : Math.round((partDone / partTotal) * 100);
      const partCompleted = partTotal > 0 && partDone === partTotal;
      await tx.userCoursePart.update({
        where: { id: record.id },
        data: {
          progress: partProgress,
          completed: partCompleted,
          endDate: partCompleted ? (record.endDate ?? now) : null,
        },
      });
    }

    await tx.userCourse.update({
      where: { id: enrollment.id },
      data: {
        progress,
        ...(status
          ? {
              status,
              endDate:
                status === "completed"
                  ? (enrollment.endDate ?? now)
                  : enrollment.endDate,
            }
          : {}),
      },
    });
  });
}

/** Пересчитывает прогресс всех курсов студента, кроме отчисленных. */
export async function refreshStudentCourseProgress(userId: number) {
  const enrollments = await prisma.userCourse.findMany({
    where: { userId, status: { not: "dropped" } },
    select: { courseId: true },
  });
  for (const enrollment of enrollments) {
    await refreshCourseProgress(userId, enrollment.courseId);
  }
}

function nextEnrollmentStatus(
  status: EnrollmentStatus,
  progress: number,
): EnrollmentStatus | null {
  if (
    status === "pending" ||
    status === "dropped" ||
    status === "expired" ||
    status === "completed"
  ) {
    return null;
  }
  if (progress >= 100) return "completed";
  if (progress > 0 && status === "enrolled") return "in_progress";
  return null;
}

/** Создаёт UserCoursePart / UserLesson, если их ещё нет (при approve → enrolled). */
export async function ensureEnrollmentProgress(userId: number, courseId: number) {
  const courseParts = await prisma.coursePart.findMany({
    where: { courseId, deletedAt: null },
    include: {
      lessons: {
        where: { deletedAt: null },
        select: { id: true },
      },
    },
  });

  for (const coursePart of courseParts) {
    const deadlinePart = coursePart.deadlineDays
      ? new Date(Date.now() + coursePart.deadlineDays * 24 * 60 * 60 * 1000)
      : null;

    await prisma.userCoursePart.upsert({
      where: {
        userId_coursePartId: { userId, coursePartId: coursePart.id },
      },
      create: {
        userId,
        coursePartId: coursePart.id,
        deadline: deadlinePart,
      },
      update: {},
    });

    for (const lesson of coursePart.lessons) {
      await prisma.userLesson.upsert({
        where: {
          userId_lessonId: { userId, lessonId: lesson.id },
        },
        create: {
          userId,
          lessonId: lesson.id,
        },
        update: {},
      });
    }
  }
}

export async function updateEnrollment(
  id: number,
  actor: { id: number; role: Role },
  data: EnrollmentUpdateData,
) {
  const enrollment = await findEnrollment(id);
  if (!enrollment) {
    throw new Error("Запись на курс не найдена", { cause: "not_found" });
  }

  const isOwner = enrollment.userId === actor.id;
  const isStaff = await isCourseStaff(enrollment.courseId, actor.id, actor.role);

  if (!isOwner && !isStaff) {
    throw new Error("Нет доступа к этой записи", { cause: "no_access" });
  }

  if (data.status !== undefined) {
    if (actor.role === "student" || (!isStaff && isOwner)) {
      if (!STUDENT_ALLOWED_STATUSES.includes(data.status as (typeof STUDENT_ALLOWED_STATUSES)[number])) {
        throw new Error("Студент может изменить статус только на dropped", { cause: "no_access" });
      }
      if (!isOwner) {
        throw new Error("Нет доступа к этой записи", { cause: "no_access" });
      }
    } else if (isStaff) {
      const allowed = ["pending", ...STAFF_ALLOWED_STATUSES] as string[];
      if (!allowed.includes(data.status)) {
        throw new Error(`Недопустимый статус: ${data.status}`, { cause: "invalid" });
      }
    } else {
      throw new Error("Нет доступа к изменению статуса");
    }
  }

  // Студент не может менять progress/deadline/endDate чужими руками staff-полей
  if (!isStaff && isOwner) {
    if (
      data.progress !== undefined ||
      data.deadline !== undefined ||
      data.endDate !== undefined
    ) {
      throw new Error("Студент может обновить только статус (dropped) или lastAccessedAt", { cause: "no_access" });
    }
  }

  const updatePayload: Prisma.UserCourseUpdateInput = {};
  if (data.status !== undefined) updatePayload.status = data.status;
  if (data.progress !== undefined) updatePayload.progress = data.progress;
  if (data.deadline !== undefined) updatePayload.deadline = data.deadline;
  if (data.lastAccessedAt !== undefined) {
    updatePayload.lastAccessedAt = data.lastAccessedAt;
  }

  if (data.endDate !== undefined) {
    updatePayload.endDate = data.endDate;
  } else if (data.status === "completed" || data.status === "dropped") {
    updatePayload.endDate = new Date();
  } else if (data.status === "enrolled" || data.status === "in_progress" || data.status === "pending") {
    updatePayload.endDate = null;
  }

  const updated = await prisma.userCourse.update({
    where: { id },
    data: updatePayload,
  });

  if (
    data.status === "enrolled" &&
    enrollment.status === "pending"
  ) {
    await ensureEnrollmentProgress(enrollment.userId, enrollment.courseId);
  }

  return findEnrollment(updated.id);
}

export async function findUserCoursePart(id: number) {
  return prisma.userCoursePart.findUnique({
    where: { id },
    include: {
      coursePart: {
        select: {
          id: true,
          courseId: true,
          name: true,
          course: {
            select: {
              instructors: { select: { userId: true } },
            },
          },
        },
      },
    },
  });
}

export async function updateUserCoursePart(
  id: number,
  actor: { id: number; role: Role },
  data: UserCoursePartUpdateData,
) {
  const record = await findUserCoursePart(id);
  if (!record) {
    throw new Error("Прогресс раздела не найден", { cause: "course_part_not_found" });
  }

  const isOwner = record.userId === actor.id;
  const isStaff = await isCourseStaff(
    record.coursePart.courseId,
    actor.id,
    actor.role,
  );

  if (!isOwner && !isStaff) {
    throw new Error("Нет доступа к этой записи", { cause: "no_access" });
  }

  if (!isStaff && isOwner && data.deadline !== undefined) {
    throw new Error("Студент не может менять дедлайн раздела", { cause: "no_access" });
  }

  const updatePayload: Prisma.UserCoursePartUpdateInput = {};
  if (data.completed !== undefined) {
    updatePayload.completed = data.completed;
    if (data.completed && data.endDate === undefined) {
      updatePayload.endDate = new Date();
      updatePayload.progress = 100;
    }
    if (!data.completed && data.endDate === undefined) {
      updatePayload.endDate = null;
    }
  }
  if (data.progress !== undefined) updatePayload.progress = data.progress;
  if (data.deadline !== undefined) updatePayload.deadline = data.deadline;
  if (data.endDate !== undefined) updatePayload.endDate = data.endDate;
  if (data.lastAccessedAt !== undefined) {
    updatePayload.lastAccessedAt = data.lastAccessedAt;
  } else if (isOwner) {
    updatePayload.lastAccessedAt = new Date();
  }

  await prisma.userCoursePart.update({
    where: { id },
    data: updatePayload,
  });

  return findUserCoursePart(id);
}

export async function findUserLesson(id: number) {
  return prisma.userLesson.findUnique({
    where: { id },
    include: {
      lesson: {
        select: {
          id: true,
          name: true,
          coursePartId: true,
          coursePart: {
            select: {
              courseId: true,
              course: {
                select: {
                  instructors: { select: { userId: true } },
                },
              },
            },
          },
        },
      },
    },
  });
}

export async function updateUserLesson(
  id: number,
  actor: { id: number; role: Role },
  data: UserLessonUpdateData,
) {
  const record = await findUserLesson(id);
  if (!record) {
    throw new Error("Прогресс урока не найден", { cause: "lesson_not_found" });
  }

  const isOwner = record.userId === actor.id;
  const isStaff = await isCourseStaff(
    record.lesson.coursePart.courseId,
    actor.id,
    actor.role,
  );

  if (!isOwner && !isStaff) {
    throw new Error("Нет доступа к этой записи", { cause: "no_access" });
  }

  if (!isStaff && isOwner && data.points !== undefined) {
    throw new Error("Студент не может менять баллы урока", { cause: "no_access" });
  }

  const updatePayload: Prisma.UserLessonUpdateInput = {};
  if (data.completed !== undefined) {
    updatePayload.completed = data.completed;
    if (data.completed && data.completedAt === undefined) {
      updatePayload.completedAt = new Date();
    }
    if (!data.completed && data.completedAt === undefined) {
      updatePayload.completedAt = null;
    }
  }
  if (data.completedAt !== undefined) updatePayload.completedAt = data.completedAt;
  if (data.points !== undefined) updatePayload.points = data.points;
  if (data.timeSpentSeconds !== undefined) {
    updatePayload.timeSpentSeconds = data.timeSpentSeconds;
  }
  if (data.videoProgressSeconds !== undefined) {
    updatePayload.videoProgressSeconds = data.videoProgressSeconds;
  }
  if (data.lastAccessedAt !== undefined) {
    updatePayload.lastAccessedAt = data.lastAccessedAt;
  } else if (isOwner) {
    updatePayload.lastAccessedAt = new Date();
  }

  await prisma.userLesson.update({
    where: { id },
    data: updatePayload,
  });

  await refreshCourseProgress(record.userId, record.lesson.coursePart.courseId);

  const courseCompleted = await isCourseCompleted(record.userId, record.lesson.coursePart.courseId);

  return {
    ...findUserLesson(id),
    course_completed: courseCompleted,
  };
}
