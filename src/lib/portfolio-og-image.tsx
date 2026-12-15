import React from "react";
import { ImageResponse } from "next/og";

import { loadOgLogoDataUri, OG_SIZE } from "./og-image";
import { DEFAULT_ASSET_DATA } from "./portfolio-default-assets";

/**
 * Cinematic portfolio OG card: Jefferson HQ photo as the backdrop,
 * emblem, and portfolio-forward copy. Satori-safe inline styles only.
 */
export async function portfolioOgImageResponse() {
  const logoSrc = await loadOgLogoDataUri();
  const photo = DEFAULT_ASSET_DATA.hq
    ? `data:image/webp;base64,${DEFAULT_ASSET_DATA.hq}`
    : null;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: "#0D0D0D",
          color: "#F2EFE9",
          fontFamily: "sans-serif",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 1200,
              height: 630,
              objectFit: "cover",
              opacity: 0.55,
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: "flex",
            background:
              "linear-gradient(90deg, rgba(13,13,13,0.94) 0%, rgba(13,13,13,0.72) 55%, rgba(13,13,13,0.25) 100%)",
            borderTop: "10px solid #A71924",
            borderBottom: "10px solid #A71924",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            padding: "56px 72px",
            width: "100%",
          }}
        >
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt=""
              width={300}
              height={300}
              style={{ width: 300, height: 300, objectFit: "contain" }}
            />
          ) : null}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: 48,
              maxWidth: 640,
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#E32935",
                fontSize: 26,
                letterSpacing: 6,
                textTransform: "uppercase",
              }}
            >
              Portofolio — Chicago Roots, Jefferson Home
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 76,
                fontWeight: 800,
                lineHeight: 1.02,
                marginTop: 16,
                textTransform: "uppercase",
              }}
            >
              051 Sex Money Murder
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 30,
                color: "#D8D3CC",
                marginTop: 20,
                lineHeight: 1.3,
              }}
            >
              Sejarah, kultur, ACT, BLOODLINE 051. Loyalty, Family, Power.
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE }
  );
}
