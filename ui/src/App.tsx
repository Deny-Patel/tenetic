import React, { useEffect, useState } from "react";
import {
  Sparkles,
  ArrowUpRight,
  Tv,
  CreditCard,
  TrendingUp,
  Briefcase,
  Megaphone,
  Layers,
  FileSpreadsheet,
  Activity,
  BarChart3,
  MapPin,
  Globe2,
  Building2,
  CheckCircle2,
  X,
  MessageSquare,
} from "lucide-react";
import { TeneticCopilot } from "./components/TeneticCopilot";

const TENETIC_PEDIGREE = [
  "MRI-Simmons",
  "Comscore",
  "Verisk",
  "Experian",
  "NIQ",
  "NPD Group",
  "Consumer Orbit",
  "Circana",
  "Rentrak",
  "Arbitron",
];

const AUDIENCE_SOLUTIONS = [
  {
    icon: Tv,
    label: "MEDIA COMPANIES",
    sub: "Video, Audio & Digital",
    title: "Show what your audience is worth.",
    desc: "Equip sales teams with granular local market and Comscore cross-platform intelligence to sell inventory on real buyer behavior rather than broad age/gender demos.",
    domain: "engagement_platforms",
    prompt: "Compare audience and engagement across platforms for StreamPulse Video this month.",
  },
  {
    icon: Briefcase,
    label: "AGENCIES",
    sub: "Media Planning & Strategy",
    title: "Hyper-local audience truth, faster.",
    desc: "Scale seamlessly from ZIP codes to 200+ local markets and national campaigns on a single household foundation—and generate pitch insights in seconds.",
    domain: "rankings_growth",
    prompt: "Show me the top five properties by audience.",
  },
  {
    icon: Megaphone,
    label: "BRANDS & ADVERTISERS",
    sub: "Growth & Attribution",
    title: "Plan and evaluate every dollar.",
    desc: "Connect consumer sentiment, brand perception, and media reach across categories and markets to reach high-intent buyers right where they watch and shop.",
    domain: "category_geography",
    prompt: "What is each property's category market share in the United Kingdom this month?",
  },
];

const PLATFORM_CAPABILITIES = [
  {
    icon: Layers,
    title: "Automated Workflows",
    desc: "Pull one local market or all 200+ U.S. markets in a single request to eliminate repetitive manual prep.",
  },
  {
    icon: FileSpreadsheet,
    title: "Presentation Builder",
    desc: "Turn live audience findings into clean, executive-ready story tables and charts in minutes.",
  },
  {
    icon: Activity,
    title: "Always-On Monthly Updates",
    desc: "Continuous census-scale tracking of media exposure, card spend velocity, and brand sentiment.",
  },
  {
    icon: BarChart3,
    title: "Advanced Cross-Tabs & Blending",
    desc: "Index behavioral segments and layer proprietary first-party data cleanly on one household base.",
  },
];

const TeneticLogoMark: React.FC = () => (
  <svg width="28" height="22" viewBox="0 0 28 22" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="teneticBarGrad" x1="0" y1="0" x2="28" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#001A63" />
        <stop offset="50%" stopColor="#2667D8" />
        <stop offset="100%" stopColor="#2072E5" />
      </linearGradient>
    </defs>
    <rect x="0" y="1" width="28" height="3" rx="1.5" fill="url(#teneticBarGrad)" />
    <rect x="3" y="6.5" width="22" height="3" rx="1.5" fill="url(#teneticBarGrad)" />
    <rect x="6" y="12" width="16" height="3" rx="1.5" fill="url(#teneticBarGrad)" />
    <rect x="9" y="17.5" width="10" height="3" rx="1.5" fill="#5ACC9B" />
  </svg>
);

export const App: React.FC = () => {
  const [scaleDirection, setScaleDirection] = useState<"local" | "national">("local");
  const [embeddedDomain, setEmbeddedDomain] = useState<string | undefined>();
  const [embeddedPrompt, setEmbeddedPrompt] = useState<string | undefined>();
  const [floatingOpen, setFloatingOpen] = useState(false);
  const [askAiInView, setAskAiInView] = useState(false);

  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoName, setDemoName] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoCompany, setDemoCompany] = useState("");

  useEffect(() => {
    const el = document.getElementById("ask-ai");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => setAskAiInView(entry.isIntersecting),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  function askInPageAi(prompt: string, domain?: string) {
    setEmbeddedDomain(domain);
    setEmbeddedPrompt(prompt);
    const el = document.getElementById("ask-ai");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleDemoSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!demoName.trim() || !demoEmail.trim()) return;
    setDemoSubmitted(true);
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F2F6FB] text-[#0A205C]">
      {/* Clean Floating Pill Navbar (Signature tenetic.com Aesthetic) */}
      <div className="sticky top-0 z-30 px-4 pt-4 sm:px-6">
        <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-full border border-[#E1EAF5] bg-white/95 px-5 py-2.5 shadow-lg shadow-[#001A63]/5 backdrop-blur">
          <a href="#platform" className="flex items-center gap-3">
            <TeneticLogoMark />
            <span className="font-display text-lg font-bold tracking-tight text-[#001A63]">
              TENETIC
            </span>
          </a>

          <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
            <a
              href="#platform"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#0A205C] transition hover:bg-[#F2F6FB] hover:text-[#2072E5]"
            >
              Platform
            </a>
            <a
              href="#our-data"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#0A205C] transition hover:bg-[#F2F6FB] hover:text-[#2072E5]"
            >
              Our Data
            </a>
            <a
              href="#ask-ai"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#0A205C] transition hover:bg-[#F2F6FB] hover:text-[#2072E5]"
            >
              Intelligence AI
            </a>
            <a
              href="#solutions"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#0A205C] transition hover:bg-[#F2F6FB] hover:text-[#2072E5]"
            >
              Solutions
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFloatingOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-1.5 text-xs font-semibold text-[#001A63] transition hover:border-[#2072E5] hover:bg-[#DCE8FF]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2072E5]" />
              <span>Ask AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoSubmitted(false);
                setDemoModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5ACC9B] px-4 py-1.5 text-xs font-bold text-[#001A63] shadow-2xs transition hover:brightness-95"
            >
              Contact
            </button>
          </div>
        </header>
      </div>

      <main className="mx-auto max-w-7xl space-y-16 px-4 pt-8 pb-16 sm:px-6">
        {/* SECTION 1: Hero ("Always On. Always Ahead.") */}
        <section id="platform" className="scroll-mt-24">
          <div className="grid items-center gap-8 rounded-3xl border border-[#E1EAF5] bg-white p-6 shadow-sm shadow-[#001A63]/5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:p-10">
            <div className="min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#001A63]">
                <span className="h-2 w-2 rounded-full bg-[#5ACC9B]" />
                <span>Meet Tenetic</span>
              </div>

              <div className="space-y-3">
                <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-tight text-[#001A63] sm:text-5xl">
                  Always On.{" "}
                  <span className="bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] bg-clip-text text-transparent">
                    Always Ahead.
                  </span>
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[#3D3D3D]">
                  Like a GPS for advertising, Tenetic delivers always-on consumer and media
                  intelligence that guides you to the right customers, in{" "}
                  <strong>200+ U.S. local markets</strong> and nationally.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDemoSubmitted(false);
                    setDemoModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-[#2072E5]/20 transition hover:opacity-95"
                >
                  Request a Demo
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <a
                  href="#ask-ai"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D8E5F4] bg-[#F2F6FB] px-6 py-3 text-xs font-bold text-[#001A63] transition hover:border-[#2072E5] hover:bg-[#DCE8FF]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#2072E5]" />
                  Try Tenetic Intelligence™ AI
                </a>
              </div>

              {/* Pedigree Strip */}
              <div className="border-t border-[#E1EAF5] pt-5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#5A78A6]">
                  Built by Industry Veterans From
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-bold text-[#0A205C]/75">
                  {TENETIC_PEDIGREE.map((brand) => (
                    <span key={brand}>{brand}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Authentic Tenetic Live Consumer & Market Signals Window */}
            <div className="min-w-0 overflow-hidden rounded-2xl border border-[#D8E5F4] bg-[#F2F6FB] shadow-lg shadow-[#001A63]/5">
              <div className="flex items-center justify-between border-b border-[#E1EAF5] bg-white px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#5ACC9B]" />
                </div>
                <span className="font-mono text-[10px] font-semibold text-[#5A78A6]">
                  Tenetic Intelligence™
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#5ACC9B]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#001A63]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#5ACC9B]" />
                  LIVE
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E1EAF5] bg-white p-4">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5A78A6]">
                      Households Measured
                    </div>
                    <div className="font-display mt-1 text-2xl font-bold text-[#001A63]">130M+</div>
                    <div className="mt-0.5 text-xs text-[#3D3D3D]">
                      Unified U.S. Household Foundation
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E1EAF5] bg-white p-4">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5A78A6]">
                      Sentiment Index
                    </div>
                    <div className="font-display mt-1 text-2xl font-bold text-[#2072E5]">+74</div>
                    <div className="mt-0.5 text-xs text-[#3D3D3D]">
                      Updated Monthly Across 200+ DMAs
                    </div>
                  </div>
                </div>

                {/* Live Behavioral Signals from Tenetic Intelligence */}
                <div className="space-y-2">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5A78A6]">
                    Recent Market Signals
                  </div>

                  {[
                    {
                      signal: "Auto purchase intent rising",
                      meta: "Sacramento • Adults 18–34",
                      delta: "+24%",
                      domain: "audience_reach",
                      prompt: "Which property performed best this month?",
                    },
                    {
                      signal: "Streaming attention spike",
                      meta: "Local news • 9pm prime",
                      delta: "2.1x",
                      domain: "engagement_platforms",
                      prompt:
                        "Compare audience and engagement across platforms for StreamPulse Video this month.",
                    },
                    {
                      signal: "QSR audience concentration",
                      meta: "Drive-time × CTV overlap",
                      delta: "312k",
                      domain: "rankings_growth",
                      prompt: "Show me the top five properties by audience.",
                    },
                  ].map((item) => (
                    <button
                      key={item.signal}
                      type="button"
                      onClick={() => askInPageAi(item.prompt, item.domain)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E1EAF5] bg-white px-4 py-3 text-left transition hover:border-[#2072E5] hover:shadow-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#001A63]">
                          {item.signal}
                        </div>
                        <div className="truncate text-[11px] text-[#5A78A6]">{item.meta}</div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#DCE8FF] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#001A63]">
                        {item.delta}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: The Breadth of Data (#our-data) */}
        <section id="our-data" className="scroll-mt-24 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D8E5F4] bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5ACC9B]" />
                <span>Our Data • Methodology</span>
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#001A63] sm:text-3xl">
                A 360° view of U.S. consumers.
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#3D3D3D]">
              Tenetic connects over a billion behavioral and attitudinal signals onto one
              privacy-safe household foundation — built with strategic partners like{" "}
              <strong>Comscore</strong>.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {[
              {
                icon: Tv,
                title: "Media Consumption",
                items: [
                  "Linear TV & Connected TV Streaming",
                  "Audio, Local Radio & Podcasts",
                  "Website Visitation & Mobile App Usage",
                ],
              },
              {
                icon: CreditCard,
                title: "Transactional & Commerce",
                items: [
                  "Credit & Debit Spend Velocity",
                  "Online Shopping & Category Affinity",
                  "Household Vehicles & Retail Footfall",
                ],
              },
              {
                icon: TrendingUp,
                title: "Sentiment & Intent",
                items: [
                  "Purchase Intent Across Key Categories",
                  "Economic & Political Outlook",
                  "Lifestyle & Consumer Psychographics",
                ],
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[#E1EAF5] bg-white p-6 shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCE8FF] text-[#001A63]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-base font-bold text-[#001A63]">{card.title}</h3>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-[#3D3D3D]">
                    {card.items.map((pt) => (
                      <li key={pt} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5ACC9B]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* 4 Core Scale Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { value: "1M+", label: "QUESTIONS ASKED DAILY" },
              { value: "365 Days", label: "ALWAYS-ON MEASUREMENT" },
              { value: "6,000+", label: "BRANDS & MERCHANTS TRACKED" },
              { value: "200+", label: "U.S. LOCAL MARKETS" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#E1EAF5] bg-white p-5 text-center shadow-2xs"
              >
                <div className="font-display bg-gradient-to-r from-[#001A63] to-[#2072E5] bg-clip-text text-3xl font-bold text-transparent">
                  {stat.value}
                </div>
                <div className="mt-1 font-mono text-[10px] font-semibold tracking-wider text-[#5A78A6]">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Geography Drill-Down (One Base, Both Directions) */}
          <div className="rounded-3xl border border-[#E1EAF5] bg-white p-6 shadow-2xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2072E5]">
                  One Base, Both Directions
                </span>
                <h3 className="font-display mt-1 text-xl font-bold text-[#001A63]">
                  {scaleDirection === "local"
                    ? "Start local, build the national picture."
                    : "Start national, act market by market."}
                </h3>
              </div>

              <div className="inline-flex rounded-full border border-[#D8E5F4] bg-[#F2F6FB] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setScaleDirection("local")}
                  className={`rounded-full px-4 py-1.5 transition ${
                    scaleDirection === "local"
                      ? "bg-[#001A63] text-white"
                      : "text-[#5A78A6] hover:text-[#001A63]"
                  }`}
                >
                  Local → National
                </button>
                <button
                  type="button"
                  onClick={() => setScaleDirection("national")}
                  className={`rounded-full px-4 py-1.5 transition ${
                    scaleDirection === "national"
                      ? "bg-[#001A63] text-white"
                      : "text-[#5A78A6] hover:text-[#001A63]"
                  }`}
                >
                  National → Local
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {(scaleDirection === "local"
                ? [
                    {
                      icon: MapPin,
                      step: "01. ZIP Code Precision",
                      detail: "Pinpoint neighborhood-level household spend, auto intent, and media affinity.",
                    },
                    {
                      icon: Building2,
                      step: "02. 200+ Local Markets",
                      detail: "Aggregate cleanly into every U.S. DMA with monthly updates for local buyers & sellers.",
                    },
                    {
                      icon: Globe2,
                      step: "03. Total U.S. National Rollup",
                      detail: "Compare regional footprints against national benchmarks with consistent methodology.",
                    },
                  ]
                : [
                    {
                      icon: Globe2,
                      step: "01. National Brand Benchmark",
                      detail: "Measure national audience reach, streaming engagement, and category share.",
                    },
                    {
                      icon: Building2,
                      step: "02. Market-by-Market Variance",
                      detail: "Spot outperforming or underserved local DMAs immediately across 200+ markets.",
                    },
                    {
                      icon: MapPin,
                      step: "03. ZIP-Level Activation",
                      detail: "Activate targeted local media schedules without switching panels or methodologies.",
                    },
                  ]
              ).map((tier) => {
                const Icon = tier.icon;
                return (
                  <div
                    key={tier.step}
                    className="rounded-2xl border border-[#E1EAF5] bg-[#F2F6FB] p-5"
                  >
                    <Icon className="h-5 w-5 text-[#2072E5]" />
                    <div className="font-display mt-3 text-sm font-bold text-[#001A63]">
                      {tier.step}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#3D3D3D]">{tier.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 3: Embedded Clean Corporate AI Assistant (#ask-ai) */}
        <section id="ask-ai" className="scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D8E5F4] bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5ACC9B]" />
                <span>Tenetic Intelligence™ Copilot</span>
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#001A63] sm:text-3xl">
                Ask Our Consumer &amp; Media Intelligence AI
              </h2>
            </div>
            <p className="max-w-md text-xs text-[#3D3D3D]">
              Get instant, verified answers on audience reach, streaming engagement, quarterly
              performance, and market share — ready to chart or export.
            </p>
          </div>

          <TeneticCopilot
            variant="embedded"
            externalDomain={embeddedDomain}
            externalPrompt={embeddedPrompt}
            onConsumeExternalPrompt={() => {
              setEmbeddedDomain(undefined);
              setEmbeddedPrompt(undefined);
            }}
          />
        </section>

        {/* SECTION 4: Solutions ("Built for how you buy and sell ads.") (#solutions) */}
        <section id="solutions" className="scroll-mt-24 space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D8E5F4] bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5ACC9B]" />
              <span>Who Tenetic Is For</span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold text-[#001A63] sm:text-3xl">
              Built for how you buy and sell ads.
            </h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {AUDIENCE_SOLUTIONS.map((sol) => {
              const Icon = sol.icon;
              return (
                <div
                  key={sol.label}
                  className="flex flex-col justify-between rounded-2xl border border-[#E1EAF5] bg-white p-6 shadow-2xs transition hover:border-[#2072E5]/60"
                >
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#2072E5]">
                      <Icon className="h-4 w-4" />
                      <span>
                        {sol.label} • {sol.sub}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-lg font-bold text-[#001A63]">
                      {sol.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#3D3D3D]">{sol.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => askInPageAi(sol.prompt, sol.domain)}
                    className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#D8E5F4] bg-[#F2F6FB] px-4 py-2 text-xs font-bold text-[#001A63] transition hover:bg-[#001A63] hover:text-white"
                  >
                    Ask AI About This
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* 4 Core Platform Capabilities */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLATFORM_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-[#E1EAF5] bg-white p-5 shadow-2xs"
                >
                  <Icon className="h-5 w-5 text-[#2072E5]" />
                  <h4 className="font-display mt-3 text-sm font-bold text-[#001A63]">
                    {cap.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#3D3D3D]">{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: Closing Banner */}
        <section className="rounded-3xl bg-gradient-to-r from-[#001A63] via-[#143AA2] to-[#2072E5] p-8 text-white shadow-lg shadow-[#001A63]/10 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#5ACC9B]">
                Tenetic Intelligence™
              </div>
              <h2 className="font-display text-2xl font-bold sm:text-3xl">
                If you’re not ahead, you’re already behind.
              </h2>
              <p className="max-w-xl text-sm text-[#DCE8FF]">
                Explore real-time consumer intelligence across 130M+ U.S. households and 200+ local
                markets, or ask our AI assistant anything right now.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setDemoSubmitted(false);
                  setDemoModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#5ACC9B] px-6 py-3 text-xs font-bold text-[#001A63] transition hover:brightness-95"
              >
                Request a Demo
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <a
                href="#ask-ai"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                Ask Tenetic AI
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Authentic Corporate Tenetic Footer */}
      <footer className="border-t border-[#E1EAF5] bg-white py-10 text-xs text-[#5A78A6]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <TeneticLogoMark />
              <span className="font-display text-base font-bold text-[#001A63]">TENETIC</span>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-[#3D3D3D]">
              Next-generation consumer intelligence and media measurement across 200+ local U.S.
              markets and 130M+ households.
            </p>
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
              Platform
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li><a href="#platform" className="hover:text-[#2072E5]">Tenetic Intelligence™</a></li>
              <li><a href="#ask-ai" className="hover:text-[#2072E5]">AI Assistant</a></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
              Data
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li><a href="#our-data" className="hover:text-[#2072E5]">Methodology</a></li>
              <li><a href="#our-data" className="hover:text-[#2072E5]">Local &amp; National Scale</a></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#001A63]">
              Solutions
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li><a href="#solutions" className="hover:text-[#2072E5]">Media, Agencies &amp; Brands</a></li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setDemoSubmitted(false);
                    setDemoModalOpen(true);
                  }}
                  className="hover:text-[#2072E5]"
                >
                  Contact Sales
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-8 flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-[#E1EAF5] px-4 pt-5 text-[11px] sm:px-6">
          <span>© 2026 Tenetic, LLC. All Rights Reserved.</span>
          <span>New York, NY • Always-On Consumer &amp; Media Intelligence</span>
        </div>
      </footer>

      {/* Floating Bottom-Right AI Agent Button (hides when inline #ask-ai is visible) */}
      <div
        className={`pointer-events-none fixed bottom-5 right-5 z-40 transition-all duration-200 ${
          askAiInView || floatingOpen
            ? "translate-y-4 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => setFloatingOpen(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] px-5 py-3 text-xs font-bold text-white shadow-xl shadow-[#001A63]/25 transition hover:scale-[1.03]"
        >
          <MessageSquare className="h-4 w-4 text-[#5ACC9B]" />
          <span>Ask Tenetic AI</span>
        </button>
      </div>

      {/* Floating Tenetic Copilot Drawer */}
      <TeneticCopilot
        variant="floating"
        open={floatingOpen}
        onClose={() => setFloatingOpen(false)}
      />

      {/* Interactive Request Demo / Contact Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#001A63]/45 px-4 backdrop-blur-xs"
          onClick={() => setDemoModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#D8E5F4] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2072E5]">
                  Connect with Tenetic
                </div>
                <h3 className="font-display mt-1 text-xl font-bold text-[#001A63]">
                  Request a Platform Walkthrough
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="rounded-lg p-1 text-[#5A78A6] hover:bg-[#F2F6FB] hover:text-[#001A63]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {demoSubmitted ? (
              <div className="mt-5 space-y-3 rounded-2xl border border-[#5ACC9B]/50 bg-[#5ACC9B]/10 p-5 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#001A63]" />
                <div className="font-display text-base font-bold text-[#001A63]">
                  Thank you, {demoName}!
                </div>
                <p className="text-xs text-[#3D3D3D]">
                  Your demo inquiry for <strong>{demoCompany || "your team"}</strong> has been
                  recorded. Meanwhile, try our live Tenetic Intelligence™ AI right on the page.
                </p>
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  className="rounded-full bg-[#001A63] px-5 py-2 text-xs font-bold text-white"
                >
                  Back to Site
                </button>
              </div>
            ) : (
              <form onSubmit={handleDemoSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A205C]">Full Name</label>
                  <input
                    required
                    type="text"
                    value={demoName}
                    onChange={(e) => setDemoName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="mt-1 w-full rounded-xl border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-2 text-xs text-[#0A205C] focus:border-[#2072E5] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0A205C]">Work Email</label>
                  <input
                    required
                    type="email"
                    value={demoEmail}
                    onChange={(e) => setDemoEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="mt-1 w-full rounded-xl border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-2 text-xs text-[#0A205C] focus:border-[#2072E5] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0A205C]">
                    Company / Agency
                  </label>
                  <input
                    type="text"
                    value={demoCompany}
                    onChange={(e) => setDemoCompany(e.target.value)}
                    placeholder="Media or Brand Team"
                    className="mt-1 w-full rounded-xl border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-2 text-xs text-[#0A205C] focus:border-[#2072E5] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-2 w-full rounded-full bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
                >
                  Submit Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
