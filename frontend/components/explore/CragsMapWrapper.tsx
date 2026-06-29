"use client";

import dynamic from "next/dynamic";
import type { Crag } from "@/types/api";

const CragsMap = dynamic(() => import("./CragsMap"), { ssr: false });

interface CragsMapWrapperProps {
  crags: Crag[];
}

export function CragsMapWrapper({ crags }: CragsMapWrapperProps) {
  return <CragsMap crags={crags} />;
}
