/**
 * Dummy data for the chronic-condition Health Insights page.
 *
 * Built from the same people as the Risk Cohorts page (lib/data/ohc-risk-cohorts.ts),
 * so both pages agree on who has which condition, and spread over the same
 * months as the clinic's consultations (lib/visit-generator.ts). Nothing here
 * is random: every breakdown is a count over those people.
 */
import { COHORT, DISEASES } from "@/lib/data/ohc-risk-cohorts";
import { getCugData } from "./visit-generator";

/** Sub-conditions of each disease, with the percent of patients carrying each. */
const SUBS: Record<string, [string, number][]> = {
  Dyslipidemia: [
    ["Hyperlipidemia, unspecified", 77],
    ["Mixed hyperlipidemia", 13],
    ["Lipoprotein deficiency", 4],
    ["Pure hyperglyceridemia", 3],
    ["Pure hypercholesterolemia", 2],
    ["Disorder of lipoprotein metabolism, unspecified", 1],
  ],
  "Chronic Liver Disease": [["Fatty (change of) liver, not elsewhere classified", 78], ["Nonalcoholic steatohepatitis (NASH)", 14], ["Other chronic liver disease", 8]],
  Anaemia: [["Iron deficiency anemia, unspecified", 52], ["Vitamin B12 deficiency anemia", 22], ["Other nutritional anemias", 10], ["Anemia, unspecified", 16]],
  Obesity: [["Obesity, unspecified", 62], ["Overweight", 30], ["Morbid (severe) obesity due to excess calories", 6], ["Other obesity", 2]],
  "Pre-Diabetes": [["Prediabetes", 80], ["Impaired fasting glucose", 20]],
  Hypertension: [["Essential (primary) hypertension", 93], ["Secondary hypertension, unspecified", 4], ["Hypertensive heart disease without heart failure", 3]],
  Musculoskeletal: [["Low back pain", 45], ["Cervicalgia", 30], ["Other chronic pain", 25]],
  Hypothyroidism: [["Hypothyroidism, unspecified", 85], ["Subclinical iodine-deficiency hypothyroidism", 10], ["Other specified hypothyroidism", 5]],
  "Diabetes (DM)": [
    ["Type 2 diabetes mellitus without complications", 82],
    ["Type 2 diabetes mellitus with hyperglycemia", 12],
    ["Type 1 diabetes mellitus without complications", 4],
    ["Other specified diabetes mellitus", 2],
  ],
  PCOS: [["Polycystic ovarian syndrome", 100]],
};
/** Anaemia sub-conditions that are nutrition-linked. */
export const NUTRITIONAL_ANAEMIA = new Set(["Iron deficiency anemia, unspecified", "Vitamin B12 deficiency anemia", "Other nutritional anemias"]);

const AGES = ["<20", "20-35", "36-40", "41-60", "61+"];
const AGE_OF: Record<string, string> = { "20–35": "20-35", "36–40": "36-40", "41–60": "41-60", "61+": "61+" };
const GENDERS = ["Male", "Female", "Others"];
const COHORT_LOCATIONS = ["Bengaluru", "Chennai", "Pune", "Gurugram", "Mumbai"];

/** One chronic diagnosis recorded at a consultation. */
interface Diagnosis {
  person: number;
  disease: string;
  sub: string;
  age: string;
  gender: string;
  facility: string;
  month: string;
}

interface Model {
  diseases: string[];
  diagnoses: Diagnosis[];
  /** disease → set of person indexes */
  patients: Record<string, Set<number>>;
  facilities: string[];
  months: string[];
  scale: number;
}

const cache: Record<string, Model> = {};

function model(cugCode: string): Model {
  if (cache[cugCode]) return cache[cugCode];
  const data = getCugData(cugCode);
  const facilities = data.config.facilities;
  const months = Object.keys(data.byMonth).sort();
  /* Cumulative share of consultations by month, to place each diagnosis in time. */
  const total = months.reduce((s, m) => s + data.byMonth[m], 0);
  let run = 0;
  const cumulative = months.map((m) => (run += data.byMonth[m]) / total);
  const monthAt = (u: number) => months[Math.max(0, cumulative.findIndex((c) => u < c))] ?? months[months.length - 1];

  const diagnoses: Diagnosis[] = [];
  const patients: Record<string, Set<number>> = {};
  COHORT.forEach((e, i) => {
    DISEASES.forEach((d, k) => {
      if (!(d.key in e.conditions)) return;
      (patients[d.name] ??= new Set()).add(i);
      const subs = SUBS[d.name] ?? [[d.name, 100]];
      let pick = (i * 13 + k * 5) % 100;
      const sub = (subs.find(([, pct]) => (pick -= pct) < 0) ?? subs[0])[0];
      /* One diagnosis each, and a follow-up for every fourth patient. */
      const visits = (i + k) % 4 === 0 ? 2 : 1;
      for (let v = 0; v < visits; v++) {
        diagnoses.push({
          person: i,
          disease: d.name,
          sub,
          age: AGE_OF[e.age] ?? e.age,
          gender: e.gender,
          facility: facilities[COHORT_LOCATIONS.indexOf(e.location) % facilities.length] ?? facilities[0],
          month: monthAt(((i * 37 + k * 11 + v * 53) % 997) / 997),
        });
      }
    });
  });
  /* The cohort is sized for the default demo client; the larger client scales up. */
  const scale = cugCode === "DUMMY02" ? 1 : data.uniquePatients / getCugData("DUMMY02").uniquePatients;
  const diseases = DISEASES.map((d) => d.name).sort((a, b) => count(diagnoses, (x) => x.disease === b) - count(diagnoses, (x) => x.disease === a));
  return (cache[cugCode] = { diseases, diagnoses, patients, facilities, months, scale });
}

const count = <X,>(rows: X[], test: (x: X) => boolean) => rows.reduce((s, r) => s + (test(r) ? 1 : 0), 0);
const unique = (rows: Diagnosis[]) => new Set(rows.map((r) => r.person)).size;

export function getChronicHealthInsights(
  cugCode: string,
  q: { chart?: string | null; category?: string | null; condition?: string | null; coOccurrenceCategories?: string | null }
) {
  const m = model(cugCode);
  const n = (v: number) => Math.round(v * m.scale);
  const category = m.diseases.includes(q.category ?? "") ? (q.category as string) : m.diseases[0];
  const ofCategory = m.diagnoses.filter((d) => d.disease === category);

  if (q.chart === "trends") {
    const rows = q.condition ? ofCategory.filter((d) => d.sub === q.condition) : ofCategory;
    const series = (keyOf: (d: Diagnosis) => string, periods: string[]) =>
      periods.map((period) => {
        const hit = rows.filter((d) => keyOf(d) === period);
        return { period, count: n(hit.length), uniquePatients: n(unique(hit)) };
      });
    return {
      conditionTrends: series((d) => d.month, m.months),
      conditionTrendsYearly: series((d) => d.month.slice(0, 4), [...new Set(m.months.map((x) => x.slice(0, 4)))]),
    };
  }

  if (q.chart === "demo") {
    const rows = q.condition ? ofCategory.filter((d) => d.sub === q.condition) : ofCategory;
    const subs = [...new Set(rows.map((d) => d.sub))];
    const by = (segments: string[], keyOf: (d: Diagnosis) => string) =>
      Object.fromEntries(
        subs.map((sub) => [sub, Object.fromEntries(segments.map((s) => [s, { count: n(count(rows, (d) => d.sub === sub && keyOf(d) === s)) }]))])
      );
    return {
      demoAge: by(AGES, (d) => d.age),
      demoGender: by(GENDERS, (d) => d.gender),
      demoLocation: by(m.facilities, (d) => d.facility),
      facilities: m.facilities,
    };
  }

  if (q.chart === "coOcc") {
    const picked = (q.coOccurrenceCategories ?? "").split(",").filter((c) => m.diseases.includes(c)).slice(0, 3);
    const subsets: Record<string, number> = {};
    const overlapAge: Record<string, number> = {};
    const overlapGender: Record<string, number> = {};
    const all = (1 << picked.length) - 1;
    COHORT.forEach((e, i) => {
      let mask = 0;
      picked.forEach((c, bit) => {
        if (m.patients[c]?.has(i)) mask |= 1 << bit;
      });
      if (!mask) return;
      subsets[String(mask)] = (subsets[String(mask)] ?? 0) + 1;
      if (picked.length >= 2 && mask === all) {
        const age = AGE_OF[e.age] ?? e.age;
        overlapAge[age] = (overlapAge[age] ?? 0) + 1;
        overlapGender[e.gender] = (overlapGender[e.gender] ?? 0) + 1;
      }
    });
    const scaled = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, n(v)]));
    return { coOccurrenceVenn: { categories: picked, subsets: scaled(subsets), overlapAge: scaled(overlapAge), overlapGender: scaled(overlapGender) } };
  }

  const totalDiagnoses = m.diagnoses.length;
  const subsOf = (disease: string) => {
    const rows = m.diagnoses.filter((d) => d.disease === disease);
    return [...new Set(rows.map((d) => d.sub))]
      .map((name) => {
        const hit = rows.filter((d) => d.sub === name);
        return { name, value: n(hit.length), uniquePatients: n(unique(hit)) };
      })
      .sort((a, b) => b.value - a.value);
  };
  return {
    categories: m.diseases,
    years: [...new Set(m.months.map((x) => Number(x.slice(0, 4))))],
    facilities: m.facilities,
    chronicAcute: { chronicPatients: n(COHORT.length) },
    categoryTreemap: m.diseases.map((name) => {
      const value = count(m.diagnoses, (d) => d.disease === name);
      return { name, value: n(value), uniquePatients: n(m.patients[name]?.size ?? 0), percentage: Math.round((value / totalDiagnoses) * 1000) / 10 };
    }),
    conditionBreakdown: m.diseases.flatMap((name) => subsOf(name).map((s) => ({ category: name, ...s }))),
    conditionsByCategory: Object.fromEntries(m.diseases.map((name) => [name, subsOf(name)])),
    seasonalTrends: Object.fromEntries(
      m.diseases.map((name) => [name, m.months.map((period) => ({ period, count: n(count(m.diagnoses, (d) => d.disease === name && d.month === period)) }))])
    ),
  };
}

/** Figures the Action Plan quotes about chronic conditions. Default-client people, unscaled. */
export function chronicFacts(cugCode: string) {
  const m = model(cugCode);
  const has = (i: number, disease: string) => m.patients[disease]?.has(i) ?? false;
  const women = COHORT.map((e, i) => ({ e, i })).filter((x) => x.e.gender === "Female");
  const men = COHORT.length - women.length;
  const womenAnaemia = women.filter((x) => has(x.i, "Anaemia"));
  const womenObesity = women.filter((x) => has(x.i, "Obesity"));
  const anaemiaAmongWomen = m.diagnoses.filter((d) => d.disease === "Anaemia" && d.gender === "Female");
  return {
    chronicPatients: COHORT.length,
    mskPatients: m.patients["Musculoskeletal"]?.size ?? 0,
    women: women.length,
    womenAnaemia: womenAnaemia.length,
    men,
    menAnaemia: (m.patients["Anaemia"]?.size ?? 0) - womenAnaemia.length,
    womenObesity: womenObesity.length,
    womenObesityAnaemia: womenObesity.filter((x) => has(x.i, "Anaemia")).length,
    anaemiaConsultsWomen: anaemiaAmongWomen.length,
    nutritionalAnaemiaConsultsWomen: anaemiaAmongWomen.filter((d) => NUTRITIONAL_ANAEMIA.has(d.sub)).length,
  };
}
