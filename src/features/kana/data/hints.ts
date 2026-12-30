import { KATAKANA_HINTS } from "./hints-katakana";

// Hint bentuk per hiragana. `phrase` memuat bunyi kana di bagian tengah
// ([sebelum, bunyi, sesudah]), `note` menjelaskan bagian goresan mana yang
// menjadi apa, dan `art` adalah gambar garis orisinal di kanvas 109 x 109 yang
// sama dengan goresan di strokes.ts, jadi keduanya pas saat ditumpuk.

export type KanaHint = {
  phrase: readonly [before: string, sound: string, after: string];
  note: string;
  art: readonly string[];
};

const HIRAGANA_HINTS: Readonly<Record<string, KanaHint>> = {
  あ: {
    phrase: ["", "A", "kar pohon"],
    note: "Garis tegaknya batang pohon, lingkaran di bawah jadi akar yang menyebar.",
    art: [
      "M6 30H40M64 30H103M10 30l-4 6M18 30l-4 6M26 30l-4 6M34 30l-4 6M72 30l-4 6M80 30l-4 6M88 30l-4 6M96 30l-4 6",
      "M43 30C45 22 45 14 44 5M61 30C59 22 59 14 60 5M44 9C38 7 34 5 31 2M60 9C66 7 70 5 74 2",
      "M43 30C40 44 26 50 16 66C12 74 14 84 20 94M47 32C46 52 40 70 36 98M53 32C54 56 53 80 55 104M57 32C60 52 68 72 74 98M61 30C66 44 82 50 92 64C97 74 96 84 90 94M30 52C24 54 18 54 11 54M78 50C86 50 92 50 99 48",
    ],
  },
  い: {
    phrase: ["", "I", "kan"],
    note: "Garis kiri jadi kepala ikan, garis kanan jadi pangkal ekornya.",
    art: [
      "M23 30C34 13 60 15 74 37M37 82C56 95 82 90 91 71",
      "M85 48C93 43 100 36 105 27C102 42 103 57 106 72C101 67 97 65 92 65",
      "M38 45a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M54 36C61 46 61 60 54 70",
      "M48 19C52 11 61 8 69 10C67 17 67 23 68 29M66 46c4 3 4 8 0 11M75 54c4 3 4 8 0 11M66 65c4 3 4 8 0 11",
    ],
  },
  う: {
    phrase: ["", "U", "dang"],
    note: "Garis besarnya punggung udang yang melengkung, garis atas jadi sungutnya.",
    art: [
      "M30 46C22 48 14 52 8 58C18 58 28 56 36 54C46 54 55 50 56 60C56 72 48 82 40 90",
      "M36 38C30 28 34 18 42 15M31 40C24 30 14 26 5 28M41 48h.1",
      "M54 51L60 38M57 58L72 54M56 66L71 68M52 75L66 81M46 83L58 91",
      "M47 55L40 64M51 60L42 70M52 67L41 76M48 75L37 80",
      "M40 90C32 90 26 94 24 101C32 103 38 101 44 97C44 102 47 106 52 107C55 102 54 97 49 93",
    ],
  },
  え: {
    phrase: ["", "E", "grang"],
    note: "Garis atas jadi ikat kepala, dua garis yang bercabang ke bawah jadi tongkat egrangnya.",
    art: [
      "M40 20a11.5 11.5 0 1 0 23 0a11.5 11.5 0 1 0 -23 0M46 24h.1M58 24h.1M49 27.5C51 29 54 29 56 27.5M63 15C67 11 70 9 74 9M63 17C67 17 71 18 74 20",
      "M45 33L44 37M59 32C60 34 61 36 61 38M61.6 51L61 55H58M45 34C37 35 33 41 38 46",
      "M77 19L83 25L19 100L13 94ZM44.3 57.4L39 39L47 37L50.7 49.8M47.1 67.1L58 105L66 103L53.5 59.6",
      "M42 52C31 53 23 59 22 67M32 74L16 69M32 73C29 67 21 65 17 69M61 55C72 57 80 67 78 80M57 61C65 63 70 71 69 80M66 86C66 80 74 79 78 80C83 81 86 83 86 86",
      "M4 104H11M24 104H50M74 104H104M86 104l-2 -5M89 104l1 -6M92 104l3 -4",
    ],
  },
  お: {
    phrase: ["Wajah ", "O", "rang"],
    note: "Garis tegaknya hidung, lingkarannya pipi, dan titik kanan jadi alis.",
    art: [
      "M14 58C10 28 36 10 60 11C86 12 102 34 100 60C98 88 78 104 56 104C32 104 16 84 14 58Z",
      "M100 52C108 48 109 68 99 70M14 52C5 48 4 68 15 70",
      "M46 11C44 5 48 1 54 2M58 11C60 4 67 2 72 5",
      "M26 48a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M69 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M54 72C60 81 72 80 78 70",
    ],
  },
  か: {
    phrase: ["", "Ka", "ki orang"],
    note: "Dua garis panjang jadi kaki yang melangkah, garis kanan jadi tangannya.",
    art: [
      "M43 10a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M44 7C48 2 56 2 59 8",
      "M44 19C40 26 38 32 34 42M58 19C64 24 67 32 68 40M58 20C66 20 73 25 77 31M43 21C33 24 27 30 24 38",
      "M34 44L12 84M46 48L30 86M68 42C70 60 64 76 58 88M52 50C52 62 48 72 43 80",
      "M12 84C7 88 5 92 6 96H28C29 92 29 89 30 86M43 82C40 88 41 94 43 98H66C66 92 62 90 58 88",
      "M90 58a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0",
    ],
  },
  き: {
    phrase: ["", "Ki", " (key, kunci)"],
    note: "Dua garis datar jadi gerigi kunci, lengkung bawah jadi lubang gantungannya.",
    art: [
      "M37 8L48 4L68 58M37 8L54 60",
      "M41 20L25 25L28 36L45 32M47 38L31 43L34 55L52 51M56 26L70 20M62 42L78 36",
      "M30 79a27 19 0 1 0 54 0a27 19 0 1 0 -54 0M42 78a15 9 0 1 0 30 0a15 9 0 1 0 -30 0",
    ],
  },
  く: {
    phrase: ["", "Ku", "rung sudut"],
    note: "Bentuknya persis tanda kurung sudut < yang membuka ke kanan.",
    art: ["M64 5L24 53L66 104L78 96L43 53L77 13Z", "M88 34L104 53L88 72"],
  },
  け: {
    phrase: ["Gentong sa", "ke", ""],
    note: "Garis kiri dan kanan jadi dinding gentong, garis datar jadi tali pengikat.",
    art: [
      "M19 20a29 9 0 1 0 58 0a29 9 0 1 0 -58 0",
      "M16 28C12 48 13 70 20 88C30 100 58 100 68 90C78 72 82 48 79 24",
      "M15 34C30 43 64 43 80 32M14 42C30 51 64 51 80 40",
      "M46 62L58 74L46 87L34 74ZM46 68L52 74L46 80L40 74Z",
    ],
  },
  こ: {
    phrase: ["Ular ", "Ko", "bra"],
    note: "Garis atas jadi kepala kobra, garis bawah jadi badannya yang melingkar.",
    art: [
      "M46 48C32 42 24 26 32 14C42 5 66 5 76 14C84 26 76 42 62 48",
      "M46 48C46 56 34 58 26 64C18 72 22 86 34 92C52 100 82 98 92 88C98 81 97 73 92 68",
      "M62 48C62 60 50 64 44 70C46 78 62 78 74 76C82 75 88 72 92 68",
      "M44 16h.1M62 16h.1M46 40C51 43 57 43 62 40M54 42V52M54 52L50 57M54 52L58 57",
    ],
  },
  さ: {
    phrase: ["", "Sa", "pu ijuk"],
    note: "Garis miring jadi gagang sapu, lengkung bawah jadi ijuknya.",
    art: [
      "M34 3L58 50M41 1L66 46",
      "M54 52C40 60 28 76 24 96C42 104 68 105 86 100C88 80 84 60 72 44Z",
      "M48 60C58 62 70 57 78 51M52 66L38 97M58 66L50 100M64 65L62 102M70 63L74 101",
    ],
  },
  し: {
    phrase: ["", "Shi", "sir (sisir)"],
    note: "Garis panjangnya punggung sisir, gigi sisirnya berjajar di kanan.",
    art: [
      "M34 9C26 34 25 66 29 82C36 102 62 106 92 90",
      "M44 14H84M44 20H84M44 26H84M44 32H84M43 38H84M43 44H84M43 50H84M43 56H84M43 62H84M43 68H84M44 74H84M47 80H78",
    ],
  },
  す: {
    phrase: ["Tu", "su", "k konde"],
    note: "Garis datar jadi tusuk konde yang menembus sanggul, ikalnya jadi rambut.",
    art: [
      "M39 28a20 19 0 1 0 40 0a20 19 0 1 0 -40 0M45 18C54 25 66 25 74 17M42 38C52 44 68 44 77 37",
      "M95 31a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M97 36L95 44M102 36L104 44",
      "M44 45C30 52 26 64 28 80C31 97 44 105 58 105C73 105 86 97 88 80C90 64 86 52 73 45",
      "M28 70C20 67 20 81 29 83M88 70C96 67 96 81 87 83M50 48C38 56 34 68 34 82M70 48C80 57 83 68 82 82",
    ],
  },
  せ: {
    phrase: ["", "Se", "hat"],
    note: "Garis datar jadi barbel, garis kiri yang menekuk jadi lengan kuat yang mengangkatnya.",
    art: [
      "M22 24h7v48h-7ZM11 32h7v33h-7ZM68 17h8v48h-8ZM80 25h7v33h-7Z",
      "M33 57C28 48 29 38 36 36H58C65 38 66 48 62 57M43 37V52M50 37V52M57 37V52",
      "M33 57C30 71 32 90 48 96C66 102 88 100 106 98M62 57C61 64 62 70 66 74C73 65 89 66 96 76C100 78 103 78 106 77",
      "M52 23C45 18 42 14 44 10C46 6 51 7 52 11C53 7 58 6 60 10C62 14 59 18 52 23Z",
    ],
  },
  そ: {
    phrase: ["", "So", "rban"],
    note: "Garis zig-zag di atas jadi lilitan sorban, lengkung bawah jadi wajahnya.",
    art: [
      "M22 50C12 28 32 6 58 6C84 6 100 26 94 48C74 38 44 40 22 50Z",
      "M20 38C40 22 70 14 88 20M28 20C48 14 78 24 95 40",
      "M27 48C26 78 40 100 60 101C80 100 92 78 90 46",
      "M94 46C102 54 106 68 101 82C95 76 91 70 90 62",
      "M44 62h.1M72 62h.1M46 80C54 87 66 87 74 79",
    ],
  },
  た: {
    phrase: ["Huruf ", "Ta", ""],
    note: "Sisi kiri terbaca sebagai huruf t, sisi kanan sebagai huruf a.",
    art: [
      "M39 8L34 25H20L16 38H30L15 82C12 97 25 104 39 95L42 85C35 90 28 88 30 81L44 38H63L67 25H48L53 8Z",
      "M92 50C74 38 50 48 48 72C46 94 66 102 82 86M94 46L85 84C84 94 92 97 101 89M83 60C72 54 60 62 59 73C59 86 71 88 80 76",
    ],
  },
  ち: {
    phrase: ["", "Chi", "cak"],
    note: "Garis datar jadi kaki depan cicak, lengkung besar jadi ekornya.",
    art: [
      "M37 20C32 8 40 1 47 1C56 1 61 10 55 22M43 9h.1M52 9h.1",
      "M37 20C34 34 28 46 27 60C26 70 32 76 40 72M55 22C54 34 50 44 47 55",
      "M47 55C64 44 93 48 93 70C93 88 74 98 50 98M40 72C54 62 77 58 78 71C77 82 66 90 50 98",
      "M25 32L16 27M25 32L14 34M25 32L18 41M66 25L74 18M66 25L77 26M66 25L73 33",
      "M27 60L15 57M15 57L7 52M15 57L6 60M15 57L10 65M36 74L27 84M27 84L18 84M27 84L22 92M27 84L31 93",
    ],
  },
  つ: {
    phrase: ["", "Tsu", "nami"],
    note: "Satu goresan besar jadi ombak yang menggulung.",
    art: [
      "M7 44C8 34 17 37 20 31C26 23 34 30 39 25C46 16 56 24 63 22C71 15 80 23 85 29C95 28 102 40 99 50",
      "M30 54C52 46 76 46 79 56C78 67 62 74 42 77M46 60C56 56 66 57 65 61C63 66 54 69 44 70",
      "M4 100c6 -6 12 -6 18 0s12 6 18 0s12 -6 18 0s12 6 18 0s12 -6 18 0s8 5 12 3",
      "M16 88V70M16 70C11 64 6 66 3 71M16 70C21 64 27 66 29 71M16 70C12 62 16 58 20 57M16 70C20 74 21 78 20 81",
    ],
  },
  て: {
    phrase: ["Gagang ", "Te", "ko"],
    note: "Lengkung di kiri jadi gagang tekonya.",
    art: [
      "M67 36C58 50 58 74 67 88C74 95 88 95 95 88C102 74 102 50 95 36Z",
      "M67 36C71 27 91 27 95 36M81 29V25M77 21a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
      "M99 56C103 53 103 46 106 41M100 70C106 66 107 56 108 50",
      "M52 12C48 8 56 5 52 1M64 12C60 8 68 5 64 1",
    ],
  },
  と: {
    phrase: ["", "To", "ge"],
    note: "Lengkung besar jadi batang toge, garis pendek jadi daun mudanya.",
    art: [
      "M70 26C64 12 76 2 89 5C100 8 102 21 94 28C87 34 77 33 70 26ZM73 26C80 16 88 11 97 11",
      "M71 30C52 44 21 56 21 77C23 98 56 98 84 94M86 33C66 48 39 59 39 74C41 82 60 81 84 79",
      "M84 94C92 94 98 98 103 105M84 79C95 81 103 92 103 105M92 85L99 80M97 91L104 87",
      "M33 10C18 24 26 46 45 56C58 40 54 20 33 10ZM36 18L44 48",
    ],
  },
  な: {
    phrase: ["", "Na", "khoda"],
    note: "Palang kiri jadi tiang layar, titik kanan jadi topi nakhoda, ikalnya simpul tali.",
    art: [
      "M38 5L11 96M47 5L22 97M20 34C13 48 9 58 6 72C22 79 40 76 53 67C54 52 56 40 58 28",
      "M62 27C56 14 68 4 82 5C96 6 106 17 100 31C88 24 74 23 62 27ZM80 11l3.5 4l-3.5 4l-3.5 -4z",
      "M65 28C63 44 71 55 82 54C93 53 99 43 98 32M77 41h.1M89 41h.1M78 47C82 50 87 50 91 46",
      "M4 97C30 105 80 105 106 97",
    ],
  },
  に: {
    phrase: ["", "Ni", "njin (wortel)"],
    note: "Garis kiri jadi pisau, dua garis kanan jadi lekuk wortelnya.",
    art: [
      "M50 26C58 16 86 16 94 26C100 52 88 86 72 106C56 86 44 52 50 26Z",
      "M72 19C70 10 62 4 54 5M72 19C71 11 72 5 74 1M72 19C76 10 84 4 92 6",
      "M50 44C55 47 60 47 64 45M94 48C89 51 84 51 80 49M57 58C62 61 67 61 71 59",
      "M14 6C26 8 34 20 33 36V58H14ZM15 58H31V98C31 104 15 104 15 98ZM23 70h.1M23 86h.1",
    ],
  },
  ぬ: {
    phrase: ["", "Nu", "nduk"],
    note: "Lengkung besar jadi punggung yang membungkuk, ikal kanan jadi kepala yang menunduk.",
    art: [
      "M53 81a16 14 0 1 0 32 0a16 14 0 1 0 -32 0M54 86C60 97 78 98 84 87M62 79c2 -2 4 -2 6 0M73 79c2 -2 4 -2 6 0",
      "M20 42C32 22 82 18 98 46C102 58 98 68 88 74",
      "M20 42C12 58 11 80 11 98M42 58C40 72 40 86 41 98M27 64C26 76 26 88 26 98",
      "M11 98C6 100 5 104 6 106H27M41 98C48 98 54 101 54 106H27",
      "M57 50C54 58 55 63 58 68",
    ],
  },
  ね: {
    phrase: ["Wajah ", "Ne", "nek"],
    note: "Garis tegak di kiri jadi tongkat nenek, lengkung atas jadi rambutnya.",
    art: [
      "M28 105V20C28 5 46 5 46 20M37 105V22C37 17 41 17 41 21",
      "M44 54C44 30 58 19 74 20C94 22 102 42 100 62C97 86 86 99 73 99C56 99 45 78 44 54Z",
      "M64 20C58 6 80 0 86 10C88 16 86 20 82 21M46 46C58 40 66 34 70 28C78 38 90 42 100 44",
      "M52 58a8 7 0 1 0 16 0a8 7 0 1 0 -16 0M77 58a8 7 0 1 0 16 0a8 7 0 1 0 -16 0M68 57H77M66 86C70 90 77 90 81 86",
    ],
  },
  の: {
    phrase: ["", "No", " smoking"],
    note: "Bentuknya seperti rambu dilarang merokok: lingkaran dengan garis di tengah.",
    art: [
      "M9 57a46 44 0 1 0 92 0a46 44 0 1 0 -92 0M20 57a35 33 0 1 0 70 0a35 33 0 1 0 -70 0",
      "M27 53H83V63H27ZM72 53V63M83 58h4",
      "M88 50C93 45 86 41 90 35M80 48C84 44 79 40 82 35",
    ],
  },
  は: {
    phrase: ["Huruf ", "Ha", ""],
    note: "Dua garis tegak jadi huruf H, ikal di bawah jadi huruf a.",
    art: ["M10 7H33V30H60V7H84V101H60V47H33V101H10Z"],
  },
  ひ: {
    phrase: ["", "Hi", "dung mancung"],
    note: "Lengkung besar di tengah jadi batang sampai ujung hidung.",
    art: [
      "M7 46C5 14 28 2 54 2C82 2 105 14 103 46C102 82 84 107 54 107C26 107 8 80 7 46Z",
      "M51 30C44 44 34 56 35 70C36 80 44 83 49 80M56 30C60 44 67 56 66 70C65 80 57 83 52 80",
      "M40 76c2 -3 5 -3 7 0M54 76c2 -3 5 -3 7 0",
      "M27 12C32 8 38 8 43 12M66 12C71 8 77 8 82 12M36 99C46 104 62 104 72 98",
    ],
  },
  ふ: {
    phrase: ["Gunung ", "Fu", "ji"],
    note: "Garis atas jadi puncaknya, dua garis samping jadi lereng gunung.",
    art: [
      "M3 98C24 84 32 54 40 28C48 33 62 33 70 28C78 54 88 84 107 98Z",
      "M35 44L43 54L50 45L57 55L64 45L70 53L75 44",
      "M6 40C6 33 15 32 17 37C23 34 28 41 23 45H8C3 45 3 40 6 40ZM84 30C84 23 93 22 95 27C101 24 106 31 101 35H86C81 35 81 30 84 30Z",
    ],
  },
  へ: {
    phrase: ["", "He", "lm kontraktor"],
    note: "Garis yang naik lalu turun jadi punggung helm proyek.",
    art: [
      "M11 60C12 40 26 27 42 27C66 28 90 54 99 82",
      "M6 60C28 74 66 84 102 82C106 88 101 95 92 94C60 93 24 84 7 72C2 68 2 62 6 60Z",
      "M34 29C31 42 31 58 34 71M47 29C52 44 58 62 61 79",
      "M27 81C32 104 62 109 70 93M52 100L56 106",
    ],
  },
  ほ: {
    phrase: ["", "Ho", "n (buku)"],
    note: "Garis kiri jadi punggung buku, sisi kanan jadi tulisan di sampulnya.",
    art: [
      "M12 14C12 8 15 5 20 5H95C99 5 101 7 101 11V90H20C15 90 12 93 12 97C12 102 15 104 20 104H101V90",
      "M34 5V90M12 14V97M20 97H101",
      "M42 12H94V83H42Z",
    ],
  },
  ま: {
    phrase: ["Orang ", "Ma", "rah"],
    note: "Dua garis datar jadi kerutan dahi, ikal di bawah jadi mulut yang mengomel.",
    art: [
      "M12 58C10 30 30 11 55 11C82 11 100 30 98 58C96 88 78 106 55 106C30 106 14 88 12 58Z",
      "M23 46L45 58M89 42L67 56M32 60a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M70 58a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
      "M88 9C89 14 88 17 84 19M96 9C96 14 98 17 103 18M84 25C89 25 91 28 91 33M103 24C98 25 96 28 97 33",
      "M7 50C2 48 5 42 1 38M8 62C3 62 4 56 0 55",
    ],
  },
  み: {
    phrase: ["", "Mi", "e bakso"],
    note: "Garis yang meliuk jadi mie, garis kanan jadi sumpitnya.",
    art: [
      "M5 56H104C104 84 84 103 54 103C25 103 5 84 5 56ZM38 103L36 108H72L70 103",
      "M96 2L75 56M105 5L84 56",
      "M20 56C18 42 38 42 37 56M38 54C38 40 58 41 56 56M57 53C59 42 74 44 72 56",
      "M14 68C24 76 34 66 44 74S66 82 76 72S92 72 96 68",
    ],
  },
  む: {
    phrase: ["", "Mu", "g"],
    note: "Ikal di kiri jadi gagang mug, garis bawah jadi dasarnya.",
    art: [
      "M31 23a30 8 0 1 0 60 0a30 8 0 1 0 -60 0M31 23V86C31 96 37 101 46 101H76C86 101 91 96 91 86V23",
      "M31 42C6 34 2 84 31 78M31 51C16 47 14 72 31 69",
      "M52 11C48 7 56 5 52 1M68 11C64 7 72 5 68 1",
    ],
  },
  め: {
    phrase: ["", "Me", " (mata)"],
    note: "Garis yang melingkar jadi bola mata. Dalam bahasa Jepang, me berarti mata.",
    art: [
      "M3 60C20 26 88 24 107 60C86 98 24 98 3 60Z",
      "M34 60a21 21 0 1 0 42 0a21 21 0 1 0 -42 0M46 60a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
      "M18 41L9 31M35 31L30 18M55 27V13M76 31L82 18M94 42L103 32",
    ],
  },
  も: {
    phrase: ["Puncak ", "Mo", "nas"],
    note: "Garis tegak jadi tugu Monas, dua garis datar jadi pelatarannya.",
    art: [
      "M50 1C40 9 42 17 47 19H54C60 16 59 9 50 1Z",
      "M39 27H63L58 19H43ZM44 27L38 82M57 27L64 82",
      "M12 70C16 82 22 86 30 86H74C82 86 88 82 92 70H66M37 70H12M34 86L38 98H66L70 86",
      "M8 105H98M24 98H82V105M24 98V105",
    ],
  },
  や: {
    phrase: ["Wajah ", "Ya", "kuza"],
    note: "Garis miring yang panjang jadi bekas luka di wajahnya.",
    art: [
      "M22 52C18 24 38 7 60 7C86 7 102 26 99 54C97 84 80 105 60 105C40 105 24 82 22 52Z",
      "M23 44C30 26 46 22 58 28C72 20 92 26 99 44M40 17C48 12 56 12 62 15M70 13C78 14 86 19 90 25",
      "M39 48H62C62 62 55 66 50 66C44 66 39 60 39 48ZM70 48H93C93 60 87 66 81 66C75 66 70 60 70 48ZM62 51H70",
      "M58 90C66 84 76 84 82 88M66 70C64 76 66 79 70 78",
    ],
  },
  ゆ: {
    phrase: ["Kepiting ", "Yu", "yu"],
    note: "Lengkung besar jadi badan kepiting, garis kiri jadi capitnya.",
    art: [
      "M17 60C18 40 36 33 56 33C78 33 94 41 95 60C94 79 77 87 56 87C36 87 18 79 17 60Z",
      "M44 34V24M70 34V24M39 19a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M65 19a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
      "M19 48C6 42 1 26 9 13C11 20 15 22 19 21C17 14 19 8 25 5C33 16 31 34 25 43M93 48C105 42 109 26 102 13C100 20 97 22 93 21C95 14 93 8 87 5C79 16 81 34 87 43",
      "M21 76L9 84L5 98M33 83L23 92L20 105M79 83L89 92L92 105M91 76L103 84L106 98M44 66C50 73 62 73 69 66",
    ],
  },
  よ: {
    phrase: ["Main ", "Yo", "yo"],
    note: "Garis tegak jadi talinya, ikal di bawah jadi yoyo.",
    art: [
      "M17 85a23 20 0 1 0 46 0a23 20 0 1 0 -46 0M31 85a9 8 0 1 0 18 0a9 8 0 1 0 -18 0",
      "M108 6C94 2 78 2 64 6C54 8 47 10 48 16C49 21 58 21 68 19C61 23 61 29 68 29C64 34 68 39 75 38C88 36 98 38 108 34",
      "M10 72C5 80 5 92 10 100M70 74C76 82 76 94 70 101",
    ],
  },
  ら: {
    phrase: ["", "Ra", "da mirip angka 5"],
    note: "Goresan atas dan lengkung bawahnya menyerupai angka 5.",
    art: ["M88 6H34L26 56L37 60C50 50 75 52 75 71C75 90 48 94 32 80L21 90C40 111 92 107 92 70C92 42 64 33 43 41L46 21H88Z"],
  },
  り: {
    phrase: ["Du", "ri", " kaktus"],
    note: "Dua garis tegak jadi dua kaktus, yang kanan lebih tinggi.",
    art: [
      "M59 101V22C59 4 87 4 87 22V101M87 66C101 68 107 58 105 44C104 37 96 37 96 44C96 51 94 55 87 55",
      "M26 101V32C26 17 49 17 49 32V101M26 70C12 72 6 62 8 48C9 41 17 41 17 48C17 55 19 59 26 59",
      "M31 36l-3 -3M44 44l4 -3M30 54l-4 -3M44 62l4 -3M31 84l-4 -3M44 90l4 -3M64 28l-4 -3M82 34l4 -3M64 46l-4 -3M82 82l4 -3M64 72l-4 -3M66 92l-4 -3",
      "M4 101H106",
    ],
  },
  る: {
    phrase: ["Jalan ke ", "Ru", "mah"],
    note: "Garisnya jadi jalan berkelok dari gunung, berakhir di rumah.",
    art: [
      "M4 34L28 5L42 20L62 2L98 34M21 13L28 17L34 12M53 10L61 15L70 9",
      "M32 85L49 69L68 85M37 82V103H63V82M46 103V90H54V103",
      "M74 18C68 32 56 42 48 49C76 38 97 54 95 76C93 90 84 98 72 102M52 27C44 38 30 52 18 64C24 70 30 70 38 66",
      "M12 104V90M12 90C2 90 1 78 7 76C6 68 18 68 18 76C25 78 23 90 12 90",
    ],
  },
  れ: {
    phrase: ["Cinde", "re", "la"],
    note: "Garis tegak jadi badan Cinderela, garis kanan jadi gaunnya yang mengembang.",
    art: [
      "M27 14a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M27 6L31 1L35.5 5L40 1L44 6M43 11C52 10 55 20 49 27",
      "M31 23C27 30 28 37 32 44M41 23C46 30 45 37 41 44M30 26C23 31 18 36 14 43M42 27C50 32 56 36 62 36",
      "M32 44C28 64 20 84 8 98C30 107 78 107 105 98C94 92 88 80 82 66C74 50 58 42 41 44Z",
      "M34 50C32 68 30 86 28 102M44 50C50 68 54 86 56 104M56 50C66 64 74 84 82 102",
    ],
  },
  ろ: {
    phrase: ["", "Ro", " mirip angka 3"],
    note: "Bentuknya seperti angka 3 yang bagian atasnya bersudut.",
    art: ["M27 6H87V19L63 43C82 43 95 56 95 73C95 95 74 107 52 107C36 107 25 100 18 91L29 80C35 88 43 93 53 93C68 93 80 86 80 73C80 61 69 55 54 55H45V44L66 20H27Z"],
  },
  わ: {
    phrase: ["", "Wa", "nita hamil"],
    note: "Lengkung besar di kanan jadi perut ibu yang sedang hamil.",
    art: [
      "M31 13a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M32 9C22 6 18 14 23 19C27 22 31 20 33 18M43 13h.1",
      "M34 23C26 36 23 66 25 99H62C64 97 64 95 65 94M47 23C50 31 53 36 59 40C78 36 101 44 101 64C100 80 84 90 65 94",
      "M40 34C42 52 56 62 78 61M34 99V107H44M50 99V107H60",
    ],
  },
  を: {
    phrase: ["", "Wo", "w! Naik sepeda roda satu"],
    note: "Garis datar jadi tangan yang terentang, lengkung bawah jadi rodanya.",
    art: [
      "M44 8a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0M49 11a2.5 2 0 1 0 5 0a2.5 2 0 1 0 -5 0",
      "M20 29a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M69 23a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M45 18C42 28 42 36 44 46M58 18C61 28 61 36 60 46",
      "M34 81a24 24 0 1 0 48 0a24 24 0 1 0 -48 0M54 81a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M58 77V52M46 50C52 54 64 54 70 49",
      "M58 85V105M54 81H34M62 81H82M55 84L42 98M61 84L74 98",
    ],
  },
  ん: {
    phrase: ["Huruf ", "N", ""],
    note: "Bentuknya mirip huruf n kecil yang ditulis miring.",
    art: ["M27 42L10 97H25L36 68C43 55 53 54 52 64C51 76 47 87 56 97C68 107 87 94 96 74L87 68C80 82 73 88 69 83C65 77 71 67 67 54C62 40 47 41 39 51L42 42Z"],
  },
};

export const KANA_HINTS: Readonly<Record<string, KanaHint>> = {
  ...HIRAGANA_HINTS,
  ...KATAKANA_HINTS,
  ヘ: HIRAGANA_HINTS.へ,
};
