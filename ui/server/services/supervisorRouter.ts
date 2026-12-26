export type SpecialistDomain =
  | "audience_reach"
  | "rankings_growth"
  | "engagement_platforms"
  | "category_geography";

export interface SpecialistAgentDef {
  domain: SpecialistDomain;
  name: string;
  shortLabel: string;
  badgeColor: string;
  description: string;
  spaceIdEnvKey: string;
  metricViews: string[];
  sampleQuestions: string[];
}

export interface RoutingDecision {
  domain: SpecialistDomain;
  specialistName: string;
  shortLabel: string;
  badgeColor: string;
  spaceId: string;
  metricViews: string[];
  score: number;
  matchedKeywords: string[];
  routingTier: string;
  followUps: string[];
}

export const SPECIALIST_AGENTS: Record<SpecialistDomain, SpecialistAgentDef> = {
  audience_reach: {
    domain: "audience_reach",
    name: "Audience & Reach Specialist",
    shortLabel: "AUDIENCE & REACH",
    badgeColor: "sky",
    description:
      "Analyzes deduplicated unique visitors, internet population reach %, digital traffic volume, and audience segments.",
    spaceIdEnvKey: "GENIE_SPACE_ID_AUDIENCE",
    metricViews: [
      "tenetic.semantic.mv_executive_property_rankings",
      "tenetic.semantic.mv_comscore_audience",
    ],
    sampleQuestions: [
      "Show me the top five properties by audience.",
      "Which property performed best this month?",
      "What is the reach percentage of StreamPulse Video in the US?",
    ],
  },
  rankings_growth: {
    domain: "rankings_growth",
    name: "Rankings, Quarterly & Growth Specialist",
    shortLabel: "RANKINGS & GROWTH",
    badgeColor: "indigo",
    description:
      "Handles Top-N leaderboards, grain-safe quarterly averages, MoM/QoQ/YoY growth comparisons, and 15-month historical trends.",
    spaceIdEnvKey: "GENIE_SPACE_ID_RANKINGS",
    metricViews: [
      "tenetic.semantic.mv_executive_property_rankings",
      "tenetic.semantic.mv_quarterly_property_performance",
      "tenetic.semantic.mv_comscore_audience",
    ],
    sampleQuestions: [
      "Which property had the highest audience last quarter?",
      "How has audience changed compared with last year?",
      "Show monthly audience trend for StreamPulse Video",
    ],
  },
  engagement_platforms: {
    domain: "engagement_platforms",
    name: "Engagement & Cross-Platform Specialist",
    shortLabel: "ENGAGEMENT & PLATFORMS",
    badgeColor: "emerald",
    description:
      "Evaluates minutes per visitor, visit frequency, stickiness, and cross-platform splits across Desktop, Mobile Web, Mobile App, and CTV.",
    spaceIdEnvKey: "GENIE_SPACE_ID_ENGAGEMENT",
    metricViews: ["tenetic.semantic.mv_comscore_audience"],
    sampleQuestions: [
      "Compare audience and engagement across platforms for StreamPulse Video this month.",
      "Which property has the highest engagement minutes per visitor?",
      "Compare Desktop vs Mobile App vs CTV for CinemaFlux Plus",
    ],
  },
  category_geography: {
    domain: "category_geography",
    name: "Category & Geography Benchmark Specialist",
    shortLabel: "CATEGORY & GEOGRAPHY",
    badgeColor: "amber",
    description:
      "Computes category market share, industry vertical benchmarks, and multi-country comparisons across US, UK, Canada, India, and Germany.",
    spaceIdEnvKey: "GENIE_SPACE_ID_CATEGORY_GEO",
    metricViews: [
      "tenetic.semantic.mv_executive_property_rankings",
      "tenetic.semantic.mv_comscore_audience",
    ],
    sampleQuestions: [
      "What is each property's category market share in the United Kingdom this month?",
      "Compare StreamPulse Video audience across countries",
      "Which category leads in total audience across India?",
    ],
  },
};

const DOMAIN_KEYWORDS: Record<SpecialistDomain, Array<{ kw: string; weight: number }>> = {
  audience_reach: [
    { kw: "audience", weight: 1 },
    { kw: "reach", weight: 2 },
    { kw: "reach percentage", weight: 3 },
    { kw: "unique visitors", weight: 2 },
    { kw: "visitors", weight: 2 },
    { kw: "traffic", weight: 2 },
    { kw: "users", weight: 1 },
    { kw: "eyeballs", weight: 2 },
    { kw: "segment", weight: 2 },
    { kw: "demographic", weight: 2 },
    { kw: "adults", weight: 2 },
    { kw: "property", weight: 1 },
    { kw: "properties", weight: 1 },
  ],
  rankings_growth: [
    { kw: "top five", weight: 3 },
    { kw: "top 5", weight: 3 },
    { kw: "top 3", weight: 3 },
    { kw: "top 10", weight: 3 },
    { kw: "top property", weight: 3 },
    { kw: "performed best", weight: 3 },
    { kw: "last quarter", weight: 3 },
    { kw: "quarter", weight: 2 },
    { kw: "quarterly", weight: 2 },
    { kw: "qoq", weight: 3 },
    { kw: "yoy", weight: 3 },
    { kw: "mom", weight: 3 },
    { kw: "last year", weight: 3 },
    { kw: "year over year", weight: 3 },
    { kw: "growth", weight: 2 },
    { kw: "changed", weight: 2 },
    { kw: "trend", weight: 2 },
    { kw: "historical", weight: 2 },
    { kw: "rank", weight: 2 },
    { kw: "ranking", weight: 2 },
    { kw: "highest", weight: 1 },
    { kw: "best", weight: 1 },
  ],
  engagement_platforms: [
    { kw: "engagement", weight: 3 },
    { kw: "minutes per visitor", weight: 3 },
    { kw: "time spent", weight: 3 },
    { kw: "stickiness", weight: 3 },
    { kw: "stickiest", weight: 3 },
    { kw: "minutes", weight: 2 },
    { kw: "visits", weight: 2 },
    { kw: "platform", weight: 2 },
    { kw: "platforms", weight: 2 },
    { kw: "desktop", weight: 3 },
    { kw: "mobile web", weight: 3 },
    { kw: "mobile app", weight: 3 },
    { kw: "mobile", weight: 2 },
    { kw: "ctv", weight: 3 },
    { kw: "connected tv", weight: 3 },
    { kw: "device", weight: 2 },
  ],
  category_geography: [
    { kw: "category market share", weight: 3 },
    { kw: "market share", weight: 3 },
    { kw: "share", weight: 2 },
    { kw: "category", weight: 2 },
    { kw: "categories", weight: 2 },
    { kw: "vertical", weight: 2 },
    { kw: "geography", weight: 2 },
    { kw: "geographies", weight: 2 },
    { kw: "country", weight: 2 },
    { kw: "countries", weight: 2 },
    { kw: "region", weight: 2 },
    { kw: "united kingdom", weight: 3 },
    { kw: "uk", weight: 2 },
    { kw: "india", weight: 2 },
    { kw: "canada", weight: 2 },
    { kw: "germany", weight: 2 },
  ],
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function resolveSpaceId(domain: SpecialistDomain): string {
  const def = SPECIALIST_AGENTS[domain];
  const domainSpace = (process.env[def.spaceIdEnvKey] || "").trim();
  if (domainSpace && !domainSpace.includes("your_")) {
    return domainSpace;
  }
  return (process.env.DATABRICKS_GENIE_SPACE_ID || "").trim();
}

export function generateFollowUpChips(domain: SpecialistDomain, question: string): string[] {
  const lower = question.toLowerCase();
  const base: Record<SpecialistDomain, string[]> = {
    audience_reach: [
      "Compare audience and engagement across platforms for StreamPulse Video this month.",
      "Which property had the highest audience last quarter?",
      "What is each property's category market share in the United Kingdom this month?",
    ],
    rankings_growth: [
      "Show monthly audience trend for StreamPulse Video",
      "How has audience changed compared with last year?",
      "Which property has the highest engagement minutes per visitor?",
    ],
    engagement_platforms: [
      "Show monthly audience trend for StreamPulse Video",
      "Show me the top five properties by audience.",
      "Compare StreamPulse Video audience across countries",
    ],
    category_geography: [
      "Compare StreamPulse Video audience across countries",
      "How has audience changed compared with last year?",
      "Which property performed best this month?",
    ],
  };
  return base[domain].filter((q) => q.toLowerCase() !== lower).slice(0, 3);
}

export function routeQuestion(
  question: string,
  explicitDomain?: string
): RoutingDecision {
  if (explicitDomain && explicitDomain in SPECIALIST_AGENTS) {
    const dom = explicitDomain as SpecialistDomain;
    const def = SPECIALIST_AGENTS[dom];
    return {
      domain: dom,
      specialistName: def.name,
      shortLabel: def.shortLabel,
      badgeColor: def.badgeColor,
      spaceId: resolveSpaceId(dom),
      metricViews: def.metricViews,
      score: 100,
      matchedKeywords: ["manual_domain_selection"],
      routingTier: "Explicit Specialist Selection",
      followUps: generateFollowUpChips(dom, question),
    };
  }

  const qLower = question.toLowerCase();
  let bestDomain: SpecialistDomain = "audience_reach";
  let bestScore = -1;
  let bestMatches: string[] = [];

  for (const domain of Object.keys(DOMAIN_KEYWORDS) as SpecialistDomain[]) {
    let score = 0;
    const matched: string[] = [];
    for (const { kw, weight } of DOMAIN_KEYWORDS[domain]) {
      const pattern = new RegExp(`\\b${escapeRegex(kw)}\\b`, "i");
      if (pattern.test(qLower)) {
        score += weight;
        matched.push(kw);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
      bestMatches = matched;
    }
  }

  const chosen = bestScore > 0 ? bestDomain : "audience_reach";
  const def = SPECIALIST_AGENTS[chosen];
  return {
    domain: chosen,
    specialistName: def.name,
    shortLabel: def.shortLabel,
    badgeColor: def.badgeColor,
    spaceId: resolveSpaceId(chosen),
    metricViews: def.metricViews,
    score: Math.max(bestScore, 1),
    matchedKeywords: bestMatches.length > 0 ? bestMatches : ["default_audience_reach"],
    routingTier:
      bestScore > 0
        ? "Supervisor Weighted Word-Boundary Router"
        : "Supervisor Default Fallback",
    followUps: generateFollowUpChips(chosen, question),
  };
}

export function listSpecialistAgents() {
  return (Object.values(SPECIALIST_AGENTS) as SpecialistAgentDef[]).map((a) => ({
    ...a,
    spaceId: resolveSpaceId(a.domain),
  }));
}
