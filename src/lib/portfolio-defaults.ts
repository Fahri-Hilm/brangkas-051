export interface DefaultAct { id: string; title: string; youtubeId: string; synopsisId: string; synopsisEn: string; sortOrder: number }
export interface DefaultPhoto { id: string; src: string; captionId: string; captionEn: string; sortOrder: number }

export const DEFAULT_PORTFOLIO_ACTS: DefaultAct[] = [
  {
    id: "default-act-01",
    title: "A Seat At Italian Table — First Meeting with La De Cassano",
    youtubeId: "S0HsS66UyN8",
    synopsisId: "Pertemuan pertama di meja Italia bareng La De Cassano. Duduk bareng bukan berarti santai — tiap kata ditimbang, respect jadi mata uangnya. Salah ngomong dikit, meja bisa jadi panas.",
    synopsisEn: "First sit-down at the Italian table with La De Cassano. Pullin' up a chair don't mean it's sweet — every word get weighed, respect is the currency. Talk wrong once, that table get hot real quick.",
    sortOrder: 1,
  },
  {
    id: "default-act-02",
    title: "Cross The Line",
    youtubeId: "FLQnxZMb4Ck",
    synopsisId: "Sekali lo lewatin garis, kagak ada jalan balik yang mulus. Ini soal batas, loyalitas diuji, dan harga yang harus dibayar kalo lo berani nyebrang.",
    synopsisEn: "Once you cross that line, ain't no smooth way back. This one about boundaries, loyalty gettin' tested, and the price you pay when you step over.",
    sortOrder: 2,
  },
];

export const DEFAULT_PORTFOLIO_PHOTOS: DefaultPhoto[] = [
  { id: "default-photo-hq", src: "/api/portfolio/default-asset/hq", captionId: "Rumah kita di Jefferson. Kecil, tapi ini tanah 051.", captionEn: "Our crib in Jefferson. Small house, big name.", sortOrder: 1 },
  { id: "default-photo-block", src: "/api/portfolio/default-asset/block", captionId: "Keluarga lagi kumpul di blok, no cap ini solidnya kita.", captionEn: "Family posted on the block, this the solidarity.", sortOrder: 2 },
  { id: "default-photo-posted", src: "/api/portfolio/default-asset/posted", captionId: "Posted up, jaga rumah sendiri.", captionEn: "Posted up, guardin' our own.", sortOrder: 3 },
  { id: "default-photo-blood", src: "/api/portfolio/default-asset/blood", captionId: "Satu darah, satu blok, satu nama: 051.", captionEn: "One blood, one block, one name: 051.", sortOrder: 4 },
];

export const DEFAULT_PORTFOLIO_MAP_SRC = "/api/portfolio/default-asset/map";
export const HERO_VIDEO_SRC = "/api/portfolio/default-asset/hero-video";
export const HERO_POSTER_SRC = "/api/portfolio/default-asset/hero-poster";

/**
 * All ACTs newest-first: owner-published ACTs (API already orders
 * createdAt desc) on top, then the default ACTs below — defaults must
 * NOT disappear once the owner uploads one. A default is skipped only
 * when the owner published the same YouTube video themselves.
 */
export function resolveActs<T extends { youtubeId: string }>(
  acts: T[] | null | undefined
): Array<T | DefaultAct> {
  const published = acts ?? [];
  const seen = new Set(published.map((act) => act.youtubeId));
  const defaults = [...DEFAULT_PORTFOLIO_ACTS]
    .reverse()
    .filter((act) => !seen.has(act.youtubeId));
  return [...published, ...defaults];
}
export function resolvePhotos<T>(photos: T[] | null | undefined): T[] | DefaultPhoto[] {
  return photos && photos.length ? photos : DEFAULT_PORTFOLIO_PHOTOS;
}
