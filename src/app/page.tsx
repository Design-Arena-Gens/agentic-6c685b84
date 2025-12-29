"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Role = "agent" | "user";

type Message = {
  id: string;
  role: Role;
  text: string;
  createdAt: number;
};

type QuestionId =
  | "transactionType"
  | "location"
  | "budget"
  | "propertyType"
  | "timeline";

type Question = {
  id: QuestionId;
  prompt: string;
  suggestions?: string[];
};

const questionFlow: Question[] = [
  {
    id: "transactionType",
    prompt: "Are you looking to Buy or Rent?",
    suggestions: ["Buy", "Rent"],
  },
  {
    id: "location",
    prompt: "Which location or area do you prefer?",
  },
  {
    id: "budget",
    prompt: "What is your budget range?",
  },
  {
    id: "propertyType",
    prompt: "Property type? (1BHK / 2BHK / 3BHK / Villa / Plot / Commercial)",
    suggestions: ["1BHK", "2BHK", "3BHK", "Villa", "Plot", "Commercial"],
  },
  {
    id: "timeline",
    prompt: "When are you planning to finalize? (Immediate / 1–3 months / Just exploring)",
    suggestions: ["Immediate", "1-3 months", "Just exploring"],
  },
];

type Property = {
  id: string;
  title: string;
  location: string;
  city: string;
  transactionType: "Buy" | "Rent";
  propertyType: string;
  priceDisplay: string;
  priceValue: number;
  benefit: string;
};

const propertyCatalog: Property[] = [
  {
    id: "andheri-sunshine",
    title: "Sunshine Heights, Andheri West",
    location: "DN Nagar, Andheri West",
    city: "Mumbai",
    transactionType: "Buy",
    propertyType: "2BHK",
    priceDisplay: "₹1.45 Cr",
    priceValue: 14500000,
    benefit: "Ready-to-move, 5 min walk to DN Nagar Metro",
  },
  {
    id: "powai-lakeview",
    title: "Lakeview Residency, Powai",
    location: "Hiranandani Gardens, Powai",
    city: "Mumbai",
    transactionType: "Buy",
    propertyType: "3BHK",
    priceDisplay: "₹2.10 Cr",
    priceValue: 21000000,
    benefit: "Premium tower, lake-facing deck, OC received",
  },
  {
    id: "thane-riviera",
    title: "Riviera Greens, Thane W",
    location: "Ghodbunder Road, Thane",
    city: "Mumbai",
    transactionType: "Buy",
    propertyType: "2BHK",
    priceDisplay: "₹1.10 Cr",
    priceValue: 11000000,
    benefit: "Clubhouse with pool, under-construction with flexible payment",
  },
  {
    id: "bandra-gateway",
    title: "Gateway Enclave, Bandra East",
    location: "BKC Connector, Bandra",
    city: "Mumbai",
    transactionType: "Rent",
    propertyType: "3BHK",
    priceDisplay: "₹1.85 L/month",
    priceValue: 185000,
    benefit: "Fully-furnished, next to metro station",
  },
  {
    id: "whitefield-skyline",
    title: "Skyline Meridian, Whitefield",
    location: "Hope Farm Junction, Whitefield",
    city: "Bengaluru",
    transactionType: "Buy",
    propertyType: "3BHK",
    priceDisplay: "₹1.20 Cr",
    priceValue: 12000000,
    benefit: "New launch, 80% open space, near upcoming metro",
  },
  {
    id: "ecity-tech",
    title: "TechPark Residency, Electronic City",
    location: "Phase 1, Electronic City",
    city: "Bengaluru",
    transactionType: "Rent",
    propertyType: "2BHK",
    priceDisplay: "₹38,000/month",
    priceValue: 38000,
    benefit: "Gated society, shuttle to major IT parks",
  },
  {
    id: "gurgaon-dlfcrest",
    title: "DLF Crest, Sector 54",
    location: "Golf Course Road, Sector 54",
    city: "Gurgaon",
    transactionType: "Buy",
    propertyType: "4BHK",
    priceDisplay: "₹4.25 Cr",
    priceValue: 42500000,
    benefit: "Luxurious residence, clubhouse + golf view",
  },
  {
    id: "noida-azure",
    title: "Azure Suites, Sector 150",
    location: "Sports City, Sector 150",
    city: "Noida",
    transactionType: "Buy",
    propertyType: "2BHK",
    priceDisplay: "₹95 Lakh",
    priceValue: 9500000,
    benefit: "Ready to move, adjacent to Noida-Greater Noida Expressway",
  },
  {
    id: "hyderabad-hills",
    title: "Hillcrest Villas, Gachibowli",
    location: "Financial District, Gachibowli",
    city: "Hyderabad",
    transactionType: "Buy",
    propertyType: "Villa",
    priceDisplay: "₹3.30 Cr",
    priceValue: 33000000,
    benefit: "Triplex villa, private garden, near Wipro campus",
  },
  {
    id: "navimumbai-harbour",
    title: "Harbour View, Seawoods",
    location: "Palm Beach Road, Seawoods",
    city: "Navi Mumbai",
    transactionType: "Rent",
    propertyType: "2BHK",
    priceDisplay: "₹45,000/month",
    priceValue: 45000,
    benefit: "Sea-facing balconies, walkable to Seawoods Grand Central",
  },
];

const followUpDelayMs = 45000;

const normalizeText = (value: string) => value.trim().toLowerCase();

const generateId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

const CRORE = 10000000;
const LAKH = 100000;

const extractBudgetRange = (raw: string) => {
  const text = raw.toLowerCase();
  if (!text) {
    return { min: 0, max: Number.POSITIVE_INFINITY };
  }

  if (text.includes("no limit")) {
    return { min: 0, max: Number.POSITIVE_INFINITY };
  }

  const numberTokens = text
    .replace(/[,₹]/g, "")
    .match(/\d+(?:\.\d+)?\s*(?:cr|crore|lac|lakh|l|k)?/g);

  if (!numberTokens || numberTokens.length === 0) {
    return { min: 0, max: Number.POSITIVE_INFINITY };
  }

  const parsed = numberTokens.map((token) => {
    const match = token.match(/(\d+(?:\.\d+)?)(?:\s*(cr|crore|lac|lakh|l|k))?/);
    if (!match) return NaN;
    const value = parseFloat(match[1]);
    const unit = match[2]?.toLowerCase();
    if (!unit) {
      return value;
    }
    if (unit === "cr" || unit === "crore") {
      return value * CRORE;
    }
    if (unit === "l" || unit === "lac" || unit === "lakh") {
      return value * LAKH;
    }
    if (unit === "k") {
      return value * 1000;
    }
    return value;
  });

  const numbers = parsed.filter((num) => Number.isFinite(num));
  if (numbers.length === 0) {
    return { min: 0, max: Number.POSITIVE_INFINITY };
  }

  const min = Math.min(...numbers);
  const max = Math.max(...numbers);

  if (text.includes("above") || text.includes("plus") || text.includes("more")) {
    return { min: max, max: Number.POSITIVE_INFINITY };
  }

  if (text.includes("under") || text.includes("upto") || text.includes("up to") || text.includes("less")) {
    return { min: 0, max };
  }

  if (numbers.length === 1) {
    return { min: 0, max };
  }

  return { min, max };
};

const computePropertyScore = (
  property: Property,
  answers: Partial<Record<QuestionId, string>>
) => {
  let score = 0;
  const { transactionType, location, propertyType, budget } = answers;

  if (transactionType && property.transactionType.toLowerCase() === transactionType.toLowerCase()) {
    score += 3;
  }

  if (propertyType && property.propertyType.toLowerCase() === propertyType.toLowerCase()) {
    score += 2;
  }

  if (location) {
    const normalizedLocation = location.toLowerCase();
    const propertyLocation = `${property.location} ${property.city}`.toLowerCase();
    if (propertyLocation.includes(normalizedLocation)) {
      score += 3;
    } else {
      const locationTokens = normalizedLocation.split(/,|\s|-/).filter(Boolean);
      const matchedToken = locationTokens.find((token) => propertyLocation.includes(token));
      if (matchedToken) {
        score += 1.5;
      }
    }
  }

  if (budget) {
    const { min, max } = extractBudgetRange(budget);
    const withinRange = property.priceValue >= min && property.priceValue <= max;
    if (withinRange) {
      score += 2.5;
    } else if (property.priceValue < min) {
      score += 0.5;
    }
  }

  return score;
};

const getMatchingProperties = (
  answers: Partial<Record<QuestionId, string>>
): Property[] => {
  const scored = propertyCatalog
    .map((property) => ({
      property,
      score: computePropertyScore(property, answers),
    }))
    .filter(({ score }) => score > 0.4);

  if (scored.length === 0) {
    return propertyCatalog.slice(0, 3);
  }

  const { budget } = answers;
  const budgetRange = budget ? extractBudgetRange(budget) : undefined;

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      if (budgetRange) {
        const diffA = Math.abs(a.property.priceValue - budgetRange.max);
        const diffB = Math.abs(b.property.priceValue - budgetRange.max);
        return diffA - diffB;
      }
      return a.property.priceValue - b.property.priceValue;
    })
    .slice(0, 3)
    .map(({ property }) => property);
};

type ConversationStage =
  | "intro"
  | "questionnaire"
  | "awaitingDecision"
  | "siteScheduled"
  | "closed";

export default function Home() {
  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: generateId(),
      role: "agent",
      text: "Hi 👋 Welcome! I’ll help you find the best property.\nLet’s start with a few quick questions.",
      createdAt: Date.now(),
    },
  ]);
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string>>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(-1);
  const [stage, setStage] = useState<ConversationStage>("intro");
  const [inputValue, setInputValue] = useState("");
  const [followUpScheduled, setFollowUpScheduled] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const followUpTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (stage === "intro") {
      const timer = setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "agent",
            text: questionFlow[0].prompt,
            createdAt: Date.now(),
          },
        ]);
        setCurrentQuestionIndex(0);
        setStage("questionnaire");
      }, 900);
      return () => clearTimeout(timer);
    }
    return () => undefined;
  }, [stage]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (followUpTimerRef.current) {
        clearTimeout(followUpTimerRef.current);
      }
    };
  }, []);

  const currentQuestion = useMemo(() => {
    if (currentQuestionIndex < 0) return undefined;
    return questionFlow[currentQuestionIndex] ?? undefined;
  }, [currentQuestionIndex]);

  const scheduleAgentMessage = (text: string, delay = 800) => {
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "agent",
          text,
          createdAt: Date.now(),
        },
      ]);
    }, delay);
  };

  const handleFollowUp = useCallback(() => {
    if (followUpScheduled || stage !== "awaitingDecision" || followUpTimerRef.current) {
      return;
    }
    followUpTimerRef.current = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "agent",
          text: "Just checking in 😊\nLet me know if you’d like a site visit or updated options.",
          createdAt: Date.now(),
        },
      ]);
      setFollowUpScheduled(true);
      followUpTimerRef.current = null;
    }, followUpDelayMs);
  }, [followUpScheduled, stage]);

  useEffect(() => {
    if (stage === "awaitingDecision") {
      if (followUpScheduled) {
        setFollowUpScheduled(false);
      }
      handleFollowUp();
    } else if (followUpTimerRef.current) {
      clearTimeout(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
  }, [stage, handleFollowUp, followUpScheduled]);

  const summarizeRequirement = (
    collected: Partial<Record<QuestionId, string>>
  ) => {
    const type = collected.propertyType ?? "property";
    const loc = collected.location ?? "preferred area";
    const budget = collected.budget?.trim();
    const intent = collected.transactionType ?? "Buy";
    const budgetPhrase = budget
      ? /\b(under|below|upto|up to|within|around|less)/i.test(budget)
        ? budget
        : `around ${budget}`
      : "";
    const intentPhrase = (() => {
      const value = intent.toLowerCase();
      if (value === "buy") return "for buying";
      if (value === "rent") return "for renting";
      return `for ${value}`;
    })();
    const requirementLine = `So you’re looking for a ${type} in ${loc}${
      budgetPhrase ? ` ${budgetPhrase}` : ""
    }`;
    return `Perfect 👍\n${requirementLine} ${intentPhrase}.`;
  };

  const describeProperties = (list: Property[]) => {
    if (list.length === 0) {
      return "I couldn’t find a close match yet, but I’ll source fresh options right away.";
    }

    const lines = list.map((item, index) => {
      return `${index + 1}. ${item.title} (${item.city}) – ${item.priceDisplay} · ${item.benefit}`;
    });

    return [
      "Here are the best options matching your requirement 👇",
      ...lines,
    ].join("\n");
  };

  const handleSiteVisitEnquiry = (userMessage: string) => {
    const text = normalizeText(userMessage);

    if (followUpTimerRef.current) {
      clearTimeout(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
    if (followUpScheduled) {
      setFollowUpScheduled(false);
    }

    if (/(visit|site|book|schedule|come|yes|sure|ok|okay|ya|haan)/.test(text)) {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "agent",
          text: "Fantastic! I’ll block a site visit slot. What day and time suits you?",
          createdAt: Date.now(),
        },
      ]);
      setStage("siteScheduled");
      return;
    }

    if (/(later|not now|maybe|after|busy)/.test(text)) {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "agent",
          text: "Bilkul, main note kar leta hoon. I’ll follow up with you soon with fresh updates.",
          createdAt: Date.now(),
        },
      ]);
      handleFollowUp();
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: generateId(),
        role: "agent",
        text: "Sure, happy to help. Would you like me to share more details or plan a visit?",
        createdAt: Date.now(),
      },
    ]);
    handleFollowUp();
  };

  const handleSubmit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: generateId(),
        role: "user",
        text: trimmed,
        createdAt: Date.now(),
      },
    ]);

    setInputValue("");

    if (stage === "questionnaire" && currentQuestion) {
      const updatedAnswers = {
        ...answers,
        [currentQuestion.id]: trimmed,
      };
      setAnswers(updatedAnswers);

      const nextIndex = currentQuestionIndex + 1;
      if (nextIndex < questionFlow.length) {
        setCurrentQuestionIndex(nextIndex);
        scheduleAgentMessage(questionFlow[nextIndex].prompt);
      } else {
        setCurrentQuestionIndex(-1);

        const summary = summarizeRequirement(updatedAnswers);
        const matches = getMatchingProperties(updatedAnswers);
        const recommendationText = describeProperties(matches);

        scheduleAgentMessage(summary, 900);
        scheduleAgentMessage(recommendationText, 2000);
        scheduleAgentMessage(
          "Would you like to schedule a site visit or get more details on any option?",
          3100
        );

        setFollowUpScheduled(false);
        setStage("awaitingDecision");
      }

      return;
    }

    if (stage === "awaitingDecision") {
      handleSiteVisitEnquiry(trimmed);
      return;
    }

    if (stage === "siteScheduled") {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "agent",
          text: "Great, I’ll send you a calendar invite shortly. Anything else you’d like to know?",
          createdAt: Date.now(),
        },
      ]);
      setStage("closed");
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: generateId(),
        role: "agent",
        text: "Sure, main yahin hoon help ke liye. Shall we pick a site visit slot?",
        createdAt: Date.now(),
      },
    ]);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-10">
        <header className="mb-6 flex flex-col gap-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">India Realty Assist</h1>
          <p className="text-sm text-slate-300 sm:text-base">
            Friendly Hinglish property consultant helping you shortlist, visit, and close the perfect home.
          </p>
        </header>

        <section className="flex flex-1 flex-col rounded-2xl border border-white/10 bg-white/5 backdrop-blur">
          <div className="flex-1 space-y-4 overflow-y-auto p-6" role="log" aria-live="polite">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex w-full ${
                  message.role === "agent" ? "justify-start" : "justify-end"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm sm:text-base ${
                    message.role === "agent"
                      ? "bg-emerald-500/10 text-emerald-100"
                      : "bg-emerald-400 text-slate-950"
                  } shadow-lg shadow-black/20`}
                >
                  {message.text}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <div className="border-t border-white/10 bg-slate-950/80 p-4">
            {currentQuestion?.suggestions && stage === "questionnaire" ? (
              <div className="mb-4 flex flex-wrap gap-2">
                {currentQuestion.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    className="rounded-full border border-emerald-300/60 bg-emerald-300/10 px-4 py-1.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-300/20"
                    onClick={() => handleSubmit(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}

            {stage === "awaitingDecision" && (
              <div className="mb-4 flex flex-wrap gap-2">
                <button
                  className="rounded-full border border-emerald-300/60 bg-emerald-400 px-4 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
                  onClick={() => handleSubmit("Yes, let’s book a visit")}
                >
                  Book site visit
                </button>
                <button
                  className="rounded-full border border-emerald-300/60 bg-transparent px-4 py-1.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-300/20"
                  onClick={() => handleSubmit("Can you share more details first?")}
                >
                  Need more info
                </button>
              </div>
            )}

            <form
              className="flex items-center gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                handleSubmit(inputValue);
              }}
            >
              <input
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Type your reply..."
                className="flex-1 rounded-full border border-white/10 bg-slate-900/60 px-4 py-2 text-sm text-slate-100 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/40 sm:text-base"
              />
              <button
                type="submit"
                className="rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
                disabled={!inputValue.trim()}
              >
                Send
              </button>
            </form>
          </div>
        </section>

        <footer className="mt-6 text-xs text-slate-500 sm:text-sm">
          © {new Date().getFullYear()} India Realty Assist · Serving Mumbai, Bengaluru, NCR & more.
        </footer>
      </div>
    </main>
  );
}
