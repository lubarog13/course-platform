import { type NextRequest, NextResponse } from "next/server";

import { jsonError, parseNumericId, prismaErrorResponse } from "@/app/lib/api";
import {
  deleteCoursePart,
  findCoursePart,
  parseCoursePartBody,
  unpublishCoursePart,
} from "@/app/lib/courseParts";
import { isCourseStaff } from "@/app/lib/enrollment";
import { prisma } from "@/app/lib/prisma";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

async function requireStaff(partId: number) {
  const session = await auth();
  if (!session?.user?.id || !session.user.role) {
    return { error: jsonError("Не авторизован", 401) } as const;
  }

  const existing = await prisma.coursePart.findFirst({
    where: { id: partId, deletedAt: null, course: { deletedAt: null } },
    select: { id: true, courseId: true },
  });
  if (!existing) {
    return { error: jsonError("Часть курса не найдена", 404) } as const;
  }

  const staff = await isCourseStaff(
    existing.courseId,
    Number(session.user.id),
    session.user.role as Role,
  );
  if (!staff) {
    return { error: jsonError("Нет прав на редактирование части курса", 403) } as const;
  }

  return {
    actor: {
      id: Number(session.user.id),
      role: session.user.role as Role,
    },
  } as const;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const showDeleted = _request.nextUrl.searchParams.get("showDeleted") === "true";
    const showDrafts = _request.nextUrl.searchParams.get("showDrafts") === "true";
    const part = await findCoursePart(parseNumericId(id), showDeleted, showDrafts);
    if (!part) {
      return jsonError("Часть курса не найдена", 404);
    }
    return NextResponse.json(part);
  } catch (error) {
    return prismaErrorResponse(error, "Часть курса");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const partId = parseNumericId(id);
    const access = await requireStaff(partId);
    if ("error" in access) return access.error;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Некорректный JSON", 400);
    }

    const raw =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : null;
    if (raw?.publishedAt === null) {
      const unpublished = await unpublishCoursePart(partId, access.actor);
      return NextResponse.json(unpublished);
    }

    const existing = await findCoursePart(partId);
    if (!existing) {
      return jsonError("Часть курса не найдена", 404);
    }

    const data = parseCoursePartBody(body, "update");
    await prisma.coursePart.update({
      where: { id: partId },
      data,
    });

    const full = await findCoursePart(partId);
    return NextResponse.json(full);
  } catch (error) {
    if (error instanceof Error && error.cause === "not_found") {
      return jsonError(error.message, 404);
    }
    if (error instanceof Error && error.cause === "forbidden") {
      return jsonError(error.message, 403);
    }
    return prismaErrorResponse(error, "Часть курса");
  }
}

export async function PUT(request: NextRequest, context: RouteParams) {
  return PATCH(request, context);
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session?.user?.id || !session.user.role) {
      return jsonError("Не авторизован", 401);
    }
    const partId = parseNumericId(id);
    const result = await deleteCoursePart(partId, {
      id: Number(session.user.id),
      role: session.user.role as Role,
    });
    if (!result.deleted) {
      return NextResponse.json(
        { error: result.message, canUnpublish: result.canUnpublish },
        { status: 409 },
      );
    }
    return NextResponse.json({ id: result.id, deletedAt: result.deletedAt });
  } catch (error) {
    if (error instanceof Error && error.cause === "not_found") {
      return jsonError(error.message, 404);
    }
    if (error instanceof Error && error.cause === "forbidden") {
      return jsonError(error.message, 403);
    }
    return prismaErrorResponse(error, "Часть курса");
  }
}
