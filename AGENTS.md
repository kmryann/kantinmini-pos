<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Kantin Mini POS

Panduan ringkas & wajib dibaca oleh AI coding agent sebelum mengubah kode di repo ini.

## 1. Gambaran Proyek & Tech Stack
- **Produk:** Kantin Mini — website pemesanan & POS kantin (satu cabang, Gang Melong Kaler I No. 1, Bandung; domain produksi `https://kantinmini.web.id`).
- **Framework:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5.9`.
- **Styling:** Tailwind CSS `4.3.3` + stylesheet modular:
  - `app/globals.css` → import Tailwind + `app/styles/base.css` (token warna, font, komponen bersama, landing page).
  - `app/styles/customer.css` → khusus alur pelanggan (`/order`, `/checkout`, `/whatsapp-status`, `/status`, drawer keranjang, modal).
  - `app/styles/staff.css` → khusus area staf (`/pos`, `/orders`, `/dashboard`, `/reports`, `/menus`, `/accounts`, `/settings`, `/login`).
- **Database & Backend:** `@electric-sql/pglite` (embedded PostgreSQL di `lib/server/db.ts`) diakses melalui Next.js Route Handlers di `app/api/**`.
- **Integrasi:**
  - Mode order dikontrol oleh `ORDER_MODE` (`"whatsapp"` | `"cashier"`) di `lib/server/settings.ts` (saat ini aktif **WhatsApp-first**).
  - QRIS dinamis melalui `/api/qris` (`qrcode` + `sharp`) dengan fallback statis `/assets/qr/new-qris.jpeg`.
  - Pembayaran Midtrans (`midtrans-client`) + webhook `/api/midtrans/webhook` untuk mode `cashier`.
  - Redirect Google Review: `/review` (`app/review/route.ts` → `https://g.page/r/CQ4wdkPxmEqzEBE/review`).
  - Analytics: `@vercel/analytics` & `@vercel/speed-insights`.

## 2. Peta Route Utama
- **Publik / SEO (diindeks):** `/` (landing page), `/order` (daftar menu & keranjang).
- **Pelanggan (noindex):** `/checkout`, `/whatsapp-status`, `/status`, `/cart` (redirect ke `/order?cart=open`), `/payment`.
- **Staf (noindex, login required):** `/login`, `/pos`, `/orders`, `/cashier-report`, `/dashboard`, `/reports`, `/menus`, `/accounts`, `/settings`.
- **SEO & Metadata:** `lib/seo.ts`, `app/robots.ts`, `app/sitemap.ts`, `app/layout.tsx`, `app/(customer)/order/layout.tsx`.

## 3. Aturan Wajib & Guardrail
1. **Jangan ganggu tampilan mobile (`<= 640px`)** saat mengubah layout tablet/desktop. Taruh semua override tablet & desktop di dalam `@media (min-width: 641px)`, `@media (min-width: 860px)`, atau `@media (min-width: 1080px)`.
2. **Konsistensi Bahasa Indonesia (i18n di `lib/dictionaries.ts`):**
   - Gunakan **`keranjang`**, bukan `cart`, di seluruh teks antarmuka bahasa Indonesia (`en` tetap memakai `cart`).
   - Pastikan label UI dwibahasa (`id` dan `en`) tetap konsisten.
3. **Branding & SEO:**
   - Kantin Mini hanya **satu cabang** — **jangan** menambahkan kata "Bandung" langsung di belakang nama brand pada `<title>` (seolah-olah punya cabang lain). Sebutkan lokasi "di Bandung" secara natural di meta description / konten.
   - Format `<title>` saat ini:
     - `/` → `Kantin Mini - Masakan Rumahan` (EN: `Kantin Mini - Home-Style Cooking`)
     - `/order` → `Daftar Menu - Kantin Mini`
   - Jaga meta description di kisaran **±140–155 karakter** agar tidak terpotong di hasil Google.
4. **Checkout & WhatsApp Flow (jangan sampai regresi):**
   - Tombol `Enter` pada input jam/nama di `/checkout` **tidak boleh** langsung men-submit form (`preventDefault()` + `blur()`).
   - Saat `sendToWhatsapp()` dipanggil di `/checkout`: set `redirecting = true`, tutup modal QRIS (`setQrisOpen(false)`), bersihkan keranjang, dan gunakan `window.location.replace("/whatsapp-status?send=1")` agar tidak berkedip ke "Keranjang masih kosong" dan tombol **Back** dari `/whatsapp-status` kembali ke `/order` (bukan ke `/checkout` kosong / modal QRIS `Rp 0`).
   - Di `/whatsapp-status`, copy harus tegas bahwa pesanan **belum terkirim sebelum chat WA dikirim**, dan untuk metode `QRIS` wajib mengingatkan melampirkan screenshot bukti bayar.
5. **Cetak Struk (`@media print`):**
   - Jangan gunakan `visibility: hidden` untuk menyembunyikan tampilan layar karena menyisakan tinggi halaman kosong (memicu 1 halaman kosong tambahan). Sembunyikan elemen non-cetak dengan `display: none !important`, reset tinggi `html/body/main`, dan jadikan `.print-area` `position: static !important`.
6. **File Lokal & Git:**
   - `/public/assets/print/` sudah masuk `.gitignore` (aset cetak kartu review lokal). **Jangan** commit atau push folder ini.
   - `PRD.md` masuk `.gitignore`.
   - Jangan pernah commit atau push sebelum pengguna meminta secara eksplisit.
7. **Referensi Desain:**
   - Sebelum mengubah warna, tipografi, tombol, kartu menu, modal, atau animasi, baca `DESIGN.md`.

## 4. Perintah Verifikasi
Setelah mengubah kode, selalu jalankan:
```bash
npx tsc --noEmit && npm run build
```
Untuk perubahan dependensi:
```bash
npm install
```
(Dev server: `npm run dev`.)

## 5. Gaya Komunikasi & Dokumentasi
- Komunikasikan perubahan secara ringkas dalam **Bahasa Indonesia** dengan tautan `file://` yang bisa diklik.
- Jangan menghapus atau memodifikasi blok `<!-- BEGIN:nextjs-agent-rules -->` di bagian atas file ini.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
