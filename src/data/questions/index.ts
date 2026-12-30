import { isMultiQuestion, type Question } from "../types";
import { computeQuestions } from "./compute";
import { costQuestions } from "./cost";
import { dataQuestions } from "./data";
import { foundationQuestions } from "./foundations";
import { networkQuestions } from "./network";
import { resilienceQuestions } from "./resilience";
import { securityQuestions } from "./security";

export const QUESTIONS: Question[] = [
  ...foundationQuestions,
  ...computeQuestions,
  ...networkQuestions,
  ...securityQuestions,
  ...dataQuestions,
  ...resilienceQuestions,
  ...costQuestions,
];

export function assertBank(questions: Question[]) {
  const ids = new Set<string>();
  for (const q of questions) {
    if (ids.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
    ids.add(q.id);
    if (!q.stem.trim() || !q.explain.trim()) throw new Error(`Question ${q.id} is missing text`);
    if (q.choices.length !== q.why.length) {
      throw new Error(`Question ${q.id} choices and why lengths must match`);
    }
    if (q.choices.some((c) => !c.trim()) || q.why.some((w) => !w.trim())) {
      throw new Error(`Question ${q.id} has empty choice or reason text`);
    }
    if (isMultiQuestion(q)) {
      if (q.choices.length < 4 || q.choices.length > 6) {
        throw new Error(`Multi question ${q.id} must have 4 to 6 choices`);
      }
      if (q.answers.length < 2 || q.answers.length >= q.choices.length) {
        throw new Error(`Multi question ${q.id} must have 2..choices.length-1 answers`);
      }
      const unique = new Set(q.answers);
      if (unique.size !== q.answers.length) {
        throw new Error(`Multi question ${q.id} has duplicate answer indices`);
      }
      if (q.answers.some((a) => !Number.isInteger(a) || a < 0 || a >= q.choices.length)) {
        throw new Error(`Multi question ${q.id} has a bad answer index`);
      }
    } else {
      if (q.choices.length !== 4 || q.why.length !== 4) {
        throw new Error(`Question ${q.id} must have 4 choices and 4 reasons`);
      }
      if (q.answer < 0 || q.answer > 3) throw new Error(`Question ${q.id} has a bad answer index`);
    }
  }
}

assertBank(QUESTIONS);

export const QUESTION_MAP: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]));
