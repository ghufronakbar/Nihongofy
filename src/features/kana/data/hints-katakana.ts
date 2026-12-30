import type { KanaHint } from "./hints";

// Hint bentuk katakana. Aturan phrase, note, dan art sama dengan hints.ts.
// ヘ tidak ada di sini karena memakai hint へ yang bentuknya sama.

export const KATAKANA_HINTS: Readonly<Record<string, KanaHint>> = {
  ア: {
    phrase: ["", "A", "isu kurimu (es krim)"],
    note: "Garis atas jadi lapisan es krimnya, garis yang turun jadi contongnya.",
    art: [
      "M24 45H76L35 99ZM62 45L32 84.5M48 45L29 70M35 45L26.3 56.4M38 45L46 84.5M50 45L55.5 72M63 45L65.7 58.5",
      "M22 45C10 40 12 26 24 22C28 8 44 4 56 6C74 4 92 12 92 26C92 38 84 44 76 45",
      "M40 13l4 2M57 12l3 4M75 12l-3 4M34 37l4 -2M52 36l4 2M84 33l-1 4M22 31l3 3",
    ],
  },
  イ: {
    phrase: ["Helm tentara ", "I", "nggris"],
    note: "Garis miring jadi tepi helm bulunya yang tinggi, garis tegak jadi badannya.",
    art: [
      "M26 63C8 54 0 36 10 21C20 6 46 0 67 18M16 32l6 3M22 20l5 5M34 12l3 6M48 12l1 6M16 46l6 0M30 30l5 4M42 24l3 5M28 44l6 2",
      "M36 54C38 66 54 68 63 59C73 50 73 38 66 27M49 50l3 3M61 39l3 3M58 56C62 55 65 52 66 48",
      "M46 66C36 70 30 80 28 104M68 62C80 66 88 80 90 104M46 66C52 72 62 70 68 62M28 92H88M50 78h.1M50 86h.1M68 76h.1M68 84h.1",
    ],
  },
  ウ: {
    phrase: ["", "U", "FO"],
    note: "Goresan atas jadi antenanya, garis besarnya jadi kubah dan sorot cahayanya.",
    art: [
      "M49 8a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M53.5 12.5V19",
      "M24 38C26 14 82 12 86 38M24 38C8 42 2 50 8 56C20 68 90 68 102 56C108 50 100 42 86 38M24 38C40 45 70 45 86 38",
      "M22 54a4 3.5 0 1 0 8 0a4 3.5 0 1 0 -8 0M50 58a4 3.5 0 1 0 8 0a4 3.5 0 1 0 -8 0M80 54a4 3.5 0 1 0 8 0a4 3.5 0 1 0 -8 0",
      "M34 66L16 104M76 66L92 104M44 76l-3 8M66 76l3 8M54 80v10",
    ],
  },
  エ: {
    phrase: ["Pintu ", "E", "levator"],
    note: "Garis tegak jadi celah dua daun pintu, dua garis datar jadi rel atas dan bawahnya.",
    art: [
      "M20 80V26H88V80M27 80V33H81V80M54 33V80M4 80H105",
      "M41 8H67V19H41ZM49 16l5 -5l5 5",
      "M94 44h9v22h-9ZM96 53l2.5 -3l2.5 3M96 58l2.5 3l2.5 -3M36 44L46 38M36 52L42 48M66 44L74 39",
      "M20 80L8 104M88 80L100 104M54 80V104",
    ],
  },
  オ: {
    phrase: ["Orang bawa ", "O", "bor"],
    note: "Garis datar jadi kedua lengannya, garis tegak jadi badan, garis miring jadi kaki yang melangkah.",
    art: [
      "M50 13a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M50 10H70M58 14h.1M66 14h.1M59 18C61 20 64 20 66 18",
      "M51 28H70L88 30M88 41L70 42V62M51 28L20 32M50 44L21 45M50 28V46M20 32a6.5 6.5 0 0 0 1 13M88 30a5.5 5.5 0 0 1 0 11",
      "M50 46L18 70M57 58L27 82M18 70C11 73 11 82 17 87L27 82M56 60V92M70 62V92M56 92C48 90 45 98 48 101H70V92",
      "M88 30L86 19H100L96 34M91 41L92 54H96L95 40M86 19C82 11 91 10 92 2C102 7 106 13 100 19M91 19C90 14 94 13 94 9C98 13 98 16 96 19",
    ],
  },
  カ: {
    phrase: ["", "Ka", "ki pelari"],
    note: "Garis yang menekuk jadi kaki depan, garis miring jadi kaki belakang yang menjejak.",
    art: [
      "M46 6C45 14 45 20 46 26M66 6C67 14 67 20 66 26M44 26H68M44 26L42 50L58 56L62 47L76 48L78 29L68 26",
      "M78 29C92 30 96 38 91 50L82 80M76 48L68 78M68 78C62 80 61 88 62 93H90C92 86 87 82 82 80M62 89H90",
      "M42 50C38 62 30 72 19 80M55 55C50 68 42 78 32 89M19 80L12 90C15 98 26 99 32 89M14 87L30 93",
      "M4 34H20M2 42H24M6 50H18",
    ],
  },
  キ: {
    phrase: ["", "Ki", " (key, kunci)"],
    note: "Garis tegak jadi batang kunci, dua garis datar jadi geriginya.",
    art: [
      "M34 14a13 11 0 1 0 26 0a13 11 0 1 0 -26 0M41 14a6 5 0 1 0 12 0a6 5 0 1 0 -12 0",
      "M45 25L47 34L26 37V46L49 43L52 58L19 63V72L54 68L59 99H67L62 66L92 58V48L60 56L58 41L83 36V25L55 32L53 24",
      "M82 10l5 -5M88 15l7 -2M78 6l1 -5M60 80h3M61 86h3",
    ],
  },
  ク: {
    phrase: ["Pohon ", "Ku", "risumasu (Natal)"],
    note: "Garis kiri jadi lereng pohon Natal, garis panjang jadi untaian lampu yang melilitnya.",
    art: [
      "M52 14L30 42H40L20 66H32L10 92H94L72 66H84L64 42H74ZM45 92V104H59V92",
      "M52 1L54 6L59 6.5L55 10L56.5 15L52 12L47.5 15L49 10L45 6.5L50 6Z",
      "M40 34C52 40 62 38 70 36M28 60C46 66 64 62 78 58M20 84C44 90 68 86 86 82",
      "M50 42a3 3 0 1 0 6 0M60 68a3 3 0 1 0 6 0M34 67a3 3 0 1 0 6 0M28 91a3 3 0 1 0 6 0M72 90a3 3 0 1 0 6 0",
    ],
  },
  ケ: {
    phrase: ["", "Ke", "i (huruf K)"],
    note: "Miringkan huruf K: garis kiri jadi tiangnya, dua garis lain jadi kedua lengannya.",
    art: [
      "M43.7 1.3L8.7 69.3L19.3 74.7L35.3 43.6L57 41.5C56 58 48 74 33 87L42 96C60 80 69 62 71 40L96 37V24L42 31L54.3 6.7Z",
      "M80 74V100M96 74L81 88L97 100",
      "M74 66C78 56 90 54 98 62M98 62L97 55M98 62L91 62",
    ],
  },
  コ: {
    phrase: ["Kotak ", "Ko", "rek api"],
    note: "Garis yang menekuk jadi tutup kotaknya, sisi kiri yang terbuka jadi tempat koreknya keluar.",
    art: [
      "M32 27H88V84H32ZM32 34H88M32 77H88",
      "M32 32H6V79H32M12 40a3.5 3 0 1 0 7 0a3.5 3 0 1 0 -7 0M19 40H32M12 50a3.5 3 0 1 0 7 0a3.5 3 0 1 0 -7 0M19 50H32M12 60a3.5 3 0 1 0 7 0a3.5 3 0 1 0 -7 0M19 60H32M12 70a3.5 3 0 1 0 7 0a3.5 3 0 1 0 -7 0M19 70H32",
      "M59 40C50 50 47 57 50 64C54 72 66 72 69 63C71 56 67 52 66 47C64 50 63 51 62 51C62 47 61 43 59 40ZM60 57C56 62 57 67 60 67C63 67 64 62 60 57Z",
    ],
  },
  サ: {
    phrase: ["Dua orang ", "Sa", "laman"],
    note: "Dua garis tegak jadi dua orang, garis datar jadi tangan mereka yang bersalaman.",
    art: [
      "M25 13a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0M37 12h.1M36 17C38 18 40 18 41 16M27 8C31 11 38 9 41 6",
      "M65 11a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0M72 10h.1M68 15C69 16 71 17 73 16M66 7C72 9 80 8 84 12",
      "M28 24C22 34 21 56 22 72H45L43 50M41 24C45 28 46 32 47 38M22 72L20 102H30L33 80L36 102H46L45 72",
      "M81 22C87 32 89 54 87 70H64L66 50M68 22C64 26 63 30 62 37M87 70L89 100H79L76 78L73 100H63L64 70",
      "M47 38C51 37 53 38 55 40M43 50C47 51 50 51 53 50M62 37C57 37 50 39 50 45C50 50 58 52 66 50M55 43h5M55 47h5",
    ],
  },
  シ: {
    phrase: ["Sepatu ", "Shi", "nderella"],
    note: "Goresan panjang jadi lekuk sepatu hak tingginya, dua goresan pendek jadi kilaunya.",
    art: [
      "M12 90C16 79 34 76 45 67L80 27C92 31 98 42 95 54L93 100H88L86 62C76 64 68 84 54 94H18C12 95 10 93 12 90Z",
      "M45 67C50 74 58 72 63 64L80 27M22 82C28 80 32 84 38 82",
      "M60 8v10M55 13h10M18 20v10M13 25h10M14 56v8M10 60h8M36 60h.1M66 28h.1M28 10h.1",
    ],
  },
  ス: {
    phrase: ["Main ", "Su", "ki (ski)"],
    note: "Garis atas jadi lengan yang memegang tongkat, dua garis di bawah jadi kaki yang meluncur.",
    art: [
      "M70 12a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0M70 9H89M71 15H88M80 2V0M75 18C77 20 82 20 84 18",
      "M70 21L34 25M62 33L35 36M34 25a5.5 5.5 0 0 0 1 11M30 14L12 80M8 75h9",
      "M62 33C56 42 53 48 50 54C44 66 32 74 18 80M84 22C84 40 76 52 70 60L96 82M60 66C50 78 40 86 26 92M60 66L84 92",
      "M84 24L99 44M83 36L93 50M99 44a4.5 4.5 0 0 1 -6 6M98 42L104 80M100 77h7",
      "M4 100L34 88M4 100C1 101 1 105 5 104L38 92M78 92L102 99C106 101 105 105 101 104L74 96",
    ],
  },
  セ: {
    phrase: ["", "Se", "pak bola"],
    note: "Garis tegak jadi badannya, garis bawah jadi kaki yang menendang, garis datar jadi lengannya.",
    art: [
      "M33 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M45 11h.1M50 11h.1M44 16C46 18 49 18 51 16M34 8C40 8 48 6 50 4",
      "M36 25C32 38 33 50 34 64M52 24C54 32 55 44 53 60M36 25C30 36 22 40 13 43C9 46 11 54 17 54C24 54 30 50 34 46",
      "M53 28C62 32 72 30 82 31C93 33 93 42 87 50L78 62L69 57L75 46C68 46 60 46 54 45",
      "M53 60C54 72 60 76 84 76M42 72C46 90 60 93 84 91M84 74H89C92 80 92 88 89 93H84ZM34 64C32 78 28 88 23 97M42 72C41 84 38 92 34 99M23 97C16 97 13 101 14 104H33L34 99",
      "M92 68a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M97 66l3 -2.5l3 2.5l-1 3.5h-4ZM94 58l-2 -6M101 56v-6",
    ],
  },
  ソ: {
    phrase: ["Dua ", "So", "sis"],
    note: "Goresan pendek jadi sosis kecil, goresan panjang jadi sosis besar yang melengkung.",
    art: [
      "M16 29C12 18 26 12 31 21L42 40C47 50 33 58 27 48ZM22 16l-5 -6M22 16l2 -8M36 52l3 7M36 52l7 4M22 28l7 -4M27 37l7 -4M32 46l7 -4",
      "M94 22C95 48 75 82 45 99C34 104 26 92 34 84C58 70 72 46 74 22C74 9 93 9 94 22Z",
      "M84 12l-4 -8M84 12l6 -7M35 96l-8 0M35 96l-5 7M76 36l12 5M71 50l12 7M62 64l10 9M50 76l8 10",
    ],
  },
  タ: {
    phrase: ["", "Ta", "ngga"],
    note: "Dua garis miring jadi tiang tangganya, garis di antaranya jadi anak tangga.",
    art: [
      "M58.4 9.4L53.6 6.6L7.6 86.6L12.4 89.4ZM90.4 15.4L85.6 12.6L37.6 96.6L42.4 99.4Z",
      "M49.4 25L76.5 28.5M47 29L74.2 32.5M39 43L65 49M36.7 47L62.7 53M28.5 61.5L53.5 69M26 65.5L51.2 73M18 80L42 89M15.7 84L40 93",
      "M92 4V104M92 4H108M92 24H108M92 44H108M92 64H108M92 84H108M100 4V24M100 44V64M100 84V104M2 104H92",
    ],
  },
  チ: {
    phrase: ["", "Chi", "izu (keju)"],
    note: "Garis miring di atas jadi puncak potongan keju, garis datar jadi tepi depannya.",
    art: [
      "M10 54L70 13C86 18 96 32 99 49ZM10 54V66C18 66 18 78 10 78V97L99 91V49",
      "M24 66a7 6 0 1 0 14 0a7 6 0 1 0 -14 0M70 64a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M26 86a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M58 84a6 5 0 1 0 12 0a6 5 0 1 0 -12 0M86 80a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
      "M66 26a5 3 0 1 0 10 0a5 3 0 1 0 -10 0M74 40a6 3 0 1 0 12 0a6 3 0 1 0 -12 0M36 44a4 2.5 0 1 0 8 0a4 2.5 0 1 0 -8 0",
    ],
  },
  ツ: {
    phrase: ["", "Tsu", "nami"],
    note: "Goresan panjang jadi ombak yang melengkung, dua goresan pendek jadi cipratannya.",
    art: [
      "M106 98C108 60 104 20 82 12C70 8 61 14 62 25C67 20 74 22 76 30C82 52 58 84 4 96",
      "M96 92C98 66 97 42 88 28M84 96C89 82 90 66 87 52M70 98C78 90 82 80 84 72M4 104C20 99 28 106 42 102C58 98 68 106 82 103C92 100 98 104 106 102",
      "M19 24C12 36 14 49 25 51C35 49 33 34 19 24ZM43 16C36 28 38 43 51 45C62 42 59 26 43 16ZM32 12h.1M10 16h.1M38 56h.1M8 60h.1",
    ],
  },
  テ: {
    phrase: ["Tiang ", "Te", "lepon"],
    note: "Dua garis datar jadi palang tiangnya, garis yang turun jadi kabel yang menjuntai.",
    art: [
      "M54 6H62V104H54Z",
      "M33 18L81 14V22L33 26ZM15 41L97 35V43L15 49Z",
      "M38 17V10H43V17M70 14V8H75V14M22 40V33H27V40M42 38V31H47V38M70 36V29H75V36M86 35V28H91V35",
      "M40 10C28 14 14 12 2 4M24 33C16 34 10 32 2 28M73 8C84 11 96 8 107 2M88 28C96 28 102 26 107 22",
      "M26 88C28 82 40 82 44 88C46 94 42 96 39 93C36 90 33 90 31 93C28 97 23 94 26 88ZM44 104H72",
    ],
  },
  ト: {
    phrase: ["", "To", "ranpetto (terompet)"],
    note: "Garis tegak jadi badan terompet, garis pendek jadi jari yang menekan tombolnya.",
    art: [
      "M42 98V36C41 25 33 17 22 10H70C59 17 51 25 50 36V98ZM22 10C30 4 62 4 70 10M40 98H52V104H40Z",
      "M42 46H30C24 46 22 50 22 56V74C22 80 24 84 30 84H42M42 53H33C30 53 29 55 29 58V72C29 75 30 77 33 77H42",
      "M50 66H57M57 63V69M50 80H57M57 77V83",
      "M53 49C48 46 50 36 58 37C70 41 79 48 86 55L106 58M53 49C61 53 68 60 73 68C67 71 68 79 75 80C72 85 76 91 83 90C87 95 95 95 99 90L106 89M73 68C78 66 82 67 85 70M75 80C80 77 84 78 87 81",
      "M86 28V12L100 8V24M80 28a3 2.5 0 1 0 6 0a3 2.5 0 1 0 -6 0M94 24a3 2.5 0 1 0 6 0a3 2.5 0 1 0 -6 0",
    ],
  },
  ナ: {
    phrase: ["", "Na", "ifu (pisau)"],
    note: "Garis datar jadi pembatas gagangnya, garis yang turun jadi mata pisau.",
    art: [
      "M47 37V10C47 3 65 3 65 10V36M56 12h.1M56 20h.1M56 28h.1",
      "M22 39L88 34C94 34 94 43 88 43L22 49C15 49 15 40 22 39Z",
      "M46 47C48 66 44 86 32 103C54 96 66 74 66 45M58 48C58 66 53 82 45 93",
    ],
  },
  ニ: {
    phrase: ["", "Ni", " (angka 2)"],
    note: "Dua garis jadi dua batang pensil. Bentuknya sama dengan kanji 二 (dua), yang juga dibaca ni.",
    art: [
      "M28 30L68 28L82 32L68 38L28 40ZM68 28V38M35 29.7V39.7M77 30.5V33.5",
      "M14 70L84 68L101 73.5L84 80L14 81ZM84 68V80M23 69.7V80.8M95 71.5V75.5",
      "M88 12C88 3 103 3 103 12C103 18 93 20 88 26H104",
    ],
  },
  ヌ: {
    phrase: ["Naik ka", "nu", ""],
    note: "Garis panjang jadi badan kanunya, garis pendek yang menyilang jadi dayung.",
    art: [
      "M86 12C54 12 20 48 16 98C58 92 90 58 86 12ZM78 20C54 24 30 50 24 88",
      "M40 62C38 52 48 40 58 40C66 44 60 60 48 68C44 69 41 66 40 62Z",
      "M42 42L74 72M39 45L71 75M42 42C44 34 36 24 28 26C20 28 24 40 39 45M74 72C84 72 94 82 92 90C88 96 74 92 71 75",
      "M2 14C6 10 10 18 14 14S22 10 26 14M90 66C94 62 98 70 102 66M4 60C7 57 10 63 13 60",
    ],
  },
  ネ: {
    phrase: ["", "Ne", "kutai (dasi)"],
    note: "Garis tegak jadi dasinya, dua garis miring jadi kerah jas di kiri dan kanan.",
    art: [
      "M43 2V22M69 2V22M43 16L29 28L44 54L56 40L69 54L84 28L69 16M43 22C48 34 52 38 56 40C61 38 65 34 69 22",
      "M50 45L56 40L63 45L60 55H52ZM52 55L45 90L56 104L67 90L60 55M49 70L62 62M47 82L65 72",
      "M29 28L18 58L30 64L24 72L46 100M84 28L94 58L82 64L88 72L66 100M29 28C16 32 6 40 2 54M84 28C96 32 104 40 107 54",
    ],
  },
  ノ: {
    phrase: ["Rambu ", "No", " way"],
    note: "Goresannya jadi coretan di rambu, tandanya jalan ini tidak boleh dilewati.",
    art: [
      "M35 5H73L101 33V71L73 99H35L7 71V33ZM37 12H71L94 35V69L71 92H37L14 69V35Z",
      "M50 86V42H40L54 22L68 42H58V86Z",
      "M66 20C67 44 48 68 22 80M79 20C80 50 60 78 34 92",
    ],
  },
  ハ: {
    phrase: ["Atap ", "Ha", "usu (rumah)"],
    note: "Dua garisnya jadi sisi kiri dan kanan atap rumah.",
    art: [
      "M40 28H66L104 74H4ZM16 74V104H92V74",
      "M76 40V18H87V53M74 18H89M80 12C76 8 84 6 80 1",
      "M46 104V82H62V104M58 94h.1M24 81H38V94H24ZM31 81V94M70 81H84V94H70ZM77 81V94",
      "M36 40C42 43 47 37 53 40S64 37 71 40M27 52C35 56 42 49 50 52S66 49 80 52M18 64C28 68 38 61 48 64S70 61 92 64",
    ],
  },
  ヒ: {
    phrase: ["", "Hi", "u"],
    note: "Garis tegak naik jadi sirip punggung, dua garis datar jadi rahang hiu yang menganga.",
    art: [
      "M106 40C98 24 76 19 50 21C47 9 38 3 24 2C29 12 27 20 20 28C11 34 5 44 2 58",
      "M106 40C102 49 94 48 86 48C64 49 44 52 39 63C44 76 64 78 90 77C95 82 92 91 85 93C60 99 32 98 8 90",
      "M50 53l4 9l5 -11l5 10l5 -11l5 10l5 -11l5 9l4 -8M54 75l4 -8l5 10l5 -9l5 9l5 -9l5 9",
      "M76 33a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M73 28L83 27M20 44C15 54 15 66 20 76M12 46C8 56 8 66 12 74M98 36h.1",
    ],
  },
  フ: {
    phrase: ["Gar", "fu", ""],
    note: "Garis atas dan garis lengkung jadi gigi garfu yang paling luar.",
    art: [
      "M86 40C86 28 78 21 64 22L24 25C16 26 17 36 24 36L54 35C60 35 61 41 55 44L22 58C15 62 20 71 27 68L58 53C64 51 67 56 62 61C54 69 42 77 30 84C25 88 30 96 37 93C62 82 82 62 86 40Z",
      "M80 27L93 10C99 3 111 12 105 20L86 40M94 16L88 24M78 36C78 42 75 48 71 53",
    ],
  },
  ホ: {
    phrase: ["", "Ho", "bi belanja"],
    note: "Garis datar jadi lengan yang terentang, dua goresan pendek jadi tas belanjanya.",
    art: [
      "M45 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M51 13h.1M59 13h.1M52 17C54 19 57 19 59 17M45 14C42 20 41 24 42 28M65 14C68 20 69 24 68 27M46 9C52 9 58 6 60 3",
      "M47 24C46 46 43 62 40 80H72C69 62 66 46 64 24M47 24C50 27 60 27 64 24M46 52H66",
      "M46 27L22 37M45 40L26 46M22 37a4.5 4.5 0 0 0 4 9M65 27L86 35M65 40L83 45M86 35a5 5 0 0 1 -3 10",
      "M9 58H35L37 88H7ZM16 58C16 42 29 42 29 58M75 56H101L103 86H73ZM81 56C81 41 94 41 94 56M16 72h12M82 70h12",
      "M48 80V97M53 80V97M59 80V97M64 80V97M53 97H48C43 97 41 101 42 104H53ZM59 97H64C69 97 71 101 70 104H59Z",
    ],
  },
  マ: {
    phrase: ["Toga ", "Ma", "hasiswa"],
    note: "Garis yang menekuk jadi papan topinya, goresan pendek jadi tali rumbainya.",
    art: [
      "M26 30L92 24L57 69L2 62ZM2 62V66L57 73L92 28V24",
      "M18 68V86C30 98 58 98 72 86V54",
      "M46 46C52 50 54 60 58 74M44 46a3 2 0 1 0 6 0a3 2 0 1 0 -6 0M55 74H63L70 94L58 97ZM60 80L63 94M56 78H64",
      "M80 70L104 78M78 78L102 86M80 70C76 71 75 76 78 78M104 78C100 79 99 84 102 86C106 85 107 80 104 78M90 73L88 82",
    ],
  },
  ミ: {
    phrase: ["", "Mi", "ttsu (tiga buah)"],
    note: "Tiga goresan jadi tiga ekor ikan. Mittsu artinya tiga buah.",
    art: [
      "M34 13C48 8 67 16 76 32C60 37 42 31 34 13ZM34 13L22 6L24 20ZM66 25h.1M58 18C56 22 56 28 58 33",
      "M34 40C48 35 67 43 76 60C60 65 42 58 34 40ZM34 40L22 33L24 47ZM66 53h.1M58 46C56 50 56 56 58 61",
      "M30 67C46 62 73 72 83 96C64 102 40 92 30 67ZM30 67L16 59L19 75ZM72 87h.1M62 76C59 82 59 90 62 97",
      "M92 18L97 14V32M90 44C91 38 101 39 100 46C99 50 94 53 90 59H102M93 74C96 70 104 72 102 78C101 81 97 82 96 82C101 82 105 86 102 91C99 95 93 94 92 90",
    ],
  },
  ム: {
    phrase: ["", "Mu", "un (moon, bulan)"],
    note: "Garis yang menekuk jadi bulan sabit, goresan pendek jadi ujung bawahnya.",
    art: [
      "M58 8C18 16 0 56 18 84C36 108 80 108 100 82C78 86 58 74 50 56C44 40 47 22 58 8Z",
      "M24 58C27 61 31 61 34 58M38 78C43 82 50 81 53 76M26 72h4",
      "M78 18L81 27L90 30L81 33L78 42L75 33L66 30L75 27ZM98 12v6M95 15h6M98 48v6M95 51h6M64 52h.1M90 64h.1",
    ],
  },
  メ: {
    phrase: ["Potongan ", "Me", "lon"],
    note: "Goresan panjang jadi irisan melonnya, goresan yang menyilang jadi bekas potongan pisau.",
    art: [
      "M88 10C104 48 74 100 22 102L14 74C44 66 62 44 62 20ZM81 13C93 48 68 90 20 95",
      "M56 44L78 78M67 32L91 44M38 62L50 96",
      "M52 56C54 54 58 55 57 59C54 60 51 59 52 56ZM60 40C62 38 66 40 65 43C62 44 59 43 60 40ZM40 68C42 66 46 68 44 71C41 72 39 70 40 68ZM26 77C28 75 32 77 30 80C27 81 25 79 26 77Z",
    ],
  },
  モ: {
    phrase: ["Kereta ", "Mo", "norel"],
    note: "Garis atas jadi rel gantungnya, garis tegak jadi pintu, garis bawah jadi lantai gerbongnya.",
    art: [
      "M2 17H107V28H2ZM18 17V28M50 17V28M86 17V28M24 28V37M32 28V37M72 28V37M80 28V37",
      "M4 37H82C97 40 106 56 106 72C106 82 100 88 92 88H4M4 80H104",
      "M4 45H36V62H4M20 45V62M62 45H80C88 47 93 54 96 62H62ZM42 43H57V80H42ZM53 60V66",
      "M4 70H42M57 70H105M97 75h.1",
    ],
  },
  ヤ: {
    phrase: ["", "Ya", "k (lembu berbulu)"],
    note: "Garis datar jadi punggung yak, ujung atasnya jadi tanduk, lekuk di kanan jadi ekornya.",
    art: [
      "M35 38C25 36 13 44 9 55C7 64 14 68 23 65C30 63 35 60 38 56M23 49h.1M12 58h.1M14 63C17 62 19 62 21 60",
      "M36 37C28 30 29 17 40 11C38 21 41 28 46 34M29 38C20 35 15 26 19 17C22 25 27 29 35 32M40 42C44 46 45 50 43 54",
      "M46 34C54 22 66 27 74 31C86 31 95 37 96 47M95 42C104 42 107 56 100 72C93 66 91 58 93 50",
      "M36 58L35 76L42 70L46 84L52 73L58 87L64 74L70 87L76 73L82 84L86 71L93 76L94 52M50 44l2 8M62 40l2 9M74 42l2 9M84 46l1 8",
      "M44 80V101H53V78M76 78V101H85V76",
    ],
  },
  ユ: {
    phrase: ["Tanda ", "Yu", "-turn (putar balik)"],
    note: "Garis yang menekuk jadi belokannya, garis bawah jadi arah baliknya.",
    art: [
      "M2.5 54.5a52 52 0 1 0 104 0a52 52 0 1 0 -104 0M8.5 54.5a46 46 0 1 0 92 0a46 46 0 1 0 -92 0",
      "M26 28H64C92 28 92 84 64 84H38V95L15 77L38 59V70H62C76 70 76 42 62 42H26Z",
    ],
  },
  ヨ: {
    phrase: ["", "Yo", "! Tiga jari"],
    note: "Mirip huruf E terbalik: tiga garis datar jadi tiga jari, garis tegak jadi telapaknya.",
    art: [
      "M70 38H26C16 38 16 22 26 22H78C92 22 99 32 100 42H108M70 38C75 39 75 44 70 45M70 45H26C16 45 16 61 26 61H70C75 62 75 68 70 69",
      "M70 69H22C12 69 12 86 22 86H78C92 86 99 78 100 68H108",
      "M20 27C24 27 24 33 20 33M20 50C24 50 24 56 20 56M16 74C20 74 20 81 16 81M46 24v4M46 47v4M46 71v4",
      "M88 34C82 42 82 62 88 72M4 20l6 4M2 40h8M4 62l6 -4",
    ],
  },
  ラ: {
    phrase: ["", "Ra", "mpion (lampion)"],
    note: "Garis pendek jadi tutup lampion, garis yang menekuk jadi badannya yang bulat.",
    art: [
      "M37 16H77V25H37ZM49 16C49 5 65 5 65 16M57 7V1",
      "M39 25C3 34 3 77 39 87M75 25C111 34 111 77 75 87M48 25C31 40 31 72 48 87M66 25C83 40 83 72 66 87",
      "M39 87H75V94H39ZM57 94V99M53 99H61M53 99V106M57 99V107M61 99V106",
    ],
  },
  リ: {
    phrase: ["Du", "ri", " kaktus"],
    note: "Dua garisnya jadi dua batang kaktus, satu pendek dan satu tinggi.",
    art: [
      "M27 64V20C27 7 47 7 47 20V64M22 64H52L48 82H26ZM33 18V58M41 18V58",
      "M62 58V18C62 4 82 4 82 18V58C81 70 77 80 70 88M62 58C61 70 57 80 50 88M42 88H78L73 106H47ZM68 16V56C67 68 63 78 58 86M76 16V56",
      "M27 24l-6 -2M27 36l-6 0M27 48l-6 2M47 24l5 -2M47 36l5 0M47 48l5 2M62 24l-6 -2M62 38l-6 0M62 52l-6 2M82 22l6 -2M82 36l6 0M82 50l6 2M79 70l6 3M57 74l-6 -2",
      "M72 7C68 4 69 1 72 3C75 1 76 4 72 7M37 10C33 7 34 4 37 6C40 4 41 7 37 10",
    ],
  },
  ル: {
    phrase: ["Kaki penari ", "Ru", "mba"],
    note: "Garis kiri jadi kaki yang berpijak, garis kanan jadi kaki yang ditekuk ke belakang.",
    art: [
      "M34 4C30 18 20 26 8 34C16 44 28 38 36 42C46 47 54 38 64 42C74 45 82 40 88 32C76 26 68 18 64 4M34 4H64M44 10L36 36M50 10V38M57 10L70 36",
      "M28 41C29 58 24 72 12 84M43 43C42 62 36 78 25 90M12 84C7 91 5 98 7 102H18L24 97V102H28L25 90",
      "M50 42C50 58 49 72 53 84C57 94 67 92 74 85L96 64M68 42V66L88 47M88 47L94 38C100 42 107 52 107 58L96 64M94 38L90 34",
    ],
  },
  レ: {
    phrase: ["Atlet ", "Re", "mpar (lempar) martil"],
    note: "Garis tegak jadi atletnya, garis yang naik jadi ayunan martilnya.",
    art: [
      "M27 12a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0M38 12h.1M44 12h.1M38 16h5M27 9H46",
      "M31 23C27 36 27 48 28 60H48C48 50 48 46 47 42M43 22C46 25 48 27 50 29M50 29L66 34M47 42L64 42M66 34a4 4 0 0 1 -2 8",
      "M28 60L22 98H32L38 72L44 98H54L48 60M22 98C17 98 15 102 16 105H32V98M44 98V105H60C60 100 58 98 54 98",
      "M68 37L85 41M85 43a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M90 38C92 36 94 36 96 36",
      "M62 98C66 97 70 95 74 92M80 88C84 85 87 81 90 77M94 71C96 68 97 65 98 61",
    ],
  },
  ロ: {
    phrase: ["Te", "ro", "wongan"],
    note: "Kotaknya jadi mulut terowongan tempat kereta lewat.",
    art: [
      "M16 100V46C16 -4 94 -4 94 46V100M28 92V48C28 14 82 14 82 48V92",
      "M16 60H28M16 78H28M82 60H94M82 78H94M20 28L32 35M36 12L43 22M55 8V21M74 12L67 22M90 28L78 35",
      "M45 56C45 42 65 42 65 56M51 56L26 106M59 56L84 106M45 56H65M46 66H64M41 75H69M36 85H74M30 97H80",
      "M2 100H28M82 100H107",
    ],
  },
  ワ: {
    phrase: ["", "Wa", "dah makanan"],
    note: "Garis atas dan sisinya jadi gagang rantang, wadah makanan yang bersusun.",
    art: [
      "M30 98H22V26C22 19 26 15 33 15H78C85 15 89 19 89 26V98H81V32C81 27 78 24 73 24H38C33 24 30 27 30 32Z",
      "M30 46H81M30 62H81M30 63.5H81M30 79H81M30 80.5H81M30 98H81M34 46C38 34 73 34 77 46M51 37V32H60V37",
      "M42 54H50M42 71H50M42 89H50M22 98V103H89V98",
    ],
  },
  ヲ: {
    phrase: ["", "Wo", "w! Terjun payung"],
    note: "Dua garis datar jadi lengan yang terentang, garis lengkung jadi badan yang melayang.",
    art: [
      "M77 17a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M85 14h12v6h-12ZM85 17H78M88 23C90 25 93 25 95 23",
      "M78 21L34 19M73 31L34 31M34 19a6 6 0 0 0 0 12M69 41L33 42M64 53L33 54M33 42a6 6 0 0 0 0 12",
      "M91 27C92 52 72 82 44 102M73 31L69 41M64 53C54 68 42 78 28 88M28 88C19 88 16 97 23 103C30 107 39 107 44 102M46 74L60 88M38 80L50 96",
      "M82 48C92 46 98 54 94 62C90 70 80 72 74 68M4 24H18M8 36H20M2 48H18M10 66H22M6 78H16",
    ],
  },
  ン: {
    phrase: ["Bula", "n", " bintang"],
    note: "Goresan pendek jadi bintangnya, goresan panjang jadi bulan sabit.",
    art: [
      "M90 10C112 62 62 114 6 86C48 80 78 52 90 10Z",
      "M35 15L39.5 26.5L52 27.5L42.5 35.5L45.5 47.5L35 41L24.5 47.5L27.5 35.5L18 27.5L30.5 26.5Z",
      "M64 14v7M60.5 17.5h7M12 58v6M9 61h6M62 40h.1M50 60h.1M10 12h.1",
    ],
  },
};
