import React from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Shared satori-safe frame for generated OG/Twitter images.
 * Local assets only — no network fetch, and a missing logo degrades
 * to a pure text emblem instead of failing the build/request.
 */

export const OG_SIZE = { width: 1200, height: 630 } as const;

let logoCache: string | null | undefined;

export async function loadOgLogoDataUri(): Promise<string | null> {
  if (logoCache !== undefined) return logoCache;
  try {
    const data = await readFile(
      join(process.cwd(), "public", "images", "051-logo.png"),
      "base64"
    );
    logoCache = `data:image/png;base64,${data}`;
  } catch {
    logoCache = null;
  }
  return logoCache;
}

export interface OgStat {
  label: string;
  value: string;
}

export function OgFrame({
  logoSrc,
  eyebrow,
  title,
  subtitle,
  stats,
}: {
  logoSrc: string | null;
  eyebrow: string;
  title: string;
  subtitle: string;
  stats: OgStat[];
}) {
  // Right column is ~648px wide; shrink long titles so they wrap
  // to at most two lines instead of clipping.
  const titleSize =
    title.length <= 12
      ? 84
      : title.length <= 16
        ? 64
        : title.length <= 22
          ? 52
          : title.length <= 28
            ? 44
            : 36;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#0D0D0D",
        color: "#F2EFE9",
        fontFamily: "sans-serif",
        padding: "56px 72px",
        borderTop: "10px solid #A71924",
        borderBottom: "10px solid #A71924",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 360,
          height: 500,
          flexShrink: 0,
        }}
      >
        {logoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoSrc} width={350} height={363} alt="" />
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 340,
              height: 340,
              borderRadius: 170,
              border: "6px solid #E32935",
              color: "#E32935",
              fontSize: 120,
              fontWeight: 800,
            }}
          >
            051
          </div>
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          flexGrow: 1,
          paddingLeft: 48,
        }}
      >
        <div
          style={{
            display: "flex",
            color: "#E32935",
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 6,
            textTransform: "uppercase",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: titleSize,
            fontWeight: 800,
            lineHeight: 1.02,
            textTransform: "uppercase",
            marginTop: 18,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            color: "#9E9A97",
            fontSize: 32,
            fontWeight: 600,
            letterSpacing: 3,
            textTransform: "uppercase",
            marginTop: 16,
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            marginTop: 44,
          }}
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              style={{
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#191919",
                border: "1px solid #2E2C2B",
                borderLeft: "4px solid #A71924",
                borderRadius: 8,
                padding: "14px 22px",
                marginRight: 18,
              }}
            >
              <div
                style={{
                  display: "flex",
                  color: "#9E9A97",
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: 3,
                  textTransform: "uppercase",
                }}
              >
                {stat.label}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 34,
                  fontWeight: 800,
                  marginTop: 4,
                }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
