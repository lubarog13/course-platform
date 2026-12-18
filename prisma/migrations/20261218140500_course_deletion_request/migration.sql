-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'course_deletion_request';

-- CreateTable
CREATE TABLE "CourseDeletionRequest" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "requested_by_id" INTEGER NOT NULL,
    "reason" TEXT,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'pending',
    "reviewed_by_id" INTEGER,
    "reviewed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CourseDeletionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CourseDeletionRequest_course_id_status_idx" ON "CourseDeletionRequest"("course_id", "status");

-- AddForeignKey
ALTER TABLE "CourseDeletionRequest" ADD CONSTRAINT "CourseDeletionRequest_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseDeletionRequest" ADD CONSTRAINT "CourseDeletionRequest_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseDeletionRequest" ADD CONSTRAINT "CourseDeletionRequest_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
