import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { PRO_PRICE_KOBO } from "../../../../lib/pricing";

export const dynamic = "force-dynamic";

export async function POST() {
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
      callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/billing?success=true`,
    }),
  });

  const data = await response.json();

  if (!data.status) {
    return NextResponse.json({ error: "Payment initialization failed" }, { status: 500 });
  }

  return NextResponse.json({ url: data.data.authorization_url });
}