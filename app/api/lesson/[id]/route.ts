import { type NextRequest, NextResponse } from "next/server";

import { jsonError, parseNumericId, prismaErrorResponse } from "@/app/lib/api";
import {
  deleteLesson,
  findLesson,
  lessonRecordFields,
  parseLessonBody,
  refreshCourseEnrollmentsProgress,
  replaceLessonQuestions,
} from "@/app/lib/lessons";
import { isCourseStaff } from "@/app/lib/enrollment";
import { prisma } from "@/app/lib/prisma";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await auth();
      if (!session?.user?.id) {
        return jsonError("Не авторизован", 401);
      }
    const isStaffRole = session.user.role !== "student";
    // isCorrect в опциях — только преподавателям/админам (для проверки и редактора)
    const includeCorrect =
      request.nextUrl.searchParams.get("includeCorrect") === "1" && isStaffRole;
    const testIsTeacher =
      request.nextUrl.searchParams.get("testIsTeacher") === "1";
    const lesson = await findLesson(
      parseNumericId(id),
      Number(session.user.id),
      isStaffRole,
      testIsTeacher,
      includeCorrect,
    );
    if (!lesson) {
      return jsonError("Урок не найден", 404);
    }
    return NextResponse.json(lesson);
  } catch (error) {
    return prismaErrorResponse(error, "Урок");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const lessonId = parseNumericId(id);
    const session = await auth();
    if (!session?.user?.id || !session.user.role) {
      return jsonError("Не авторизован", 401);
    }
    const existing = await findLesson(lessonId, Number(session?.user?.id), session?.user?.role !== "student", false, true);
    if (!existing) {
      return jsonError("Урок не найден", 404);
    }

    const part = await prisma.coursePart.findFirst({
      where: {
        id: existing.coursePartId,
        deletedAt: null,
        course: { deletedAt: null },
      },
      select: { courseId: true },
    });
    if (!part) {
      return jsonError("Урок не найден", 404);
    }
    const staff = await isCourseStaff(
      part.courseId,
      Number(session.user.id),
      session.user.role as Role,
    );
    if (!staff) {
      return jsonError("Нет прав на редактирование урока", 403);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Некорректный JSON", 400);
    }

    const data = parseLessonBody(body, "update");
    const fields = lessonRecordFields(data);
    const nextType = data.type ?? existing.type;

    if (data.testQuestions !== undefined && nextType !== "test") {
      return jsonError("Поле testQuestions допустимо только для type=test", 400);
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(fields).length > 0) {
        await tx.lesson.update({
          where: { id: lessonId },
          data: fields,
        });
      }

      if (nextType === "test" && data.testQuestions !== undefined) {
        await replaceLessonQuestions(lessonId, data.testQuestions, tx);
      }

      if (nextType !== "test" && existing.type === "test") {
        await replaceLessonQuestions(lessonId, [], tx);
      }
    });

    if (data.publishedAt !== undefined) {
      await refreshCourseEnrollmentsProgress(part.courseId);
    }

    const full = await findLesson(lessonId, Number(session?.user?.id), session?.user?.role !== "student", false, true);
    return NextResponse.json(full);
  } catch (error) {
    return prismaErrorResponse(error, "Урок");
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
    const lessonId = parseNumericId(id);
    const result = await deleteLesson(lessonId, {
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
    return prismaErrorResponse(error, "Урок");
  }
}
