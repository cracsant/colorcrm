import { PageHeaderSkeleton, TableSkeleton } from "@/components/skeleton";

/** Общий скелетон раздела: показывается, пока сервер читает данные. */
export default function AppLoading() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeaderSkeleton />
      <TableSkeleton />
    </div>
  );
}
