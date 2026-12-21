import { NextRequest, NextResponse } from "next/server";
import { getSessionCugCode } from "@/lib/auth/session";
import { getChronicHealthInsights } from "@/lib/dummy-data-chronic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  const cugCode = await getSessionCugCode(clientId ?? undefined);
  return NextResponse.json(
    getChronicHealthInsights(cugCode || "DUMMY02", {
      chart: searchParams.get("chart"),
      category: searchParams.get("category"),
      condition: searchParams.get("condition"),
      coOccurrenceCategories: searchParams.get("coOccurrenceCategories"),
    })
  );
}
