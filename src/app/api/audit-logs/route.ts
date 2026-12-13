import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["OWNER"]);
    const entityType = req.nextUrl.searchParams.get("entityType");

    const logs = await prisma.auditLog.findMany({
      where: entityType ? { entityType } : {},
      orderBy: { createdAt: "desc" },
      take: 150,
    });

    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}
