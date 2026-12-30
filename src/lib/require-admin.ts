import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { COOKIE_NAME, verify } from "./admin-auth";

/**
 * Call first in every admin server action. The proxy guards /admin/* pages, but
 * an action can be posted to any page, so the page guard alone isn't enough.
 */
export async function requireAdmin(): Promise<void> {
  const { ok } = await verify((await cookies()).get(COOKIE_NAME)?.value);
  if (!ok) redirect("/admin/login");
}
