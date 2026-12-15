export interface LegalSection {
  id: string;
  heading: string;
  body: string;
}

export interface LegalDocumentData {
  slug: string;
  title: string;
  version: string;
  effective_date: string;
  published_at: string;
  summary: string;
  sections: LegalSection[];
  relatedSlugs: string[];
}

export const LEGAL_CONTACT_CONFIG = {
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ||
    "[Support Email — Configure NEXT_PUBLIC_SUPPORT_EMAIL]",
  legalEmail:
    process.env.NEXT_PUBLIC_LEGAL_EMAIL ||
    "[Legal Enquiries Email — Configure NEXT_PUBLIC_LEGAL_EMAIL]",
  grievancePlaceholder:
    "[Grievance Officer Name & Contact — To be designated prior to public launch]",
};

export const DEFAULT_LEGAL_DOCUMENTS: Record<string, LegalDocumentData> = {
  "terms-and-conditions": {
    slug: "terms-and-conditions",
    title: "Terms & Conditions",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Governs your access to and use of TRADEVERSE as a virtual financial simulation, educational, and entertainment platform. Accepting these Terms does not create any real financial, banking, brokerage, or investment relationship.",
    relatedSlugs: [
      "privacy-policy",
      "financial-disclaimer",
      "virtual-money-policy",
      "risk-disclosure",
    ],
    sections: [
      {
        id: "introduction",
        heading: "1. Introduction and Acceptance",
        body: "Welcome to TRADEVERSE. By creating an account or accessing the platform, you agree to be bound by these Terms & Conditions (implementation draft pending qualified Indian legal review). Accepting these Terms does not create a real-world financial, banking, brokerage, fiduciary, or investment advisory relationship between you and TRADEVERSE.",
      },
      {
        id: "description-eligibility",
        heading: "2. Platform Description and Eligibility",
        body: "TRADEVERSE is an India-first online virtual financial simulation, trading education, virtual banking, business empire, and social gaming platform. You must meet the minimum legal age required to enter into binding terms in your jurisdiction (or obtain verifiable parental/guardian consent where required by applicable law).",
      },
      {
        id: "account-security",
        heading: "3. Account Creation and Account Security",
        body: "Authentication is managed via Supabase Auth. You are responsible for maintaining the confidentiality of your password and session credentials and for all activity under your account. Never share your credentials or impersonate another user or administrator.",
      },
      {
        id: "user-responsibilities",
        heading: "4. User Responsibilities",
        body: "You agree to use TRADEVERSE solely for lawful educational, simulation, and entertainment purposes, to provide accurate onboarding information, and to respect community standards and platform rules.",
      },
      {
        id: "virtual-simulation",
        heading: "5. Virtual Financial Simulation",
        body: "TRADEVERSE is NOT a stockbroker, bank, investment adviser, portfolio manager, asset management company, securities exchange, real-money trading platform, or deposit-taking/lending institution. All activities inside the platform are simulated.",
      },
      {
        id: "virtual-money-assets",
        heading: "6. Virtual Money and Virtual Assets",
        body: "Every new player starts with ₹0.00 in virtual INR. All balances, profits, losses, properties, businesses, and rewards displayed with the ₹ symbol are fictional in-game units with zero real-world monetary value. They cannot be purchased with real money, withdrawn, transferred to real bank accounts, or redeemed for cash.",
      },
      {
        id: "simulated-trading",
        heading: "7. Simulated Trading Activities",
        body: "Orders placed in the Trading Arena (such as XAUINR, XAGINR, NIFTY50, RELIANCE, or USDINR) are executed solely against a server-side simulated trading engine using practice or illustrative market data. No real securities or commodities orders are ever routed or executed.",
      },
      {
        id: "virtual-bank-loans",
        heading: "8. Virtual Bank and Loan Simulation",
        body: "TRADEVERSE Bank is a simulated game module. Virtual loans, eligibility assessments, instalment schedules, and credit scores (0–1000) are fictional mechanics that do not represent real debt, credit reporting, or regulated lending.",
      },
      {
        id: "virtual-businesses",
        heading: "9. Virtual Businesses and Property Ownership",
        body: "Properties, cafes, retail stores, tech firms, and marketplace items acquired in TRADEVERSE exist exclusively as database records within the game economy and confer no real-world property or equity rights.",
      },
      {
        id: "progression-rewards",
        heading: "10. XP, Achievements, Rankings and Rewards",
        body: "Experience Points (XP), levels, player titles, reputation scores, missions, achievements, and leaderboard positions are virtual progression metrics calculated from server-verified game actions.",
      },
      {
        id: "ugc-community",
        heading: "11. User-Generated Content and Community Behaviour",
        body: "You are responsible for posts, comments, clubs, and shared trade analyses you publish. User-generated opinions are not official TRADEVERSE recommendations. By posting, you grant TRADEVERSE a non-exclusive licence to display your content within the platform.",
      },
      {
        id: "prohibited-activities",
        heading: "12. Prohibited Activities",
        body: "You must not attempt to exploit bugs, manipulate leaderboards, bypass server-side financial checks, automate spam, solicit real-money transfers, sell virtual accounts/assets for cash, harass users, or post deceptive financial claims.",
      },
      {
        id: "suspension-termination",
        heading: "13. Account Suspension and Termination",
        body: "Authorized administrators may restrict, suspend, or ban accounts that violate these Terms or Community Guidelines, with actions logged in the Admin Audit Centre. You may also request account deletion.",
      },
      {
        id: "availability-maintenance",
        heading: "14. Platform Availability and Maintenance",
        body: "TRADEVERSE is provided on an as-available basis. Market data feeds, scheduled business cycles, or platform features may experience downtime, delays, or maintenance without prior notice.",
      },
      {
        id: "third-party",
        heading: "15. Third-Party Services and External Links",
        body: "TRADEVERSE relies on infrastructure providers such as Supabase and hosting services. External links or third-party data references are governed by their respective terms.",
      },
      {
        id: "intellectual-property",
        heading: "16. Intellectual Property",
        body: "All TRADEVERSE branding, logos, UI design, software code, and original educational content remain the property of TRADEVERSE or its licensors, as detailed in our Intellectual Property Policy.",
      },
      {
        id: "limitation-liability",
        heading: "17. Limitation of Liability",
        body: "Subject to applicable law and without excluding any non-waivable statutory rights, TRADEVERSE shall not be liable for indirect, incidental, or consequential damages arising from your use of this free simulation platform or any real-world financial decisions you make independently.",
      },
      {
        id: "indemnification",
        heading: "18. Indemnification",
        body: "To the extent permitted by applicable law, you agree to indemnify TRADEVERSE against claims arising from your unlawful use of the platform, violation of these Terms, or infringement of third-party rights.",
      },
      {
        id: "changes-terms",
        heading: "19. Changes to the Platform and Terms",
        body: "We may update game rules or these Terms. Material updates to legal policies are versioned with an effective date, and renewed acceptance may be required.",
      },
      {
        id: "governing-law",
        heading: "20. Governing Law and Jurisdiction",
        body: "These Terms are intended to be governed by the laws of India, subject to final confirmation of the operating legal entity and jurisdiction prior to public launch.",
      },
      {
        id: "contact-grievance",
        heading: "21. Contact and Grievance Procedures",
        body: `For support or legal enquiries, please use the configured contact channels: Support (${LEGAL_CONTACT_CONFIG.supportEmail}), Legal (${LEGAL_CONTACT_CONFIG.legalEmail}), and Grievance Officer (${LEGAL_CONTACT_CONFIG.grievancePlaceholder}).`,
      },
    ],
  },

  "privacy-policy": {
    slug: "privacy-policy",
    title: "Privacy Policy",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Explains what data TRADEVERSE actually collects via Supabase Auth and PostgreSQL, why it is collected, what is public vs. private, and how you can manage or delete your data.",
    relatedSlugs: [
      "terms-and-conditions",
      "cookie-policy",
      "community-guidelines",
    ],
    sections: [
      {
        id: "data-collected",
        heading: "1. Information We Collect",
        body: "Based on the active application architecture, TRADEVERSE collects: (a) Account email and authentication identifiers via Supabase Auth; (b) Profile details you provide during onboarding (username, display name, optional bio, optional avatar, trading experience level, market interests); (c) Virtual financial records (central wallet balances, double-entry ledger transactions, virtual loan applications, repayments, credit scores); (d) Simulated trading orders, positions, execution logs, and private trading journal entries; (e) Academy progress, quiz attempts, missions, achievements, and empire assets; (f) Community posts, comments, reactions, club memberships, and reports; (g) Consent timestamps and policy versions; and (h) Standard server/security logs.",
      },
      {
        id: "why-collected",
        heading: "2. Why Each Category Is Collected",
        body: "We use this data to authenticate your session, initialize your ₹0.00 simulation profile, validate virtual transactions server-side, compute portfolio analytics and leaderboards, deliver notifications, moderate community abuse, and maintain an immutable audit trail.",
      },
      {
        id: "public-vs-private",
        heading: "3. Public vs. Private Information",
        body: "Publicly visible (when your profile is set to public): username, display name, avatar, bio, level, title, achievements, verified summary trading stats, owned empire counts, shared analyses, and public posts. Strictly private: your email address, central wallet ledger details, virtual bank loan records, detailed trading psychology analytics (private by default), and password (handled solely by Supabase Auth and never exposed).",
      },
      {
        id: "infrastructure-sharing",
        heading: "4. Infrastructure & Service Providers",
        body: "Application data and authentication are hosted and processed using Supabase (PostgreSQL, Auth, and Storage) and our web hosting provider (such as Vercel). We do not sell your personal information.",
      },
      {
        id: "retention-deletion",
        heading: "5. Data Retention and Account Deletion",
        body: "We retain your account and simulation records while your account is active. You may request account deletion, which initiates account deactivation and removal/anonymization of personal profile data subject to any legal or audit retention obligations.",
      },
      {
        id: "security-limitations",
        heading: "6. Security Practices and Limitations",
        body: "TRADEVERSE enforces Row Level Security (RLS) in Supabase PostgreSQL, server-side validation for financial mutations, and role-based admin access control. However, no internet system can guarantee absolute security or zero risk of data incidents.",
      },
      {
        id: "rights-grievance",
        heading: "7. Your Rights and Privacy Contact",
        body: `You may update your profile settings, export/review your ledger history in-app, or contact us regarding privacy enquiries or grievances at ${LEGAL_CONTACT_CONFIG.legalEmail} or ${LEGAL_CONTACT_CONFIG.grievancePlaceholder}.`,
      },
    ],
  },

  "financial-disclaimer": {
    slug: "financial-disclaimer",
    title: "Financial Disclaimer",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "TRADEVERSE is designed exclusively as a virtual financial simulation and entertainment environment. Nothing on this platform constitutes financial, investment, trading, or banking advice.",
    relatedSlugs: [
      "risk-disclosure",
      "virtual-money-policy",
      "terms-and-conditions",
    ],
    sections: [
      {
        id: "core-statement",
        heading: "1. Core Non-Advisory Statement",
        body: "TRADEVERSE is designed exclusively as a virtual financial simulation and entertainment environment. Nothing available on this platform should be interpreted as financial advice, investment advice, trading recommendations, banking advice or a recommendation to buy or sell any financial instrument.",
      },
      {
        id: "no-personalized-advice",
        heading: "2. Not a Financial Adviser or Broker",
        body: "TRADEVERSE is not a SEBI-registered investment adviser, research analyst, stockbroker, bank, or portfolio manager. We do not provide personalized investment recommendations, and user-generated shared analyses represent individual opinions only.",
      },
      {
        id: "no-guarantees",
        heading: "3. No Guarantees of Performance or Outcomes",
        body: "Simulated trading results do not predict actual market performance. No strategy, indicator (EMA, SMA, RSI, Bollinger Bands), chart pattern, Academy lesson, or signal guarantees financial success or profitable trading in real markets.",
      },
      {
        id: "data-limitations",
        heading: "4. Market Data Limitations",
        body: "Historical, delayed, illustrative, or synthetic practice market data (including XAUINR, XAGINR, NIFTY50, RELIANCE, and USDINR) may be simplified, inaccurate, incomplete, or temporarily unavailable. TRADEVERSE does not guarantee that platform content is current or suitable for any real-world financial decision.",
      },
      {
        id: "real-decisions",
        heading: "5. Real-World Financial Decisions",
        body: "Any real-world financial, investment, tax, or borrowing decision you make is entirely outside the scope of TRADEVERSE. Always consult a qualified, regulated financial professional before committing real capital.",
      },
    ],
  },

  "virtual-money-policy": {
    slug: "virtual-money-policy",
    title: "Virtual Money Policy",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "All currency values (₹) displayed in TRADEVERSE are fictional in-game simulation units with no real-world monetary value.",
    relatedSlugs: [
      "financial-disclaimer",
      "terms-and-conditions",
      "responsible-gaming",
    ],
    sections: [
      {
        id: "fictional-currency",
        heading: "1. Fictional In-Platform Currency Only",
        body: "All money displayed in TRADEVERSE — including virtual wallet balances, virtual bank deposits, virtual loans, trading capital, simulated profits and losses, business income, property valuations, net worth, and mission rewards — is fictional, simulated, and strictly for in-platform gameplay.",
      },
      {
        id: "no-monetary-value",
        heading: "2. Zero Real-World Monetary Value",
        body: "Virtual INR (₹) values in TRADEVERSE are NOT real Indian Rupees or any legal tender. They do not represent a bank deposit or financial asset, cannot be withdrawn, cannot be transferred to real bank accounts, cannot be exchanged for cash, cannot be redeemed for goods or services, and cannot be sold or traded between users for monetary value.",
      },
      {
        id: "no-real-purchases",
        heading: "3. No Real-Money Deposits or Cash Prizes",
        body: "TRADEVERSE does not allow real-money purchases of virtual currency or simulated trading capital, and does not offer cash prizes or redeemable real-world financial rewards.",
      },
      {
        id: "economy-adjustments",
        heading: "4. Game Economy Adjustments",
        body: "Virtual balances and economy parameters may be adjusted, rebalanced, or reset for new seasons in accordance with disclosed game rules and audited administrative controls.",
      },
    ],
  },

  "risk-disclosure": {
    slug: "risk-disclosure",
    title: "Risk Disclosure",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Understand the critical differences between simulated practice trading and real-world financial markets where real capital is at risk.",
    relatedSlugs: [
      "financial-disclaimer",
      "virtual-money-policy",
      "responsible-gaming",
    ],
    sections: [
      {
        id: "simulation-vs-reality",
        heading: "1. Simulated Trading vs. Real Markets",
        body: "Simulated trading inside TRADEVERSE is not identical to actual trading. Real financial markets involve genuine capital risk, liquidity constraints, slippage, emotional pressure, taxes, and regulatory rules that a simulation only approximates.",
      },
      {
        id: "no-future-promise",
        heading: "2. Past or Virtual Results Do Not Predict Future Returns",
        body: "Virtual profits inside TRADEVERSE do not imply future real-world profits, and simulated losses do not represent actual financial losses. High win rates in a practice environment can create unrealistic expectations if applied carelessly to real markets.",
      },
      {
        id: "core-warning",
        heading: "3. Essential Warning",
        body: "Never invest or trade real money based solely on your performance, experience, or results inside TRADEVERSE.",
      },
    ],
  },

  "responsible-gaming": {
    slug: "responsible-gaming",
    title: "Responsible Gaming Policy",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "TRADEVERSE is designed for healthy, educational entertainment without manipulative mechanics or real-money pressure.",
    relatedSlugs: ["risk-disclosure", "community-guidelines", "privacy-policy"],
    sections: [
      {
        id: "healthy-play",
        heading: "1. Balanced Engagement",
        body: "TRADEVERSE is intended for entertainment and financial literacy simulation. Take regular breaks, avoid excessive screen time, and treat virtual wealth strictly as a game score — never as real wealth.",
      },
      {
        id: "avoid-real-harm",
        heading: "2. Keep Gameplay Separate from Real Finances",
        body: "Do not borrow or spend real money to imitate virtual gameplay, do not chase virtual losses compulsively, and do not misrepresent virtual achievements or leaderboard ranks as real-world financial success.",
      },
      {
        id: "account-controls",
        heading: "3. Account Controls and Support",
        body: `If you wish to step back from the platform, you may sign out, adjust profile visibility, or request account suspension/deletion through ${LEGAL_CONTACT_CONFIG.supportEmail}.`,
      },
    ],
  },

  "community-guidelines": {
    slug: "community-guidelines",
    title: "Community Guidelines",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Standards for respectful, safe, and honest participation across the Social Hub, Clubs, and Shared Analyses.",
    relatedSlugs: ["terms-and-conditions", "responsible-gaming", "privacy-policy"],
    sections: [
      {
        id: "prohibited-conduct",
        heading: "1. Prohibited Conduct",
        body: "The following are strictly prohibited: fraud and impersonation; financial scams or guaranteed-return claims; requesting real-money transfers; attempting to sell virtual accounts or assets for cash; sharing sensitive personal information (doxxing); harassment or threats; spam; unauthorized copyrighted material; and fake performance claims.",
      },
      {
        id: "moderation-appeals",
        heading: "2. Reporting, Moderation and Appeals",
        body: "Players can report posts or profiles via the Social Hub. Community Moderators and Support Admins review reports and may hide content, issue warnings, restrict social privileges, or suspend accounts. Every moderation action is logged, and users may contact support to appeal.",
      },
    ],
  },

  "cookie-policy": {
    slug: "cookie-policy",
    title: "Cookie Policy",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Explains how TRADEVERSE uses essential authentication/security cookies and optional preference controls.",
    relatedSlugs: ["privacy-policy", "terms-and-conditions"],
    sections: [
      {
        id: "essential-cookies",
        heading: "1. Essential Authentication & Security Cookies",
        body: "TRADEVERSE uses strictly necessary cookies managed by Supabase SSR (`@supabase/ssr`) and Next.js to keep you signed in securely, refresh authentication tokens, and protect routes via session verification.",
      },
      {
        id: "preference-analytics",
        heading: "2. Preference & Optional Cookies",
        body: "Preference storage (such as your Cookie Preferences choice) remembers your UI consent. Optional analytics or advertising cookies are NOT activated unless explicitly enabled and consented to via the Cookie Preferences dialog.",
      },
    ],
  },

  "intellectual-property": {
    slug: "intellectual-property",
    title: "Intellectual Property Policy",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Covers TRADEVERSE brand assets, software, user-generated content licensing, and copyright/trademark notices.",
    relatedSlugs: ["terms-and-conditions", "community-guidelines"],
    sections: [
      {
        id: "platform-ip",
        heading: "1. TRADEVERSE Platform Assets",
        body: "The TRADEVERSE name, symbolic logo, user interface design, software architecture, original Academy lessons, and game mechanics are protected intellectual property. Third-party libraries (such as Lightweight Charts, Lucide, Next.js, and Supabase) remain subject to their respective open-source or commercial licences.",
      },
      {
        id: "user-ip",
        heading: "2. User-Generated Content",
        body: "You retain ownership of original text posts, trading journal notes, and market analyses you lawfully create, subject to a non-exclusive licence allowing TRADEVERSE to host and display public content on the platform.",
      },
      {
        id: "complaints",
        heading: "3. Copyright & Trademark Complaints",
        body: `If you believe content on TRADEVERSE infringes your intellectual property rights, please submit a detailed notice to ${LEGAL_CONTACT_CONFIG.legalEmail}.`,
      },
    ],
  },

  about: {
    slug: "about",
    title: "About TRADEVERSE",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "A virtual world to trade, learn, build, and grow — designed around India-first INR financial simulation.",
    relatedSlugs: ["how-it-works", "financial-disclaimer", "virtual-money-policy"],
    sections: [
      {
        id: "mission",
        heading: "1. What Is TRADEVERSE?",
        body: "TRADEVERSE combines professional trading software ergonomics, a virtual bank, a business empire builder, structured financial education, and a social community into one interconnected India-first simulation.",
      },
      {
        id: "zero-start",
        heading: "2. Why Everyone Starts at ₹0.00",
        body: "Instead of giving away unlimited fake cash, TRADEVERSE teaches discipline: learn market basics in the Academy, pass your risk quiz, qualify for Tradeverse Bank credit, trade responsibly, repay loans, and compound your net worth.",
      },
    ],
  },

  "how-it-works": {
    slug: "how-it-works",
    title: "How TRADEVERSE Works",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Step-by-step guide to the connected TRADEVERSE economy: Academy → Bank → Trading Arena → Empire → Social.",
    relatedSlugs: ["about", "virtual-money-policy", "risk-disclosure"],
    sections: [
      {
        id: "step-1",
        heading: "1. Learn & Qualify",
        body: "Complete Financial Academy lessons and pass the Bank Readiness Assessment to build your eligibility score.",
      },
      {
        id: "step-2",
        heading: "2. Unlock Virtual Capital & Trade",
        body: "Apply for a Starter Micro Trading Loan at Tradeverse Bank. Funds disburse into your Central Wallet so you can trade XAUINR, NIFTY50, and USDINR with Stop Loss and Take Profit.",
      },
      {
        id: "step-3",
        heading: "3. Repay, Build Credit & Expand Your Empire",
        body: "Repay loan instalments on time to raise your 0–1000 credit score, unlock higher tiers, purchase Indian properties and virtual businesses, and climb the verified Billionaires Board.",
      },
    ],
  },

  "help-support": {
    slug: "help-support",
    title: "Help & Support",
    version: "1.0.0",
    effective_date: "2026-12-15",
    published_at: "2026-12-15T00:00:00Z",
    summary:
      "Support channels, account assistance, and grievance procedures for TRADEVERSE.",
    relatedSlugs: ["responsible-gaming", "community-guidelines", "privacy-policy"],
    sections: [
      {
        id: "support-channels",
        heading: "1. Official Support & Legal Channels",
        body: `Support Email: ${LEGAL_CONTACT_CONFIG.supportEmail} | Legal Enquiries: ${LEGAL_CONTACT_CONFIG.legalEmail} | Grievance Officer: ${LEGAL_CONTACT_CONFIG.grievancePlaceholder}.`,
      },
      {
        id: "common-questions",
        heading: "2. Common Questions",
        body: "Why is my balance ₹0.00? Every player starts at ₹0.00; complete 2 Academy lessons and the Bank Quiz to unlock your first virtual loan. Can I withdraw virtual INR? No — all funds are strictly simulated.",
      },
    ],
  },
};
