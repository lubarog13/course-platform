export type CoursePartPublishStatus = {
  publishedAt: Date | null;
  lessonCount: number;
  unpublishedLessonCount: number;
};

/** Часть опубликована, если опубликован хотя бы один её урок. */
export function deriveCoursePartPublishStatus(
  lessons: { publishedAt?: Date | string | null }[],
): CoursePartPublishStatus {
  const lessonCount = lessons.length;
  const unpublishedLessonCount = lessons.filter((lesson) => lesson.publishedAt == null).length;
  const publishedDates = lessons
    .map((lesson) => {
      if (lesson.publishedAt == null) return null;
      const date = lesson.publishedAt instanceof Date ? lesson.publishedAt : new Date(lesson.publishedAt);
      return Number.isNaN(date.getTime()) ? null : date;
    })
    .filter((date): date is Date => date != null);
  const publishedAt =
    publishedDates.length === 0
      ? null
      : publishedDates.reduce((latest, date) => (date > latest ? date : latest));
  return { publishedAt, lessonCount, unpublishedLessonCount };
}

export function coursePartPublishLabel(part: {
  publishedAt?: Date | string | null;
  lessonCount?: number;
  unpublishedLessonCount?: number;
}): string | null {
  const lessonCount = part.lessonCount ?? 0;
  const unpublishedLessonCount =
    part.unpublishedLessonCount ?? (part.publishedAt == null ? lessonCount : 0);
  if (lessonCount === 0) {
    return part.publishedAt == null ? "Не опубликовано" : null;
  }
  if (unpublishedLessonCount <= 0) return null;
  if (unpublishedLessonCount >= lessonCount) return "Не опубликовано";
  return `${unpublishedLessonCount} из ${lessonCount} уроков не опубликовано`;
}
