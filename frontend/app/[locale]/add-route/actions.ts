"use server";

import { CreateRouteRequestSchema, CreateRouteRequest, CreateCragRequestSchema, CreateCragRequest } from "@/types/api";
import { ActionState, serverApi } from "@/lib/api/serverApi";

export async function createRouteAction(
  prevState: ActionState<{ routeId?: string; cragId?: string }> | null,
  data: { routeData: CreateRouteRequest; cragData?: CreateCragRequest; isAddingNewCrag: boolean }
): Promise<ActionState<{ routeId?: string; cragId?: string }>> {
  let cragId = data.routeData.crag_id;

  if (data.isAddingNewCrag && data.cragData) {
    const cragParsed = CreateCragRequestSchema.safeParse(data.cragData);
    if (!cragParsed.success) {
      return {
        success: false,
        errors: cragParsed.error.issues.map((i) => ({
          field: `crag.${i.path.join(".")}`,
          message: i.message,
        })),
        error: "Invalid crag data",
      };
    }

    try {
      const cragRes = await serverApi("/v1/routebase/crag", {
        method: "POST",
        body: JSON.stringify(cragParsed.data),
      });
      const cragBody = await cragRes.json();
      const rawCragId = cragBody.id || cragBody._id;
      cragId = typeof rawCragId === "object" ? rawCragId.toString() : String(rawCragId);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create new crag";
      return {
        success: false,
        error: message,
      };
    }
  }

  const routeDataToValidate = { ...data.routeData, crag_id: cragId };
  const parsed = CreateRouteRequestSchema.safeParse(routeDataToValidate);

  if (!parsed.success) {
    return {
      success: false,
      errors: parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
      error: "Invalid route data",
    };
  }

  try {
    const res = await serverApi("/v1/routebase/route", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });

    const body = await res.json();
    const rawId = body.id || body._id;
    const finalRouteId = typeof rawId === "object" ? rawId.toString() : String(rawId);

    return {
      success: true,
      data: { routeId: finalRouteId, cragId },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create route";
    return {
      success: false,
      error: message,
    };
  }
}
