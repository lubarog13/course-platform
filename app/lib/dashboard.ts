import type { EnrollmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/app/lib/prisma";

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

type CoursePieRow = {
  status: EnrollmentStatus;
  deadline: Date | null;
  certificate: { revokedAt: Date | null } | null;
};

/** Курсы студента по взаимоисключающим состояниям для круговой диаграммы. */
export async function getStudentCoursePie(
  userId: number,
  range: { from?: Date; to?: Date } = {},
): Promise<CoursePieStats> {
  const where: Prisma.UserCourseWhereInput = { userId };
  if (range.from || range.to) {
    where.startDate = {
      ...(range.from ? { gte: range.from } : {}),
      ...(range.to ? { lte: range.to } : {}),
    };
  }

  const courses = await prisma.userCourse.findMany({
    where,
    select: {
      status: true,
      deadline: true,
      certificate: { select: { revokedAt: true } },
    },
  });

  const counts = Object.fromEntries(
    COURSE_PIE_KEYS.map((key) => [key, 0]),
  ) as Record<CoursePieKey, number>;

  const now = new Date();
  for (const course of courses) {
    const bucket = classifyCourse(course, now);
    if (bucket) counts[bucket] += 1;
  }

  return {
    from: range.from?.toISOString() ?? null,
    to: range.to?.toISOString() ?? null,
    items: COURSE_PIE_KEYS.map((key) => ({ key, value: counts[key] })),
  };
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
