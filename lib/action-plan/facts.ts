/**
 * The figures the demo Action Plan quotes, computed from the same dummy data
 * the dashboards show, so the plan and the pages it cites always agree.
 */
import { getCugData } from "@/lib/visit-generator";
import { referralSpecialties } from "@/lib/dummy-referral";
import { chronicFacts } from "@/lib/dummy-data-chronic";
import type { PlanFacts } from "./demo-plans";

const PHYSIO = "Physiotherapist";

export function getPlanFacts(cugCode: string): PlanFacts {
  const data = getCugData(cugCode);
  const referrals = referralSpecialties(cugCode);
  const physio = referrals.find((r) => r.specialty === PHYSIO);
  const chronic = chronicFacts(cugCode);
  return {
    consults: data.totalVisits,
    mskConsults: data.bySpec[PHYSIO] ?? 0,
    mskPatients: chronic.mskPatients,
    referrals: referrals.reduce((s, r) => s + r.referrals, 0),
    physioReferrals: physio?.referrals ?? 0,
    physioConverted: physio?.inClinicConsults ?? 0,
    physioRank: referrals.findIndex((r) => r.specialty === PHYSIO) + 1,
    maleConsults: data.byGender.Male ?? 0,
    femaleConsults: data.byGender.Female ?? 0,
    psychConsults: data.psych.visits,
    psychMale: data.psych.byGender.Male ?? 0,
    psychFemale: data.psych.byGender.Female ?? 0,
    psychPatients: data.psych.unique,
    women: chronic.women,
    womenAnaemia: chronic.womenAnaemia,
    men: chronic.men,
    menAnaemia: chronic.menAnaemia,
    womenObesity: chronic.womenObesity,
    womenObesityAnaemia: chronic.womenObesityAnaemia,
    anaemiaConsultsWomen: chronic.anaemiaConsultsWomen,
    nutritionalAnaemiaConsultsWomen: chronic.nutritionalAnaemiaConsultsWomen,
  };
}
