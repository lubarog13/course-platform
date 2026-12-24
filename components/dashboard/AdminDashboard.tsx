"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RecentCertificateDto } from "@/app/lib/certificate";
import type { RecentUserDto } from "@/app/lib/user";
import CertsTable from "./admin/CertsTable";
import StudentsTable from "./admin/StudentsTable";
import { DeletionRequestList } from "./admin/DeletionRequestList";
import { DeletedCoursesList } from "./admin/DeletedCoursesList";
import EnrollmentList from "../enrollments/EnrollmentList";
import NoEmailUsersTable from "./admin/NoEmailUsersTable";
import DeadlineExtensionList from "../enrollments/DeadlineExtensionList";
import ReportsList from "./admin/ReportsList";

const RECENT_DAYS = 100;

export default function AdminDashboard() {
  const [students, setStudents] = useState<RecentUserDto[]>([]);
  const [certs, setCerts] = useState<RecentCertificateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [certsLoading, setCertsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certsError, setCertsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/dashboard/admin/users?days=${RECENT_DAYS}`,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить пользователей";
          throw new Error(message);
        }
        const items =
          body &&
          typeof body === "object" &&
          "items" in body &&
          Array.isArray(body.items)
            ? (body.items as RecentUserDto[])
            : [];
        if (!cancelled) setStudents(items);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить пользователей",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    async function loadCerts() {
      setCertsLoading(true);
      setCertsError(null);
      try {
        const response = await fetch(
          `/api/dashboard/admin/certificates?days=${RECENT_DAYS}`,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить сертификаты";
          throw new Error(message);
        }
        const items =
          body &&
          typeof body === "object" &&
          "items" in body &&
          Array.isArray(body.items)
            ? (body.items as RecentCertificateDto[])
            : [];
        if (!cancelled) setCerts(items);
      } catch (err) {
        if (!cancelled) {
          setCertsError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить сертификаты",
          );
        }
      } finally {
        if (!cancelled) setCertsLoading(false);
      }
    }

    void loadUsers();
    void loadCerts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {error ? (
          <p className="text-sm text-destructive md:col-span-2">{error}</p>
        ) : (
          <StudentsTable
            students={students}
            days={RECENT_DAYS}
            loading={loading}
          />
        )}
        <div className="mx-auto mt-0 w-full max-w-sm rounded-lg border-t-2 border-primary-400 p-4 shadow-md bg-card dark:text-white">
          <div className="flex justify-between pb-4">
            <p className="text-xl font-bold">Ссылки</p>
          </div>
          <ul className="flex flex-col pl-1">
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/courses" className="dark:text-gray-300">
                Все курсы
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/enrollments" className="dark:text-gray-300">
                Заявки на запись
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/messages" className="dark:text-gray-300">
                Сообщения
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/certificates" className="dark:text-gray-300">
                Сертификаты
              </Link>
            </li>
            <li className="pt-2">
              <Link href="/editor" className="dark:text-gray-300">
                Редактор
              </Link>
            </li>
          </ul>
        </div>
      </div>
      {certsError ? (
        <p className="text-sm text-destructive">{certsError}</p>
      ) : (
        <CertsTable certs={certs} days={RECENT_DAYS} loading={certsLoading} />
      )}
      <div className="flex flex-col gap-3 mt-2 border-t pt-4">
        <h2 className="text-lg font-medium">Последние активные заявки</h2>
        <EnrollmentList onlyPending={true}  showPagination={false} />
      </div>
      <div className="flex flex-col gap-3 mt-2 border-t pt-4">
        <h2 className="text-lg font-medium">Последние обновленные курсы</h2>
        {/*5. Последние обновленные курсы 10 штук */}
      </div>
      <NoEmailUsersTable />
      <DeletionRequestList />
      <div className="flex flex-col gap-3 mt-2 border-t pt-4">
        <h2 className="text-lg font-medium">Активные заявки</h2>
      <EnrollmentList onlyPending={true} />
      </div>
      <div className="flex flex-col gap-3 mt-2 border-t pt-4">
        <h2 className="text-lg font-medium">Заявки на продление сроков</h2>
        <DeadlineExtensionList />
      </div>
      <ReportsList />
      <DeletedCoursesList />
    </div>
  );
}
