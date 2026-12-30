/**
 * ============================================================
 *  KONFIGURASI KADO NATAL (Mudah diubah!)
 *  Edit file ini untuk mengganti teks catatan, judul,
 *  dan foto-foto polaroid Anda.
 * ============================================================
 */
window.CHRISTMAS_CONFIG = {
  // Judul tab browser
  pageTitle: "A Little Christmas Gift For You",

  // Petunjuk di bawah kotak kado merah (Halaman 1)
  giftHint: "Klik kotak kado untuk membuka ✦",
  giftOpeningLabel: "Membuka kado...",

  // Petunjuk di atas/bawah pohon natal (Halaman 2)
  treeCaption: "Merry Christmas ✦",
  scrollHint: "geser kebawah hannn",

  // Lagu latar pada halaman pohon natal
  music: {
    src: "christmas-song.mp3",
    volume: 0.55,
    loop: true
  },

  // Catatan di tengah (Halaman 3)
  note: {
    eyebrow: "catatan dikit",
    title: "Merry Christmas!",
    date: "Desember 2026",
    greeting: "Hai honeyy,",
    paragraphs: [
      "sebenernya aku mau buat yang tahun baru aja cmn kek kureng bgt klo new year tok,nah jadi bikin ini aja .",
      "intinya selamat natal n tahun baru my love,moga kedepannya hubungan kita makin baik dan seterusnya.",
      "oh iya ada sedikit foto yg bisa kumasukin inget ga kira kira ini pas kapan Merry Christmas & Happy New Year HONEYYYY!"
    ],
    closing: "Dengan hangat,",
    signature: "Dari aku untukmu (SHAFA AMELYA ROSANA)"
  },

  /**
   * 4 Bingkai Foto Polaroid (2 di kiri, 2 di kanan)
   * Cara pakai:
   *  1. Taruh file foto Anda di dalam folder "photos/"
   *     (misal: photos/foto1.jpg, photos/foto2.jpg, dst.)
   *  2. Isi nilai `src` di bawah ini, contoh: src: "photos/foto1.jpg"
   *  3. Atau biarkan `src: ""` lalu klik langsung bingkai polaroid di browser
   *     untuk memilih foto dari perangkat Anda!
   */
  polaroids: {
    left: [
      {
        id: "left-1",
        src: "photos/kenangan-1.jpeg",
        caption: " ",
        rotate: -4.5,
        tapeColor: "rgba(255, 224, 130, 0.55)"
      },
      {
        id: "left-2",
        src: "photos/kenangan-2.jpeg",
        caption: " ",
        rotate: 3.2,
        tapeColor: "rgba(235, 110, 110, 0.48)"
      }
    ],
    right: [
      {
        id: "right-1",
        src: "photos/kenangan-3.jpeg",
        caption: " ",
        rotate: 4.0,
        tapeColor: "rgba(235, 110, 110, 0.48)"
      },
      {
        id: "right-2",
        src: "photos/kenangan-4.jpeg",
        caption: " ♡",
        rotate: -3.5,
        tapeColor: "rgba(255, 224, 130, 0.55)"
      }
    ]
  }
};
