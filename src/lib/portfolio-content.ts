/**
 * Bilingual portfolio storytelling. Lore comes only from the Owner:
 * 051 Young Money Chicago roots, migration to Los Santos, Jefferson
 * beside Glen Park, org chart OG Dextern / OOG North. No invented
 * founding dates, wars, or quantities.
 */
export type PortfolioLang = "id" | "en";
export const PORTFOLIO_LANG_KEY = "brangkas051-portfolio-lang";

export interface PortfolioChapter {
  id: string;
  kicker: string;
  title: string;
  accent: string;
  paragraphs: string[];
  facts: string[];
}

export interface PortfolioCopy {
  nav: { portfolio: string; act: string; bloodline: string; hall: string; join: string; portal: string };
  heroKicker: string;
  heroLead: string;
  motto: string;
  stats: { members: string; ritual: string; home: string; song: string };
  chapters: PortfolioChapter[];
  blocksTitle: string;
  blocks: { place: string; note: string }[];
  territory: { kicker: string; title: string; accent: string; body: string; approach: string; fallback: string; legend: string[]; hint: string; zones: { id: string; name: string; story: string }[] };
  guestbook: { kicker: string; title: string; accent: string; lead: string; nameLabel: string; namePlaceholder: string; messageLabel: string; messagePlaceholder: string; submit: string; sending: string; success: string; empty: string; moderationNote: string };
  culture: { kicker: string; title: string; accent: string; pillars: { name: string; body: string }[]; ritual: string; symbols: string };
  org: { kicker: string; title: string; accent: string; intro: string; roles: { title: string; name: string; note: string }[] };
  system: { kicker: string; title: string; accent: string; cards: { title: string; body: string }[] };
  join: { kicker: string; title: string; accent: string; steps: string[]; cta: string; discord: string; discordHint: string; discordClick: string };
  act: { title: string; lead: string; empty: string; watch: string };
  bloodline: { title: string; subtitle: string; lead: string; empty: string; close: string };
}

const id: PortfolioCopy = {
  nav: { portfolio: "PORTOFOLIO", act: "ACT", bloodline: "BLOODLINE 051", hall: "HALL OF FAME", join: "GABUNG", portal: "PORTAL" },
  heroKicker: "Sejarah & Kultur Keluarga — No Cap",
  heroLead:
    "051 lahir di jalanan Chicago, cabut ke Los Santos, terus nongkrong permanen di Jefferson samping Glen Park. Ini bukan cuma nama buat gaya-gayaan — ini darah, disiplin, dan keluarga yang jagain brangkasnya sendiri. Real talk.",
  motto: "Loyalty • Family • Power",
  stats: { members: "Member aktif", ritual: "Ritual setoran", home: "Rumah", song: "Lagu tema" },
  chapters: [
    {
      id: "akar-chicago",
      kicker: "Bab 01 — Akar Chicago, Tempat Semua Mulai",
      title: "051 Young",
      accent: "Money",
      paragraphs: [
        "Semua mulai di Chicago, Illinois. Nama kami 051 Young Money, alias 051 YM. Isinya campur aduk: Mickey Cobras, Gangster Disciples, plus sebagian Black Disciples dan Black P. Stones. Beda asal, beda warna — tapi satu blok, satu nama, satu keluarga.",
        "051 Young Money berdiri di 48th & Drexel, didirikan DJ, Rilla, sama Zeko. Awalnya tanah itu dibagi bareng DrexSide, set Black P. Stone. Nama 051 lahir di sudut jalan itu — bukan hasil meeting, bukan dari kertas, tapi dari tanah yang dijaga bareng-bareng.",
      ],
      facts: ["Chicago, Illinois", "Didirikan DJ • Rilla • Zeko", "48th & Drexel"],
    },
    {
      id: "angka-051",
      kicker: "Bab 02 — Angka & Blok, Ini Tanah Kami",
      title: "Angka",
      accent: "051",
      paragraphs: [
        "Wilayah 051 jalan dari 48th Street & Drexel sampai 51st Street & St. Lawrence. Blok utamanya di Cottage Grove, itu markasnya. Lama-lama blok kosong di sekitar diambil alih — 50th & Evans, terus 51st & St. Lawrence. Tanah keluarga makin gede.",
        "Angka 051 itu petanya sendiri: jalanan yang kami jaga, sudut yang kenal nama kami. Teman aliansi bisa ganti — pernah jalan bareng STL/EBT dan 800, sekutu sama 757, MOB, Geo Drive, dan set-set Black Disciple kenal betul nama kami dari urusan lama. Tapi satu hal nggak pernah ganti: keluarga nomor satu, titik.",
      ],
      facts: ["Blok utama Cottage Grove", "50th & Evans", "51st & St. Lawrence"],
    },
    {
      id: "los-santos",
      kicker: "Bab 03 — Cabut ke Kota Baru",
      title: "Dari Chicago ke",
      accent: "Los Santos",
      paragraphs: [
        "Terus kami cabut. 051 ninggalin blok asal Chicago, nyeberang ke Los Santos buat bangun ulang nama Sex Money Murder di tanah baru. Bukan kabur, bro — kultur yang sama dibawa ke kota yang belum kenal siapa kami.",
        "Kami menetap di Jefferson, persis samping Glen Park. Di situ Badside jadi rumah: lemari, holster, money vault, Bos Desk, semua di sana. Brangkas itu jantungnya. Siapa pun yang masuk, dia tahu persis lagi berdiri di tanah siapa.",
      ],
      facts: ["Jefferson, Los Santos", "Samping Glen Park", "Badside HQ"],
    },
  ],
  blocksTitle: "Jejak Blok — Dari Chicago Sampe LS",
  blocks: [
    { place: "48th & Drexel", note: "Tempat 051 Young Money lahir, tanah dibagi bareng DrexSide." },
    { place: "Cottage Grove", note: "Blok utama, jantungnya 051 di Chicago." },
    { place: "50th & Evans", note: "Blok yang diambil alih pas tanah keluarga makin gede." },
    { place: "51st & St. Lawrence", note: "Ujung wilayah — angka yang jadi nama kami sampe sekarang." },
    { place: "Jefferson, Los Santos", note: "Rumah baru samping Glen Park. Badside berdiri di sini, gas." },
  ],
  territory: {
    kicker: "Bab 04 — Wilayah, Jangan Salah Masuk",
    title: "Wilayah &",
    accent: "Approach",
    body: "Peta ini rumah kami di Los Santos. Area merah di Jefferson samping Glen Park itu teritori 051 — HQ sama hideout keluarga. Hafalin.",
    approach: "Mau approach? Area kita di sini: Jefferson, samping Glen Park. Datang sopan, ngomong baik-baik, jangan asal nyelonong masuk wilayah keluarga tanpa izin. Respect dapet respect.",
    fallback: "Peta teritori lagi disiapin Owner. Area 051 tetap sama: Jefferson, samping Glen Park, Los Santos.",
    legend: ["051 Territory", "051 HQ", "051 Gang Hideout", "Border"],
    hint: "Klik titik merah di peta, atau pilih zona di bawah. Kenali tanah keluarga sebelum approach.",
    zones: [
      { id: "hq", name: "051 HQ — Badside", story: "Ini jantungnya. Rumah keluarga di Jefferson, tempat lemari, holster, sama money vault dijaga. Kotak merah di peta itu bukan dekorasi — itu area claim 051. Masuk sini cuma yang diundang atau yang approach pake respect." },
      { id: "glen-park", name: "Glen Park", story: "Taman samping rumah kami. Patokan paling gampang: kalau sudah lihat Glen Park, kamu sudah di perbatasan tanah 051. Nongkrong boleh, asal tahu diri — ini halaman depan keluarga." },
      { id: "jefferson", name: "Jefferson", story: "Blok tempat 051 menetap di Los Santos. Dari Chicago cabut jauh-jauh, di sinilah nama Sex Money Murder dibangun ulang. Jalanan Jefferson kenal kami, dan kami jaga jalanan ini bareng-bareng." },
    ],
  },
  guestbook: {
    kicker: "Shoutout — Kasih Respect",
    title: "Guestbook",
    accent: "051",
    lead: "Mampir ke tanah keluarga? Tinggalin nama sama pesan respect. Yang sopan bakal tayang di dinding ini.",
    nameLabel: "Nama kamu",
    namePlaceholder: "Nama IC / panggilan",
    messageLabel: "Pesan respect",
    messagePlaceholder: "Respect buat 051, Jefferson solid terus...",
    submit: "Kirim Shoutout",
    sending: "Mengirim...",
    success: "Shoutout masuk, lagi nunggu moderasi Owner. Respect balik buat kamu.",
    empty: "Belum ada shoutout tayang. Jadi yang pertama kasih respect, gas.",
    moderationNote: "Semua pesan dimoderasi Owner dulu sebelum tayang. Spam dan link bakal mental.",
  },
  culture: {
    kicker: "Bab 05 — Kultur & Kode Jalanan",
    title: "Kode",
    accent: "Keluarga",
    pillars: [
      { name: "Loyalty", body: "Loyal itu bukan tulisan di poster. Masuk keluarga, dijaga keluarga — dan wajib jagain balik. Nggak ada cerita makan teman." },
      { name: "Family", body: "One Family. One Responsibility. One Identity. Satu keluarga, satu tanggung jawab, satu identitas — itu harga mati." },
      { name: "Power", body: "Power lahir dari disiplin: brangkas rapi, stok kepantau, nggak ada yang jalan sendiri-sendiri. Solid itu kekuatan." },
    ],
    ritual:
      "Ritual mingguan kami Jumat sampe Kamis: setor Daun Kanabis, Material, atau Uang IC pake bukti, dicek bendahara, streak sama XP kecatat. Tutup buku H-24 dan H-6 biar nggak ada yang ketinggalan. Tiap member pegang Street ID — kartu jalanan yang nunjukin rank sama seberapa konsisten dia.",
    symbols:
      "Simbol kami jelas: emblem 051 bermahkota, bulldog, bandana sama pinstripe merah di atas hitam. War Mode bikin stok sensitif tetap rahasia, dan lagu \"051 One of Ours\" nyambut siapa pun yang masuk portofolio ini.",
  },
  org: {
    kicker: "Bab 06 — Struktur, Siapa di Atas Siapa",
    title: "Bagan",
    accent: "Organisasi",
    intro: "Struktur keluarga jelas, nggak abu-abu. Rank itu earned, bukan dikasih gratis.",
    roles: [
      { title: "OG", name: "Dextern", note: "Kepala keluarga. Kata terakhir selalu di OG, no debat." },
      { title: "OOG / Wakil", name: "North", note: "Tangan kanan OG. OG nggak di tempat, North yang pegang kendali." },
      { title: "Penasihat", name: "Dewan Keluarga", note: "Yang paling berpengalaman. Keputusan gede ditimbang bareng mereka." },
      { title: "Bendahara", name: "Penjaga Brangkas", note: "Pegang setoran, stok, kas, sama review scan brangkas. Uang keluarga lewat dia." },
      { title: "Enforcer", name: "Penegak Kode", note: "Aturan keluarga ditegakkan di jalanan, bukan cuma di omongan." },
      { title: "Senior", name: "Member Terpercaya", note: "Sudah terbukti konsisten. Yang muda belajar dari mereka." },
      { title: "Anggota", name: "Keluarga Inti", note: "Tulang punggung setoran dan geraknya keluarga." },
      { title: "Prospek", name: "Calon Keluarga", note: "Masa pembuktian. Streak sama sikap yang ngomong, bukan mulut." },
    ],
  },
  system: {
    kicker: "Pendukung — Mesin di Balik Layar",
    title: "Brangkas",
    accent: "Digital",
    cards: [
      { title: "Scanner MoonLoader", body: "Bendahara buka lemari, holster, saldo, logs in-game — script baca dialognya, langsung sinkron ke website. Otomatis, anti-dobel, nggak pake ribet." },
      { title: "War Room Data", body: "Kas naik-turun, stok, kesehatan brangkas, alert, siapa paling rajin setor — semua kepantau. Ambil keputusan pake data, bukan feeling." },
      { title: "Hall of Fame & ACT", body: "Rekor keluarga diabadikan. Tiap ACT punya video sama sinopsisnya sendiri, cek tab ACT." },
    ],
  },
  join: {
    kicker: "Bab Terakhir — Masuk Keluarga",
    title: "Jadi Bagian",
    accent: "Keluarga",
    steps: [
      "Isi formulir lamaran Prospek, jangan setengah-setengah.",
      "OG, OOG, sama bendahara yang nilai lamaranmu.",
      "Lolos, kamu masuk roster dan mulai streak setoran Jumat–Kamis.",
      "Naik dari Prospek, buktiin loyalitasmu. Earn your place.",
    ],
    cta: "Isi Formulir Gabung",
    discord: "Discord Community",
    discordHint: "Scan QR pake HP, langsung masuk Discord Community 051.",
    discordClick: "Nggak bisa scan? Klik aja link-nya:",
  },
  act: {
    title: "ACT",
    lead: "Tiap ACT itu babak cerita keluarga. Tonton videonya, baca sinopsisnya, ikutin jalannya.",
    empty: "ACT pertama lagi disiapin Owner. Balik lagi nanti, jangan sampe kelewat.",
    watch: "Putar ACT",
  },
  bloodline: {
    title: "BLOODLINE 051",
    subtitle: "Album Keluarga",
    lead: "Satu darah, satu keluarga. Momen solid 051 diabadikan di sini, no fake.",
    empty: "Foto keluarga pertama lagi disiapin Owner. Sabar, yang solid butuh waktu.",
    close: "Tutup",
  },
};

const en: PortfolioCopy = {
  nav: { portfolio: "PORTFOLIO", act: "ACT", bloodline: "BLOODLINE 051", hall: "HALL OF FAME", join: "JOIN", portal: "PORTAL" },
  heroKicker: "Family History & Culture — Real Talk",
  heroLead:
    "051 was born on them Chicago streets, slid over to Los Santos, and set up shop in Jefferson right by Glen Park. This ain't just a name for clout — it's blood, discipline, and family guarding its own vault. On everything.",
  motto: "Loyalty • Family • Power",
  stats: { members: "Active members", ritual: "Contribution ritual", home: "Home", song: "Theme song" },
  chapters: [
    {
      id: "akar-chicago",
      kicker: "Chapter 01 — Chicago Roots, Where It All Started",
      title: "051 Young",
      accent: "Money",
      paragraphs: [
        "It all started in Chicago, Illinois. We go by 051 Young Money, 051 YM. The set is mixed up proper: Mickey Cobras, Gangster Disciples, plus some Black Disciples and Black P. Stones in the mix. Different backgrounds, same block, same name, same family.",
        "051 Young Money got founded at 48th & Drexel by DJ, Rilla, and Zeko. Early on that turf was shared with DrexSide, a Black P. Stone set. The 051 name was made on that corner — no office, no paperwork, just ground held down together.",
      ],
      facts: ["Chicago, Illinois", "Founded by DJ • Rilla • Zeko", "48th & Drexel"],
    },
    {
      id: "angka-051",
      kicker: "Chapter 02 — The Number & The Blocks, Our Turf",
      title: "The Number",
      accent: "051",
      paragraphs: [
        "051 turf ran from 48th Street & Drexel all the way to 51st Street & St. Lawrence. Main block was Cottage Grove, that was headquarters. Little vacant blocks got took over along the way — 50th & Evans, then 51st & St. Lawrence. Family ground kept growing.",
        "That 051 number is the map itself: streets we held, corners that knew the name. Allies switch up — once rocked with STL/EBT and 800, linked with 757, MOB, and Geo Drive, and beef with Black Disciple sets ain't no secret. One thing never switched: family first, period.",
      ],
      facts: ["Main block Cottage Grove", "50th & Evans", "51st & St. Lawrence"],
    },
    {
      id: "los-santos",
      kicker: "Chapter 03 — Sliding to a New City",
      title: "From Chicago to",
      accent: "Los Santos",
      paragraphs: [
        "Then we slid. 051 left them original Chicago blocks and crossed to Los Santos to rebuild the Sex Money Murder name on fresh ground. Ain't running from nothing — same culture, new city that didn't know us yet.",
        "We posted up in Jefferson, right beside Glen Park. That's where Badside became home: stash, holster, money vault, Bos Desk, all there. The vault is the heart. Anybody walking in knows exactly whose ground they standing on.",
      ],
      facts: ["Jefferson, Los Santos", "Beside Glen Park", "Badside HQ"],
    },
  ],
  blocksTitle: "Block Trail — Chicago to LS",
  blocks: [
    { place: "48th & Drexel", note: "Where 051 Young Money was born, sharing turf with DrexSide." },
    { place: "Cottage Grove", note: "Main block, heart of 051 turf in Chicago." },
    { place: "50th & Evans", note: "Took over as family turf kept growing." },
    { place: "51st & St. Lawrence", note: "Edge of the turf — the number that became the name." },
    { place: "Jefferson, Los Santos", note: "New home by Glen Park. Badside stands here, tap in." },
  ],
  territory: {
    kicker: "Chapter 04 — Territory, Don't Slide Wrong",
    title: "Territory &",
    accent: "Approach",
    body: "This map is home in Los Santos. That red zone in Jefferson by Glen Park is 051 turf — family HQ and hideout. Memorize it.",
    approach: "Wanna approach? Our area right here: Jefferson, beside Glen Park. Pull up with respect, talk right, and don't just walk into family turf without permission. Respect get respect.",
    fallback: "Territory map getting set up by the Owner. 051 area stay the same: Jefferson, beside Glen Park, Los Santos.",
    legend: ["051 Territory", "051 HQ", "051 Gang Hideout", "Border"],
    hint: "Klik titik merah di peta, atau pilih zona di bawah. Kenali tanah keluarga sebelum approach.",
    zones: [
      { id: "hq", name: "051 HQ — Badside", story: "Ini jantungnya. Rumah keluarga di Jefferson, tempat lemari, holster, sama money vault dijaga. Kotak merah di peta itu bukan dekorasi — itu area claim 051. Masuk sini cuma yang diundang atau yang approach pake respect." },
      { id: "glen-park", name: "Glen Park", story: "Taman samping rumah kami. Patokan paling gampang: kalau sudah lihat Glen Park, kamu sudah di perbatasan tanah 051. Nongkrong boleh, asal tahu diri — ini halaman depan keluarga." },
      { id: "jefferson", name: "Jefferson", story: "Blok tempat 051 menetap di Los Santos. Dari Chicago cabut jauh-jauh, di sinilah nama Sex Money Murder dibangun ulang. Jalanan Jefferson kenal kami, dan kami jaga jalanan ini bareng-bareng." },
    ],
  },
  guestbook: {
    kicker: "Shoutout — Kasih Respect",
    title: "Guestbook",
    accent: "051",
    lead: "Mampir ke tanah keluarga? Tinggalin nama sama pesan respect. Yang sopan bakal tayang di dinding ini.",
    nameLabel: "Nama kamu",
    namePlaceholder: "Nama IC / panggilan",
    messageLabel: "Pesan respect",
    messagePlaceholder: "Respect buat 051, Jefferson solid terus...",
    submit: "Kirim Shoutout",
    sending: "Mengirim...",
    success: "Shoutout masuk, lagi nunggu moderasi Owner. Respect balik buat kamu.",
    empty: "Belum ada shoutout tayang. Jadi yang pertama kasih respect, gas.",
    moderationNote: "Semua pesan dimoderasi Owner dulu sebelum tayang. Spam dan link bakal mental.",
  },
  culture: {
    kicker: "Chapter 05 — Culture & Street Code",
    title: "The Family",
    accent: "Code",
    pillars: [
      { name: "Loyalty", body: "Loyalty ain't poster talk. Get in the family, family got you — and you better have family back. No snaking your own." },
      { name: "Family", body: "One Family. One Responsibility. One Identity. That part non-negotiable." },
      { name: "Power", body: "Power come from discipline: vault tight, stock watched, nobody moving solo. Solid is power." },
    ],
    ritual:
      "Weekly ritual run Friday to Thursday: drop Daun Kanabis, Material, or Uang IC with proof, treasurer checks it, streak and XP get logged. H-24 and H-6 closing mode so nobody get left behind. Every member carry a Street ID — street card showing rank and who really consistent.",
    symbols:
      "Symbols speak loud: crowned 051 emblem, bulldog, bandana and red pinstripe over black. War Mode keep sensitive stock on lock, and \"051 One of Ours\" playing when you step in here.",
  },
  org: {
    kicker: "Chapter 06 — Structure, Who Run What",
    title: "Organization",
    accent: "Chart",
    intro: "Family structure clear, chain of command ain't grey. Rank get earned, never handed out free.",
    roles: [
      { title: "OG", name: "Dextern", note: "Head of the family. Final word always OG, no debate." },
      { title: "OOG / Deputy", name: "North", note: "OG right hand. OG ain't around, North hold it down." },
      { title: "Penasihat", name: "Family Council", note: "Most experience in the room. Big calls get weighed with them." },
      { title: "Bendahara", name: "Vault Keeper", note: "Hold the contributions, stock, cash, scan review. Family money run through him." },
      { title: "Enforcer", name: "Code Enforcer", note: "Family rules enforced on the street, not just talked about." },
      { title: "Senior", name: "Trusted Member", note: "Proven consistent. Young ones learn from them." },
      { title: "Anggota", name: "Core Family", note: "Backbone of the drops and family movement." },
      { title: "Prospek", name: "Family Candidate", note: "Proving ground. Streak and attitude talk, mouth don't." },
    ],
  },
  system: {
    kicker: "Supporting — Machine Behind the Scenes",
    title: "Digital",
    accent: "Vault",
    cards: [
      { title: "MoonLoader Scanner", body: "Treasurer open stash, holster, balance, logs in-game — script read the dialogs, sync straight to the site. Automatic, anti-dupe, no extra steps." },
      { title: "War Room Data", body: "Cash moving, stock, vault health, alerts, who really dropping — all watched. Make calls off data, not feelings." },
      { title: "Hall of Fame & ACT", body: "Family records locked in forever. Every ACT got its own video and synopsis, peep the ACT tab." },
    ],
  },
  join: {
    kicker: "Final Chapter — Get In the Family",
    title: "Become",
    accent: "Family",
    steps: [
      "Fill that Prospek application out, all the way, no half-stepping.",
      "OG, OOG, and treasurer peep your application.",
      "Pass selection, you on the roster, Friday–Thursday streak start now.",
      "Rise from Prospek, prove that loyalty. Earn your place.",
    ],
    cta: "Fill the Join Form",
    discord: "Discord Community",
    discordHint: "Scan that QR with your phone, you straight in the 051 Discord Community.",
    discordClick: "Can't scan? Click the link:",
  },
  act: {
    title: "ACT",
    lead: "Every ACT a chapter in the family story. Watch the video, read the synopsis, follow the road.",
    empty: "First ACT getting cooked up by the Owner. Slide back soon, don't miss it.",
    watch: "Play ACT",
  },
  bloodline: {
    title: "BLOODLINE 051",
    subtitle: "Family Album",
    lead: "One blood, one family. Solid 051 moments kept right here, no fake.",
    empty: "First family photo getting set up by the Owner. Stay patient, solid take time.",
    close: "Close",
  },
};

export const PORTFOLIO_COPY: Record<PortfolioLang, PortfolioCopy> = { id, en };

/** Flatten copy to dotted keys for the i18n completeness test. */
export function portfolioCopyKeys(copy: unknown, prefix = ""): string[] {
  if (Array.isArray(copy)) {
    return copy.flatMap((item, i) =>
      portfolioCopyKeys(item, `${prefix}[${i}]`)
    );
  }
  if (copy && typeof copy === "object") {
    return Object.entries(copy).flatMap(([key, value]) =>
      portfolioCopyKeys(value, prefix ? `${prefix}.${key}` : key)
    );
  }
  return [prefix];
}
