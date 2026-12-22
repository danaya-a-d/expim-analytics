import { connection } from "next/server";
import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { todayInMoscow } from "@/lib/date";
import { getDashboard } from "@/server/dashboard";
import { getPrisma } from "@/server/db";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="loading" role="status">Загружаем показатели…</p>}>
      <DashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardLoader({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  // Сегодняшняя дата и данные нужны на момент запроса, а не сборки.
  await connection();
  const params = await searchParams;
  return <Dashboard data={await getDashboard(getPrisma(), params, todayInMoscow())} />;
}
