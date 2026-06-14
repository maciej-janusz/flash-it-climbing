import Link from "next/link";
import type { Route } from "@/types/api";

export function RouteInfoGrid({ route }: { route: Route }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full">
      <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
        <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">Typ Przejścia</h3>
        <p className="text-2xl font-bold text-white">
          {route.type === "lead" ? "Z liną" : "Bouldering"}
        </p>
      </div>
      <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
        <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">Lokalizacja</h3>
        <p className="text-2xl font-bold text-white">{route.crag_name}</p>
        <Link href={`/crag/${route.crag_id}`} className="text-flash-primary font-bold text-sm mt-2 hover:underline">
          Zobacz wszystkie drogi w tym rejonie →
        </Link>
      </div>
    </div>
  );
}
