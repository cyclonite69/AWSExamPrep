import { answerIndices, type DomainId, type Question, type QuestionReference } from "./types";

const guide = (title: string, url: string): QuestionReference => ({ title, url });

const references = {
  clfConcepts: guide(
    "CLF-C02 Cloud Concepts",
    "https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02-domain1.html",
  ),
  clfSecurity: guide(
    "CLF-C02 Security and Compliance",
    "https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02-domain2.html",
  ),
  clfServices: guide(
    "CLF-C02 Cloud Technology and Services",
    "https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02-domain3.html",
  ),
  clfBilling: guide(
    "CLF-C02 Billing, Pricing, and Support",
    "https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02-domain4.html",
  ),
  s3: guide(
    "Amazon S3 User Guide",
    "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
  ),
  ebs: guide(
    "Amazon EBS User Guide",
    "https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html",
  ),
  ec2: guide("Amazon EC2 User Guide", "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/"),
  vpc: guide(
    "Amazon VPC User Guide",
    "https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html",
  ),
  iam: guide(
    "IAM User Guide",
    "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html",
  ),
  rds: guide(
    "Amazon RDS User Guide",
    "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html",
  ),
  aurora: guide(
    "Amazon Aurora User Guide",
    "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.html",
  ),
  dynamodb: guide(
    "Amazon DynamoDB Developer Guide",
    "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html",
  ),
  lambda: guide(
    "AWS Lambda Developer Guide",
    "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html",
  ),
  ecs: guide(
    "Amazon ECS Developer Guide",
    "https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html",
  ),
  efs: guide("Amazon EFS User Guide", "https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html"),
  fsx: guide(
    "Amazon FSx User Guide",
    "https://docs.aws.amazon.com/fsx/latest/WindowsGuide/what-is.html",
  ),
  fsxLustre: guide(
    "Amazon FSx for Lustre User Guide",
    "https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html",
  ),
  autoscaling: guide(
    "EC2 Auto Scaling User Guide",
    "https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html",
  ),
  route53: guide(
    "Amazon Route 53 Developer Guide",
    "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html",
  ),
  cloudfront: guide(
    "Amazon CloudFront Developer Guide",
    "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html",
  ),
  elasticBeanstalk: guide(
    "AWS Elastic Beanstalk Developer Guide",
    "https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html",
  ),
  lightsail: guide(
    "Amazon Lightsail User Guide",
    "https://docs.aws.amazon.com/lightsail/latest/userguide/what-is-amazon-lightsail.html",
  ),
  batch: guide(
    "AWS Batch User Guide",
    "https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html",
  ),
  cloudFormation: guide(
    "AWS CloudFormation User Guide",
    "https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/Welcome.html",
  ),
  outposts: guide(
    "AWS Outposts User Guide",
    "https://docs.aws.amazon.com/outposts/latest/userguide/what-is-outposts.html",
  ),
  sageMaker: guide(
    "Amazon SageMaker AI Developer Guide",
    "https://docs.aws.amazon.com/sagemaker/latest/dg/whatis.html",
  ),
  rekognition: guide(
    "Amazon Rekognition Developer Guide",
    "https://docs.aws.amazon.com/rekognition/latest/dg/what-is.html",
  ),
  glue: guide(
    "AWS Glue User Guide",
    "https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html",
  ),
  quickSight: guide(
    "Amazon Quick Sight documentation",
    "https://docs.aws.amazon.com/quick/latest/userguide/what-is.html",
  ),
  apiGateway: guide(
    "Amazon API Gateway Developer Guide",
    "https://docs.aws.amazon.com/apigateway/latest/developerguide/welcome.html",
  ),
  snowball: guide(
    "AWS Snowball Edge Developer Guide",
    "https://docs.aws.amazon.com/snowball/latest/developer-guide/whatisedge.html",
  ),
  trustedAdvisor: guide(
    "AWS Trusted Advisor User Guide",
    "https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html",
  ),
  freeTier: guide(
    "AWS Free Tier User Guide",
    "https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html",
  ),
  loadBalancing: guide(
    "Elastic Load Balancing User Guide",
    "https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html",
  ),
  directConnect: guide(
    "AWS Direct Connect User Guide",
    "https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html",
  ),
  globalAccelerator: guide(
    "AWS Global Accelerator Developer Guide",
    "https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html",
  ),
  ssm: guide(
    "AWS Systems Manager User Guide",
    "https://docs.aws.amazon.com/systems-manager/latest/userguide/what-is-systems-manager.html",
  ),
  kms: guide(
    "AWS KMS Developer Guide",
    "https://docs.aws.amazon.com/kms/latest/developerguide/overview.html",
  ),
  organizations: guide(
    "AWS Organizations User Guide",
    "https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html",
  ),
  identityCenter: guide(
    "IAM Identity Center User Guide",
    "https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html",
  ),
  cloudtrail: guide(
    "AWS CloudTrail User Guide",
    "https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html",
  ),
  config: guide(
    "AWS Config Developer Guide",
    "https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html",
  ),
  guardduty: guide(
    "Amazon GuardDuty User Guide",
    "https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html",
  ),
  macie: guide(
    "Amazon Macie User Guide",
    "https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html",
  ),
  inspector: guide(
    "Amazon Inspector User Guide",
    "https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html",
  ),
  waf: guide(
    "AWS WAF Developer Guide",
    "https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html",
  ),
  shield: guide(
    "AWS Shield User Guide",
    "https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html",
  ),
  secrets: guide(
    "AWS Secrets Manager User Guide",
    "https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html",
  ),
  acm: guide(
    "AWS Certificate Manager User Guide",
    "https://docs.aws.amazon.com/acm/latest/userguide/acm-overview.html",
  ),
  cognito: guide(
    "Amazon Cognito Developer Guide",
    "https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html",
  ),
  firewallManager: guide(
    "AWS Firewall Manager Developer Guide",
    "https://docs.aws.amazon.com/waf/latest/developerguide/fms-chapter.html",
  ),
  elasticache: guide(
    "Amazon ElastiCache User Guide",
    "https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.html",
  ),
  redshift: guide(
    "Amazon Redshift Database Developer Guide",
    "https://docs.aws.amazon.com/redshift/latest/dg/welcome.html",
  ),
  athena: guide(
    "Amazon Athena User Guide",
    "https://docs.aws.amazon.com/athena/latest/ug/what-is.html",
  ),
  opensearch: guide(
    "Amazon OpenSearch Service Developer Guide",
    "https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html",
  ),
  dms: guide(
    "AWS Database Migration Service User Guide",
    "https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html",
  ),
  neptune: guide(
    "Amazon Neptune User Guide",
    "https://docs.aws.amazon.com/neptune/latest/userguide/intro.html",
  ),
  documentdb: guide(
    "Amazon DocumentDB Developer Guide",
    "https://docs.aws.amazon.com/documentdb/latest/developerguide/what-is.html",
  ),
  sqs: guide(
    "Amazon SQS Developer Guide",
    "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html",
  ),
  sns: guide(
    "Amazon SNS Developer Guide",
    "https://docs.aws.amazon.com/sns/latest/dg/welcome.html",
  ),
  eventbridge: guide(
    "Amazon EventBridge User Guide",
    "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html",
  ),
  stepFunctions: guide(
    "AWS Step Functions Developer Guide",
    "https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html",
  ),
  kinesis: guide(
    "Amazon Kinesis Data Streams Developer Guide",
    "https://docs.aws.amazon.com/streams/latest/dev/introduction.html",
  ),
  backup: guide(
    "AWS Backup Developer Guide",
    "https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html",
  ),
  costs: guide(
    "AWS Billing and Cost Management User Guide",
    "https://docs.aws.amazon.com/cost-management/latest/userguide/what-is-costmanagement.html",
  ),
  savingsPlans: guide(
    "Savings Plans User Guide",
    "https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html",
  ),
  wellArchitected: guide(
    "AWS Well-Architected Framework",
    "https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html",
  ),
  sharedResponsibility: guide(
    "AWS shared responsibility model",
    "https://docs.aws.amazon.com/wellarchitected/latest/framework/shared-responsibility.html",
  ),
  globalInfrastructure: guide(
    "AWS Global Infrastructure",
    "https://aws.amazon.com/about-aws/global-infrastructure/",
  ),
  artifact: guide(
    "AWS Artifact User Guide",
    "https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html",
  ),
  support: guide("AWS Support plans", "https://aws.amazon.com/premiumsupport/plans/"),
  exam: guide(
    "SAA-C03 Exam Guide",
    "https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03.html",
  ),
  databaseChoice: guide(
    "Choosing an AWS database service",
    "https://docs.aws.amazon.com/whitepapers/latest/aws-overview/database.html",
  ),
  securityHub: guide(
    "AWS Security Hub User Guide",
    "https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html",
  ),
  detective: guide(
    "Amazon Detective User Guide",
    "https://docs.aws.amazon.com/detective/latest/userguide/what-is-detective.html",
  ),
  cloudhsm: guide(
    "AWS CloudHSM User Guide",
    "https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html",
  ),
  networkFirewall: guide(
    "AWS Network Firewall Developer Guide",
    "https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html",
  ),
  controlTower: guide(
    "AWS Control Tower User Guide",
    "https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html",
  ),
  auditManager: guide(
    "AWS Audit Manager User Guide",
    "https://docs.aws.amazon.com/audit-manager/latest/userguide/what-is.html",
  ),
  cloudwatchLogs: guide(
    "Amazon CloudWatch Logs User Guide",
    "https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/WhatIsCloudWatchLogs.html",
  ),
  ram: guide(
    "AWS Resource Access Manager User Guide",
    "https://docs.aws.amazon.com/ram/latest/userguide/what-is.html",
  ),
  ecr: guide(
    "Amazon ECR User Guide",
    "https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html",
  ),
  scsExam: guide(
    "AWS Certified Security – Specialty",
    "https://aws.amazon.com/certification/certified-security-specialty/",
  ),
} satisfies Record<string, QuestionReference>;

function foundationReference(topic: string): QuestionReference {
  if (/responsibility|data ownership/i.test(topic)) return references.sharedResponsibility;
  if (/well-architected/i.test(topic)) return references.wellArchitected;
  if (/region|availability|edge|global vs regional/i.test(topic))
    return references.globalInfrastructure;
  if (/pricing|capex|opEx|economies|elasticity/i.test(topic)) return references.costs;
  if (/support plans/i.test(topic)) return references.support;
  if (/compliance reports/i.test(topic)) return references.artifact;
  if (/consolidated billing/i.test(topic)) return references.organizations;
  if (/identity center/i.test(topic)) return references.identityCenter;
  if (/root user/i.test(topic)) return references.iam;
  if (/cloudtrail/i.test(topic)) return references.cloudtrail;
  if (/config/i.test(topic)) return references.config;
  if (/budgets|cost explorer/i.test(topic)) return references.costs;
  return references.wellArchitected;
}

function serviceReference(topic: string, domain: DomainId): QuestionReference {
  if (/macie/i.test(topic)) return references.macie;
  if (/guardduty/i.test(topic)) return references.guardduty;
  if (/inspector/i.test(topic)) return references.inspector;
  if (/security hub/i.test(topic)) return references.securityHub;
  if (/detective/i.test(topic)) return references.detective;
  if (/waf/i.test(topic)) return references.waf;
  if (/shield/i.test(topic)) return references.shield;
  if (/audit manager/i.test(topic)) return references.auditManager;
  if (/firewall manager/i.test(topic)) return references.firewallManager;
  if (/network firewall|dns firewall/i.test(topic)) return references.networkFirewall;
  if (/cloudfront/i.test(topic)) return references.cloudfront;
  if (/cloudtrail/i.test(topic)) return references.cloudtrail;
  if (/cloudwatch|metric filter|log group|subscription filter/i.test(topic))
    return references.cloudwatchLogs;
  if (/secret|parameter store/i.test(topic)) return references.secrets;
  if (/certificate|acm/i.test(topic)) return references.acm;
  if (/control tower|landing zone/i.test(topic)) return references.controlTower;
  if (/resource access manager|\bram\b|resource sharing/i.test(topic)) return references.ram;
  if (/artifact/i.test(topic)) return references.artifact;
  if (/systems manager|session manager|patching/i.test(topic)) return references.ssm;
  if (/load balancing/i.test(topic)) return references.loadBalancing;
  if (/caching|elasticache/i.test(topic)) return references.elasticache;
  if (/analytics databases|redshift/i.test(topic)) return references.redshift;
  if (/event-driven|eventbridge/i.test(topic)) return references.eventbridge;
  if (/hybrid connectivity|direct connect/i.test(topic)) return references.directConnect;
  if (/edge and workload protection/i.test(topic)) return references.waf;
  if (/detection and compliance/i.test(topic)) return references.guardduty;
  if (/s3|bucket|presigned/i.test(topic)) return references.s3;
  if (/savings plans/i.test(topic)) return references.savingsPlans;
  if (/nat|vpc|private link|peering|nacl|transit gateway|ipv6|hybrid dns/i.test(topic))
    return references.vpc;
  if (/route 53/i.test(topic)) return references.route53;
  if (/global accelerator/i.test(topic)) return references.globalAccelerator;
  if (/load balancer|\belb\b|\balb\b|\bnlb\b/i.test(topic)) return references.loadBalancing;
  if (/iam|permission boundary|service control|cross-account|root user/i.test(topic))
    return references.iam;
  if (/organization trail|organization|guardrails/i.test(topic)) return references.organizations;
  if (/config/i.test(topic)) return references.config;
  if (/kms|key polic|encrypt/i.test(topic)) return references.kms;
  if (/cognito/i.test(topic)) return references.cognito;
  if (/cloudhsm/i.test(topic)) return references.cloudhsm;
  if (/identity center|federat|saml|oidc|sts|assume/i.test(topic)) return references.identityCenter;
  if (/\becr\b|container image|image scan/i.test(topic)) return references.ecr;
  if (/aurora/i.test(topic)) return references.aurora;
  if (/rds/i.test(topic)) return references.rds;
  if (/dynamodb|dax/i.test(topic)) return references.dynamodb;
  if (/athena/i.test(topic)) return references.athena;
  if (/opensearch/i.test(topic)) return references.opensearch;
  if (/dms|sct|specialty databases/i.test(topic)) return references.dms;
  if (/neptune/i.test(topic)) return references.neptune;
  if (/documentdb/i.test(topic)) return references.documentdb;
  if (/sqs|queue|dead-letter|visibility timeout|fifo/i.test(topic)) return references.sqs;
  if (/sns|fan-out|message filtering/i.test(topic)) return references.sns;
  if (/step functions/i.test(topic)) return references.stepFunctions;
  if (/kinesis/i.test(topic)) return references.kinesis;
  if (/backup|restore/i.test(topic)) return references.backup;
  if (/lambda/i.test(topic)) return references.lambda;
  if (/ecs|fargate|container/i.test(topic)) return references.ecs;
  if (/tls/i.test(topic)) return references.acm;
  if (/efs|shared file/i.test(topic)) return references.efs;
  if (/fsx for lustre/i.test(topic)) return references.fsxLustre;
  if (/fsx/i.test(topic)) return references.fsx;
  if (/auto scaling|predictive scaling/i.test(topic)) return references.autoscaling;
  if (/ebs/i.test(topic)) return references.ebs;
  if (/ec2|instance|spot|graviton|right-sizing|idle resources/i.test(topic)) return references.ec2;
  if (/cost|finops|storage lens|transfer|billing|spend/i.test(topic)) return references.costs;
  if (domain === "data") return references.databaseChoice;
  if (domain === "resilience") return references.wellArchitected;
  if (domain === "security" || domain === "scs-iam") return references.iam;
  if (domain === "scs-threat") return references.guardduty;
  if (domain === "scs-logging") return references.cloudtrail;
  if (domain === "scs-infrastructure" || domain === "network") return references.vpc;
  if (domain === "scs-data") return references.kms;
  if (domain === "scs-governance") return references.organizations;
  if (domain === "cost") return references.costs;
  return references.ec2;
}

function clfSpecificReference(question: Question): QuestionReference[] {
  const answers = answerIndices(question)
    .map((index) => question.choices[index] ?? "")
    .join(" ");
  const text = `${question.topic} ${answers}`;
  const found: QuestionReference[] = [];
  const add = (ref: QuestionReference) => {
    if (!found.some((item) => item.url === ref.url)) found.push(ref);
  };

  if (
    /shared responsibility|guest operating system|data ownership|customer's responsibility/i.test(
      `${text} ${question.stem}`,
    )
  ) {
    add(references.sharedResponsibility);
  }
  if (/well-architected/i.test(text)) add(references.wellArchitected);
  if (/elastic beanstalk/i.test(text)) add(references.elasticBeanstalk);
  if (/lightsail/i.test(text)) add(references.lightsail);
  if (/aws batch/i.test(text)) add(references.batch);
  if (/cloudformation/i.test(text)) add(references.cloudFormation);
  if (/outposts/i.test(text)) add(references.outposts);
  if (/sagemaker/i.test(text)) add(references.sageMaker);
  if (/rekognition/i.test(text)) add(references.rekognition);
  if (/aws glue/i.test(text)) add(references.glue);
  if (/quicksight|quick sight/i.test(text)) add(references.quickSight);
  if (/api gateway/i.test(text)) add(references.apiGateway);
  if (/snowball/i.test(text)) add(references.snowball);
  if (/trusted advisor/i.test(text)) add(references.trustedAdvisor);
  if (/free tier/i.test(text)) add(references.freeTier);
  if (/f06|global infrastructure/i.test(question.topic) && /route 53|\bdns\b/i.test(answers)) {
    add(references.route53);
  } else if (
    /availability zone|region|edge location|global infrastructure|cloudfront/i.test(text)
  ) {
    if (/cloudfront/i.test(text)) add(references.cloudfront);
    else add(references.globalInfrastructure);
  }
  if (
    /support plan|enterprise support|business support|developer support|technical account manager|knowledge center|re:post/i.test(
      text,
    )
  ) {
    add(references.support);
  }
  if (/savings plan/i.test(text)) add(references.savingsPlans);
  if (
    /pricing calculator|cost explorer|budgets|cost allocation|data transfer|capex|opex|rightsizing|variable cost|total cost of ownership|on-demand|reserved instance|spot instance|consolidated billing|aws billing/i.test(
      text,
    ) ||
    (question.domain === "clf-billing" && /billing/i.test(text))
  ) {
    add(references.costs);
  }
  if (/organizations|consolidated billing|service control/i.test(text))
    add(references.organizations);
  if (/control tower/i.test(text)) add(references.controlTower);
  if (/artifact|compliance report/i.test(text)) add(references.artifact);
  if (/audit manager/i.test(text)) add(references.auditManager);
  if (/identity center|federat|saml|oidc|\bsts\b/i.test(text)) add(references.identityCenter);
  if (/\biam\b|root user|mfa|least privilege|role/i.test(text)) add(references.iam);
  if (/cloudtrail/i.test(text)) add(references.cloudtrail);
  if (/\b(?:aws\s+)?config\b/i.test(text)) add(references.config);
  if (/guardduty/i.test(text)) add(references.guardduty);
  if (/inspector/i.test(text)) add(references.inspector);
  if (/security hub/i.test(text)) add(references.securityHub);
  if (/amazon detective/i.test(text)) add(references.detective);
  if (/macie/i.test(text)) add(references.macie);
  if (/\bwaf\b/i.test(text)) add(references.waf);
  if (/shield|ddos/i.test(text)) add(references.shield);
  if (/firewall manager/i.test(text)) add(references.firewallManager);
  if (/network firewall|dns firewall/i.test(text)) add(references.networkFirewall);
  if (/\bkms\b|encrypt/i.test(text)) add(references.kms);
  if (/cloudhsm/i.test(text)) add(references.cloudhsm);
  if (/secrets manager|parameter store/i.test(text)) add(references.secrets);
  if (/\bacm\b|certificate manager|\btls\b/i.test(text)) add(references.acm);
  if (/cognito/i.test(text)) add(references.cognito);
  if (/\bram\b|resource access manager/i.test(text)) add(references.ram);
  if (/route 53|\bdns\b/i.test(text)) add(references.route53);
  if (/global accelerator/i.test(text)) add(references.globalAccelerator);
  if (/direct connect/i.test(text)) add(references.directConnect);
  if (/load balanc|\belb\b|\balb\b|\bnlb\b/i.test(text)) add(references.loadBalancing);
  if (/\bvpc\b|security group|network acl|\bnacl\b|subnet|nat gateway/i.test(text)) {
    add(references.vpc);
  }
  if (/glacier|\bs3\b|bucket/i.test(text)) add(references.s3);
  if (/\bebs\b|block storage/i.test(text)) add(references.ebs);
  if (/\befs\b/i.test(text)) add(references.efs);
  if (/fsx for lustre/i.test(text)) add(references.fsxLustre);
  else if (/\bfsx\b/i.test(text)) add(references.fsx);
  if (/aws backup/i.test(text)) add(references.backup);
  if (/auto scaling/i.test(text)) add(references.autoscaling);
  if (/\bec2\b/i.test(text)) add(references.ec2);
  if (/lambda/i.test(text)) add(references.lambda);
  if (/\becs\b|fargate/i.test(text)) add(references.ecs);
  if (/\becr\b/i.test(text)) add(references.ecr);
  if (/systems manager|session manager/i.test(text)) add(references.ssm);
  if (/aurora/i.test(text)) add(references.aurora);
  if (/\brds\b|relational database/i.test(text)) add(references.rds);
  if (/dynamodb/i.test(text)) add(references.dynamodb);
  if (/elasticache/i.test(text)) add(references.elasticache);
  if (/redshift/i.test(text)) add(references.redshift);
  if (/athena/i.test(text)) add(references.athena);
  if (/opensearch/i.test(text)) add(references.opensearch);
  if (/\bdms\b|database migration/i.test(text)) add(references.dms);
  if (/neptune/i.test(text)) add(references.neptune);
  if (/documentdb/i.test(text)) add(references.documentdb);
  if (/\bsqs\b|queue/i.test(text)) add(references.sqs);
  if (/\bsns\b/i.test(text)) add(references.sns);
  if (/eventbridge/i.test(text)) add(references.eventbridge);
  if (/step functions/i.test(text)) add(references.stepFunctions);
  if (/kinesis/i.test(text)) add(references.kinesis);
  if (/cloudwatch logs/i.test(text)) add(references.cloudwatchLogs);
  if (/cloudwatch/i.test(text)) add(references.cloudwatchLogs);

  if (found.length === 0) {
    if (/database services/i.test(question.topic)) add(references.databaseChoice);
    else if (
      /migration and adoption|cloud value and agility|cloud economics/i.test(question.topic)
    ) {
      add(references.wellArchitected);
    }
  }
  return found.slice(0, 2);
}

export function referencesForQuestion(question: Question): QuestionReference[] {
  const clfDomainReference = {
    "clf-concepts": references.clfConcepts,
    "clf-security": references.clfSecurity,
    "clf-services": references.clfServices,
    "clf-billing": references.clfBilling,
  }[question.domain as "clf-concepts" | "clf-security" | "clf-services" | "clf-billing"];
  const specific = clfDomainReference
    ? [...clfSpecificReference(question), clfDomainReference]
    : question.domain === "foundations"
      ? [foundationReference(question.topic)]
      : [serviceReference(question.topic, question.domain)];
  if (!clfDomainReference && /rds and aurora|database services/i.test(question.topic)) {
    specific.push(references.rds, references.aurora);
  }
  if (/dynamodb/i.test(`${question.topic} ${question.stem}`)) {
    specific.push(references.dynamodb);
  }
  if (/kinesis.*sqs/i.test(question.topic)) specific.push(references.kinesis);
  if (/nat.*s3|s3.*nat/i.test(question.topic)) specific.push(references.vpc);
  if (/cloudtrail.*config|config.*cloudtrail/i.test(question.topic)) {
    specific.push(references.config, references.cloudtrail);
  }
  if (/macie and s3/i.test(question.topic)) specific.push(references.s3);
  if (/secrets manager and acm/i.test(question.topic)) specific.push(references.acm);
  if (/config and waf/i.test(question.topic)) specific.push(references.config);
  if (/config and audit manager/i.test(question.topic)) specific.push(references.config);
  if (/artifact and resource sharing/i.test(question.topic)) specific.push(references.artifact);
  if (/security hub and detective/i.test(question.topic)) specific.push(references.detective);
  if (/load balancing and dns/i.test(question.topic)) specific.push(references.route53);
  if (/hybrid connectivity/i.test(question.topic)) specific.push(references.vpc);
  if (/containers and tls/i.test(question.topic)) specific.push(references.acm);
  if (/analytics databases/i.test(question.topic)) {
    specific.push(references.athena, references.opensearch);
  }
  if (question.domain === "cost") specific.push(references.costs);
  if (question.examId === "scs-c02") specific.push(references.scsExam);
  else if (question.level !== "foundation") specific.push(references.exam);
  return specific.filter(
    (reference, index, all) => all.findIndex((item) => item.url === reference.url) === index,
  );
}
