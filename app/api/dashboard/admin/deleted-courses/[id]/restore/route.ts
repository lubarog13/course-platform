import { NextRequest, NextResponse } from "next/server";
import type { Role } from "@prisma/client";

import { parseNumericId, prismaErrorResponse } from "@/app/lib/api";
import {
  jsonError,
  restoreCourse,
  serializeCourse,
  toCourseFullDto,
} from "@/app/lib/courses";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/dashboard/admin/deleted-courses/[id]/restore — восстановить курс. */
export async function POST(_request: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user?.id || !session.user.role) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  try {
    const { id } = await params;
    const restored = await restoreCourse(parseNumericId(id), {
      id: Number(session.user.id),
      role: session.user.role as Role,
    });
    return NextResponse.json(toCourseFullDto(serializeCourse(restored as never)));
  } catch (error) {
    if (error instanceof Error) {
      if (error.cause === "invalid") return jsonError(error.message, 400);
      if (error.cause === "not_found") return jsonError(error.message, 404);
      if (error.cause === "forbidden") return jsonError(error.message, 403);
      if (error.cause === "conflict") return jsonError(error.message, 409);
    }
    return prismaErrorResponse(error, "Курс");
  }
}
