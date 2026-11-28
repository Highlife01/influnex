import { NextResponse } from "next/server";
import {
  getLiveCreatorServices,
  resolveLiveCreatorByUsername,
} from "@/lib/data/liveStore";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const resolved = await resolveLiveCreatorByUsername(id);

  if (resolved.type === "FOUND") {
    const services = await getLiveCreatorServices(resolved.profile.id);
    return NextResponse.json({
      tenantId: "influnex",
      profile: resolved.profile,
      services,
    });
  }

  if (resolved.type === "REDIRECT_301") {
    return NextResponse.json(
      {
        redirect: true,
        status: 301,
        destinationUsername: resolved.destinationUsername,
      },
      { status: 301 }
    );
  }

  return NextResponse.json({ error: "CREATOR_NOT_FOUND" }, { status: 404 });
}
