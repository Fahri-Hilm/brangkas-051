export interface ParsedVideoUrl {
  platform: "YOUTUBE" | "TIKTOK";
  videoId: string;
  embedUrl: string;
  normalizedUrl: string;
}

export function parseVideoUrl(rawUrl: string): ParsedVideoUrl | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube formats
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com"
  ) {
    let videoId = url.searchParams.get("v") || "";
    if (!videoId && url.pathname.startsWith("/shorts/")) {
      videoId = url.pathname.split("/")[2] || "";
    }
    if (!videoId && url.pathname.startsWith("/embed/")) {
      videoId = url.pathname.split("/")[2] || "";
    }
    if (!videoId && url.pathname.startsWith("/live/")) {
      videoId = url.pathname.split("/")[2] || "";
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        platform: "YOUTUBE",
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0`,
        normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
    }
  }

  if (host === "youtu.be") {
    const videoId = url.pathname.replace(/^\//, "").split("/")[0] || "";
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        platform: "YOUTUBE",
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0`,
        normalizedUrl: `https://youtu.be/${videoId}`,
      };
    }
  }

  // TikTok formats: tiktok.com/@user/video/1234567890
  if (host === "tiktok.com" || host === "m.tiktok.com") {
    const match = url.pathname.match(/\/video\/(\d{10,25})/);
    const embedMatch = url.pathname.match(/\/embed\/v2\/(\d{10,25})/);
    const videoId = match?.[1] || embedMatch?.[1] || "";
    if (videoId) {
      return {
        platform: "TIKTOK",
        videoId,
        embedUrl: `https://www.tiktok.com/embed/v2/${videoId}`,
        normalizedUrl: rawUrl.trim(),
      };
    }
  }

  return null;
}

export async function resolveAndParseVideoUrl(
  rawUrl: string
): Promise<ParsedVideoUrl | null> {
  const direct = parseVideoUrl(rawUrl);
  if (direct) return direct;

  // Attempt to resolve short TikTok links (vt.tiktok.com / vm.tiktok.com)
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (host === "vt.tiktok.com" || host === "vm.tiktok.com") {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(u.toString(), {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.url) {
        return parseVideoUrl(res.url);
      }
    }
  } catch {
    // Ignore network errors and fall back to null
  }

  return null;
}
