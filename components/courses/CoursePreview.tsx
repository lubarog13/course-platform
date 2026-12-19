"use client";
import { CourseDto } from "@/app/lib/courses";
import MarkdownContent from "@/components/base/MarkdownContent";
import { Star, LockIcon, PlayIcon, XIcon, PencilIcon, FlagIcon, TrashIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { declOfNum } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MessageCirclePlus, StarOff, StarHalf } from "lucide-react";
import { UserCourse } from "@prisma/client";
import { useSession } from "next-auth/react";
import CourseReviewModal from "@/components/courses/CourseReviewModal";
import { CourseReviewCarousel } from "./CourseReviewCarousel";
import { ReviewDto } from "@/app/lib/reviews";
import ReportDialog from "../messages/ReportDialog";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../ui/alert-dialog";
import { toast } from "@/components/ui/toast"
import {type DeleteCourseResult} from "@/app/lib/courses";
import { coursePartPublishLabel, deriveCoursePartPublishStatus } from "@/app/lib/coursePartPublish";
import { Badge } from "@/components/ui/badge";

function previewPartPublishLabel(part: CourseDto["parts"][number]) {
  if (!("lessons" in part) || !Array.isArray(part.lessons)) return null;
  return coursePartPublishLabel(deriveCoursePartPublishStatus(part.lessons));
}

export function CoursePreview({ course, canSeeDrafts = false }: { course: CourseDto; canSeeDrafts?: boolean }) {
  const router = useRouter();
  const {data: session, status} = useSession();
  const duration = useMemo(() => {
    const hours = Math.round(course.durationSeconds / 3600);
    const minutes = Math.round(course.durationSeconds / 60) % 60;
    return `${hours} ${declOfNum(hours, ["час", "часа", "часов"])} ${minutes} ${declOfNum(minutes, ["минута", "минуты", "минут"])}`;
  }, [course.durationSeconds]);
  const [enrollment, setEnrollment] = useState<UserCourse | null>(null);
  const [reviews, setReviews] = useState<ReviewDto[] | null>(null);
  const [requested, setRequested] = useState<Boolean>(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleteDialogLoading, setIsDeleteDialogLoading] = useState(false);
  const [isReasonDialogOpen, setIsReasonDialogOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  let imageFile: string;
  if (course.coverFile?.url) {
    const filename =
      typeof course.coverFile?.url === "string"
        ? course.coverFile?.url.split(/[/\\]/).pop()
        : undefined;
    imageFile = filename
      ? `/api/uploads/${encodeURIComponent(filename)}`
      : "/images/course-placeholder.jpeg";
  } else {
    imageFile = "/images/course-placeholder.jpeg";
  }
  useEffect(() => {
    if (course.enrollments && course.enrollments.length > 0) {
      setEnrollment(course.enrollments[0]);
    }
  }, [course.enrollments]);

  useEffect(() => {
    const controller = new AbortController();
    setReviews(null);
    fetch(`/api/review?courseId=${course.id}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          setReviews([]);
          return;
        }
        const data = (await response.json()) as { reviews?: ReviewDto[] };
        setReviews(data.reviews ?? []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setReviews([]);
      });
    return () => controller.abort();
  }, [course.id]);

  const [isInstructor, setIsInstructor] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (session?.user?.id && course.instructors.some(instructor => instructor.userId === Number(session.user.id))) {
      setIsInstructor(true);
    }
    if (session?.user?.role === "admin") {
      setIsAdmin(true);
    }
  }, [session?.user?.id, course.instructors]);

  const [isDesktop, setIsDesktop] = useState(true);
  const [isEnrollmentDialogOpen, setIsEnrollmentDialogOpen] = useState(false);
  const [isEnrollmentLoading, setIsEnrollmentLoading] = useState(false);
  const [isDroppedDialogOpen, setIsDroppedDialogOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const canReview =
    session?.user?.id != null &&
    course.enrollments.some(
      (item) =>
        item.userId === Number(session.user.id) &&
        (item.status === "enrolled" ||
          item.status === "in_progress" ||
          item.status === "completed"),
    );
  

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const createEnrollment = async () => {
    if (status === "unauthenticated" ) {
      router.push(`/login?redirect=/courses/${course.slug}`);
      return;
    }
    setIsEnrollmentLoading(true);
    const response = await fetch(`/api/enroll`, {
      method: "POST",
      body: JSON.stringify({ courseId: course.id, userId: session?.user?.id }),
    });
    if (response.ok) {
      if (course.needEnrollment) {
        setIsEnrollmentDialogOpen(true);
        response.json().then(data => {
          setEnrollment(data);
        });
      } else {
        router.push(`/courses/${course.slug}/learn`);
      }
    }
    setIsEnrollmentLoading(false);
  };


  const deleteCourse = async (reason?: string) => {
    setIsDeleteDialogLoading(true);
    setReasonError(null);
    try {
      const response = await fetch(`/api/course/${course.id}`, {
        method: "DELETE",
        headers: reason ? { "Content-Type": "application/json" } : undefined,
        body: reason ? JSON.stringify({ reason }) : undefined,
      });
      const data = (await response.json().catch(() => null)) as
        | (DeleteCourseResult & { message?: string; error?: string })
        | null;
      if (!response.ok) {
        toast.add({
          title: "Ошибка",
          description: data?.error ?? "Не удалось удалить курс",
          type: "error",
        });
        return;
      }
      if (data && "needsAdminApproval" in data && data.needsAdminApproval) {
        setIsDeleteDialogOpen(false);
        setIsReasonDialogOpen(true);
        return;
      }
      if (data?.requested) {
        toast.add({
          title: "Заявка на удаление курса подана",
          description:
            "Поскольку на курс записаны студенты или выданы сертификаты, заявка на удаление будет рассмотрена администратором.",
          type: "success",
        });
        setRequested(true);
        setIsDeleteDialogOpen(false);
        setIsReasonDialogOpen(false);
        setDeleteReason("");
        return;
      }
      toast.add({
        title: "Курс удален",
        description: "Курс успешно удален",
        type: "success",
      });
      setIsDeleteDialogOpen(false);
      router.push("/courses");
    } catch {
      toast.add({
        title: "Ошибка",
        description: "Не удалось удалить курс",
        type: "error",
      });
    } finally {
      setIsDeleteDialogLoading(false);
    }
  };

  const submitDeletionRequest = () => {
    const reason = deleteReason.trim();
    if (reason.length < 5) {
      setReasonError("Опишите причину удаления хотя бы в нескольких словах");
      return;
    }
    void deleteCourse(reason);
  };
  return (
    <>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Подтвердите удаление курса</AlertDialogTitle>
        </AlertDialogHeader>
        {isAdmin ? (
          <AlertDialogDescription>
          Вы уверены, что хотите удалить курс {course.name}? Восстановление курса невозможно.
        </AlertDialogDescription>) : (
          <AlertDialogDescription>
            Вы уверены, что хотите удалить курс {course.name}? Восстановление курса возможно только через администратора.
          </AlertDialogDescription>
        )}
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>Отмена</Button>
          <Button variant="destructive" onClick={() => void deleteCourse()} disabled={isDeleteDialogLoading}>{isDeleteDialogLoading ? <Loader2 className="w-4 h-4 inline-block mr-2 animate-spin" /> : "Удалить"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog
      open={isReasonDialogOpen}
      onOpenChange={(open) => {
        setIsReasonDialogOpen(open);
        if (!open) setReasonError(null);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Нужно одобрение администратора</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          На курс записаны студенты или выданы сертификаты. Укажите причину удаления — заявка будет отправлена администратору.
        </DialogDescription>
        <div className="grid gap-2">
          <Label htmlFor="course-delete-reason">Причина удаления</Label>
          <Textarea
            id="course-delete-reason"
            value={deleteReason}
            onChange={(event) => setDeleteReason(event.target.value)}
            placeholder="Почему курс нужно удалить"
            rows={4}
          />
          {reasonError ? (
            <p className="text-sm text-destructive">{reasonError}</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsReasonDialogOpen(false)}>
            Отмена
          </Button>
          <Button
            variant="destructive"
            onClick={submitDeletionRequest}
            disabled={isDeleteDialogLoading}
          >
            {isDeleteDialogLoading ? (
              <Loader2 className="mr-2 inline-block size-4 animate-spin" />
            ) : (
              "Отправить заявку"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <ReportDialog courseId={course.id} type="course" isOpen={isReportOpen} onOpenChange={setIsReportOpen} />
    <Dialog open={isEnrollmentDialogOpen} onOpenChange={setIsEnrollmentDialogOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Заявка на курс подана</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Ваша заявка на зачисление в курс {course.name} подана. После одобрения вы получите доступ к курсу.
        </DialogDescription>
      </DialogContent>
    </Dialog>
    <CourseReviewModal
      courseId={course.id}
      open={isReviewOpen}
      onOpenChange={setIsReviewOpen}
      onSubmitted={() => {
        fetch(`/api/review?courseId=${course.id}`)
          .then(async (response) => {
            if (!response.ok) return;
            const data = (await response.json()) as { reviews?: ReviewDto[] };
            setReviews(data.reviews ?? []);
          })
          .catch(() => {});
        router.refresh();
      }}
      />
      <Dialog open={isDroppedDialogOpen} onOpenChange={setIsDroppedDialogOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Заявка отклонена</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Ваша заявка на зачисление в курс {course.name} отклонена. Обратитесь к администратору для уточнения причины.
        </DialogDescription>
      </DialogContent>
    </Dialog>
      <div className="container mx-auto max-w-6xl flex-1 px-4 py-8 flex relative pb-[300px] md:pb-4">
        <div className="flex-1 pr-8">
        {canReview && (
          <Button
            className="mb-5 text-lg text-blue-500 hover:text-blue-300 cursor-pointer"
            variant="link"
            onClick={() => setIsReviewOpen(true)}
          >
            <MessageCirclePlus className="w-4 h-4 inline-block mr-2" />Оставить отзыв о курсе
          </Button>
        )}
          <img
            src={imageFile}
            alt={course.name}
            className="rounded-lg shadow-md w-full h-auto object-cover md:hidden mb-6 aspect-video"
          />
        
          {course.instructors?.length && (
            <div className="mb-6 text-xl text-gray-700 dark:text-gray-300">
              <b>Преподаватели:</b>
              <a
                href={`/user/profile/${course.instructors[0].user.id}`}
                className="hover:underline"
              >
                {" "}
                {course.instructors
                  .map(
                    (instructor) =>
                      `${instructor.user.surname} ${instructor.user.name} ${instructor.user.patronymic}`,
                  )
                  .join(", ")}
              </a>
            </div>
          )}
          {
            !isDesktop && (
              <>
              <div className="mb-4">
            <b>Опубликовано:</b>{" "}
            {course.publishedAt
              ? new Date(course.publishedAt).toLocaleDateString()
              : "Неизвестно"}
          </div>
          {course.updatedAt && (
            <div className="mb-4">
              <b>Обновлено:</b>{" "}
              {new Date(course.updatedAt).toLocaleDateString()}
            </div>
          )}
          <div className="mb-4">
            <b>Язык:</b> {course.language === "ru" ? "Русский" : "Английский"}
          </div>
          <a className="mb-4 block" href={`/courses?level=${course.level}`}>
            <b>Уровень:</b>{" "}
            {course.level === "beginner"
              ? "Начальный"
              : course.level === "intermediate"
                ? "Средний"
                : "Продвинутый"}
          </a>
          <a
            className="mb-4 block"
            href={`/courses/${course.category?.slug}`}
            target="_blank"
          >
            <b>Категория:</b> {course.category?.name}
          </a>
          {course.deadlineDays && (
            <div className="mb-4">
              <b>Время на прохождение:</b>{" "}
              {course.deadlineDays} {declOfNum(course.deadlineDays, ["день", "дня", "дней"])}
            </div>
          )}
              </>
            )
          }
          {!isDesktop && course.parts.length > 0 && (
            <h2 className="text-2xl font-bold mb-6 text-gray-700 dark:text-gray-300 mt-4">
              Части курса
            </h2>
          )}
          {!isDesktop &&
            course.parts
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((part, i) => (
                <div key={part.id} className="mb-4">
                  <h3 className="text-lg font-bold mb-2 text-gray-700 dark:text-gray-300 flex flex-wrap items-center gap-2">
                    {part.name}
                    {canSeeDrafts && previewPartPublishLabel(part) ? (
                      <Badge variant="outline" className="text-xs font-medium text-muted-foreground">
                        {previewPartPublishLabel(part)}
                      </Badge>
                    ) : null}
                  </h3>
                  <MarkdownContent nodes={part.description ?? ""} />
                  {i < course.parts.length - 1 && (
                    <hr className="my-4 border-gray-200 dark:border-gray-700" />
                  )}
                </div>
              ))}
          <div className="h-12 md:hidden" />
          <MarkdownContent nodes={course.description ?? ""} />
          <CourseReviewCarousel
            reviews={reviews}
            onDeleted={(reviewId) => {
              setReviews((prev) => prev.filter((item) => item.id !== reviewId));
              router.refresh();
            }}
          />
          <hr className="my-4 border-gray-200 dark:border-gray-700" />
          <Button variant="ghost" className="text-gray-500 dark:text-gray-400" onClick={() => setIsReportOpen(true)}>
            <FlagIcon className="w-4 h-4 inline-block mr-2" /> Пожаловаться на курс
          </Button>
        </div>
        <div className="grid grid-cols-2 md:block fixed bottom-0 left-0 right-0 bg-background/80 backdrop-blur-sm w-full md:static md:border-l border-t md:border-t-0 border-gray-200 md:border-gray-300 dark:border-gray-700 p-4 md:p-0 md:pl-8 md:w-1/3 max-h-[300px] md:max-h-none">
          <img
            src={imageFile}
            alt={course.name}
            className="rounded-lg shadow-md w-full h-auto object-cover mb-8 aspect-video hidden md:block"
          />
          {isDesktop  && (
            <>
          <div className="mb-4">
            <b>Опубликовано:</b>{" "}
            {course.publishedAt
              ? new Date(course.publishedAt).toLocaleDateString()
              : "Неизвестно"}
          </div>
          {course.updatedAt && (
            <div className="mb-4">
              <b>Обновлено:</b>{" "}
              {new Date(course.updatedAt).toLocaleDateString()}
            </div>
          )}
          <div className="mb-4">
            <b>Язык:</b> {course.language === "ru" ? "Русский" : "Английский"}
          </div>
          <a className="mb-4 block" href={`/courses?level=${course.level}`}>
            <b>Уровень:</b>{" "}
            {course.level === "beginner"
              ? "Начальный"
              : course.level === "intermediate"
                ? "Средний"
                : "Продвинутый"}
          </a>
          <a
            className="mb-4 block"
            href={`/courses/${course.category?.slug}`}
            target="_blank"
          >
            <b>Категория:</b> {course.category?.name}
          </a>
          </>
          )}
          <div className="mb-4 col-span-2 flex flex-wrap items-center gap-2">
            <b className="mr-2 mb-2">Теги:</b>{" "}
            {course.tags.map((tag) => (
              <a
                href={`/courses?tags=${tag}`}
                key={tag}
                className="p-2 text-sm bg-gray-100 dark:bg-gray-800 rounded-md mr-1 hover:bg-gray-200 dark:hover:bg-gray-700"
              >
                {tag}
              </a>
            ))}
          </div>
          <div className="mb-4 flex items-center ">
            <b className="mr-2">Рейтинг:</b>{" "}
            {course.rating && course.rating >= 4 ? (
            <Star className="w-4 h-4 inline-block mr-1" />
            ): course.rating ? (
            <StarHalf className="w-4 h-4 inline-block mr-1" />
            ) : (<StarOff className="w-4 h-4 inline-block mr-1 text-gray-300" />)} {course.rating || 0}
          </div>
          {course.deletedAt && (
            <div className="mb-4 text-red-500 dark:text-red-400">
              <b>Удалено:</b> {new Date(course.deletedAt).toLocaleDateString()}
            </div>
          )}
          {course.createdAt && (
            <div className="mb-4">
              <b className="hidden md:block">Длительность:</b> {duration}
            </div>
          )}
          {isDesktop && course.deadlineDays && (
            <div className="mb-4">
              <b>Время на прохождение:</b>{" "}
              {course.deadlineDays} {declOfNum(course.deadlineDays, ["день", "дня", "дней"])}
            </div>
          )}
          {!enrollment && !isInstructor && (
          <Button
            className="mb-4 col-span-2 h-12"
            variant={course.needEnrollment ? "default" : "outline"}
            onClick={createEnrollment}
            disabled={isEnrollmentLoading}
          >
            {course.needEnrollment ? (
              <LockIcon className="w-4 h-4 inline-block mr-2" />
            ) : (
              <PlayIcon className="w-4 h-4 inline-block mr-2" />
            )}{" "}
            {course.needEnrollment ? "Зарегестрироваться" : "Начать сейчас"}
            {isEnrollmentLoading && <Loader2 className="w-4 h-4 inline-block ml-2" />}
          </Button>
          )}
          {
            ((enrollment && enrollment.status === "enrolled") || isInstructor) && (
              <Button
                className="mb-4 col-span-2 h-12"
                variant="outline"
                onClick={() => router.push(`/course/${course.slug}/learn`)}
              >
                <PlayIcon className="w-4 h-4 inline-block mr-2" />
                {isInstructor ? "Перейти к курсу" : "Перейти к обучению"}
              </Button>
            )
          }
          {
            enrollment && (enrollment.status === "pending" || enrollment.status === "in_progress") && !isInstructor && (
              <Button
                className="mb-4 col-span-2 h-12"
                variant="outline"
                disabled={true}
              >
                <Loader2 className="w-4 h-4 inline-block mr-2" />
                Ожидание одобрения
              </Button>
            )
          }
          {
            enrollment && enrollment.status === "dropped" && (
              <Button
                className="mb-4 col-span-2 h-12"
                variant="outline"
                onClick={() => setIsDroppedDialogOpen(true)}
              >
                <XIcon className="w-4 h-4 inline-block mr-2" />
                Заявка отклонена
              </Button>
            )
          }
          {
            (isInstructor || isAdmin) && (
              <div className="flex gap-2">
              <Button
                className="mb-4 col-span-2 h-12"
                variant="outline"
                onClick={() => router.push(`/editor/?courseId=${course.id}`)}
              >
                <PencilIcon className="w-4 h-4 inline-block mr-2" />
                Редактировать
              </Button>
              {!requested && <Button variant="destructive" className="h-12 w-12" onClick={() => setIsDeleteDialogOpen(true)}><TrashIcon className="w-4 h-4" /></Button>}
              </div>
            )
          }
          {canReview && (
            <Button
              className="ml-2 w-full md:w-auto text-center flex md:inline-flex items-center justify-center gap-2 col-span-2"
              variant="ghost"
              size={isDesktop? 'icon' : 'default'}
              onClick={() => setIsReviewOpen(true)}
            >
              <span className="md:hidden">Оставить отзыв</span><Star className="w-4 h-4 inline-block text-yellow-500" />
            </Button>
          )}
          {isDesktop && course.parts.length > 0 && (
            <h2 className="text-2xl font-bold mb-6 text-gray-700 dark:text-gray-300 mt-3">
              Части курса
            </h2>
          )}
          {isDesktop &&
            course.parts
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((part, i) => (
                <div key={part.id}>
                  <h3 className="text-lg font-bold mb-2 text-gray-700 dark:text-gray-300 flex flex-wrap items-center gap-2">
                    {part.name}
                    {canSeeDrafts && previewPartPublishLabel(part) ? (
                      <Badge variant="outline" className="text-xs font-medium text-muted-foreground">
                        {previewPartPublishLabel(part)}
                      </Badge>
                    ) : null}
                  </h3>
                  <MarkdownContent nodes={part.description ?? ""} />
                  {i < course.parts.length - 1 && (
                    <hr className="my-4 border-gray-200 dark:border-gray-700" />
                  )}
                </div>
              ))}
        </div>
      </div>
    </>
  );
}
