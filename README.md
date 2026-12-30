# 🎄 A Little Christmas Gift For You

Modifikasi web interaktif bergaya **3D point-cloud ASCII / 5×7 glyph cell** yang terinspirasi dari [`itsdragonfruitmc/Christmas-tree`](https://github.com/itsdragonfruitmc/Christmas-tree):

1. **Halaman 1 — Aurora → Kotak Kado Merah & Tali Kuning**  
   Animasi aurora borealis bergelombang dalam gaya karakter 5×7 yang sama, lalu berputar menyatu membentuk kotak kado 3D berwarna merah dengan pita & simpul kuning/emas.
2. **Interaksi Buka Kado → Halaman 2 (Pohon Natal 3D)**  
   Saat kotak kado diklik (atau tekan `Enter` / `Space`), pita dan tutup kado melompat terbuka dengan ledakan partikel lalu masuk ke animasi pohon Natal 3D berputar dengan salju jatuh, ornamen, bintang, spiral garland, dan kado-kado di bawahnya.
3. **Gulir ke Bawah → Halaman 3 (Catatan & 4 Bingkai Polaroid)**  
   Catatan Natal di tengah layar, diapit bingkai foto bergaya Polaroid di sisi kiri dan kanan.

## Cara Menjalankan

Cukup buka file [`index.html`](index.html) langsung di browser (Chrome, Edge, Firefox, Safari) — tidak perlu instalasi apa pun!

## Hosting di GitHub Pages

Setiap push ke branch `main` akan menjalankan workflow deploy GitHub Pages. Setelah deployment berhasil, situs tersedia di https://satrio-cvly.github.io/christmas-gift/.

## Cara Mengubah Catatan & Foto Polaroid

### 1. Lewat File `config.js` (disarankan sebelum dibagikan)
- Buka `config.js` dengan editor teks apa pun.
- Edit teks judul, petunjuk, dan isi surat di bagian `note`.
- Taruh file foto Anda di dalam folder `photos/` (misal: `photos/foto1.jpg`, `photos/foto2.jpg`, `photos/foto3.jpg`, `photos/foto4.jpg`), lalu isi `src` masing-masing polaroid di `config.js`.

### 2. Langsung di Browser
- Klik bingkai Polaroid mana pun (atau seret/drop file gambar ke atas bingkai) untuk memasang foto langsung dari perangkat Anda.
- Klik teks di bawah foto Polaroid untuk mengganti caption.
- Foto & caption otomatis tersimpan di browser (`localStorage`).

## Kontrol Keyboard (Halaman Pohon Natal)
- `SPACE`: Jeda / lanjutkan animasi
- `R`: Ulang animasi pembentukan pohon Natal
