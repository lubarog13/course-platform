import { auth } from "@/auth";
import { jsonError } from "@/app/lib/courses";
import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { sendEmailNotification } from "@/app/lib/notifications";

export async function POST(request: Request) {
    try {
    const { studentId, partId } = await request.json();
    const session = await auth();
    if (!session?.user?.id) {
      return jsonError("Не авторизован", 401);
    }
    if (session.user.role !== "teacher" && session.user.role !== "admin") {
      return jsonError("Нет доступа", 403);
    }
    const coursePart = await prisma.coursePart.findUnique({
        where: {
            id: partId,
        },
        include: {
            course: {
                include: {
                    instructors: {
                        select: {
                            userId: true,
                        },
                    },
                }
            }
        },
    });
    if (session.user.role === 'teacher') {
        if (!coursePart) {
            return jsonError("Часть курса не найдена", 404);
        }
        if (coursePart.course.instructors.find(instructor => instructor.userId === (Number(session.user.id))) === undefined) {
            return jsonError("Вы не являетесь инструктором этого курса", 403);
        }
    }
    const student = await prisma.user.findUnique({
        where: {
            id: studentId,
        },
    });
    if (!student) {
        return jsonError("Студент не найден", 404);
    }
    const userCoursePart = await prisma.userCoursePart.findUnique({
        where: {
            userId_coursePartId: {
                userId: studentId,
                coursePartId: partId,
            },
        },
    });
    if (!userCoursePart) {
        return jsonError("Студент не записан на эту часть курса", 404);
    }
    const deadline = userCoursePart.deadline;
    if (!deadline) {
        return jsonError("Дедлайн не найден", 404);
    }
    const message = await prisma.message.create({
        data: {
            senderId: Number(session.user.id),
            receiverId: studentId,
            content: `# Напоминание о дедлайне по тесту ${coursePart?.course.name}
            
            ## Срок сдачи теста
            ${deadline.toLocaleString('ru-RU')} (по Московскому времени)

            Курс: ${coursePart?.course.name}
            
            Пожалуйста, сдайте тест до ${deadline.toLocaleString('ru-RU')}.
            `,
        },
    });
    try {
        await sendEmailNotification(message.receiverId, {
          title: "Преподаватель напомнил о сроке сдачи теста",
          body: "Преподаватель " + session.user.name + " напомнил вам о сроке сдачи теста",
          url: '/user/messages?receiverId=' + message.receiverId,
          label: 'Открыть чат'
        });
      } catch (error) {
        console.error("Error sending email notification:", error);
      }
    return NextResponse.json({ message }, { status: 200 });
    } catch (error) {
        return jsonError("Ошибка при отправке напоминания", 500);
    }
}