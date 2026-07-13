"use server";

import { redirect } from "next/navigation";
import { authenticate, setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { logAudit } from "@/lib/csv/audit";

export async function loginAction(_prevState: { error?: string } | undefined, formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  let user;
  try {
    user = authenticate(username, password);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Login failed." };
  }

  await setSessionCookie(user);
  await logAudit({ entity_type: "user", entity_id: user.user_id, action: "login", performed_by: user.user_id });
  redirect(user.role === "admin" ? "/admin" : "/manager");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
