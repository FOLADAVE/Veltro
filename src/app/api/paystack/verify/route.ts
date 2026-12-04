import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  applySuccessfulCharge,
  parseMetadata,
  verifyPaystackTransaction,
} from "../../../../lib/paystack";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Paystack verify is missing required environment variables.");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const cookieStore = await cookies();
  const authClient = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let reference: unknown;

  try {
    const body = await request.json();
    reference = body?.reference;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (
    typeof reference !== "string" ||
    reference.length === 0 ||
    reference.length > 100
  ) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const metadata = parseMetadata(transaction.metadata);

    // Never let one account claim a payment made by another.
    if (metadata.userId !== user.id) {
      return NextResponse.json(
        { error: "This payment belongs to a different account" },
        { status: 403 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const result = await applySuccessfulCharge(supabase, transaction);

    return NextResponse.json({
      applied: result.applied,
      alreadyProcessed: result.idempotent && !result.applied,
    });
  } catch (error) {
    console.error("Paystack verification error:", error);
    return NextResponse.json(
      { error: "Could not verify payment" },
      { status: 500 }
    );
  }
}
