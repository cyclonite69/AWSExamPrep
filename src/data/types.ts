export const DOMAIN_IDS = [
  "foundations",
  "compute",
  "network",
  "security",
  "data",
  "resilience",
  "cost",
] as const;

export type DomainId = (typeof DOMAIN_IDS)[number];

export type Level = "foundation" | "associate" | "exam";

/** Official SAA-C03 content domains, used to weight timed exams. */
export type Pillar = "secure" | "resilient" | "performant" | "cost";

type QuestionBase = {
  id: string;
  level: Level;
  domain: DomainId;
  pillar: Pillar;
  topic: string;
  stem: string;
  explain: string;
  references?: QuestionReference[];
};

export type QuestionReference = { title: string; url: string };

export type SingleQuestion = QuestionBase & {
  kind?: "single";
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  why: [string, string, string, string];
};

export type MultiQuestion = QuestionBase & {
  kind: "multi";
  choices: string[];
  answers: number[];
  why: string[];
};

export type Question = SingleQuestion | MultiQuestion;

export function isMultiQuestion(question: Question): question is MultiQuestion {
  return question.kind === "multi";
}

export function requiredSelections(question: Question): number {
  return isMultiQuestion(question) ? question.answers.length : 1;
}

export function answerIndices(question: Question): number[] {
  return isMultiQuestion(question) ? question.answers : [question.answer];
}

export type DomainMeta = {
  id: DomainId;
  name: string;
  short: string;
  exam: string;
  blurb: string;
  saa: boolean;
};

export const DOMAINS: DomainMeta[] = [
  {
    id: "foundations",
    name: "Cloud foundations",
    short: "Foundations",
    exam: "CLF-C02",
    blurb: "Shared responsibility, Regions, pricing, and the Well-Architected frame.",
    saa: false,
  },
  {
    id: "compute",
    name: "Compute & storage",
    short: "EC2, EBS, S3",
    exam: "SAA-C03",
    blurb: "EC2 placement and purchase options, EBS volume types, S3 classes and access.",
    saa: true,
  },
  {
    id: "network",
    name: "VPC & networking",
    short: "VPC & security groups",
    exam: "SAA-C03",
    blurb: "Subnets, route tables, security groups, NACLs, NAT, and private connectivity.",
    saa: true,
  },
  {
    id: "security",
    name: "Identity & security",
    short: "IAM & security",
    exam: "SAA-C03",
    blurb: "IAM roles, SCPs, KMS, encryption choices, and detective controls.",
    saa: true,
  },
  {
    id: "data",
    name: "Databases",
    short: "RDS & DynamoDB",
    exam: "SAA-C03",
    blurb: "RDS, Aurora, DynamoDB, caching, and when each one is the wrong tool.",
    saa: true,
  },
  {
    id: "resilience",
    name: "Resilience & fault tolerance",
    short: "HA & fault tolerance",
    exam: "SAA-C03",
    blurb: "Multi-AZ, load balancing, queues, failover DNS, and disaster recovery.",
    saa: true,
  },
  {
    id: "cost",
    name: "Cost & architecture",
    short: "Cost & architecture",
    exam: "SAA-C03",
    blurb: "Right-sizing, Savings Plans, endpoints, storage economics, and tradeoffs.",
    saa: true,
  },
];

export const PILLARS: { id: Pillar; name: string; weight: number }[] = [
  { id: "secure", name: "Secure architectures", weight: 0.3 },
  { id: "resilient", name: "Resilient architectures", weight: 0.26 },
  { id: "performant", name: "High-performing architectures", weight: 0.24 },
  { id: "cost", name: "Cost-optimized architectures", weight: 0.2 },
];

export const PASS_BENCHMARK = 0.72;

export function domainMeta(id: DomainId): DomainMeta {
  const found = DOMAINS.find((d) => d.id === id);
  if (!found) throw new Error(`Unknown domain ${id}`);
  return found;
}
