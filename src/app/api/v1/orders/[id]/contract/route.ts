import { NextResponse } from "next/server";
import { renderOrderContractHtml } from "@/lib/orders/contract";
import {
  resolveOrderEventsMerged,
  resolveOrderWithSync,
} from "@/lib/orders/repository";
import { verifyApiTokenRequest } from "@/lib/security/apiGuard";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiTokenRequest(req, {
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await context.params;
  const cleanId = decodeURIComponent(id || "").trim();
  if (!cleanId) {
    return NextResponse.json({ error: "ORDER_ID_REQUIRED" }, { status: 400 });
  }

  const order = await resolveOrderWithSync(cleanId);
  if (!order) {
    return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
  }

  if (
    guard.actorRole !== "ADMIN" &&
    order.advertiserId !== guard.actorUid &&
    order.creatorId !== guard.actorUid
  ) {
    return NextResponse.json(
      { error: "IDOR_FORBIDDEN_CONTRACT" },
      { status: 403 }
    );
  }

  const events = await resolveOrderEventsMerged(order.id);
  const html = renderOrderContractHtml(order, events);

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
