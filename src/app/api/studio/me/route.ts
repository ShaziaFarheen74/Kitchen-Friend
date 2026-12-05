import { json } from "@/lib/http";
import { adminFor } from "@/lib/library/admin";

// Is the person looking at the app an admin? Decides whether the Recipe Studio link is shown.
export async function GET(req: Request) {
  const admin = await adminFor(req).catch(() => null);
  return json({ admin: Boolean(admin) });
}
