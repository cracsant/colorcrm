import { PageHeaderSkeleton, TableSkeleton } from "@/components/skeleton";

/** Общий скелетон раздела: показывается, пока сервер читает данные. */
export default function AppLoading() {
  return (
    <div>
      <PageHeaderSkeleton />
      <TableSkeleton />
    </div>
  );
}
