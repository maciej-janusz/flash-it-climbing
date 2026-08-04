"use server";

import { serverApi, ActionState } from "@/lib/api/serverApi";
import { LoginRequestSchema, RegisterRequestSchema } from "@/types/api";

export async function loginAction(state: ActionState<null> | null, formData: any): Promise<ActionState<null>> {
  const parseResult = LoginRequestSchema.safeParse(formData);
  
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
    await serverApi("/auth/jwt/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        username: parseResult.data.username,
        password: parseResult.data.password,
      }).toString(),
    });

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || "Failed to login",
    };
  }
}

export async function registerAction(state: ActionState<null> | null, formData: any): Promise<ActionState<null>> {
  const parseResult = RegisterRequestSchema.safeParse(formData);
  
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
    await serverApi("/auth/register", {
      method: "POST",
      body: JSON.stringify(parseResult.data),
    });

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || "Failed to register",
    };
  }
}

export async function logoutAction(): Promise<ActionState<null>> {
  try {
    await serverApi("/auth/jwt/logout", {
      method: "POST",
    });
    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || "Failed to logout",
    };
  }
}
