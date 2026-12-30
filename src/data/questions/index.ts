import { DOMAIN_IDS, examModule, isExamId, isMultiQuestion, type Question } from "../types";
import { referencesForQuestion } from "../references";
import { computeQuestions } from "./compute";
import { billingSupportQuestions } from "./billing-support";
import { cloudConceptQuestions } from "./cloud-concepts";
import { costQuestions } from "./cost";
import { dataQuestions } from "./data";
import { foundationQuestions } from "./foundations";
import { networkQuestions } from "./network";
import { resilienceQuestions } from "./resilience";
import { securityQuestions } from "./security";
import { securityComplianceQuestions } from "./security-compliance";
import { technologyServiceQuestions } from "./technology-services";
import { scsDataQuestions } from "./scs-data";
import { scsGovernanceQuestions } from "./scs-governance";
import { scsIamQuestions } from "./scs-iam";
import { scsInfrastructureQuestions } from "./scs-infrastructure";
import { scsLoggingQuestions } from "./scs-logging";
import { scsThreatQuestions } from "./scs-threat";

const questionBank: Question[] = [
  ...foundationQuestions,
  ...cloudConceptQuestions,
  ...securityComplianceQuestions,
  ...technologyServiceQuestions,
  ...billingSupportQuestions,
  ...computeQuestions,
  ...networkQuestions,
  ...securityQuestions,
  ...dataQuestions,
  ...resilienceQuestions,
  ...costQuestions,
  ...scsThreatQuestions,
  ...scsLoggingQuestions,
  ...scsInfrastructureQuestions,
  ...scsIamQuestions,
  ...scsDataQuestions,
  ...scsGovernanceQuestions,
];

export const QUESTIONS: Question[] = questionBank.map((question) => ({
  ...question,
  references: referencesForQuestion(question),
}));

export function assertBank(questions: Question[]) {
  const ids = new Set<string>();
  const validDomains = new Set<string>(DOMAIN_IDS);
  const saaPillars = new Set(["secure", "resilient", "performant", "cost"]);
  for (const q of questions) {
    if (ids.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
    ids.add(q.id);
    if (!isExamId(q.examId)) throw new Error(`Question ${q.id} has an invalid exam module`);
    if (!validDomains.has(q.domain)) throw new Error(`Question ${q.id} has an invalid domain`);
    if (
      !examModule(q.examId).domainIds.includes(q.domain) ||
      (q.examId === "clf-c02" && (q.level !== "foundation" || q.pillar !== undefined)) ||
      (q.examId === "saa-c03" && (q.level === "foundation" || !saaPillars.has(q.pillar ?? ""))) ||
      (q.examId === "scs-c02" && (q.level !== "exam" || q.pillar !== undefined))
    ) {
      throw new Error(`Question ${q.id} does not match its exam module`);
    }
    if (!q.stem.trim() || !q.explain.trim()) throw new Error(`Question ${q.id} is missing text`);
    if (!q.references?.length) throw new Error(`Question ${q.id} is missing references`);
    if (
      q.references.some(
        (reference) =>
          !reference.title.trim() ||
          !/^https:\/\/(docs\.aws\.amazon\.com|aws\.amazon\.com)\//.test(reference.url),
      )
    ) {
      throw new Error(`Question ${q.id} has an invalid reference`);
    }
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
