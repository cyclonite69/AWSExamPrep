export const DOMAIN_IDS = [
  "foundations",
  "clf-concepts",
  "clf-security",
  "clf-services",
  "clf-billing",
  "compute",
  "network",
  "security",
  "data",
  "resilience",
  "cost",
  "scs-threat",
  "scs-logging",
  "scs-infrastructure",
  "scs-iam",
  "scs-data",
  "scs-governance",
] as const;

export type DomainId = (typeof DOMAIN_IDS)[number];

export const EXAM_IDS = ["clf-c02", "saa-c03", "scs-c02"] as const;

export type ExamId = (typeof EXAM_IDS)[number];

export const MODES = [
  "climb",
  "foundation",
  "practice",
  "domain",
  "topic",
  "mini",
  "full",
  "timed",
  "all-saa",
  "review",
  "missed",
  "due",
] as const;

export type Mode = (typeof MODES)[number];

export type Level = "foundation" | "associate" | "exam";

/** Official SAA-C03 content domains, used to weight timed exams. */
export type Pillar = "secure" | "resilient" | "performant" | "cost";

type QuestionBase = {
  id: string;
  examId: ExamId;
  level: Level;
  domain: DomainId;
  /** SAA-C03 pillar; CLF-C02 questions are tracked by their official content domain. */
  pillar?: Pillar;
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
  weight?: number;
};

export const DOMAINS: DomainMeta[] = [
  {
    id: "foundations",
    name: "Cloud foundations (Climb)",
    short: "Foundations",
    exam: "CLF-C02",
    blurb: "The Cloud Practitioner question pool used to open the SAA Climb path.",
    saa: false,
  },
  {
    id: "clf-concepts",
    name: "Cloud Concepts",
    short: "Cloud concepts",
    exam: "CLF-C02",
    blurb: "Cloud value, Well-Architected principles, migration, and cloud economics.",
    saa: false,
    weight: 0.24,
  },
  {
    id: "clf-security",
    name: "Security and Compliance",
    short: "Security & compliance",
    exam: "CLF-C02",
    blurb: "Shared responsibility, identity, data protection, governance, and threat detection.",
    saa: false,
    weight: 0.3,
  },
  {
    id: "clf-services",
    name: "Cloud Technology and Services",
    short: "Cloud services",
    exam: "CLF-C02",
    blurb: "Recognize core AWS compute, storage, networking, database, and management services.",
    saa: false,
    weight: 0.34,
  },
  {
    id: "clf-billing",
    name: "Billing, Pricing, and Support",
    short: "Billing & support",
    exam: "CLF-C02",
    blurb: "Understand AWS pricing tools, cost management, support plans, and billing choices.",
    saa: false,
    weight: 0.12,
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
  {
    id: "scs-threat",
    name: "Threat Detection and Incident Response",
    short: "Threat & incident",
    exam: "SCS-C02",
    blurb: "GuardDuty, Detective, Security Hub, forensics, containment, and automated response.",
    saa: false,
    weight: 0.14,
  },
  {
    id: "scs-logging",
    name: "Security Logging and Monitoring",
    short: "Logging & monitoring",
    exam: "SCS-C02",
    blurb:
      "CloudTrail, CloudWatch Logs, VPC Flow Logs, EventBridge, Athena, and alerting pipelines.",
    saa: false,
    weight: 0.18,
  },
  {
    id: "scs-infrastructure",
    name: "Infrastructure Security",
    short: "Infrastructure security",
    exam: "SCS-C02",
    blurb:
      "VPC boundaries, Network Firewall, WAF, Shield, endpoint security, and compute hardening.",
    saa: false,
    weight: 0.2,
  },
  {
    id: "scs-iam",
    name: "Identity and Access Management",
    short: "IAM & federation",
    exam: "SCS-C02",
    blurb:
      "Policy evaluation, boundaries, cross-account access, federation, and credential hygiene.",
    saa: false,
    weight: 0.16,
  },
  {
    id: "scs-data",
    name: "Data Protection",
    short: "Data protection",
    exam: "SCS-C02",
    blurb: "KMS, CloudHSM, ACM, Secrets Manager, Macie, encryption at rest and in transit.",
    saa: false,
    weight: 0.18,
  },
  {
    id: "scs-governance",
    name: "Management and Security Governance",
    short: "Security governance",
    exam: "SCS-C02",
    blurb: "Organizations, SCPs, Control Tower, Config, Audit Manager, and compliance automation.",
    saa: false,
    weight: 0.14,
  },
];

export type ExamModuleMeta = {
  id: ExamId;
  code: string;
  name: string;
  description: string;
  domainIds: DomainId[];
  timedExams: boolean;
  modes: Mode[];
};

export const EXAM_MODULES: ExamModuleMeta[] = [
  {
    id: "clf-c02",
    code: "CLF-C02",
    name: "Cloud Practitioner",
    description:
      "Start with cloud concepts, AWS services, security, pricing, and support fundamentals.",
    domainIds: ["clf-concepts", "clf-security", "clf-services", "clf-billing"],
    timedExams: true,
    modes: ["foundation", "domain", "topic", "timed", "full", "due", "missed", "review"],
  },
  {
    id: "saa-c03",
    code: "SAA-C03",
    name: "Solutions Architect – Associate",
    description:
      "Practice secure, resilient, high-performing, and cost-optimized architecture decisions.",
    domainIds: ["compute", "network", "security", "data", "resilience", "cost"],
    timedExams: true,
    modes: ["climb", "domain", "topic", "mini", "full", "all-saa", "due", "missed", "review"],
  },
  {
    id: "scs-c02",
    code: "SCS-C02",
    name: "Security – Specialty",
    description:
      "Practice threat detection, logging, infrastructure security, IAM, data protection, and governance.",
    domainIds: [
      "scs-threat",
      "scs-logging",
      "scs-infrastructure",
      "scs-iam",
      "scs-data",
      "scs-governance",
    ],
    timedExams: true,
    modes: ["practice", "domain", "topic", "timed", "full", "due", "missed", "review"],
  },
];

export function examModule(id: ExamId): ExamModuleMeta {
  const found = EXAM_MODULES.find((module) => module.id === id);
  if (!found) throw new Error(`Unknown exam module ${id}`);
  return found;
}

export function isExamId(value: unknown): value is ExamId {
  return typeof value === "string" && EXAM_IDS.includes(value as ExamId);
}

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
