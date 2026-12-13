import React from "react";
import { Lock } from "lucide-react";
import { EmberCanvas } from "./EmberCanvas";
import { OfficialLogo } from "./OfficialLogo";
import { TextReveal } from "./SceneMotion";

/** Cinematic public page header: giant condensed title + emblem stage. */
export function PublicPageHero({
  kicker,
  title,
  accent,
  description,
  children,
}: {
  kicker: string;
  title: string;
  accent?: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="pub-hero relative overflow-hidden rounded-lg">
      <EmberCanvas />
      <div className="relative z-10 flex flex-col-reverse items-start gap-6 p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#FF6B73]">
            {kicker}
          </p>
          <TextReveal as="h1" className="pub-page-title font-display mt-2">
            {title}
            {accent ? (
              <>
                {" "}
                <span className="pub-outline-text">{accent}</span>
              </>
            ) : null}
          </TextReveal>
          {description ? (
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9E9A97]">
              {description}
            </p>
          ) : null}
          {children ? <div className="mt-5">{children}</div> : null}
        </div>
        <div className="shrink-0 self-center lg:self-auto" aria-hidden="true">
          <OfficialLogo size="lg" withStage />
        </div>
      </div>
    </section>
  );
}

/** Locked sensitive-stock card: existence acknowledged, quantity hidden. */
export function LockedStockCard({
  name,
  category,
}: {
  name: string;
  category: string;
}) {
  return (
    <div className="pub-locked pub-diagonal relative overflow-hidden rounded-lg border border-[#A71924]/50 p-5">
      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-[#E32935]/60 bg-[#410005] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF6B73]">
        <Lock className="h-3 w-3" aria-hidden="true" />
        War Mode
      </span>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
        {category.replace("_", " ")}
      </p>
      <h3 className="font-display mt-1 text-2xl uppercase tracking-wide text-[#F2EFE9]">
        {name}
      </h3>
      <p className="mt-4 font-mono text-lg font-bold tracking-[0.3em] text-[#FF6B73]" aria-label="Jumlah dirahasiakan">
        ••••
      </p>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
        Dirahasiakan — War Mode
      </p>
    </div>
  );
}
