import { getCurrentStudent, getStudentWithPermits } from "@/db/queries";
import { PermitsOverview } from "@/components/dashboard/PermitsOverview";

export default async function DashboardOverviewPage() {
  const student = await getCurrentStudent();
  const withPermits = student ? await getStudentWithPermits(student.id) : null;
  const permits = withPermits?.permits ?? [];

  return (
    <div>
      <p className="mb-6 text-sm text-neutral-500 dark:text-neutral-400">
        Welcome back,{" "}
        <span className="font-semibold text-ink dark:text-neutral-100">{student?.firstName}</span>
      </p>
      <PermitsOverview permits={permits} />
    </div>
  );
}
