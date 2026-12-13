import { ImageResponse } from "next/og";

import { loadOgLogoDataUri } from "@/lib/og-image";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Generated Apple touch icon from the official emblem (see icon.tsx). */
export default async function AppleIcon() {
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
          <img src={logo} alt="" width={140} height={145} />
        ) : (
          <div style={{ color: "#E32935", fontSize: 64, fontWeight: 900 }}>
            051
          </div>
        )}
      </div>
    ),
    size
  );
}
