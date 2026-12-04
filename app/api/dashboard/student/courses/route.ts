import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { getStudentCourseDashboard } from "@/app/lib/dashboard";

export const dynamic = "force-dynamic";

/** Статусы и прогресс курсов текущего пользователя для дашборда. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }

  try {
    const from = parseDateParam(request.nextUrl.searchParams.get("from"), "from", "start");
    const to = parseDateParam(request.nextUrl.searchParams.get("to"), "to", "end");
    if (from && to && from > to) {
      return jsonError("Параметр from не может быть позже to", 400);
    }

    const stats = await getStudentCourseDashboard(Number(session.user.id), {
      from,
      to,
    });
    return NextResponse.json(stats);
  } catch (error) {
    return prismaErrorResponse(error, "Статистика курсов");
  }
}

function parseDateParam(
  value: string | null,
  field: string,
  bound: "start" | "end",
): Date | undefined {
  if (!value) return undefined;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(
    dateOnly ? `${value}T${bound === "start" ? "00:00:00.000" : "23:59:59.999"}` : value,
  );
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Параметр ${field} должен быть датой`, { cause: "invalid" });
  }
  return date;
}
