"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { usePathname } from "@/i18n/routing";
import { Route } from "@/types/api";
import { TopoDocument } from "@/types/topo";
import { CragRoutesClient } from "./CragRoutesClient";
import { TopoList } from "../topo/TopoList";
import { Map, List } from "lucide-react";
import { useTranslations } from "next-intl";

type CragTabsProps = {
  routes: Route[];
  topos: TopoDocument[];
  cragId: string;
  hasMoreTopos: boolean;
};

export function CragTabs({ routes, topos, cragId, hasMoreTopos }: CragTabsProps) {
  const t = useTranslations("Crag");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const activeTab = (searchParams.get("tab") as "routes" | "topos") || "routes";

  const setActiveTab = (tab: "routes" | "topos") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-8">
      <div className="flex border-b border-flash-border/50">
        <button
          onClick={() => setActiveTab("routes")}
          className={`flex items-center gap-2 px-6 py-4 font-bold text-sm transition-colors border-b-2 ${
            activeTab === "routes"
              ? "border-flash-primary text-flash-primary"
              : "border-transparent text-flash-text-muted hover:text-white"
          }`}
        >
          <List className="w-4 h-4" />
          {t("routes")}
        </button>
        <button
          onClick={() => setActiveTab("topos")}
          className={`flex items-center gap-2 px-6 py-4 font-bold text-sm transition-colors border-b-2 ${
            activeTab === "topos"
              ? "border-flash-primary text-flash-primary"
              : "border-transparent text-flash-text-muted hover:text-white"
          }`}
        >
          <Map className="w-4 h-4" />
          {t("topos")}
        </button>
      </div>

      <div className="pt-2">
        {activeTab === "routes" && <CragRoutesClient routes={routes} />}
        {activeTab === "topos" && <TopoList topos={topos} cragId={cragId} hasMore={hasMoreTopos} />}
      </div>
    </div>
  );
}
