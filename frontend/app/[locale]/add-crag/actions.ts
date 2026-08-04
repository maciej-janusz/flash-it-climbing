"use server";

import { CreateCragRequestSchema, CreateCragRequest } from "@/types/api";
import { ActionState, serverApi } from "@/lib/api/serverApi";

export async function createCragAction(
  prevState: ActionState<{ id: string }> | null,
  data: CreateCragRequest
): Promise<ActionState<{ id: string }>> {
  const parsed = CreateCragRequestSchema.safeParse(data);

  if (!parsed.success) {
    return {
      success: false,
      errors: parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    };
  }

  try {
    const res = await serverApi("/v1/routebase/crag", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });

    const body = await res.json();
    const id = body.id || body._id;
    const finalId = typeof id === "object" ? id.toString() : String(id);

    return {
      success: true,
      data: { id: finalId },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create crag";
    return {
      success: false,
      error: message,
    };
  }
}
