import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { getTeacherCourseTestDifficulty } from "@/app/lib/dashboard";

export const dynamic = "force-dynamic";

/** Сложность тестов выбранного курса преподавателя. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "teacher" && session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  const course =
    request.nextUrl.searchParams.get("course") ??
    request.nextUrl.searchParams.get("slug");
  if (!course) {
    return jsonError("Укажите course (slug или id)", 400);
  }

  try {
    const stats = await getTeacherCourseTestDifficulty(
      course,
      Number(session.user.id),
      { isAdmin: session.user.role === "admin" },
    );
    return NextResponse.json(stats);
  } catch (error) {
    if (error instanceof Error && error.cause === "not_found") {
      return jsonError(error.message, 404);
    }
    return prismaErrorResponse(error, "Статистика тестов");
  }
}
