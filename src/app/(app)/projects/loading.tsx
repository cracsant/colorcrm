import { KanbanSkeleton, PageHeaderSkeleton } from "@/components/skeleton";

/** Проекты открываются канбаном — скелетон повторяет его форму. */
export default function ProjectsLoading() {
  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeaderSkeleton />
      <KanbanSkeleton columns={6} />
    </div>
  );
}
