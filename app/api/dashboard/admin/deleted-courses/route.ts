import { NextRequest, NextResponse } from "next/server";

import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError, listCourses } from "@/app/lib/courses";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

/** Список удалённых курсов, сначала недавно удалённые. Только администратор. */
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
    const result = await listCourses({
      deleted: "1",
      page: params.get("page"),
      limit: params.get("limit"),
      offset: params.get("offset"),
      sort: params.get("sort") ?? "deletedAt",
      order: params.get("order") ?? "desc",
      viewerId: Number(session.user.id),
      viewerIsAdmin: true,
    });
    return NextResponse.json(result);
  } catch (error) {
    return prismaErrorResponse(error, "Удалённые курсы");
  }
}
