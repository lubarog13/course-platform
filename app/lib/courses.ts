import {
  Prisma,
  type Course,
  type File as FileModel,
  type Category,
  type CourseInstructor,
  type User,
  type Role,
  CoursePart,
  UserCourse,
  EnrollmentStatus,
  CourseDeletionRequest,
} from "@prisma/client";
import { readdirSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { CourseLevel, UserDetails, type Instructor } from "@/app/lib/models";
import { prisma } from "@/app/lib/prisma";
import {
  CoursePartEditData,
  deleteCoursePart,
  deriveCoursePartPublishStatus,
} from "@/app/lib/courseParts";
import {
  createNotification,
  sendEmailNotification,
} from "@/app/lib/notifications";
import { NotificationEntityType, NotificationType } from "@prisma/client";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const instructorUserSelect = {
  id: true,
  email: true,
  name: true,
  surname: true,
  patronymic: true,
  userDetails: true,
  phone: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

export const courseInclude = {
  coverFile: true,
  category: true,
  instructors: {
    include: {
      user: { select: instructorUserSelect },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  },
} satisfies Prisma.CourseInclude;

export const courseSingleInclude = {
  ...courseInclude,
  parts: {
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" as const },
    include: {
      lessons: {
        where: { deletedAt: null },
        select: { id: true, publishedAt: true, deletedAt: true },
        orderBy: { sortOrder: "asc" as const },
      },
    },
  },
} satisfies Prisma.CourseInclude;

export type CoursePartWithLessons = CoursePart & {
  lessons?: { id: number; publishedAt: Date | null; deletedAt: Date | null }[];
};

export type CourseRecord = Course & {
  coverFile: FileModel | null;
  category: Category | null;
  instructors: (CourseInstructor & {
    user: Omit<User, "passwordHash">;
  })[];
  enrollments: UserCourse[] | null;
  parts?: CoursePartWithLessons[] | null;
};

export type DeletionRequestDto = CourseDeletionRequest & {
  course: {
    name: string;
    slug: string;
  }
  user: {
    name: string;
    surname: string;
    patronymic: string | null;
  }
  activeEnrollmentsCount: number;
  usersCount: number;
  certificatesCount: number;
};

export type DeletionRequestListResponse = {
  items: DeletionRequestDto[];
  total: number;
  page: number;
  limit: number;
  offset: number;
  pageCount: number;
};
function serializeInstructor(
  instructor: CourseRecord["instructors"][number],
): Instructor {
  return {
    id: instructor.id,
    courseId: instructor.courseId,
    userId: instructor.userId,
    role: instructor.role,
    createdAt: instructor.createdAt,
    user: instructor.user,
  };
}

export function slugify(value: string): string {
  const transliterated = value
    .trim()
    .toLowerCase()
    .split("")
    .map((char) => CYRILLIC[char] ?? char)
    .join("");

  return transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function serializeCourse(course: CourseRecord) {
  return {
    ...course,
    rating: course.rating === null ? null : Number(course.rating),
    instructors: course.instructors.map(serializeInstructor),
    parts: course.parts ?? [],
    enrollments: course.enrollments ?? [],
  };
}

export type CourseDto = ReturnType<typeof serializeCourse>;

export const COURSE_SORT_FIELDS = [
  "publishedAt",
  "createdAt",
  "updatedAt",
  "deletedAt",
  "name",
  "rating",
] as const;

export type CourseSortField = (typeof COURSE_SORT_FIELDS)[number];

export type CourseListQuery = {
  published?: string | null;
  deleted?: string | null;
  page?: string | null;
  limit?: string | null;
  offset?: string | null;
  sort?: string | null;
  order?: string | null;
  level?: string | null;
  category?: string | null;
  instructor?: string | null;
  tags?: string[] | null;
  search?: string | null;
  ratingFrom?: number | null;
  needEnrollment?: boolean | null;
  enrolled?: number | boolean | null;
  /** Текущий пользователь — видит свои неопубликованные курсы */
  viewerId?: number | null;
  /** Админ видит все черновики */
  viewerIsAdmin?: boolean;
};

export type CourseFullDto = Course & {
  coverFile: FileModel | null;
  courseParts: CoursePartEditData[];
  teachers: Instructor[];
}

function parseIntParam(value: string | null | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function buildCourseListArgs(query: CourseListQuery) {
  const limit = parseIntParam(query.limit, 9, 1, 50);
  const pageFromQuery = parseIntParam(query.page, 1, 1, 10_000);
  const offsetFromQuery =
    query.offset === null || query.offset === undefined
      ? undefined
      : parseIntParam(query.offset, 0, 0, 1_000_000);
  const offset = offsetFromQuery ?? (pageFromQuery - 1) * limit;
  const page = Math.floor(offset / limit) + 1;

  const sort: CourseSortField = COURSE_SORT_FIELDS.includes(
    query.sort as CourseSortField,
  )
    ? (query.sort as CourseSortField)
    : "publishedAt";
  const order = query.order === "asc" ? "asc" : "desc";

  const levels = Object.values(CourseLevel);
  const level =
    query.level && levels.includes(query.level as CourseLevel)
      ? (query.level as CourseLevel)
      : undefined;

  const categoryId =
    query.category && /^\d+$/.test(query.category)
      ? Number(query.category)
      : undefined;
  const categorySlug =
    query.category && !categoryId ? query.category : undefined;

  const instructorId =
    query.instructor && /^\d+$/.test(query.instructor)
      ? Number(query.instructor)
      : undefined;

  const search = query.search?.trim() || undefined;

  const authoredByViewer: Prisma.CourseWhereInput | undefined =
    query.viewerId != null
      ? { instructors: { some: { userId: query.viewerId, role: "owner" } } }
      : undefined;

  // Неопубликованные — только автору (owner); админ видит все черновики.
  let publishedFilter: Prisma.CourseWhereInput = {};
  if (query.published === "1") {
    publishedFilter = { publishedAt: { not: null } };
  } else if (query.published === "0") {
    if (query.viewerIsAdmin) {
      publishedFilter = { publishedAt: null };
    } else if (authoredByViewer) {
      publishedFilter = { publishedAt: null, ...authoredByViewer };
    } else {
      // Гость / не автор: черновиков нет
      publishedFilter = { id: -1 };
    }
  } else {
    // Без фильтра published: публичные + свои черновики (или все для админа)
    if (query.viewerIsAdmin) {
      publishedFilter = {};
    } else if (authoredByViewer) {
      publishedFilter = {
        OR: [{ publishedAt: { not: null } }, { publishedAt: null, ...authoredByViewer }],
      };
    } else {
      publishedFilter = { publishedAt: { not: null } };
    }
  }

  const and: Prisma.CourseWhereInput[] = [];
  if (Object.keys(publishedFilter).length > 0) {
    and.push(publishedFilter);
  }
  if (search) {
    and.push({
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const deletedFilter: Prisma.CourseWhereInput =
    query.deleted === "1"
      ? query.viewerIsAdmin
        ? { deletedAt: { not: null } }
        : { id: -1 }
      : { deletedAt: null };

  const where: Prisma.CourseWhereInput = {
    ...deletedFilter,
    ...(level ? { level } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(instructorId
      ? { instructors: { some: { userId: instructorId } } }
      : {}),
    ...(query.tags && query.tags.length > 0
      ? { tags: { hasSome: query.tags.map((tag) => tag.trim()) } }
      : {}),
    ...(query.ratingFrom ? { rating: { gte: query.ratingFrom } } : {}),
    ...(query.needEnrollment !== undefined && query.needEnrollment !== null
      ? { needEnrollment: query.needEnrollment }
      : {}),
    ...(query.enrolled
      ? { enrollments: { some: { userId: query.enrolled } } }
      : {}),
    ...(and.length > 0 ? { AND: and } : {}),
  };

  return { where, limit, offset, page, sort, order };
}

export async function listCourses(query: CourseListQuery) {
  const { where, limit, offset, page, sort, order } = buildCourseListArgs(query);
  const viewerId =
    query.viewerId != null && Number.isFinite(query.viewerId)
      ? query.viewerId
      : null;

  const [rows, total] = await prisma.$transaction([
    prisma.course.findMany({
      where,
      take: limit,
      skip: offset,
      include: {
        ...courseInclude,
        // Только запись текущего пользователя — для редиректа «к обучению»
        enrollments: viewerId
          ? {
              where: {
                userId: viewerId,
                status: { in: ["enrolled", "in_progress", "completed"] },
              },
            }
          : false,
      },
      orderBy: [{ [sort]: order }, { id: "asc" }],
    }),
    prisma.course.count({ where }),
  ]);

  return {
    items: rows.map((row) =>
      serializeCourse({
        ...row,
        enrollments: "enrollments" in row && Array.isArray(row.enrollments)
          ? row.enrollments
          : [],
      } as CourseRecord),
    ),
    total,
    page,
    limit,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

export type CourseListResponse = Awaited<ReturnType<typeof listCourses>>;

export type Teacher = Instructor & {
  course: {
    name: string;
    slug: string;
  };
  courses: {name: string, slug: string}[] | null;
  user: User & {
    avatarFile: {
      id: number;
      url: string;
    } | null;
    userDetails: UserDetails | null;
  };
};
export type TeachersListResponse = {
  items: Teacher[];
};

const HOME_COURSES_LIMIT = 10;

const homeCoursesWhere = {
  publishedAt: { not: null },
  deletedAt: null,
} as const;

function toHomeCourseList(
  rows: Awaited<ReturnType<typeof prisma.course.findMany>>,
  limit: number,
): CourseListResponse {
  const items = rows.map((row) =>
    serializeCourse({
      ...row,
      enrollments: [],
    } as unknown as CourseRecord),
  );
  return {
    items,
    total: items.length,
    page: 1,
    limit,
    pageCount: 1,
  };
}

/** Популярные — по числу записей на курс. */
export async function getPopularCourses(
  limit = HOME_COURSES_LIMIT,
): Promise<CourseListResponse> {
  const rows = await prisma.course.findMany({
    where: homeCoursesWhere,
    include: courseInclude,
    orderBy: [{ enrollments: { _count: "desc" } }, { publishedAt: "desc" }],
    take: limit,
  });
  return toHomeCourseList(rows, limit);
}

/** Новые — по дате публикации. */
export async function getNewCourses(
  limit = HOME_COURSES_LIMIT,
): Promise<CourseListResponse> {
  const rows = await prisma.course.findMany({
    where: homeCoursesWhere,
    include: courseInclude,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return toHomeCourseList(rows, limit);
}

/** Лучшие / рекомендованные — по рейтингу и числу отзывов. */
export async function getRecommendedCourses(
  limit = HOME_COURSES_LIMIT,
): Promise<CourseListResponse> {
  const rows = await prisma.course.findMany({
    where: {
      ...homeCoursesWhere,
      rating: { not: null },
    },
    include: courseInclude,
    orderBy: [
      { rating: "desc" },
      { ratingCount: "desc" },
      { publishedAt: "desc" },
    ],
    take: limit,
  });
  return toHomeCourseList(rows, limit);
}


export async function getBestTeachers(
  bestCourses: CourseListResponse,
  limit = 5,
): Promise<TeachersListResponse> {
  const teachersInclude = {
    user: {
      include: {
        avatarFile: {
          select: {
            id: true,
            url: true,
          },
        },
      },
    },
    course: {
      select: {
        name: true,
        slug: true,
      },
    },
  } as const;
  const courseIds = bestCourses.items.map((course) => course.id);
  let teachers = await prisma.courseInstructor.findMany({
    where: {
      courseId: { in: courseIds },
      user: {
        // Пустой объект {} пишется при регистрации; null тоже отсекается.
        userDetails: { not: {} },
      },
    },
    include: teachersInclude,
    take: limit,
  });
  let resultTeachers: Teacher[] = [];
  for (const teacher of teachers) {
    const existingIndex = resultTeachers.findIndex((t) => t.user.id === teacher.user.id);
    if (existingIndex !== -1) {
      resultTeachers[existingIndex].courses?.push(teacher.course);
      continue;
    } else {
      resultTeachers.push({
        ...teacher,
        courses: [{ name: teacher.course.name, slug: teacher.course.slug }],
      });
    }
  }

  if (resultTeachers.length < limit) {
    const moreTeachers = await prisma.courseInstructor.findMany({
      where: {
        courseId: { notIn: courseIds },
        user: {
          userDetails: { not: {} },
        },
      },
      include: teachersInclude,
    });
    teachers = [...resultTeachers, ...moreTeachers];
    resultTeachers = [];
    for (const teacher of teachers) {
      const existingIndex = resultTeachers.findIndex((t) => t.user.id === teacher.user.id);
      if (existingIndex !== -1) {
        resultTeachers[existingIndex].courses?.push(teacher.course);
        continue;
      } else {
        resultTeachers.push({
          ...teacher,
          courses: [{ name: teacher.course.name, slug: teacher.course.slug }],
        });
      }
    }
  }
  
  return { items: resultTeachers };
}

export type CategoryWithCount = Category & {
  coursesCount: number;
};

export type PlatformStats = {
  courses: number;
  teachers: number;
  students: number;
  certificates: number;
};

/** Сводные цифры платформы для главной. */
export async function getPlatformStats(): Promise<PlatformStats> {
  const [courses, teachers, students, certificates] = await Promise.all([
    prisma.course.count({
      where: { publishedAt: { not: null }, deletedAt: null },
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        instructedCourses: { some: {} },
      },
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        enrollments: { some: {} },
      },
    }),
    prisma.certificate.count({
      where: { revokedAt: null },
    }),
  ]);

  return { courses, teachers, students, certificates };
}

export async function getCategories(): Promise<CategoryWithCount[]> {
  const categories = await prisma.category.findMany({
    orderBy: { courses: { _count: "desc" } },
    take: 20,
   include: {
    _count: {
      select: {
        courses: true,
      },
    },
   },
  });
  return categories.map((category) => ({
    ...category,
    coursesCount: category._count.courses,
  }));
}

export function parseIdParam(id: string): { id: number } | { slug: string } {
  if (/^\d+$/.test(id)) {
    return { id: Number(id) };
  }
  return { slug: id };
}

function asOptionalString(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`Поле ${field} должно быть строкой`, {cause: "invalid"});
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function asBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new Error(`Поле ${field} должно быть boolean`, {cause: "invalid"});
  }
  return value;
}

function asOptionalId(value: unknown, field: string): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(`Поле ${field} должно быть положительным целым числом`, {cause: "invalid"});
  }
  return value;
}

function asTags(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("Поле tags должно быть массивом строк", {cause: "invalid"});
  }
  return value.map((tag) => tag.trim()).filter(Boolean);
}

function asLevel(
  value: unknown,
): (typeof CourseLevel)[keyof typeof CourseLevel] | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const levels = Object.values(CourseLevel);
  if (typeof value !== "string" || !levels.includes(value as CourseLevel)) {
    throw new Error("Поле level должно быть beginner, intermediate или advanced", {cause: "invalid"});
  }
  return value as CourseLevel;
}

function asPublishedAt(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === false) return null;
  if (value === true) return new Date();
  if (typeof value === "string") {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new Error("Поле publishedAt должно быть ISO-датой", {cause: "invalid"});
    }
    return date;
  }
  throw new Error("Поле publishedAt должно быть датой, true или null", {cause: "invalid"});
}

export type CoursePartWriteInput = {
  id?: number;
  name: string;
  description?: string | null;
  sortOrder: number;
  deadlineDays?: number | null;
};

export type CourseWriteData = {
  name?: string;
  slug?: string;
  description?: string | null;
  language?: string;
  level?: (typeof CourseLevel)[keyof typeof CourseLevel] | null;
  needEnrollment?: boolean;
  coverFileId?: number | null;
  categoryId?: number | null;
  tags?: string[];
  deadlineDays?: number | null;
  publishedAt?: Date | null;
  certificateTemplate?: string | null;
  parts?: CoursePartWriteInput[];
  certificateProgress?: number | null;
  /** ID соавторов (co_teacher). Owner не передаётся и не меняется здесь. */
  coTeacherIds?: number[];
};

function asOptionalIntField(
  value: unknown,
  field: string,
  min = 0,
): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    throw new Error(`Поле ${field} должно быть целым числом ≥ ${min}`, {cause: "invalid"});
  }
  return value;
}

function asCourseParts(value: unknown): CoursePartWriteInput[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new Error("Поле parts должно быть массивом", {cause: "invalid"});
  }

  return value.map((item, index) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`parts[${index}] должен быть объектом`, {cause: "invalid"});
    }
    const row = item as Record<string, unknown>;
    const name = asOptionalString(row.name, `parts[${index}].name`);
    if (!name) {
      throw new Error(`parts[${index}].name обязательно`, {cause: "invalid"});
    }
    const sortOrder = asOptionalIntField(row.sortOrder, `parts[${index}].sortOrder`, 0);
    if (sortOrder === undefined || sortOrder === null) {
      throw new Error(`parts[${index}].sortOrder обязательно`, {cause: "invalid"});
    }
    const id =
      row.id === undefined
        ? undefined
        : asOptionalId(row.id, `parts[${index}].id`) ?? undefined;
    const description = asOptionalString(row.description, `parts[${index}].description`);
    const deadlineDays = asOptionalIntField(
      row.deadlineDays,
      `parts[${index}].deadlineDays`,
      0,
    );

    return {
      ...(id !== undefined ? { id } : {}),
      name,
      sortOrder,
      ...(description !== undefined ? { description } : {}),
      ...(deadlineDays !== undefined ? { deadlineDays } : {}),
    };
  });
}

export function parseCourseBody(body: unknown, mode: "create" | "update"): CourseWriteData {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("Ожидается JSON-объект", {cause: "invalid"});
  }

  const raw = body as Record<string, unknown>;
  const name = asOptionalString(raw.name, "name");
  const slugInput = asOptionalString(raw.slug, "slug");
  const description = asOptionalString(raw.description, "description");
  const language = asOptionalString(raw.language, "language");

  if (mode === "create" && !name) {
    throw new Error("Поле название курса обязательно", {cause: "invalid"});
  }

  const slug = slugInput ?? (name ? slugify(name) : undefined);
  if (slug !== undefined && (slug === null || !SLUG_RE.test(slug))) {
    throw new Error("Поле slug: латиница, цифры и дефис, например python-basics", {cause: "invalid"});
  }

  const level = asLevel(raw.level);
  const needEnrollment = asBoolean(raw.needEnrollment, "needEnrollment");
  const coverFileId = asOptionalId(raw.coverFileId, "coverFileId");
  const categoryId = asOptionalId(raw.categoryId, "categoryId");
  const tags = asTags(raw.tags);
  const deadlineDays = asOptionalIntField(raw.deadlineDays, "deadlineDays", 0);
  const publishedAt = asPublishedAt(raw.publishedAt);
  const certificateTemplate = asOptionalString(
    raw.certificateTemplate,
    "certificateTemplate",
  );
  const parts = asCourseParts(raw.parts);
  const coTeacherIds = asCoTeacherIds(raw.coTeacherIds);
  const certificateProgress = asOptionalIntField(raw.certificateProgress, "certificateProgress", 0);

  if (description && description.length > 10000) {
    throw new Error("Описание курса не может быть больше 10000 символов", {cause: "invalid"});
  }

  if (name && name.length > 1000) {
    throw new Error("Название курса не может быть больше 1000 символов", {cause: "invalid"});
  }

  return {
    ...(name !== undefined && name !== null ? { name } : {}),
    ...(slug ? { slug } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(language !== undefined && language !== null ? { language } : {}),
    ...(level !== undefined ? { level } : {}),
    ...(needEnrollment !== undefined ? { needEnrollment } : {}),
    ...(coverFileId !== undefined ? { coverFileId } : {}),
    ...(categoryId !== undefined ? { categoryId } : {}),
    ...(tags !== undefined ? { tags } : {}),
    ...(deadlineDays !== undefined ? { deadlineDays } : {}),
    ...(publishedAt !== undefined ? { publishedAt } : {}),
    ...(certificateTemplate !== undefined ? { certificateTemplate } : {}),
    ...(parts !== undefined ? { parts } : {}),
    ...(coTeacherIds !== undefined ? { coTeacherIds } : {}),
    ...(certificateProgress !== undefined ? { certificateProgress } : {}),
  };
}

function asCoTeacherIds(value: unknown): number[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new Error("Поле coTeacherIds должно быть массивом", { cause: "invalid" });
  }
  const ids = value.map((item, index) => {
    const id = asOptionalId(item, `coTeacherIds[${index}]`);
    if (id === undefined || id === null) {
      throw new Error(`coTeacherIds[${index}] должно быть положительным целым числом`, {
        cause: "invalid",
      });
    }
    return id;
  });
  return [...new Set(ids)];
}

/** Синхронизация соавторов: owner сохраняется, co_teacher полностью заменяется списком. */
export async function syncCourseCoTeachers(
  courseId: number,
  coTeacherIds: number[],
  ownerUserId?: number | null,
) {
  const owner =
    ownerUserId ??
    (
      await prisma.courseInstructor.findFirst({
        where: { courseId, role: "owner" },
        select: { userId: true },
      })
    )?.userId;

  const uniqueIds = [...new Set(coTeacherIds)].filter(
    (id) => owner == null || id !== owner,
  );

  if (uniqueIds.length > 0) {
    const teachers = await prisma.user.findMany({
      where: {
        id: { in: uniqueIds },
        role: { in: ["teacher", "admin"] },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (teachers.length !== uniqueIds.length) {
      throw new Error(
        "Соавтором может быть только существующий преподаватель или администратор",
        { cause: "invalid" },
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.courseInstructor.deleteMany({
      where: {
        courseId,
        role: "co_teacher",
        ...(uniqueIds.length > 0 ? { userId: { notIn: uniqueIds } } : {}),
      },
    });

    for (const userId of uniqueIds) {
      await tx.courseInstructor.upsert({
        where: {
          courseId_userId: { courseId, userId },
        },
        update: { role: "co_teacher" },
        create: {
          courseId,
          userId,
          role: "co_teacher",
        },
      });
    }
  });
}

/** Синхронизация частей курса внутри транзакции (create/update/soft-delete). */
export async function syncCourseParts(
  courseId: number,
  parts: CoursePartWriteInput[],
  actor?: { id: number; role: Role },
) {
  const existing = await prisma.coursePart.findMany({
    where: { courseId, deletedAt: null },
    select: { id: true },
  });
  const keepIds = new Set(
    parts.map((part) => part.id).filter((id): id is number => id != null && id > 0),
  );

  if (actor) {
    for (const part of existing) {
      if (keepIds.has(part.id)) continue;
      const result = await deleteCoursePart(part.id, actor);
      if (!result.deleted) {
        throw new Error(result.message, { cause: "invalid" });
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    if (!actor) {
      for (const part of existing) {
        if (!keepIds.has(part.id)) {
          await tx.coursePart.update({
            where: { id: part.id },
            data: { deletedAt: new Date() },
          });
          await tx.lesson.updateMany({
            where: { coursePartId: part.id, deletedAt: null },
            data: { deletedAt: new Date() },
          });
        }
      }
    }

    // Сначала сдвигаем sortOrder, чтобы не ловить unique [courseId, sortOrder]
    for (const [index, part] of parts.entries()) {
      if (part.id != null && part.id > 0) {
        await tx.coursePart.update({
          where: { id: part.id },
          data: { sortOrder: 10_000 + index },
        });
      }
    }

    for (const part of parts) {
      const data = {
        name: part.name,
        description: part.description ?? null,
        sortOrder: part.sortOrder,
        deadlineDays: part.deadlineDays ?? null,
      };

      if (part.id != null && part.id > 0) {
        const owned = existing.some((row) => row.id === part.id);
        if (!owned) {
          throw new Error(`Часть курса ${part.id} не принадлежит этому курсу`, {cause: "invalid"});
        }
        await tx.coursePart.update({
          where: { id: part.id },
          data,
        });
      } else {
        await tx.coursePart.create({
          data: {
            courseId,
            ...data,
          },
        });
      }
    }
  });
}

export function toCourseFullDto(
  course: CourseRecord | (CourseDto & { parts?: CoursePartWithLessons[] | null } & { instructors: Instructor[] }),
): CourseFullDto {
  const parts = ("parts" in course ? course.parts : null) ?? [];
  return {
    ...(course as Course),
    coverFile: course.coverFile ?? null,
    courseParts: parts
      .filter((part) => part.deletedAt == null)
      .map((part) => {
        const lessons = "lessons" in part && Array.isArray(part.lessons) ? part.lessons : [];
        return {
          id: part.id,
          name: part.name,
          description: part.description,
          sortOrder: part.sortOrder,
          deadlineDays: part.deadlineDays,
          ...deriveCoursePartPublishStatus(lessons),
        };
      }),
    teachers: course.instructors.map(serializeInstructor),
  };
}

/** Статусы записи, при которых курс нельзя удалить преподавателю. */
const COURSE_DELETE_BLOCKING_STATUSES: EnrollmentStatus[] = [
  "enrolled",
  "in_progress",
  "completed",
  "expired",
];

export async function courseHasStudentFootprint(courseId: number) {
  const [enrollments, certificates] = await Promise.all([
    prisma.userCourse.count({
      where: {
        courseId,
        status: { in: COURSE_DELETE_BLOCKING_STATUSES },
      },
    }),
    prisma.certificate.count({
      where: { revokedAt: null, userCourse: { courseId } },
    }),
  ]);
  return enrollments > 0 || certificates > 0;
}

export type CourseDeletionRequestDto = {
  id: number;
  courseId: number;
  requestedById: number;
  status: EnrollmentStatus;
  reason: string | null;
  createdAt: Date;
};

export type DeleteCourseResult =
  | {
      requested: false;
      needsAdminApproval?: false;
      course: NonNullable<
        Awaited<
          ReturnType<
            typeof prisma.course.findFirst<{ include: typeof courseSingleInclude }>
          >
        >
      >;
    }
  | {
      requested: false;
      needsAdminApproval: true;
    }
  | {
      requested: true;
      alreadyPending: boolean;
      request: CourseDeletionRequestDto;
    };

async function notifyAdminsCourseDeletionRequest(
  course: { id: number; name: string },
  teacherId: number,
  reason: string,
) {
  const teacher = await prisma.user.findUnique({
    where: { id: teacherId },
    select: { name: true, surname: true, patronymic: true },
  });
  const teacherName = [teacher?.surname, teacher?.name, teacher?.patronymic]
    .filter(Boolean)
    .join(" ");
  const title = "Заявка на удаление курса";
  const body = `${teacherName || "Преподаватель"} запросил удаление курса «${course.name}». Причина: ${reason}`;

  const admins = await prisma.user.findMany({
    where: { role: "admin", deletedAt: null },
    select: { id: true },
  });

  await Promise.all(
    admins.map(async (admin) => {
      await createNotification(
        admin.id,
        NotificationType.course_deletion_request,
        title,
        body,
        NotificationEntityType.course,
        course.id,
      );
      try {
        await sendEmailNotification(admin.id, {
          title,
          body,
          url: "/user/dashboard",
          label: "Открыть панель",
        });
      } catch (error) {
        console.error("Error sending course deletion email:", error);
      }
    }),
  );
}

const deletionRequestSelect = {
  id: true,
  courseId: true,
  requestedById: true,
  status: true,
  reason: true,
  createdAt: true,
} as const;

async function requestCourseDeletion(
  course: { id: number; name: string },
  reason: string,
  teacherId: number,
): Promise<Extract<DeleteCourseResult, { requested: true }>> {
  const existing = await prisma.courseDeletionRequest.findFirst({
    where: { courseId: course.id, status: "pending" },
    select: deletionRequestSelect,
  });
  if (existing) {
    const updated = await prisma.courseDeletionRequest.update({
      where: { id: existing.id },
      data: { reason, requestedById: teacherId },
      select: deletionRequestSelect,
    });
    return { requested: true, alreadyPending: true, request: updated };
  }

  const request = await prisma.courseDeletionRequest.create({
    data: {
      courseId: course.id,
      requestedById: teacherId,
      status: "pending",
      reason,
    },
    select: deletionRequestSelect,
  });

  await notifyAdminsCourseDeletionRequest(course, teacherId, reason);
  return { requested: true, alreadyPending: false, request };
}

/**
 * Soft-delete курса.
 * Черновик и пустой опубликованный курс владелец удаляет сам.
 * Опубликованный курс со студентами или сертификатами — заявка администратору.
 */
export async function deleteCourse(
  course: {
    id: number;
    name: string;
    publishedAt: Date | null;
    instructors: { userId: number; role: string }[];
  },
  reason: string | undefined,
  actor: { id: number; role: Role },
): Promise<DeleteCourseResult> {
  const isAdmin = actor.role === "admin";
  const isOwner = course.instructors.some(
    (item) => item.userId === actor.id && item.role === "owner",
  );
  if (!isAdmin && !isOwner) {
    throw new Error(
      "Только владелец курса или администратор может удалить курс",
      { cause: "forbidden" },
    );
  }

  const isDraft = course.publishedAt == null;
  if (!isDraft && !isAdmin) {
    const blocked = await courseHasStudentFootprint(course.id);
    if (blocked) {
      if (!reason) {
        return { requested: false, needsAdminApproval: true };
      }
      return requestCourseDeletion(course, reason, actor.id);
    }
  }

  const deletedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.userCourse.updateMany({
      where: { courseId: course.id, status: "pending" },
      data: { status: "dropped" },
    });
    await tx.userEnrollmentRequest.updateMany({
      where: { courseId: course.id, status: "pending" },
      data: { status: "dropped" },
    });
    await tx.courseDeletionRequest.updateMany({
      where: { courseId: course.id, status: "pending" },
      data: {
        status: "enrolled",
        reviewedById: actor.id,
        reviewedAt: deletedAt,
      },
    });
    await tx.course.update({
      where: { id: course.id },
      data: { deletedAt },
    });
  });

  const deleted = await prisma.course.findFirst({
    where: { id: course.id },
    include: courseSingleInclude,
  });
  if (!deleted) {
    throw new Error("Курс не найден", { cause: "not_found" });
  }
  return { requested: false, course: deleted };
}

/** Восстановить soft-delete курса. Только администратор. */
export async function restoreCourse(
  courseId: number,
  actor: { id: number; role: Role },
) {
  if (actor.role !== "admin") {
    throw new Error("Только администратор может восстановить курс", {
      cause: "forbidden",
    });
  }

  const course = await prisma.course.findFirst({
    where: { id: courseId },
    select: { id: true, deletedAt: true },
  });
  if (!course) {
    throw new Error("Курс не найден", { cause: "not_found" });
  }
  if (!course.deletedAt) {
    throw new Error("Курс не удалён", { cause: "conflict" });
  }

  const restored = await prisma.course.update({
    where: { id: course.id },
    data: { deletedAt: null },
    include: courseSingleInclude,
  });
  return restored;
}

/**
 * Администратор отклоняет заявку на удаление курса
 * и пишет преподавателю, что заявка отклонена.
 */
export async function rejectCourseDeletionRequest(
  requestId: number,
  adminId: number,
) {
  const request = await prisma.courseDeletionRequest.findFirst({
    where: { id: requestId },
    include: {
      course: { select: { id: true, name: true, deletedAt: true } },
    },
  });
  if (!request) {
    throw new Error("Заявка на удаление не найдена", { cause: "not_found" });
  }
  if (request.status !== "pending") {
    throw new Error("Заявка уже рассмотрена", { cause: "conflict" });
  }
  if (request.course.deletedAt) {
    throw new Error("Курс уже удалён", { cause: "conflict" });
  }

  const reviewedAt = new Date();
  const content = `Заявка на удаление курса «${request.course.name}» отклонена администратором.`;

  const [updated, message] = await prisma.$transaction(async (tx) => {
    const updatedRequest = await tx.courseDeletionRequest.update({
      where: { id: request.id },
      data: {
        status: "dropped",
        reviewedById: adminId,
        reviewedAt,
      },
    });
    const createdMessage =
      request.requestedById === adminId
        ? null
        : await tx.message.create({
            data: {
              senderId: adminId,
              receiverId: request.requestedById,
              content,
            },
          });
    return [updatedRequest, createdMessage] as const;
  });

  if (message) {
    await createNotification(
      request.requestedById,
      NotificationType.new_message,
      "Новое сообщение",
      content,
      NotificationEntityType.message,
      message.id,
    );
    try {
      await sendEmailNotification(request.requestedById, {
        title: "Заявка на удаление курса отклонена",
        body: content,
        url: `/user/messages?receiverId=${adminId}`,
        label: "Открыть чат",
      });
    } catch (error) {
      console.error("Error sending course deletion rejection email:", error);
    }
  }

  return updated;
}

const deletionRequestListInclude = {
  course: {
    select: {
      name: true,
      slug: true,
      _count: {
        select: {
          enrollmentRequests: {
            where: { status: { in: ["pending", "enrolled", "in_progress", "completed", "expired"] } },
          },
          enrollments: {
            where: { status: { in: ["enrolled", "in_progress", "completed"] } },
          },
        },
      },
    },
  },
  requestedBy: {
    select: {
      name: true,
      surname: true,
      patronymic: true,
    },
  },
} satisfies Prisma.CourseDeletionRequestInclude;

async function findDeletionRequestsPage(
  where: Prisma.CourseDeletionRequestWhereInput,
  skip: number,
  take: number,
  pendingFirst: boolean,
) {
  if (!pendingFirst) {
    return prisma.courseDeletionRequest.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: deletionRequestListInclude,
    });
  }

  const pendingWhere: Prisma.CourseDeletionRequestWhereInput = {
    AND: [where, { status: "pending" }],
  };
  const reviewedWhere: Prisma.CourseDeletionRequestWhereInput = {
    AND: [where, { status: { not: "pending" } }],
  };
  const pendingCount = await prisma.courseDeletionRequest.count({
    where: pendingWhere,
  });
  const pendingSkip = Math.min(skip, pendingCount);
  const pendingTake = Math.max(0, Math.min(take, pendingCount - skip));
  const reviewedSkip = Math.max(0, skip - pendingCount);
  const reviewedTake = take - pendingTake;

  const [pendingItems, reviewedItems] = await Promise.all([
    pendingTake > 0
      ? prisma.courseDeletionRequest.findMany({
          where: pendingWhere,
          skip: pendingSkip,
          take: pendingTake,
          orderBy: { createdAt: "desc" },
          include: deletionRequestListInclude,
        })
      : Promise.resolve([]),
    reviewedTake > 0
      ? prisma.courseDeletionRequest.findMany({
          where: reviewedWhere,
          skip: reviewedSkip,
          take: reviewedTake,
          orderBy: { createdAt: "desc" },
          include: deletionRequestListInclude,
        })
      : Promise.resolve([]),
  ]);

  return [...pendingItems, ...reviewedItems];
}

export async function listDeletionRequests(query: {
  page?: string | null;
  limit?: string | null;
  offset?: string | null;
  status?: EnrollmentStatus | null;
}): Promise<DeletionRequestListResponse> {
  const { page, limit, offset, status } = query;
  const parsedLimit = Math.max(1, limit ? parseInt(limit, 10) || 10 : 10);
  const parsedPage = Math.max(1, page ? parseInt(page, 10) || 1 : 1);
  const parsedOffset =
    offset != null && offset !== ""
      ? Math.max(0, parseInt(offset, 10) || 0)
      : (parsedPage - 1) * parsedLimit;
  const where: Prisma.CourseDeletionRequestWhereInput = {
    status: status ? { equals: status } : undefined,
  };
  const total = await prisma.courseDeletionRequest.count({ where });
  const items = await findDeletionRequestsPage(
    where,
    parsedOffset,
    parsedLimit,
    status == null,
  );
  const courseIds = [...new Set(items.map((item) => item.courseId))];
  const certificateCountRows =
    courseIds.length === 0
      ? []
      : await prisma.userCourse.groupBy({
          by: ["courseId"],
          where: {
            courseId: { in: courseIds },
            certificate: { is: { revokedAt: null } },
          },
          _count: { _all: true },
        });
  const certificatesCountByCourseId = new Map(
    certificateCountRows.map((row) => [row.courseId, row._count._all]),
  );
  const result: DeletionRequestListResponse = {
    items: items.map((item) => ({
      id: item.id,
      courseId: item.courseId,
      requestedById: item.requestedById,
      status: item.status,
      reason: item.reason,
      reviewedById: item.reviewedById,
      reviewedAt: item.reviewedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      course: {
        name: item.course.name,
        slug: item.course.slug,
      },
      user: item.requestedBy,
      activeEnrollmentsCount: item.course._count.enrollments,
      usersCount: item.course._count.enrollmentRequests,
      certificatesCount: certificatesCountByCourseId.get(item.courseId) ?? 0,
    })),
    total,
    page: parsedPage,
    limit: parsedLimit,
    offset: parsedOffset,
    pageCount: Math.max(1, Math.ceil(total / parsedLimit)),
  };
  return result;
}

export async function findCourse(id: string) {
  const session = await auth();
  return prisma.course.findFirst({
    where: {
      ...parseIdParam(id),
    },
    include: {
      ...courseSingleInclude,
      enrollments: session?.user?.id ? true : false,
    },
  });
}

export function prismaErrorResponse(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError("Курс с таким slug уже существует", 409);
    }
    if (error.code === "P2003") {
      return jsonError("Некорректная ссылка на категорию или файл обложки", 400);
    }
  }
  console.error(error);
  return jsonError("Внутренняя ошибка сервера", 500);
}

export function getCertificateTemplatesList(): string[] {
  const dir = path.join(process.cwd(), "public", "images", "pdf_templates");
  return readdirSync(dir).filter((name) => !name.startsWith(".") && name !== 'course_default.pdf');
}
