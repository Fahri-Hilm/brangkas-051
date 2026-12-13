import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface AuditInput {
  actorId?: string | null;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue?: Prisma.InputJsonValue | null;
  newValue?: Prisma.InputJsonValue | null;
  reason?: string | null;
}

export async function recordAuditLog(
  input: AuditInput,
  db: DbClient = prisma
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorName: input.actorName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      previousValue: input.previousValue ?? undefined,
      newValue: input.newValue ?? undefined,
      reason: input.reason ?? null,
    },
  });
}
