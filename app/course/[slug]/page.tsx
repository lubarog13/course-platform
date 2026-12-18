import { findCourse, serializeCourse } from "@/app/lib/courses";
import { CoursePreview } from "@/components/courses/CoursePreview";
import NotFound from "@/components/layout/not-found";
import { auth } from "@/auth";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
    const slug = (await params).slug;
  const course = await findCourse(slug);
    if (!course) {
        return <NotFound text="Курс не найден" />;
    }
    const dto = serializeCourse(course);
    const session = await auth();
    const actorId = session?.user?.id ? Number(session.user.id) : null;
    const canSeeDrafts =
      session?.user?.role === "admin" ||
      (actorId != null && dto.instructors.some((item) => item.userId === actorId));
    const parts = (dto.parts ?? []).filter((part) => {
      if (part.deletedAt) return false;
      if (canSeeDrafts) return true;
      return (part.lessons ?? []).some((lesson) => lesson.publishedAt != null);
    });
    return <>
    <div className="container mx-auto max-w-6xl px-4 pt-8 ">
        <h1 className="text-3xl font-bold mb-4">{course.name}</h1>
    </div>
    <CoursePreview course={{ ...dto, parts }} canSeeDrafts={canSeeDrafts} />
    </>;
}
