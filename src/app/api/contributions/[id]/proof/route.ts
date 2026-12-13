import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import {
  isProofExpired,
  proofExpiresAt,
  proofFilename,
  validateProofUpload,
  wouldExceedProofCap,
} from "@/lib/proof-image";

class ProofConflictError extends Error {}
class ProofCapError extends Error {}

async function loadContribution(id: string) {
  return prisma.contribution.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
}

function assertProofMutable(status: string) {
  if (status !== "PENDING" && status !== "REVIEW") {
    throw new ProofConflictError(
      "Proof can only be changed before verification."
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const { id } = await context.params;

    const contribution = await loadContribution(id);
    if (!contribution) {
      return NextResponse.json(
        { error: "Contribution not found" },
        { status: 404 }
      );
    }
    assertProofMutable(contribution.status);

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Multipart field 'file' is required." },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validateProofUpload({
      size: bytes.byteLength,
      bytes,
      declaredType: file.type || null,
    });
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status }
      );
    }

    const now = new Date();
    const expiresAt = proofExpiresAt(now);

    const proof = await prisma.$transaction(async (tx) => {
      // Re-check status inside the transaction so a concurrent approval
      // cannot race a proof change onto a verified contribution.
      const current = await tx.contribution.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current) throw new ProofConflictError("Contribution not found.");
      assertProofMutable(current.status);

      // Retention cleanup first, so expired rows never block new uploads.
      await tx.contributionProof.deleteMany({
        where: { expiresAt: { lte: now } },
      });

      const [total, existing] = await Promise.all([
        tx.contributionProof.aggregate({ _sum: { sizeBytes: true } }),
        tx.contributionProof.findUnique({
          where: { contributionId: id },
          select: { sizeBytes: true },
        }),
      ]);
      if (
        wouldExceedProofCap(
          total._sum.sizeBytes ?? 0,
          bytes.byteLength,
          existing?.sizeBytes ?? 0
        )
      ) {
        throw new ProofCapError(
          "Proof storage cap reached. Old proofs must expire or be removed first."
        );
      }

      const saved = await tx.contributionProof.upsert({
        where: { contributionId: id },
        update: {
          data: Buffer.from(bytes),
          mimeType: validation.mimeType,
          sizeBytes: bytes.byteLength,
          uploadedById: session.userId,
          createdAt: now,
          expiresAt,
        },
        create: {
          contributionId: id,
          data: Buffer.from(bytes),
          mimeType: validation.mimeType,
          sizeBytes: bytes.byteLength,
          uploadedById: session.userId,
          expiresAt,
        },
        select: { sizeBytes: true, mimeType: true, expiresAt: true },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "CONTRIBUTION_PROOF_UPLOADED",
          entityType: "Contribution",
          entityId: id,
          newValue: {
            sizeBytes: saved.sizeBytes,
            mimeType: saved.mimeType,
            replaced: Boolean(existing),
          },
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ proof }, { status: 201 });
  } catch (error) {
    if (error instanceof ProofConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof ProofCapError) {
      return NextResponse.json({ error: error.message }, { status: 507 });
    }
    return handleApiError(error);
  }
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(["OWNER", "BENDAHARA"]);
    const { id } = await context.params;

    const proof = await prisma.contributionProof.findUnique({
      where: { contributionId: id },
      select: {
        data: true,
        mimeType: true,
        sizeBytes: true,
        expiresAt: true,
      },
    });
    if (!proof) {
      return NextResponse.json({ error: "Proof not found" }, { status: 404 });
    }
    if (isProofExpired(proof.expiresAt)) {
      await prisma.contributionProof.delete({
        where: { contributionId: id },
      });
      return NextResponse.json(
        { error: "Proof has expired and was deleted." },
        { status: 410 }
      );
    }

    return new NextResponse(new Uint8Array(proof.data), {
      headers: {
        "Content-Type": proof.mimeType,
        "Content-Length": String(proof.sizeBytes),
        "Content-Disposition": `inline; filename="${proofFilename(proof.mimeType)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const { id } = await context.params;

    const contribution = await loadContribution(id);
    if (!contribution) {
      return NextResponse.json(
        { error: "Contribution not found" },
        { status: 404 }
      );
    }
    assertProofMutable(contribution.status);

    await prisma.$transaction(async (tx) => {
      const deleted = await tx.contributionProof.deleteMany({
        where: { contributionId: id },
      });
      if (deleted.count > 0) {
        await recordAuditLog(
          {
            actorId: session.userId,
            actorName: session.displayName,
            action: "CONTRIBUTION_PROOF_DELETED",
            entityType: "Contribution",
            entityId: id,
          },
          tx
        );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ProofConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return handleApiError(error);
  }
}
