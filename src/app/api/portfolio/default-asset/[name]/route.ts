import { DEFAULT_ASSET_DATA } from "@/lib/portfolio-default-assets";
import {
  HERO_POSTER_BASE64,
  HERO_VIDEO_BASE64,
} from "@/lib/portfolio-hero-assets";

const ASSETS: Record<string, { data: string; type: string }> = {
  "hero-video": { data: HERO_VIDEO_BASE64, type: "video/mp4" },
  "hero-poster": { data: HERO_POSTER_BASE64, type: "image/webp" },
};

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const asset = ASSETS[name] ?? (DEFAULT_ASSET_DATA[name]
    ? { data: DEFAULT_ASSET_DATA[name], type: "image/webp" }
    : undefined);
  if (!asset) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(asset.data, "base64");
  const headers: Record<string, string> = {
    "Content-Type": asset.type,
    "Cache-Control": "public, max-age=31536000, immutable",
    ETag: `"default-${name}-v1"`,
    "Accept-Ranges": "bytes",
  };
  const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]));
    const end = range[1] && range[2]
      ? Math.min(Number(range[2]), bytes.length - 1)
      : bytes.length - 1;
    if (start > end || start >= bytes.length) {
      return new Response("Range not satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${bytes.length}` },
      });
    }
    const slice = bytes.subarray(start, end + 1);
    return new Response(slice, {
      status: 206,
      headers: {
        ...headers,
        "Content-Length": String(slice.length),
        "Content-Range": `bytes ${start}-${end}/${bytes.length}`,
      },
    });
  }
  return new Response(bytes, {
    headers: { ...headers, "Content-Length": String(bytes.length) },
  });
}
