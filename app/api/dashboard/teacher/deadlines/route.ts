import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import {
  getTeacherCourseDeadlineStudents,
  type TeacherDeadlineFilter,
  type TeacherDeadlineSort,
} from "@/app/lib/dashboard";

export const dynamic = "force-dynamic";

const ALLOWED_FILTERS = new Set<TeacherDeadlineFilter>([
  "all",
  "upcoming",
  "overdue",
]);
const ALLOWED_SORTS = new Set<TeacherDeadlineSort>(["deadline", "name"]);

/** Студенты курса с просроченным или скорым (<= 2 дн.) дедлайном по тестам. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "teacher" && session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  const sp = request.nextUrl.searchParams;
  const course = sp.get("course") ?? sp.get("slug");
  if (!course) {
    return jsonError("Укажите course (slug или id)", 400);
  }

  const rawFilter = (sp.get("filter") ?? "all") as TeacherDeadlineFilter;
  const filter: TeacherDeadlineFilter = ALLOWED_FILTERS.has(rawFilter)
    ? rawFilter
    : "all";

  const rawSort = (sp.get("sort") ?? "deadline") as TeacherDeadlineSort;
  const sort: TeacherDeadlineSort = ALLOWED_SORTS.has(rawSort)
    ? rawSort
    : "deadline";

  const limitParam = Number(sp.get("limit") ?? 20);
  const offsetParam = Number(sp.get("offset") ?? 0);
  const limit = Number.isFinite(limitParam) ? limitParam : 20;
  const offset = Number.isFinite(offsetParam) ? offsetParam : 0;

  try {
    const page = await getTeacherCourseDeadlineStudents(
      course,
      Number(session.user.id),
      {
        isAdmin: session.user.role === "admin",
        filter,
        sort,
        limit,
        offset,
      },
    );
    return NextResponse.json(page);
  } catch (error) {
    if (error instanceof Error && error.cause === "not_found") {
      return jsonError(error.message, 404);
    }
    return prismaErrorResponse(error, "Дедлайны студентов");
  }
}
