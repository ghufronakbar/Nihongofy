import type { MeterQuestion } from "./define";
import { N1_QUESTIONS } from "./n1";
import { N2_QUESTIONS } from "./n2";
import { N3_QUESTIONS } from "./n3";
import { N4_QUESTIONS } from "./n4";
import { N5_QUESTIONS } from "./n5";

export { METER_KINDS, METER_LEVELS, type MeterKind, type MeterLevel, type MeterQuestion } from "./define";

export const METER_QUESTIONS: readonly MeterQuestion[] = [
  ...N5_QUESTIONS,
  ...N4_QUESTIONS,
  ...N3_QUESTIONS,
  ...N2_QUESTIONS,
  ...N1_QUESTIONS,
];
