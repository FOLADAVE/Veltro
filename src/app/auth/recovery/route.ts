import type { NextRequest } from "next/server";
import { handleAuthCallback } from "@/lib/auth-callback";

// Dedicated password-recovery callback, so the email link always redirects to
// the "choose a new password" page with a clean ?code= parameter.
export async function GET(request: NextRequest) {
  return handleAuthCallback(request, "/reset-password");
}
