import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { getTeacherTotalStats } from "@/app/lib/dashboard";

export const dynamic = "force-dynamic";

/** Сводка преподавателя: курсы, уроки, студенты, отзывы и т.д. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "teacher" && session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const stats = await getTeacherTotalStats(Number(session.user.id));
    return NextResponse.json(stats);
  } catch (error) {
    if (error instanceof Error && error.cause === "not_found") {
      return jsonError(error.message, 404);
    }
    return prismaErrorResponse(error, "Статистика преподавателя");
  }
}
