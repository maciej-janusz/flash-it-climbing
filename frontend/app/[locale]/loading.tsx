import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center pt-24 bg-flash-bg text-white">
      <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
    </div>
  );
}
