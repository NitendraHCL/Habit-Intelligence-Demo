import { NextRequest, NextResponse } from "next/server";
import { getSessionCugCode } from "@/lib/auth/session";
import { getClientByCugCode } from "@/lib/dummy-data";
import { buildPlans } from "@/lib/action-plan/demo-plans";
import { getPlanFacts } from "@/lib/action-plan/facts";

export async function GET(request: NextRequest) {
  const clientId = new URL(request.url).searchParams.get("clientId");
  const cugCode = (await getSessionCugCode(clientId ?? undefined)) || "DUMMY02";
  return NextResponse.json({ plans: buildPlans(getClientByCugCode(cugCode).cugName, getPlanFacts(cugCode)) });
}
