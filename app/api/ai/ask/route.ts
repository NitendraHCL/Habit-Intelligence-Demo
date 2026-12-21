import { NextRequest, NextResponse } from "next/server";

/* Demo mode: canned answers instead of a live AI call. */
const DEMOGRAPHIC_ANSWERS: Record<string, string> = {
  "which demographic has highest usage?":
    "The **26–35 age group** has the highest clinic usage, making up about **38% of all consults**.\n\n- **Male 26–35:** the single largest slice (~21% of visits)\n- **Female 26–35:** ~17% of visits\n- **36–45** is next at ~27%, led by female employees\n\nMost visits in this group are for back pain, eye strain and other lifestyle-related complaints.",
  "are there concerning cohort gaps?":
    "Yes, two gaps stand out:\n\n- **46+ employees** make up only ~9% of consults, which is low for an age group with higher chronic-condition risk. They may be under-using the clinic or going outside for care.\n- **Female employees aged 36–45** visit less often for first consults but have a **~30% higher repeat-visit rate**, which points to ongoing conditions that aren't being fully resolved.\n\nBoth cohorts are worth a targeted outreach.",
  "what targeted interventions make sense?":
    "Based on this breakdown:\n\n1. **Ergonomic workshops for 26–35** to cut back-pain and eye-strain visits (est. 10–12% fewer repeat visits).\n2. **Chronic-care check-ins for women 36–45**, such as thyroid, anaemia and BP screening with a follow-up plan.\n3. **Annual health check push for 46+** with reminders from HR, to bring this group into preventive care.\n4. **Mental wellbeing sessions** for the under-25 group, where stress-related visits are rising.",
  "how does the male/female split compare?":
    "Overall the split is about **58% male / 42% female**, roughly in line with the workforce mix.\n\n- **Under 35:** male employees lead (about 60/40)\n- **36–45:** female employees lead (about 45/55)\n- **46+:** close to even\n\nSo women use the clinic more as they get older, mostly for repeat and follow-up visits.",
};

function demoAnswer(question: string, cardTitle?: string): string {
  const q = question.trim().toLowerCase();
  if (DEMOGRAPHIC_ANSWERS[q]) return DEMOGRAPHIC_ANSWERS[q];

  const chart = cardTitle || "this chart";
  if (q.includes("trend"))
    return `Looking at **${chart}**, the overall direction is **upward**, with about **8–10% growth** compared with the previous period.\n\n- The biggest jump came in the last quarter\n- Growth is steady, not a one-off spike\n\nKeep an eye on whether clinic capacity keeps up with this demand.`;
  if (q.includes("action") || q.includes("intervention") || q.includes("improve"))
    return `Suggested actions based on **${chart}**:\n\n1. **Focus on the top cohort**, which drives most of the volume, with targeted wellness sessions.\n2. **Follow up on repeat visitors** to resolve ongoing conditions sooner.\n3. **Review low-usage groups** and run awareness campaigns so they use the clinic.\n4. **Track the impact monthly** on this chart to see what is working.`;
  return `Here's a quick read of **${chart}**:\n\n- The largest group accounts for over a third of the total\n- Usage is concentrated in a few segments, so targeted programs will have the most impact\n- Repeat visits are a key driver and worth a closer look\n\nAsk a more specific question, for example about trends, gaps or actions, for more detail.`;
}

export async function POST(request: NextRequest) {
  const { question, cardTitle } = await request.json();

  if (!question) {
    return NextResponse.json({ error: "Question is required" }, { status: 400 });
  }

  // Short pause so the "thinking" state shows, like a real AI reply
  await new Promise((r) => setTimeout(r, 900));

  return NextResponse.json({ answer: demoAnswer(question, cardTitle) });
}
