import { prisma } from "./prisma";
import {
  ANALYTICS_RETENTION_DAYS,
  countryFromHeaders,
  hashIdentifier,
  languageLabel,
  parseUserAgent,
  referrerLabel,
  screenBucket,
  type TrackedEventType,
} from "./portfolio-analytics";

function salt(): string {
  return process.env.AUTH_SECRET ?? "brangkas-051-analytics";
}

let lastPruneAt = 0;

async function pruneOldEvents(): Promise<void> {
  const now = Date.now();
  if (now - lastPruneAt < 24 * 60 * 60 * 1000) return;
  lastPruneAt = now;
  const cutoff = new Date(now - ANALYTICS_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.portfolioEvent
    .deleteMany({ where: { createdAt: { lt: cutoff } } })
    .catch(() => undefined);
}

export async function recordPortfolioEvent(input: {
  type: TrackedEventType;
  path: string;
  sessionId: string;
  ip: string;
  headers: Headers;
  referrer?: string | null;
  language?: unknown;
  screenWidth?: unknown;
}): Promise<void> {
  const { device, browser, os } = parseUserAgent(
    input.headers.get("user-agent") ?? ""
  );
  await prisma.portfolioEvent.create({
    data: {
      type: input.type,
      path: input.path,
      sessionHash: hashIdentifier(input.sessionId, salt()),
      ipHash: hashIdentifier(input.ip, salt()),
      device,
      browser,
      os,
      referrer: referrerLabel(input.referrer),
      language: languageLabel(input.language),
      screenBucket: screenBucket(input.screenWidth),
      country: countryFromHeaders(input.headers),
    },
  });
  void pruneOldEvents();
}
