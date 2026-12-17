import type { EnrollmentStatus, Prisma } from "@prisma/client";
import { refreshStudentCourseProgress } from "@/app/lib/enrollment";
import { prisma } from "@/app/lib/prisma";

const COURSE_PROGRESS_LIMIT = 6;

const ACTIVE_STATUSES: EnrollmentStatus[] = ["enrolled", "in_progress"];
const COMPLETED_STATUSES: EnrollmentStatus[] = ["completed"];

export const COURSE_PIE_KEYS = [
  "completed",
  "certificate",
  "inProgress",
  "waiting",
  "expired",
] as const;

export type CoursePieKey = (typeof COURSE_PIE_KEYS)[number];

export type CoursePieItem = {
  key: CoursePieKey;
  value: number;
};

export type CoursePieStats = {
  from: string | null;
  to: string | null;
  items: CoursePieItem[];
};

export type CourseBarItem = {
  courseId: number;
  name: string;
  progress: number;
  status: EnrollmentStatus;
};

export type CourseBarStats = {
  items: CourseBarItem[];
};

export type CoursePointsItem = {
  courseId: number;
  slug: string;
  name: string;
  progress: number;
  status: EnrollmentStatus;
  deadline: string | null;
  earnedPoints: number;
  maxPoints: number;
};

export type CoursePointsStats = {
  items: CoursePointsItem[];
};

export type StudentCourseDashboardStats = {
  pie: CoursePieStats;
  progress: CourseBarStats;
  courses: CoursePointsStats;
  courseTable: CourseTableItem[]; 
  total: TotalStats;
};

type CoursePieRow = {
  status: EnrollmentStatus;
  deadline: Date | null;
  certificate: { revokedAt: Date | null } | null;
};

export type CourseTableItem = {
  id: number;
  name: string;
  slug: string;
  maxPoints: number;
  earnedPoints: number;
  status: EnrollmentStatus;
  deadline: string | null;
  certificate: { revokedAt: Date | null } | null;
  /** Время в курсе, минуты */
  timeSpent: number;
};

export type TotalStats = {
  days: number;
  courses: number;
  lessons: number;
  comments: number;
  certificates: number;
  messages: number;
  reviews: number;
  enrollmentRequests: number;
};

type DateRange = {
  from?: Date;
  to?: Date;
};


/** Курсы студента по взаимоисключающим состояниям для круговой диаграммы. */
export async function getStudentCoursePie(
  userId: number,
  range: DateRange = {},
): Promise<CoursePieStats> {
  const where: Prisma.UserCourseWhereInput = {
    userId,
    ...(range.from || range.to
      ? {
          createdAt: {
            ...(range.from ? { gte: range.from } : {}),
            ...(range.to ? { lte: range.to } : {}),
          },
        }
      : {}),
  };

  const courses = await prisma.userCourse.findMany({
    where,
    select: {
      status: true,
      deadline: true,
      createdAt: true,
      certificate: { select: { revokedAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const counts = Object.fromEntries(
    COURSE_PIE_KEYS.map((key) => [key, 0]),
  ) as Record<CoursePieKey, number>;

  const now = new Date();
  for (const course of courses) {
    const bucket = classifyCourse(course, now);
    if (bucket) counts[bucket] += 1;
  }

  const minDate = courses[0]?.createdAt ?? null;

  return {
    from: range.from?.toISOString() ?? minDate?.toISOString() ?? null,
    to: range.to?.toISOString() ?? new Date().toISOString(),
    items: COURSE_PIE_KEYS.map((key) => ({ key, value: counts[key] })),
  };
}

/**
 * Процент прохождения до 6 курсов:
 * сначала активные (enrolled / in_progress), затем недавние завершённые.
 */
export async function getStudentCourseProgressBars(
  userId: number,
  limit = COURSE_PROGRESS_LIMIT,
): Promise<CourseBarStats> {
  const select = {
    courseId: true,
    progress: true,
    status: true,
    lastAccessedAt: true,
    endDate: true,
    updatedAt: true,
    course: { select: { name: true } },
  } satisfies Prisma.UserCourseSelect;

  const [active, completed] = await Promise.all([
    prisma.userCourse.findMany({
      where: { userId, status: { in: ACTIVE_STATUSES } },
      select,
      orderBy: [
        { lastAccessedAt: { sort: "desc", nulls: "last" } },
        { updatedAt: "desc" },
      ],
      take: limit,
    }),
    prisma.userCourse.findMany({
      where: { userId, status: { in: COMPLETED_STATUSES } },
      select,
      orderBy: [
        { endDate: { sort: "desc", nulls: "last" } },
        { updatedAt: "desc" },
      ],
      take: limit,
    }),
  ]);

  const items: CourseBarItem[] = active.map(toBarItem);

  if (items.length < limit) {
    const activeIds = new Set(items.map((item) => item.courseId));
    for (const row of completed) {
      if (activeIds.has(row.courseId)) continue;
      items.push(toBarItem(row));
      if (items.length >= limit) break;
    }
  }

  return { items };
}

/**
 * Полный список курсов студента с набранными и максимальными баллами.
 * Активные сверху, затем остальные по последнему доступу.
 */
export async function getStudentCoursePointsList(
  userId: number,
): Promise<CoursePointsStats> {
  const enrollments = await prisma.userCourse.findMany({
    where: {
      userId,
      status: { not: "dropped" },
    },
    select: {
      courseId: true,
      progress: true,
      status: true,
      deadline: true,
      lastAccessedAt: true,
      updatedAt: true,
      course: { select: { name: true, slug: true } },
    },
    orderBy: [
      { lastAccessedAt: { sort: "desc", nulls: "last" } },
      { updatedAt: "desc" },
    ],
  });

  if (enrollments.length === 0) {
    return { items: [] };
  }

  const courseIds = enrollments.map((row) => row.courseId);
  const lessonWhere = {
    deletedAt: null,
    coursePart: { courseId: { in: courseIds }, deletedAt: null },
  } as const;

  const [lessons, userLessons] = await Promise.all([
    prisma.lesson.findMany({
      where: lessonWhere,
      select: {
        points: true,
        coursePart: { select: { courseId: true } },
      },
    }),
    prisma.userLesson.findMany({
      where: { userId, lesson: lessonWhere },
      select: {
        points: true,
        lesson: { select: { coursePart: { select: { courseId: true } } } },
      },
    }),
  ]);

  const maxPointsByCourse = new Map<number, number>();
  for (const lesson of lessons) {
    const id = lesson.coursePart.courseId;
    maxPointsByCourse.set(id, (maxPointsByCourse.get(id) ?? 0) + lesson.points);
  }

  const earnedPointsByCourse = new Map<number, number>();
  for (const row of userLessons) {
    const id = row.lesson.coursePart.courseId;
    earnedPointsByCourse.set(
      id,
      (earnedPointsByCourse.get(id) ?? 0) + row.points,
    );
  }

  const active = enrollments.filter((row) =>
    ACTIVE_STATUSES.includes(row.status),
  );
  const rest = enrollments.filter(
    (row) => !ACTIVE_STATUSES.includes(row.status),
  );
  const ordered = [...active, ...rest];

  return {
    items: ordered.map((row) => ({
      courseId: row.courseId,
      slug: row.course.slug,
      name: row.course.name,
      progress:
        row.status === "completed"
          ? 100
          : Math.min(100, Math.max(0, row.progress)),
      status: row.status,
      deadline: row.deadline?.toISOString() ?? null,
      earnedPoints: earnedPointsByCourse.get(row.courseId) ?? 0,
      maxPoints: maxPointsByCourse.get(row.courseId) ?? 0,
    })),
  };
}

/** Полный список курсов для табличной статистики: баллы, время, сертификат. */
export async function getStudentCourseTable(
  userId: number,
): Promise<CourseTableItem[]> {
  const enrollments = await prisma.userCourse.findMany({
    where: {
      userId,
      status: { not: "dropped" },
    },
    select: {
      courseId: true,
      status: true,
      deadline: true,
      lastAccessedAt: true,
      updatedAt: true,
      course: { select: { name: true, slug: true } },
      certificate: { select: { revokedAt: true } },
    },
    orderBy: [
      { lastAccessedAt: { sort: "desc", nulls: "last" } },
      { updatedAt: "desc" },
    ],
  });

  if (enrollments.length === 0) return [];

  const courseIds = enrollments.map((row) => row.courseId);
  const lessonWhere = {
    deletedAt: null,
    coursePart: { courseId: { in: courseIds }, deletedAt: null },
  } as const;

  const [lessons, userLessons] = await Promise.all([
    prisma.lesson.findMany({
      where: lessonWhere,
      select: {
        points: true,
        coursePart: { select: { courseId: true } },
      },
    }),
    prisma.userLesson.findMany({
      where: { userId, lesson: lessonWhere },
      select: {
        points: true,
        timeSpentSeconds: true,
        lesson: { select: { coursePart: { select: { courseId: true } } } },
      },
    }),
  ]);

  const maxPointsByCourse = new Map<number, number>();
  for (const lesson of lessons) {
    const id = lesson.coursePart.courseId;
    maxPointsByCourse.set(id, (maxPointsByCourse.get(id) ?? 0) + lesson.points);
  }

  const earnedPointsByCourse = new Map<number, number>();
  const timeSpentByCourse = new Map<number, number>();
  for (const row of userLessons) {
    const id = row.lesson.coursePart.courseId;
    earnedPointsByCourse.set(
      id,
      (earnedPointsByCourse.get(id) ?? 0) + row.points,
    );
    timeSpentByCourse.set(
      id,
      (timeSpentByCourse.get(id) ?? 0) + row.timeSpentSeconds,
    );
  }

  const active = enrollments.filter((row) =>
    ACTIVE_STATUSES.includes(row.status),
  );
  const rest = enrollments.filter(
    (row) => !ACTIVE_STATUSES.includes(row.status),
  );

  return [...active, ...rest].map((row) => {
    const seconds = timeSpentByCourse.get(row.courseId) ?? 0;
    return {
      id: row.courseId,
      name: row.course.name,
      slug: row.course.slug,
      maxPoints: maxPointsByCourse.get(row.courseId) ?? 0,
      earnedPoints: earnedPointsByCourse.get(row.courseId) ?? 0,
      status: row.status,
      deadline: row.deadline?.toISOString() ?? null,
      certificate: row.certificate,
      timeSpent: Math.round(seconds / 60),
    };
  });
}

/** Сводка «обучение в цифрах»: дни на платформе и накопленные действия студента. */
export async function getStudentTotalStats(userId: number): Promise<TotalStats> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { createdAt: true },
  });
  if (!user) {
    throw new Error("Пользователь не найден", { cause: "not_found" });
  }

  const [
    courses,
    lessons,
    comments,
    certificates,
    messages,
    reviews,
    enrollmentRequests,
  ] = await Promise.all([
    prisma.userCourse.count({
      where: {
        userId,
        OR: [
          { status: "completed" },
          { certificate: { is: { revokedAt: null } } },
        ],
      },
    }),
    prisma.userLesson.count({
      where: {
        userId,
        lesson: { deletedAt: null, coursePart: { deletedAt: null } },
        OR: [
          { completed: true },
          { lastAccessedAt: { not: null } },
          { timeSpentSeconds: { gt: 0 } },
          { videoProgressSeconds: { gt: 0 } },
        ],
      },
    }),
    prisma.lessonComment.count({
      where: { userId, deletedAt: null },
    }),
    prisma.certificate.count({
      where: { revokedAt: null, userCourse: { userId } },
    }),
    prisma.message.count({
      where: { senderId: userId },
    }),
    prisma.courseReview.count({
      where: { userId },
    }),
    prisma.userCourse.count({
      where: { userId, status: "pending" },
    }),
  ]);

  return {
    days: daysOnPlatform(user.createdAt),
    courses,
    lessons,
    comments,
    certificates,
    messages,
    reviews,
    enrollmentRequests,
  };
}

export async function getStudentCourseDashboard(
  userId: number,
  range: DateRange = {},
): Promise<StudentCourseDashboardStats> {
  await refreshStudentCourseProgress(userId);
  const [pie, progress, courses, courseTable, total] = await Promise.all([
    getStudentCoursePie(userId, range),
    getStudentCourseProgressBars(userId),
    getStudentCoursePointsList(userId),
    getStudentCourseTable(userId),
    getStudentTotalStats(userId),
  ]);
  return { pie, progress, courses, courseTable, total };
}

function daysOnPlatform(createdAt: Date, now = new Date()): number {
  const start = Date.UTC(
    createdAt.getFullYear(),
    createdAt.getMonth(),
    createdAt.getDate(),
  );
  const end = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
}

function toBarItem(row: {
  courseId: number;
  progress: number;
  status: EnrollmentStatus;
  course: { name: string };
}): CourseBarItem {
  const progress = Math.min(100, Math.max(0, row.progress));
  return {
    courseId: row.courseId,
    name: row.course.name,
    progress,
    status: row.status,
  };
}

export const TEACHER_STUDENT_STATUS_KEYS = [
  "waiting",
  "inProgress",
  "completed",
  "expired",
] as const;

export type TeacherStudentStatusKey = (typeof TEACHER_STUDENT_STATUS_KEYS)[number];

export type TeacherStudentStatusItem = {
  key: TeacherStudentStatusKey;
  value: number;
};

export type TeacherStudentStatusStats = {
  items: TeacherStudentStatusItem[];
};

export type TeacherTotalStats = {
  days: number;
  courses: number;
  lessons: number;
  comments: number;
  certificates: number;
  students: number;
  reviews: number;
  drafts: number;
};

/**
 * Сводка преподавателя: дни на платформе, курсы, уроки, студенты и т.д.
 */
export async function getTeacherTotalStats(
  teacherId: number,
): Promise<TeacherTotalStats> {
  const user = await prisma.user.findFirst({
    where: { id: teacherId, deletedAt: null },
    select: { createdAt: true },
  });
  if (!user) {
    throw new Error("Пользователь не найден", { cause: "not_found" });
  }

  const taughtCourse = {
    deletedAt: null,
    instructors: { some: { userId: teacherId } },
  } as const;

  const [
    courses,
    drafts,
    lessons,
    comments,
    certificates,
    reviews,
    studentRows,
  ] = await Promise.all([
    prisma.course.count({
      where: { ...taughtCourse, publishedAt: { not: null } },
    }),
    prisma.course.count({
      where: { ...taughtCourse, publishedAt: null },
    }),
    prisma.lesson.count({
      where: {
        deletedAt: null,
        publishedAt: { not: null },
        coursePart: { deletedAt: null, course: taughtCourse },
      },
    }),
    prisma.lessonComment.count({
      where: {
        deletedAt: null,
        lesson: {
          deletedAt: null,
          coursePart: { deletedAt: null, course: taughtCourse },
        },
      },
    }),
    prisma.certificate.count({
      where: {
        revokedAt: null,
        userCourse: { course: taughtCourse },
      },
    }),
    prisma.courseReview.count({
      where: { course: taughtCourse },
    }),
    prisma.userCourse.findMany({
      where: {
        status: { notIn: ["dropped", "pending"] },
        course: taughtCourse,
      },
      select: { userId: true },
      distinct: ["userId"],
    }),
  ]);

  return {
    days: daysOnPlatform(user.createdAt),
    courses,
    lessons,
    comments,
    certificates,
    students: studentRows.length,
    reviews,
    drafts,
  };
}

/**
 * Записи на курсы преподавателя: заявка, проходит, завершил, завалил срок.
 * Один студент на двух курсах считается дважды. Отчисленные не входят.
 */
export async function getTeacherStudentStatusBars(
  teacherId: number,
): Promise<TeacherStudentStatusStats> {
  const user = await prisma.user.findFirst({
    where: { id: teacherId },
    select: {
      role: true,
    },
  });
  const where: Prisma.UserCourseWhereInput = {
    status: { not: "dropped" },
    course: {
      deletedAt: null,
    },
  } ;
  if (user?.role === "teacher") {
    where.course!.instructors = { some: { userId: teacherId } };
  }
  const enrollments = await prisma.userCourse.findMany({
    where,
    select: {
      status: true,
      deadline: true,
      certificate: { select: { revokedAt: true } },
    },
  });

  const counts = Object.fromEntries(
    TEACHER_STUDENT_STATUS_KEYS.map((key) => [key, 0]),
  ) as Record<TeacherStudentStatusKey, number>;

  const now = new Date();
  for (const enrollment of enrollments) {
    const bucket = classifyTeacherStudent(enrollment, now);
    if (bucket) counts[bucket] += 1;
  }

  return {
    items: TEACHER_STUDENT_STATUS_KEYS.map((key) => ({
      key,
      value: counts[key],
    })),
  };
}

export type TeacherTestDifficultyItem = {
  lessonId: number;
  name: string;
  sortOrder: number;
  partName: string;
  maxScore: number;
  averageScore: number;
  medianScore: number;
  attemptCount: number;
  studentCount: number;
};

export type TeacherTestDifficultyStats = {
  courseId: number;
  courseName: string;
  items: TeacherTestDifficultyItem[];
};

/**
 * Сложность тестов курса: максимум, средний и медианный балл по лучшей попытке студента.
 */
export async function getTeacherCourseTestDifficulty(
  courseKey: string,
  teacherId: number,
  opts: { isAdmin?: boolean } = {},
): Promise<TeacherTestDifficultyStats> {
  const courseWhere =
    /^\d+$/.test(courseKey) ? { id: Number(courseKey) } : { slug: courseKey };

  const course = await prisma.course.findFirst({
    where: {
      ...courseWhere,
      deletedAt: null,
      ...(opts.isAdmin
        ? {}
        : { instructors: { some: { userId: teacherId } } }),
    },
    select: {
      id: true,
      name: true,
      parts: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        select: {
          name: true,
          sortOrder: true,
          lessons: {
            where: { deletedAt: null, type: "test" },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              name: true,
              sortOrder: true,
              questions: { select: { score: true } },
            },
          },
        },
      },
    },
  });

  if (!course) {
    throw new Error("Курс не найден или нет доступа", { cause: "not_found" });
  }

  const lessons = course.parts.flatMap((part) =>
    part.lessons.map((lesson) => ({
      ...lesson,
      partName: part.name,
      partSortOrder: part.sortOrder,
      questionMax: lesson.questions.reduce((sum, question) => sum + question.score, 0),
    })),
  );

  if (lessons.length === 0) {
    return { courseId: course.id, courseName: course.name, items: [] };
  }

  const attempts = await prisma.testAttempt.findMany({
    where: {
      lessonId: { in: lessons.map((lesson) => lesson.id) },
      submittedAt: { not: null },
      score: { not: null },
    },
    select: {
      lessonId: true,
      userId: true,
      score: true,
      maxScore: true,
    },
  });

  const bestByLessonUser = new Map<string, { score: number; maxScore: number }>();
  for (const attempt of attempts) {
    const key = `${attempt.lessonId}:${attempt.userId}`;
    const score = attempt.score ?? 0;
    const maxScore = attempt.maxScore ?? 0;
    const current = bestByLessonUser.get(key);
    if (!current || score > current.score) {
      bestByLessonUser.set(key, { score, maxScore });
    }
  }

  const scoresByLesson = new Map<number, { scores: number[]; attemptMax: number }>();
  for (const [key, value] of bestByLessonUser) {
    const lessonId = Number(key.split(":")[0]);
    const bucket = scoresByLesson.get(lessonId) ?? { scores: [], attemptMax: 0 };
    bucket.scores.push(value.score);
    bucket.attemptMax = Math.max(bucket.attemptMax, value.maxScore);
    scoresByLesson.set(lessonId, bucket);
  }

  const items: TeacherTestDifficultyItem[] = lessons.map((lesson, index) => {
    const bucket = scoresByLesson.get(lesson.id);
    const studentScores = bucket?.scores ?? [];
    const maxScore = Math.max(lesson.questionMax, bucket?.attemptMax ?? 0);
    const averageScore =
      studentScores.length === 0
        ? 0
        : roundScore(
            studentScores.reduce((sum, score) => sum + score, 0) /
              studentScores.length,
          );
    const medianScore =
      studentScores.length === 0 ? 0 : roundScore(median(studentScores));

    return {
      lessonId: lesson.id,
      name: lesson.name,
      sortOrder: index + 1,
      partName: lesson.partName,
      maxScore,
      averageScore,
      medianScore,
      attemptCount: studentScores.length,
      studentCount: studentScores.length,
    };
  });

  return {
    courseId: course.id,
    courseName: course.name,
    items,
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export type TeacherDeadlineFilter = "all" | "upcoming" | "overdue";
export type TeacherDeadlineSort = "deadline" | "name";

export type TeacherDeadlineStudentItem = {
  id: string;
  userId: number;
  user: {
    id: number;
    name: string;
    surname: string;
    patronymic: string | null;
    email: string;
  };
  partId: number;
  partName: string;
  lessonId: number;
  lessonName: string;
  deadline: string;
  isOverdue: boolean;
};

export type TeacherDeadlineStudentsPage = {
  items: TeacherDeadlineStudentItem[];
  total: number;
  limit: number;
  offset: number;
};

const DEADLINE_WARNING_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Студенты курса, которые просрочили дедлайн по тесту или у которых
 * до дедлайна осталось не более 2 дней.
 */
export async function getTeacherCourseDeadlineStudents(
  courseKey: string,
  teacherId: number,
  opts: {
    isAdmin?: boolean;
    filter?: TeacherDeadlineFilter;
    sort?: TeacherDeadlineSort;
    limit?: number;
    offset?: number;
  } = {},
): Promise<TeacherDeadlineStudentsPage> {
  const filter: TeacherDeadlineFilter = opts.filter ?? "all";
  const sort: TeacherDeadlineSort = opts.sort ?? "deadline";
  const limit = Math.min(100, Math.max(1, opts.limit ?? 20));
  const offset = Math.max(0, opts.offset ?? 0);

  const courseWhere = /^\d+$/.test(courseKey)
    ? { id: Number(courseKey) }
    : { slug: courseKey };

  const course = await prisma.course.findFirst({
    where: {
      ...courseWhere,
      deletedAt: null,
      ...(opts.isAdmin
        ? {}
        : { instructors: { some: { userId: teacherId } } }),
    },
    select: {
      id: true,
      parts: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          lessons: {
            where: { deletedAt: null, type: "test" },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!course) {
    throw new Error("Курс не найден или нет доступа", { cause: "not_found" });
  }

  const partsWithTests = course.parts.filter((part) => part.lessons.length > 0);
  if (partsWithTests.length === 0) {
    return { items: [], total: 0, limit, offset };
  }

  const now = new Date();
  const warningUntil = new Date(now.getTime() + DEADLINE_WARNING_MS);

  const deadlineWhere: Prisma.DateTimeNullableFilter =
    filter === "overdue"
      ? { lt: now }
      : filter === "upcoming"
        ? { gte: now, lte: warningUntil }
        : { lte: warningUntil };

  const partIds = partsWithTests.map((part) => part.id);
  const testLessonIds = partsWithTests.flatMap((part) =>
    part.lessons.map((lesson) => lesson.id),
  );

  const [enrollments, userParts] = await Promise.all([
    prisma.userCourse.findMany({
      where: {
        courseId: course.id,
        status: { notIn: ["dropped", "pending"] },
      },
      select: { userId: true },
    }),
    prisma.userCoursePart.findMany({
      where: {
        coursePartId: { in: partIds },
        deadline: deadlineWhere,
      },
      select: {
        userId: true,
        coursePartId: true,
        deadline: true,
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
    }),
  ]);

  const activeUserIds = new Set(enrollments.map((row) => row.userId));
  const relevantParts = userParts.filter(
    (row) => row.deadline != null && activeUserIds.has(row.userId),
  );

  if (relevantParts.length === 0) {
    return { items: [], total: 0, limit, offset };
  }

  const relevantUserIds = Array.from(
    new Set(relevantParts.map((row) => row.userId)),
  );

  const completedUserLessons = await prisma.userLesson.findMany({
    where: {
      userId: { in: relevantUserIds },
      lessonId: { in: testLessonIds },
      completed: true,
    },
    select: {
      userId: true,
      lessonId: true,
    },
  });

  const completedSet = new Set(
    completedUserLessons.map((row) => `${row.userId}:${row.lessonId}`),
  );

  const partById = new Map(partsWithTests.map((part) => [part.id, part]));
  const nowMs = now.getTime();

  type RowWithMeta = TeacherDeadlineStudentItem & {
    deadlineMs: number;
    fullName: string;
  };

  const rows: RowWithMeta[] = [];

  for (const partProgress of relevantParts) {
    const part = partById.get(partProgress.coursePartId);
    if (!part || !partProgress.deadline) continue;

    const deadlineMs = partProgress.deadline.getTime();
    const isOverdue = deadlineMs < nowMs;
    const fullName = [
      partProgress.user.surname,
      partProgress.user.name,
      partProgress.user.patronymic,
    ]
      .filter(Boolean)
      .join(" ");

    for (const lesson of part.lessons) {
      if (completedSet.has(`${partProgress.userId}:${lesson.id}`)) continue;

      rows.push({
        id: `${partProgress.userId}:${lesson.id}`,
        userId: partProgress.userId,
        user: partProgress.user,
        partId: part.id,
        partName: part.name,
        lessonId: lesson.id,
        lessonName: lesson.name,
        deadline: partProgress.deadline.toISOString(),
        isOverdue,
        deadlineMs,
        fullName,
      });
    }
  }

  const compareByDeadline = (a: RowWithMeta, b: RowWithMeta) => {
    if (a.isOverdue !== b.isOverdue) {
      return a.isOverdue ? 1 : -1;
    }
    if (!a.isOverdue) {
      // Сначала меньше осталось (ближайший дедлайн первым)
      if (a.deadlineMs !== b.deadlineMs) return a.deadlineMs - b.deadlineMs;
    } else {
      // Сначала меньше просрочено (самый недавний просроченный дедлайн первым)
      if (a.deadlineMs !== b.deadlineMs) return b.deadlineMs - a.deadlineMs;
    }
    return a.fullName.localeCompare(b.fullName, "ru");
  };

  rows.sort((a, b) => {
    if (sort === "name") {
      const byName = a.fullName.localeCompare(b.fullName, "ru");
      if (byName !== 0) return byName;
    }
    return compareByDeadline(a, b);
  });

  const total = rows.length;
  const pageItems: TeacherDeadlineStudentItem[] = rows
    .slice(offset, offset + limit)
    .map(({ deadlineMs: _d, fullName: _n, ...item }) => item);

  return {
    items: pageItems,
    total,
    limit,
    offset,
  };
}

function roundScore(value: number): number {
  return Math.round(value * 10) / 10;
}

function classifyTeacherStudent(
  enrollment: CoursePieRow,
  now: Date,
): TeacherStudentStatusKey | null {
  if (enrollment.status === "dropped") return null;
  // Заявка не становится «завалил срок», даже если дедлайн на ней уже прошёл.
  if (enrollment.status === "pending") return "waiting";
  if (
    enrollment.status === "completed" ||
    (enrollment.certificate != null && enrollment.certificate.revokedAt == null)
  ) {
    return "completed";
  }
  const studying =
    enrollment.status === "enrolled" || enrollment.status === "in_progress";
  if (
    enrollment.status === "expired" ||
    (studying && enrollment.deadline != null && enrollment.deadline < now)
  ) {
    return "expired";
  }
  if (studying) return "inProgress";
  return null;
}

function classifyCourse(course: CoursePieRow, now: Date): CoursePieKey | null {
  if (course.certificate && course.certificate.revokedAt == null) {
    return "certificate";
  }
  if (course.status === "completed") return "completed";
  if (course.status === "dropped") return null;
  if (course.status === "pending") return "waiting";
  if (
    course.status === "expired" ||
    (course.deadline != null && course.deadline < now)
  ) {
    return "expired";
  }
  if (course.status === "enrolled" || course.status === "in_progress") {
    return "inProgress";
  }
  return null;
}
