import { CardsSkeleton, PageHeaderSkeleton, TableSkeleton } from "@/components/skeleton";

export default function FinanceLoading() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeaderSkeleton />
      <div className="mb-6">
        <CardsSkeleton />
      </div>
      <TableSkeleton rows={5} columns={6} />
    </div>
  );
}
