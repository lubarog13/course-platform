import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { getRecentCertificates } from "@/app/lib/certificate";
import { jsonError } from "@/app/lib/courses";

export const dynamic = "force-dynamic";

/** Сертификаты, выданные за последние N дней (только admin). */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const daysParam = request.nextUrl.searchParams.get("days");
    const days = daysParam != null ? Number(daysParam) : 7;
    if (daysParam != null && (!Number.isFinite(days) || days < 1)) {
      return jsonError("Параметр days должен быть положительным числом", 400);
    }

    const safeDays = Math.min(90, Math.max(1, Math.floor(days)));
    const items = await getRecentCertificates(safeDays);
    return NextResponse.json({ days: safeDays, items });
  } catch (error) {
    return prismaErrorResponse(error, "Список сертификатов");
  }
}
