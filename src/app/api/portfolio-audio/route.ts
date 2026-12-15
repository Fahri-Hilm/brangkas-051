import { NextRequest, NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import {
  DEFAULT_PORTFOLIO_AUDIO_TITLE,
  MAX_PORTFOLIO_AUDIO_BYTES,
  parseByteRange,
  validatePortfolioAudioUpload,
} from "@/lib/portfolio-audio";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function currentAudio() {
  return prisma.portfolioAudio.findFirst({
    orderBy: { updatedAt: "desc" },
  });
}

function audioHeaders(audio: {
  title: string;
  sizeBytes: number;
  updatedAt: Date;
}): HeadersInit {
  return {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    ETag: `"portfolio-audio-${audio.updatedAt.getTime()}-${audio.sizeBytes}"`,
    "X-Audio-Title": encodeURIComponent(audio.title),
  };
}

/** Availability probe for the player (no body). */
export async function HEAD() {
  const audio = await currentAudio().catch(() => null);
  if (!audio) return new NextResponse(null, { status: 404 });
  return new NextResponse(null, {
    status: 200,
    headers: {
      ...audioHeaders(audio),
      "Content-Length": String(audio.sizeBytes),
    },
  });
}

/** Public stream with HTTP Range support for seeking/buffering. */
export async function GET(req: NextRequest) {
  try {
    const audio = await currentAudio();
    if (!audio) {
      return NextResponse.json(
        { error: "Audio portofolio belum diupload Owner." },
        { status: 404 }
      );
    }

    const headers = audioHeaders(audio);
    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === (headers as Record<string, string>).ETag) {
      return new NextResponse(null, { status: 304, headers });
    }

    const data = Buffer.from(audio.data);
    const range = parseByteRange(req.headers.get("range"), data.length);
    if (range) {
      const chunk = data.subarray(range.start, range.end + 1);
      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...headers,
          "Content-Length": String(chunk.length),
          "Content-Range": `bytes ${range.start}-${range.end}/${data.length}`,
        },
      });
    }

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: { ...headers, "Content-Length": String(data.length) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** OWNER upload/replace the portfolio MP3 (multipart: file, title?). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File audio wajib diupload." },
        { status: 400 }
      );
    }
    if (file.size > MAX_PORTFOLIO_AUDIO_BYTES) {
      return NextResponse.json(
        {
          error: `File audio maksimal ${Math.floor(MAX_PORTFOLIO_AUDIO_BYTES / 1_000_000)} MB.`,
        },
        { status: 413 }
      );
    }

    const data = new Uint8Array(await file.arrayBuffer());
    const validationError = validatePortfolioAudioUpload({
      sizeBytes: file.size,
      data,
    });
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 415 });
    }

    const rawTitle = form.get("title");
    const title =
      typeof rawTitle === "string" && rawTitle.trim()
        ? rawTitle.trim().slice(0, 120)
        : DEFAULT_PORTFOLIO_AUDIO_TITLE;

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.portfolioAudio.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true, sizeBytes: true },
      });
      // Single current track: replace any previous upload.
      await tx.portfolioAudio.deleteMany({});
      const created = await tx.portfolioAudio.create({
        data: {
          title,
          data: Buffer.from(data),
          mimeType: "audio/mpeg",
          sizeBytes: file.size,
          uploadedById: session.userId,
        },
        select: { id: true, title: true, sizeBytes: true, updatedAt: true },
      });
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: existing
            ? "PORTFOLIO_AUDIO_REPLACED"
            : "PORTFOLIO_AUDIO_UPLOADED",
          entityType: "PortfolioAudio",
          entityId: created.id,
          previousValue: existing
            ? { title: existing.title, sizeBytes: existing.sizeBytes }
            : null,
          newValue: { title: created.title, sizeBytes: created.sizeBytes },
        },
        tx
      );
      return created;
    });

    return NextResponse.json({ audio: saved }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

/** OWNER removes the portfolio audio. */
export async function DELETE() {
  try {
    const session = await requireAuth(["OWNER"]);
    const existing = await currentAudio();
    await prisma.$transaction(async (tx) => {
      await tx.portfolioAudio.deleteMany({});
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "PORTFOLIO_AUDIO_DELETED",
          entityType: "PortfolioAudio",
          entityId: existing?.id ?? "none",
          previousValue: existing
            ? { title: existing.title, sizeBytes: existing.sizeBytes }
            : null,
          newValue: null,
        },
        tx
      );
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
