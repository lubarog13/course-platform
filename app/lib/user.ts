import { prisma } from "@/app/lib/prisma";
import type { UserDetails } from "@/app/lib/models";
import { sendEmailNotification } from "@/app/lib/notifications";
import { Prisma, type CourseLevel, type Role } from "@prisma/client";

export async function getUser(id: string) {
  return prisma.user.findUnique({
    where: {
      id: Number(id),
    },
  });
}

export type RecentUserDto = {
  id: number;
  name: string;
  surname: string;
  patronymic: string | null;
  email: string;
  phone: string | null;
  role: Role;
  emailVerifiedAt: string | null;
  createdAt: string;
};

/** Пользователи, зарегистрированные за последние `days` дней (без удалённых). */
export async function getRecentRegistrations(
  days = 7,
): Promise<RecentUserDto[]> {
  const safeDays = Number.isFinite(days)
    ? Math.min(90, Math.max(1, Math.floor(days)))
    : 7;
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (safeDays - 1));

  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      createdAt: { gte: since },
    },
    select: {
      id: true,
      name: true,
      surname: true,
      patronymic: true,
      email: true,
      phone: true,
      role: true,
      emailVerifiedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return users.map(mapRecentUser);
}

const unverifiedUserSelect = {
  id: true,
  name: true,
  surname: true,
  patronymic: true,
  email: true,
  phone: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

function mapRecentUser(user: {
  id: number;
  name: string;
  surname: string;
  patronymic: string | null;
  email: string;
  phone: string | null;
  role: Role;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}): RecentUserDto {
  return {
    id: user.id,
    name: user.name,
    surname: user.surname,
    patronymic: user.patronymic,
    email: user.email,
    phone: user.phone,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

export type UnverifiedUserListResponse = {
  items: RecentUserDto[];
  total: number;
  page: number;
  limit: number;
  offset: number;
  pageCount: number;
};

/** Пользователи без подтверждённой учётной записи (emailVerifiedAt = null). */
export async function listUnverifiedUsers(query: {
  page?: string | null;
  limit?: string | null;
  offset?: string | null;
}): Promise<UnverifiedUserListResponse> {
  const parsedLimit = Math.min(
    50,
    Math.max(1, query.limit ? parseInt(query.limit, 10) || 10 : 10),
  );
  const parsedPage = Math.max(
    1,
    query.page ? parseInt(query.page, 10) || 1 : 1,
  );
  const parsedOffset =
    query.offset != null && query.offset !== ""
      ? Math.max(0, parseInt(query.offset, 10) || 0)
      : (parsedPage - 1) * parsedLimit;

  const where = {
    deletedAt: null,
    emailVerifiedAt: null,
  };

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: unverifiedUserSelect,
      orderBy: { createdAt: "desc" },
      take: parsedLimit,
      skip: parsedOffset,
    }),
  ]);

  return {
    items: users.map(mapRecentUser),
    total,
    page: parsedPage,
    limit: parsedLimit,
    offset: parsedOffset,
    pageCount: Math.max(1, Math.ceil(total / parsedLimit)),
  };
}

/**
 * Удаляет пользователя без подтверждённой учётной записи.
 * Email освобождается, чтобы можно было зарегистрироваться снова.
 * Перед удалением отправляет уведомление на почту пользователя.
 */
export async function deleteUnverifiedUser(
  userId: number,
  actorId: number,
): Promise<void> {
  if (userId === actorId) {
    throw new Error("Нельзя удалить собственную учётную запись", {
      cause: "conflict",
    });
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, emailVerifiedAt: true, role: true },
  });
  if (!user) {
    throw new Error("Пользователь не найден", { cause: "not_found" });
  }
  if (user.emailVerifiedAt) {
    throw new Error(
      "Можно удалить только пользователя без подтверждённой учётной записи",
      { cause: "conflict" },
    );
  }
  if (user.role === "admin") {
    throw new Error("Нельзя удалить администратора", { cause: "conflict" });
  }

  try {
    await sendEmailNotification(userId, {
      title: "Учётная запись удалена администратором платформы",
      body: "Ваша учётная запись удалена администратором платформы.",
    });
  } catch (error) {
    console.error(
      "Не удалось отправить письмо об удалении учётной записи:",
      error,
    );
  }

  try {
    await prisma.user.delete({ where: { id: userId } });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error("Нельзя удалить пользователя: есть связанные данные", {
        cause: "conflict",
      });
    }
    throw error;
  }
}

export type PublicCourseSummary = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  level: CourseLevel | null;
  coverUrl: string | null;
  tags: string[];
};

export type PublicUserProfile = {
  id: number;
  name: string;
  surname: string;
  patronymic: string | null;
  avatarUrl: string | null;
  role: Role;
  userDetails: UserDetails | null;
  taughtCourses: PublicCourseSummary[];
  completedCourses: PublicCourseSummary[];
  email: string | null;
  phone: string | null;
};

function mapCourse(course: {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  level: CourseLevel | null;
  coverFile: { url: string } | null;
  tags: string[];
}): PublicCourseSummary {
  return {
    id: course.id,
    name: course.name,
    slug: course.slug,
    description: course.description,
    level: course.level,
    coverUrl: course.coverFile?.url ?? null,
    tags: course.tags ?? [],
  };
}

const publishedCourseSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  level: true,
  coverFile: { select: { url: true } },
  tags: true,
} as const;

/** Публичный профиль без email / phone / passwordHash */
export async function getPublicUserProfile(
  id: string,
): Promise<PublicUserProfile | null> {
  const userId = Number(id);
  if (!Number.isFinite(userId) || userId <= 0) return null;

  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      name: true,
      surname: true,
      patronymic: true,
      role: true,
      userDetails: true,
      avatarFile: { select: { url: true } },
      email: true,
      phone: true,
      instructedCourses: {
        where: {
          course: {
            deletedAt: null,
            publishedAt: { not: null },
          },
        },
        select: {
          course: { select: publishedCourseSelect },
        },
        orderBy: { createdAt: "desc" },
      },
      enrollments: {
        where: {
          status: "completed",
          course: {
            deletedAt: null,
            publishedAt: { not: null },
          },
        },
        select: {
          course: { select: publishedCourseSelect },
        },
        orderBy: { endDate: "desc" },
      },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    surname: user.surname,
    patronymic: user.patronymic,
    avatarUrl: user.avatarFile?.url ?? null,
    role: user.role,
    userDetails: (user.userDetails as UserDetails | null) ?? null,
    taughtCourses: user.instructedCourses.map((row) => mapCourse(row.course)),
    completedCourses: user.enrollments.map((row) => mapCourse(row.course)),
    email: user.email,
    phone: user.phone,
  };
}
