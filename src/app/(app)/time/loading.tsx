import { CardsSkeleton, PageHeaderSkeleton, TableSkeleton } from "@/components/skeleton";

export default function TimeLoading() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeaderSkeleton />
      <div className="mb-6">
        <CardsSkeleton count={2} />
      </div>
      <TableSkeleton rows={5} columns={5} />
    </div>
  );
}
