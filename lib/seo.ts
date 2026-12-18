import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://kantinmini.web.id"
).replace(/\/+$/, "");

export const SITE_NAME = "Kantin Mini";

export const DEFAULT_TITLE = "Kantin Mini - Masakan Rumahan";
export const DEFAULT_DESCRIPTION =
  "Masakan rumahan hangat di Gang Melong Kaler I No. 1, Bandung sejak 1986. Sedia chicken katsu, pempek, ayam geprek & minuman segar. Pesan online!";

export const NOINDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
};
