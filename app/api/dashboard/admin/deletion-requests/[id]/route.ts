import { NextRequest, NextResponse } from "next/server";

import { parseNumericId, prismaErrorResponse } from "@/app/lib/api";
import { jsonError, rejectCourseDeletionRequest } from "@/app/lib/courses";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/dashboard/admin/deletion-requests/[id] — отклонить заявку. */
export async function PATCH(_request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const { id } = await params;
    const updated = await rejectCourseDeletionRequest(
      parseNumericId(id),
      Number(session.user.id),
    );
    return NextResponse.json({ request: updated });
  } catch (error) {
    if (error instanceof Error) {
      if (error.cause === "invalid") return jsonError(error.message, 400);
      if (error.cause === "not_found") return jsonError(error.message, 404);
      if (error.cause === "conflict") return jsonError(error.message, 409);
    }
    return prismaErrorResponse(error, "Заявка на удаление курса");
  }
}
