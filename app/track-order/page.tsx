import { Suspense } from "react";
import TrackOrderClient from "./TrackOrderClient";

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="page-container max-w-2xl mx-auto"><div className="h-32 bg-[#111118] border border-[#1c1c28] rounded-xl shimmer" /></div>}>
      <TrackOrderClient />
    </Suspense>
  );
}
