import { NextResponse } from "next/server";
import { getCompanyBankTransferInfo } from "@/lib/finance/bankTransferConfig";
import { verifyApiTokenRequest } from "@/lib/security/apiGuard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req, {
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  return NextResponse.json(getCompanyBankTransferInfo(), {
    headers: { "Cache-Control": "no-store" },
  });
}
