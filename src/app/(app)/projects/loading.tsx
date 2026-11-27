import { KanbanSkeleton, PageHeaderSkeleton } from "@/components/skeleton";

/** Проекты открываются канбаном — скелетон повторяет его форму. */
export default function ProjectsLoading() {
  return (
    <div>
      <PageHeaderSkeleton />
      <KanbanSkeleton columns={6} />
    </div>
  );
}
