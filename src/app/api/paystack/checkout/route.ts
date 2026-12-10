import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { PRO_PRICE_KOBO } from "../../../../lib/pricing";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: user.email,
      amount: PRO_PRICE_KOBO,
      currency: "NGN",
      reference: `veltro-${randomUUID()}`,
      metadata: {
        userId: user.id,
        plan: "pro",
      },
      // Use the origin the browser actually used. This keeps the callback on
      // the production domain (and preview domains) without depending on an
      // env var being configured correctly.
      callback_url: `${request.nextUrl.origin}/dashboard/billing`,
    }),
  });

  const data = await response.json();

  if (!data.status) {
    return NextResponse.json({ error: "Payment initialization failed" }, { status: 500 });
  }

  return NextResponse.json({ url: data.data.authorization_url });
}