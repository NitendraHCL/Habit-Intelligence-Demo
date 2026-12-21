/**
 * Demo Action Plan content.
 *
 * The wording, names and campaigns are made up for the demo. The figures are
 * not typed in here: they are passed in as `PlanFacts`, computed from the same
 * dummy data the dashboards show (see lib/action-plan/facts.ts), so a number
 * quoted in a plan is the number on the page it cites.
 *
 * Field lengths follow the spec: title ≤ 58 chars, heroNumber ≤ 6,
 * numberLabel ≤ 55, detail ≤ 160. checkPlanLengths() below enforces them.
 */

/** How many plans the demo carries. */
export const PLAN_COUNT = 3;

/** The period every figure covers: the demo's data window. */
export const DATE_RANGE = "1 January 2024 to 10 April 2026";

/** Figures quoted in the plans. All counts; the plan text derives the shares. */
export type PlanFacts = {
  consults: number;
  /** Consultations for back, neck and joint problems (the physiotherapy clinic). */
  mskConsults: number;
  /** Employees living with a long-term back, neck or joint condition. */
  mskPatients: number;
  referrals: number;
  physioReferrals: number;
  physioConverted: number;
  /** Rank of physiotherapy among referred-to specialties, 1 = most. */
  physioRank: number;
  maleConsults: number;
  femaleConsults: number;
  psychConsults: number;
  psychMale: number;
  psychFemale: number;
  psychPatients: number;
  women: number;
  womenAnaemia: number;
  men: number;
  menAnaemia: number;
  womenObesity: number;
  womenObesityAnaemia: number;
  anaemiaConsultsWomen: number;
  nutritionalAnaemiaConsultsWomen: number;
};

const nf = (n: number) => n.toLocaleString("en-IN");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
/** "about 3 in 10" for a share, in everyday words. */
const inTen = (a: number, b: number) => `${Math.max(1, Math.round((a / Math.max(1, b)) * 10))} in 10`;
const times = (a: number, b: number) => (b > 0 ? (a / b).toFixed(1) : "0");

/** A list point. `lead` is the short label before the colon; `sub` nests under it. */
export type PlanItem = string | { lead?: string; text: string; sub?: string[] };

/** A named piece of work under "How HCL Healthcare…", e.g. a campaign. */
export type Initiative = {
  title: string;
  tagline?: string;
  /** A paragraph before any points. */
  intro?: string;
  items?: PlanItem[];
};

export type ActionPlan = {
  id: string;
  /** Dashboards the figures came from — rendered as source chips. */
  sources: string[];
  title: string;
  heroNumber: string;
  numberLabel: string;
  detail: string;
  /** The period the figures cover. */
  dateRange: string;
  /** Section headings, where a plan words them differently from the defaults. */
  headings?: { whyNow?: string; hcl?: string; yourTeam?: string; measures?: string };
  /** Optional one-line finding above the "why" points. */
  whyNowLead?: string;
  /** "Why this matters" — each point a figure. */
  whyNow: string[];
  /** What the clinic delivers, as named initiatives (numbered when more than one)… */
  initiatives?: Initiative[];
  /** …or as a plain list. */
  hclRuns?: PlanItem[];
  /** What the client enables. */
  yourTeam: string[];
  /** What to track or expect. Optional — not every plan defines one. */
  measures?: string[];
};

/** Headings for plans that run as a campaign. */
const campaignHeadings = (client: string) => ({
  whyNow: `Why this matters to ${client}`,
  hcl: "How HCL Healthcare can help improve your workforce health",
  yourTeam: `What ${client} can do for this campaign`,
  measures: "What this will improve",
});

/** The demo plans, worded for the client being viewed and built on its figures. */
export function buildPlans(client: string, f: PlanFacts): ActionPlan[] {
  const CAMPAIGN_HEADINGS = campaignHeadings(client);
  const physioUnused = f.physioReferrals - f.physioConverted;
  const womenPsychRate = f.psychFemale / Math.max(1, f.femaleConsults);
  const menPsychRate = f.psychMale / Math.max(1, f.maleConsults);
  return [
    {
      id: "diet-linked-conditions",
      sources: ["Referral", "Health Insights"],
      title: "Most physiotherapy referrals never reach a consultation",
      heroNumber: `${pct(physioUnused, f.physioReferrals)}%`,
      numberLabel: "of physiotherapy referrals NEVER become a consultation",
      detail: `${nf(f.physioReferrals)} referrals were made to physiotherapy but only ${nf(f.physioConverted)} were attended.`,
      dateRange: DATE_RANGE,
      headings: CAMPAIGN_HEADINGS,
      whyNowLead: "Back, neck and joint problems are a leading reason your employees come to the clinic",
      whyNow: [
        `About ${inTen(f.mskConsults, f.consults)} clinic consultations are for back, neck and joint problems: ${nf(f.mskConsults)} of ${nf(f.consults)} consultations`,
        f.physioRank === 1
          ? `Physiotherapy receives more referrals than any other specialty: ${nf(f.physioReferrals)} of ${nf(f.referrals)} referrals`
          : `About ${inTen(f.physioReferrals, f.referrals)} referrals go to physiotherapy: ${nf(f.physioReferrals)} of ${nf(f.referrals)} referrals`,
        `About ${inTen(physioUnused, f.physioReferrals)} physiotherapy referrals go unused: ${nf(physioUnused)} of ${nf(f.physioReferrals)} referrals`,
        `${nf(f.mskPatients)} employees are living with a long-term back, neck or joint condition`,
      ],
      initiatives: [
        {
          title: "Book physiotherapy consultations on the spot",
          intro:
            "We will coach the clinic front office to book the physiotherapy consultation straight after the doctor refers someone. The employee leaves the clinic with a confirmed slot.",
        },
        {
          title: "Move Well: Back, Neck and Joint Care Campaign",
          tagline: "Small moves, strong backs",
          items: [
            {
              lead: "Posture and movement webinar",
              text: "Our physiotherapist and doctor will host an interactive session which will cover:",
              sub: [
                "Why desk work leads to back, neck and shoulder pain",
                "Simple stretches and desk set-up changes that fit a busy workday",
                "When pain needs a physiotherapist rather than rest",
                "The physiotherapy services available at the clinic and how to book them",
              ],
            },
          ],
        },
      ],
      yourTeam: [
        "Arrange the venue, timing and logistics for the awareness session",
        "Promote the session to employees on your internal channels",
      ],
      measures: [
        `More employees acting on physiotherapy referrals, from today's ${inTen(f.physioConverted, f.physioReferrals)}`,
        "Wider awareness of the physiotherapy services available at the clinic",
      ],
    },
    {
      id: "mens-mental-health",
      sources: ["Emotional Wellbeing", "Utilisation"],
      title: "Men use the psychologist far less than women",
      heroNumber: `${pct(f.psychMale, f.psychConsults)}%`,
      numberLabel: "of psychologist consultations are by men",
      detail: `Men make up ${pct(f.maleConsults, f.consults)}% of all clinic consultations, but only ${pct(f.psychMale, f.psychConsults)}% of psychologist consultations (${nf(f.psychMale)} of ${nf(f.psychConsults)}).`,
      dateRange: DATE_RANGE,
      headings: CAMPAIGN_HEADINGS,
      whyNow: [
        `Men make up about ${inTen(f.maleConsults, f.consults)} of all clinic consultations: ${nf(f.maleConsults)} of ${nf(f.consults)} consultations`,
        `But only about ${inTen(f.psychMale, f.psychConsults)} psychologist consultations: ${nf(f.psychMale)} of ${nf(f.psychConsults)}`,
        `Women are ${times(womenPsychRate, menPsychRate)} times more likely to see the psychologist: ${(womenPsychRate * 100).toFixed(1)}% of women's consultations are with the psychologist, against ${(menPsychRate * 100).toFixed(1)}% for men`,
        `${nf(f.psychPatients)} employees have used the psychologist service in this period`,
      ],
      initiatives: [
        {
          title: "Open Up: Men's Mental Wellbeing Campaign",
          tagline: "It's okay to talk",
          items: [
            {
              lead: "Interactive sessions by level",
              text: "Our doctor and psychologist will run separate sessions for individual contributors, managers and senior leaders, so people can speak openly among peers. Each session will cover:",
              sub: [
                "Why men are less likely to seek support, and why it's worth doing",
                "Recognizing early signs of stress and burnout",
                "How managers can support their teams",
                "Awareness about the confidential psychologist service at the clinic, and how to book it",
              ],
            },
            {
              lead: "Anonymous question wall",
              text: "Employees post questions anonymously in the Habit app, and the psychologist answers them publicly.",
            },
            {
              lead: "Link with your Employee Assistance Programme",
              text: `We will coordinate with the EAP partner of ${client} so the clinic and the programme route to each other.`,
            },
          ],
        },
      ],
      yourTeam: [
        "Arrange the venue, timing and logistics for the sessions",
        "Promote the sessions to employees on your internal channels",
        "Introduce us to your Employee Assistance Programme partner",
      ],
      measures: [
        "More men will begin using the psychologist service",
        "Wider awareness of the confidential support available at the clinic",
      ],
    },
    {
      id: "womens-health",
      sources: ["Health Insights"],
      title: "Well fed is not always well nourished",
      heroNumber: `${pct(f.womenObesityAnaemia, f.womenObesity)}%`,
      numberLabel: "of women with obesity are also anaemic",
      detail: `${pct(f.nutritionalAnaemiaConsultsWomen, f.anaemiaConsultsWomen)}% (${nf(f.nutritionalAnaemiaConsultsWomen)} of ${nf(f.anaemiaConsultsWomen)}) of anaemia consultations among women were for nutritional anaemia.`,
      dateRange: DATE_RANGE,
      headings: CAMPAIGN_HEADINGS,
      whyNow: [
        `About ${inTen(f.womenAnaemia, f.women)} women with a chronic condition have anaemia: ${nf(f.womenAnaemia)} of ${nf(f.women)}`,
        `Among men with a chronic condition it is ${nf(f.menAnaemia)} of ${nf(f.men)}`,
        `Most of it is nutrition-linked, which means it is correctable: ${nf(f.nutritionalAnaemiaConsultsWomen)} of ${nf(f.anaemiaConsultsWomen)} consultations`,
        `${nf(f.womenObesityAnaemia)} of ${nf(f.womenObesity)} women with obesity are also anaemic`,
      ],
      initiatives: [
        {
          title: "Haemoglobin Camp",
          intro:
            "We will run a haemoglobin camp at the clinic. Anyone with a low result will be given a doctor's appointment the same day.",
        },
        {
          title: "Iron strength: Women's Nutrition and Anaemia Campaign",
          tagline: "Enough food is not enough nutrition",
          items: [
            {
              lead: "Women's health and nutrition webinar",
              text: "Our doctor will host an interactive session which will cover:",
              sub: [
                "What anaemia does to energy, focus and everyday work",
                "Why being well fed does not always mean being well nourished",
                "Iron-rich foods that fit everyday Indian meals, and what blocks iron from being absorbed",
                "Signs that should prompt a haemoglobin check, and how often to repeat it",
                "The haemoglobin check available at the clinic, and how to use it",
              ],
            },
          ],
        },
      ],
      yourTeam: [
        "Arrange the venue, timing and logistics for the awareness session",
        "Promote the session to employees on your internal channels and women's networks",
      ],
      measures: ["More women getting a haemoglobin check and acting on a low result"],
    },
  ];
}

/** Reasons offered when an employer asks for a different plan. */
export const FEEDBACK_REASONS = [
  "Not a priority now",
  "Already running something similar",
  "The data does not match what we see",
  "The timing does not work",
  "Other",
] as const;

/** Spec field limits. Exported so a test or a script can assert them. */
export const FIELD_LIMITS = { title: 58, heroNumber: 6, numberLabel: 55, detail: 160 };

/** Returns a list of spec violations; empty means every plan is within limits. */
export function checkPlanLengths(plans: ActionPlan[]): string[] {
  const issues: string[] = [];
  for (const p of plans) {
    for (const [field, max] of Object.entries(FIELD_LIMITS)) {
      const value = p[field as keyof ActionPlan] as string;
      if (typeof value === "string" && value.length > max) {
        issues.push(`${p.id}.${field} is ${value.length} chars, limit ${max}`);
      }
    }
  }
  return issues;
}

type DemoResponse = {
  status: "LIKED" | "FEEDBACK" | null;
  interested: boolean;
  feedbackReason: string | null;
  feedbackText: string | null;
  updatedAt: string;
  by: string | null;
};
type DemoReply = { id: string; body: string; createdAt: string; by: string; role: string | null; mine: boolean };

/** What the demo client has said so far, and the account team's replies. Made up. */
export function demoResponses(): { responses: Record<string, DemoResponse>; replies: Record<string, DemoReply[]> } {
  return {
    responses: {
      "diet-linked-conditions": {
        status: "FEEDBACK",
        interested: false,
        feedbackReason: "Other",
        feedbackText:
          "Hi. This is good information. What are the insights from team on how soon the on-the-spot booking can start at our clinics?",
        updatedAt: "2026-05-04T10:30:00.000Z",
        by: "Priya Menon",
      },
    },
    replies: {
      "diet-linked-conditions": [
        {
          id: "demo-reply-1",
          body: "Thank you. On-the-spot booking can start within two weeks of your go-ahead. We will share proposed dates for the awareness session this week.",
          createdAt: "2026-05-05T09:15:00.000Z",
          by: "HCL Healthcare",
          role: "KAM",
          mine: false,
        },
      ],
    },
  };
}
