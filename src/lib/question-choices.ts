import type { MondaiType } from "@prisma/client";

// 発話表現 dan 即時応答 di JLPT asli hanya punya tiga pilihan. Bank soal tetap
// menyimpan empat baris per soal (kontrak docs/seed.md), jadi slot ke-4 yang
// kosong dibuang saat soal disajikan ke peserta.
const THREE_OPTION_TYPES: readonly MondaiType[] = ["CHOUKAI_EXPRESSION", "CHOUKAI_QUICK_RESPONSE"];

type Coded = { codeAnswer: number };

export function optionCount(mondaiType: MondaiType): 3 | 4 {
  return THREE_OPTION_TYPES.includes(mondaiType) ? 3 : 4;
}

function availableOnly<C extends Coded>(choices: C[], mondaiType: MondaiType): C[] {
  const count = optionCount(mondaiType);
  return choices.filter((choice) => choice.codeAnswer <= count);
}

/** Pembahasan tanpa alasan untuk pilihan yang tidak ada di format soalnya. */
export function withAvailableReasons<E extends { choices: Coded[] }>(
  explanation: E,
  mondaiType: MondaiType,
): E {
  return { ...explanation, choices: availableOnly(explanation.choices, mondaiType) };
}

/** Soal (beserta pembahasannya bila ikut diambil) dengan pilihan sesuai format mondainya. */
export function withAvailableChoices<
  T extends { questionChoices: Coded[]; explanation?: { choices: Coded[] } | null },
>(question: T, mondaiType: MondaiType): T {
  return {
    ...question,
    questionChoices: availableOnly(question.questionChoices, mondaiType),
    ...(question.explanation && {
      explanation: withAvailableReasons(question.explanation, mondaiType),
    }),
  };
}
