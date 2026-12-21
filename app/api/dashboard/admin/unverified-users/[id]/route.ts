import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { parseNumericId, prismaErrorResponse } from "@/app/lib/api";
import { jsonError } from "@/app/lib/courses";
import { deleteUnverifiedUser } from "@/app/lib/user";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

/** DELETE — удалить пользователя без подтверждённой учётной записи. Только admin. */
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const { id } = await params;
    await deleteUnverifiedUser(parseNumericId(id), Number(session.user.id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.cause === "invalid") return jsonError(error.message, 400);
      if (error.cause === "not_found") return jsonError(error.message, 404);
      if (error.cause === "conflict") return jsonError(error.message, 409);
    }
    return prismaErrorResponse(error, "Пользователь");
  }
}
