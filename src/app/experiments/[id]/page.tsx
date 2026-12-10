import { Suspense } from "react";
import { ExperimentReport } from "@/components/platform/report";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p>Loading experiment report…</p>}>
      <ExperimentReport id={id} />
    </Suspense>
  );
}
