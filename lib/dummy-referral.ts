/**
 * Dummy data for the Referral Analytics page.
 *
 * Derived from the shared visit generator (lib/visit-generator.ts), so the
 * referral figures agree with Utilisation, Emotional Wellbeing and the Action
 * Plan. Nothing here is random: shares and rates are fixed constants and every
 * split is exact arithmetic.
 */
import { getCugData } from "./visit-generator";

/** Share of referrals to each specialty that end in a consultation there. */
const CONVERSION_RATE: Record<string, number> = {
  Physiotherapist: 0.31,
  Dentist: 0.58,
  Ophthalmologist: 0.52,
  Psychologist: 0.44,
  "ENT Specialist": 0.61,
  Dermatologist: 0.55,
  Gynecologist: 0.66,
  Cardiologist: 0.48,
};
const DEFAULT_RATE = 0.5;
/** Most referrals come from the GP; the rest from the other clinic specialties. */
const GP = "General Physician";
const GP_SHARE = 0.82;
/** How soon after the referral the consultation happened: ≤90, 91–180, 180+ days. */
const TIMING = [78, 15, 7];
const AGES = ["<20", "20-35", "36-40", "41-60", "61+"];

/** Split `total` into whole numbers proportional to `weights`, summing exactly. */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as [number, number]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

export interface ReferralSpecialty {
  specialty: string;
  referrals: number;
  inClinicConsults: number;
  conversionRate: number;
  isAvailableInClinic: boolean;
  byReferrer: { from: string; referrals: number; conversions: number; rate: number; within90: number; mid: number; late: number }[];
}

/** Referrals and conversions per destination specialty, largest first. */
export function referralSpecialties(cugCode: string): ReferralSpecialty[] {
  const data = getCugData(cugCode);
  const specs = data.config.specialties;
  return Object.entries(data.referralBySpec)
    .sort((a, b) => b[1] - a[1])
    .map(([specialty, referrals]) => {
      const converted = Math.round(referrals * (CONVERSION_RATE[specialty] ?? DEFAULT_RATE));
      /* Who referred: the GP, then the other specialties in proportion to how busy they are. */
      const others = specs.filter((s) => s !== GP && s !== specialty);
      const fromGp = Math.round(referrals * GP_SHARE);
      const fromOthers = apportion(referrals - fromGp, others.map((s) => data.bySpec[s] || 0));
      const sources = [{ from: GP, referrals: fromGp }, ...others.map((from, i) => ({ from, referrals: fromOthers[i] }))].filter((r) => r.referrals > 0);
      const conv = apportion(converted, sources.map((r) => r.referrals));
      const byReferrer = sources.map((r, i) => {
        const [within90, mid, late] = apportion(conv[i], TIMING);
        return { ...r, conversions: conv[i], rate: Math.round((conv[i] / r.referrals) * 100), within90, mid, late };
      });
      return {
        specialty,
        referrals,
        inClinicConsults: converted,
        conversionRate: Math.round((converted / referrals) * 100),
        isAvailableInClinic: true,
        byReferrer,
      };
    });
}

export function getReferralAnalytics(cugCode: string) {
  const data = getCugData(cugCode);
  const specialties = referralSpecialties(cugCode);
  const totalReferrals = specialties.reduce((s, r) => s + r.referrals, 0);
  const convertedCount = specialties.reduce((s, r) => s + r.inClinicConsults, 0);

  /* Month by month, following the clinic's own monthly consultation volume. */
  const months = Object.keys(data.byMonth).sort();
  const weights = months.map((m) => data.byMonth[m]);
  const refByMonth = apportion(totalReferrals, weights);
  const convByMonth = apportion(convertedCount, weights);
  const referralTrends = months.map((period, i) => ({
    period,
    count: refByMonth[i],
    totalReferrals: refByMonth[i],
    availableInClinic: refByMonth[i],
    inClinicConversions: convByMonth[i],
  }));

  /* Age and gender of the people referred. */
  const cells = data.referralByAgeGender.filter((c) => c.gender === "M" || c.gender === "F");
  const split = apportion(totalReferrals, cells.map((c) => c.count));
  const demographics = AGES.map((ageGroup) => {
    const of = (g: string) => split[cells.findIndex((c) => c.ageGroup === ageGroup && c.gender === g)] ?? 0;
    return { ageGroup, male: of("M"), female: of("F") };
  });
  const byAge = [...demographics].sort((a, b) => b.male + b.female - (a.male + a.female))[0];
  const male = demographics.reduce((s, r) => s + r.male, 0);
  const female = demographics.reduce((s, r) => s + r.female, 0);
  const combos = demographics.flatMap((r) => [
    { ageGroup: r.ageGroup, gender: "Male", count: r.male },
    { ageGroup: r.ageGroup, gender: "Female", count: r.female },
  ]);

  /* Clinic by destination specialty, following where each specialty is consulted. */
  const facilities = data.config.facilities;
  const perSpec = specialties.map((s) => apportion(s.referrals, facilities.map((f) => data.byFacSpec[`${f}|${s.specialty}`] || 0)));
  const locationBySpecialty = facilities.map((location, fi) => ({
    location,
    ...Object.fromEntries(specialties.map((s, si) => [s.specialty, perSpec[si][fi]])),
  }));

  return {
    kpis: {
      totalReferrals,
      availableInClinicCount: totalReferrals,
      availableInClinicPct: 100,
      convertedCount,
      conversionPct: Math.round((convertedCount / totalReferrals) * 100),
    },
    filterOptions: { locations: facilities, specialties: specialties.map((s) => s.specialty) },
    charts: {
      referralTrends,
      matrix: specialties.flatMap((s) => s.byReferrer.map((r) => ({ referredFrom: r.from, referredTo: s.specialty, count: r.referrals }))),
      specialtyDetails: specialties,
      demographics,
      demographicStats: {
        topAgeGroup: { ageGroup: byAge.ageGroup, total: byAge.male + byAge.female },
        topGender: male >= female ? { gender: "Male", count: male } : { gender: "Female", count: female },
        topCombo: [...combos].sort((a, b) => b.count - a.count)[0],
      },
      locationBySpecialty,
      topBarSpecialties: specialties.map((s) => s.specialty),
      specAvailability: Object.fromEntries(specialties.map((s) => [s.specialty, true])),
      othersBreakdown: [],
    },
  };
}
