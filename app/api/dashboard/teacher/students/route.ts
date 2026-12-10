import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { getTeacherStudentStatusBars } from "@/app/lib/dashboard";

export const dynamic = "force-dynamic";

/** Число студентов на курсах преподавателя по статусам. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "teacher" && session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const stats = await getTeacherStudentStatusBars(Number(session.user.id));
    return NextResponse.json(stats);
  } catch (error) {
    return prismaErrorResponse(error, "Статистика студентов");
  }
}
