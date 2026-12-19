import { NextRequest, NextResponse } from "next/server";
import type { EnrollmentStatus } from "@prisma/client";

import { prismaErrorResponse } from "@/app/lib/api";
import { jsonError, listDeletionRequests } from "@/app/lib/courses";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

const DELETION_REQUEST_STATUSES: EnrollmentStatus[] = [
  "pending",
  "enrolled",
  "in_progress",
  "completed",
  "dropped",
  "expired",
];

/** Список заявок на удаление курса. Только администратор. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return jsonError("Не авторизован", 401);
  }
  if (session.user.role !== "admin") {
    return jsonError("Нет доступа", 403);
  }

  const statusParam = request.nextUrl.searchParams.get("status");
  if (
    statusParam &&
    !DELETION_REQUEST_STATUSES.includes(statusParam as EnrollmentStatus)
  ) {
    return jsonError("Некорректный статус заявки", 400);
  }

  try {
    const list = await listDeletionRequests({
      page: request.nextUrl.searchParams.get("page"),
      limit: request.nextUrl.searchParams.get("limit"),
      offset: request.nextUrl.searchParams.get("offset"),
      status: statusParam ? (statusParam as EnrollmentStatus) : null,
    });
    return NextResponse.json(list);
  } catch (error) {
    return prismaErrorResponse(error, "Заявки на удаление курса");
  }
}
