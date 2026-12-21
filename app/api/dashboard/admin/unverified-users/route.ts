import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { listUnverifiedUsers } from "@/app/lib/user";

export const dynamic = "force-dynamic";

/** Список пользователей без подтверждённой учётной записи. Только admin. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const params = request.nextUrl.searchParams;
    const list = await listUnverifiedUsers({
      page: params.get("page"),
      limit: params.get("limit"),
      offset: params.get("offset"),
    });
    return NextResponse.json(list);
  } catch (error) {
    return prismaErrorResponse(error, "Неподтверждённые пользователи");
  }
}
