import { ImageResponse } from "next/og";

import { loadOgLogoDataUri } from "@/lib/og-image";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/**
 * Generated PWA/favicon icon from the official emblem. Generated (not a
 * committed binary) so the repo stays text-only for snapshot pushes.
 * Padding keeps the emblem inside the maskable safe zone.
 */
export default async function Icon() {
  const logo = await loadOgLogoDataUri();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0D0D0D",
        }}
      >
        {logo ? (
          <img src={logo} alt="" width={400} height={415} />
        ) : (
          <div style={{ color: "#E32935", fontSize: 180, fontWeight: 900 }}>
            051
          </div>
        )}
      </div>
    ),
    size
  );
}
