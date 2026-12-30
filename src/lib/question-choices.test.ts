import { describe, expect, it } from "vitest";
import { optionCount, withAvailableChoices } from "./question-choices";

const codes = (choices: { codeAnswer: number }[]) => choices.map((choice) => choice.codeAnswer);

const question = {
  id: 1,
  questionChoices: [1, 2, 3, 4].map((codeAnswer) => ({ codeAnswer, answerText: "" })),
  explanation: {
    summary: "Ringkasan",
    choices: [1, 2, 3, 4].map((codeAnswer) => ({ codeAnswer, reason: `alasan ${codeAnswer}` })),
  },
};

describe("withAvailableChoices", () => {
  it.each(["CHOUKAI_EXPRESSION", "CHOUKAI_QUICK_RESPONSE"] as const)(
    "%s hanya menyajikan tiga pilihan beserta alasannya",
    (mondaiType) => {
      const result = withAvailableChoices(question, mondaiType);

      expect(optionCount(mondaiType)).toBe(3);
      expect(codes(result.questionChoices)).toEqual([1, 2, 3]);
      expect(codes(result.explanation.choices)).toEqual([1, 2, 3]);
      expect(result.explanation.summary).toBe("Ringkasan");
    },
  );

  // Pilihan yang semuanya kosong di sini tetap empat: dibacakan di audio atau ada di gambar.
  it.each(["CHOUKAI_TASK_BASED", "CHOUKAI_OUTLINE", "CHOUKAI_INTEGRATED", "DOKKAI_SHORT_TEXT"] as const)(
    "%s tetap empat pilihan walau teksnya kosong",
    (mondaiType) => {
      const result = withAvailableChoices(question, mondaiType);

      expect(codes(result.questionChoices)).toEqual([1, 2, 3, 4]);
      expect(codes(result.explanation.choices)).toEqual([1, 2, 3, 4]);
    },
  );

  it("tidak menambahkan pembahasan pada soal yang belum boleh memuatnya", () => {
    const examQuestion = { id: question.id, questionChoices: question.questionChoices };

    expect(withAvailableChoices(examQuestion, "CHOUKAI_QUICK_RESPONSE")).not.toHaveProperty("explanation");
    expect(
      withAvailableChoices({ ...question, explanation: null }, "CHOUKAI_QUICK_RESPONSE").explanation,
    ).toBeNull();
  });
});
