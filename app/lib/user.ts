import { prisma } from "@/app/lib/prisma";
import type { UserDetails } from "@/app/lib/models";
import type { CourseLevel, Role } from "@prisma/client";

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

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    surname: user.surname,
    patronymic: user.patronymic,
    email: user.email,
    phone: user.phone,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  }));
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
