import { DEFAULT_ASSET_DATA } from "@/lib/portfolio-default-assets";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const data = DEFAULT_ASSET_DATA[name];
  if (!data) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(data, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: `"default-${name}-v1"`,
    },
  });
}
