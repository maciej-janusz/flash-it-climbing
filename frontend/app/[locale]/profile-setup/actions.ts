"use server";

import { ActionState, serverApi } from "@/lib/api/serverApi";

import { UpdateProfileRequestSchema } from "@/types/api";

export async function updateProfileAction(
  prevState: ActionState | null,
  data: any
): Promise<ActionState> {
  const parseResult = UpdateProfileRequestSchema.safeParse(data);
  if (!parseResult.success) {
    return {
      success: false,
      errors: parseResult.error.errors.map(e => ({
        field: e.path.join("."),
        message: e.message
      }))
    };
  }

  try {
    await serverApi("/auth/users/me", {
      method: "PATCH",
      body: JSON.stringify(parseResult.data),
    });

    return {
      success: true,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update profile";
    return {
      success: false,
      error: message,
    };
  }
}

export async function deleteAccountAction(): Promise<ActionState> {
  try {
    await serverApi("/auth/users/me", {
      method: "DELETE",
    });

    return {
      success: true,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete account";
    return {
      success: false,
      error: message,
    };
  }
}
