import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { GENTSUKI_PATH } from "../metadata";
import { groupMockQuestions, MOCK_TEST_DURATION_SECONDS } from "../mock-test";
import type { GentsukiSimulationTest } from "../schemas";
import { GentsukiMockSummaryLine } from "./gentsuki-progress-overview";

export function GentsukiMockTestCards({
  tests,
  heading: Heading,
}: {
  tests: GentsukiSimulationTest[];
  heading: "h2" | "h3";
}) {
  return (
    <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {tests.map((test) => {
        const questions = groupMockQuestions(test.items);
        const withScenarios = questions.some((question) => question.kind === "illustration");
        return (
          <li key={test.number} className="neo-surface flex flex-col gap-4 p-6">
            <p className="font-mono text-xs font-bold tracking-[0.1em] text-foreground/55">
              TES {test.number} · {withScenarios ? "SIMULASI UJIAN" : "LATIHAN 〇×"}
            </p>
            <Heading lang="ja" className="font-japanese text-2xl font-black">
              {test.titleJa}
            </Heading>
            <p className="flex items-center gap-2 text-sm font-bold text-foreground/70">
              <Clock className="size-4" aria-hidden="true" />
              {questions.length} soal · {MOCK_TEST_DURATION_SECONDS / 60} menit
            </p>
            <GentsukiMockSummaryLine test={test.number} />
            <Link href={`${GENTSUKI_PATH}/mock-test/${test.number}`} className="neo-button mt-auto bg-neo-blue text-black">
              Mulai Tes {test.number}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
