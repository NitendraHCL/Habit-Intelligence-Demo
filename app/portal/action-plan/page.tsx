// @ts-nocheck
"use client";

import { useState, useMemo, useRef, useEffect, createContext, useContext } from "react";
import useSWR from "swr";
import { useAuth } from "@/lib/contexts/auth-context";
import { ConfigurePanel } from "@/components/admin/ConfigurePanel";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Check, Download, X, ChevronRight, ChevronDown, EyeOff, Salad, Brain, Sprout,
  Droplet, Stethoscope, Users, Target, CircleCheck, MessageSquareQuote, PhoneCall,
  ShieldCheck, TriangleAlert, Lightbulb, RefreshCw, Trash2, Pencil,
  ClipboardList, ArrowRight, Send,
} from "lucide-react";
import { demoResponses, FEEDBACK_REASONS, PLAN_COUNT } from "@/lib/action-plan/demo-plans";

const EMPTY_PLANS = [];

/** The client the plans are worded for, for the pieces rendered deep in the panel. */
const ClientNameContext = createContext("your organisation");

const PAGE_SLUG = "/portal/action-plan";
/** Roles that review the client's answers rather than giving them. */
const INTERNAL_ROLES = new Set(["SUPER_ADMIN", "INTERNAL_OPS", "KAM"]);
const MAX_FEEDBACK = 2000;

/* Presentation only. This lives here rather than in demo-plans.ts because that
   file is content authored by the medical team — it should not carry design
   tokens, and it must stay importable outside React.

   Palette taken from the Habit Health Action Plan reference: a lavender-to-peach
   ground, a violet gradient on primary actions, and one four-hue family (violet,
   amber, green, rose) doing all the categorical and status work. */
const REF = {
  ground:      "linear-gradient(105deg, #EBE7FA 0%, #F3EFFA 28%, #FAF4F1 55%, #FBF1EA 78%, #FAECE4 100%)",
  violetGrad:  "linear-gradient(135deg, #8A5CF0 0%, #6B3BD4 100%)",
  violet:      "#7C6CE8",
  violetInk:   "#6D4FD6",
  violetSoft:  "#EFEAFE",
  amber:       "#F2A83C",
  amberInk:    "#C0841E",
  amberSoft:   "#FDF2E1",
  green:       "#4EAE6E",
  greenInk:    "#3E9E60",
  greenSoft:   "#E7F6EC",
  rose:        "#F0718B",
  roseInk:     "#D94A68",
  roseSoft:    "#FDECEF",
  ink:         "#1B1B2F",
  ink2:        "#6C6C7D",
  ink3:        "#9B9BAA",
  line:        "#EFEFF5",
  tile:        "#F3F4FA",
  card:        "0 1px 2px rgba(27,27,47,0.04), 0 8px 24px rgba(27,27,47,0.06)",
};

const SOURCE_ACCENT = {
  "Health Insights":     REF.violet,
  "Utilisation":         REF.green,
  "Emotional Wellbeing": REF.rose,
  "Referral":            REF.amber,
};
const SOURCE_SOFT = {
  "Health Insights":     REF.violetSoft,
  "Utilisation":         REF.greenSoft,
  "Emotional Wellbeing": REF.roseSoft,
  "Referral":            REF.amberSoft,
};
const SOURCE_INK = {
  "Health Insights":     REF.violetInk,
  "Utilisation":         REF.greenInk,
  "Emotional Wellbeing": REF.roseInk,
  "Referral":            REF.amberInk,
};
const PLAN_ICON = {
  "diet-linked-conditions": Salad,
  "mens-mental-health": Brain,
  "womens-health": Droplet,
};
/** Status colours, shared by the pips, the chips and the filter tabs. */
const STATUS = {
  liked:      { bg: REF.greenSoft,  fg: REF.greenInk,  rail: REF.green,  Icon: CircleCheck,        label: "Accepted" },
  feedback:   { bg: REF.amberSoft,  fg: REF.amberInk,  rail: REF.amber,  Icon: MessageSquareQuote, label: "Feedback shared" },
  interested: { bg: REF.violetSoft, fg: REF.violetInk, rail: REF.violet, Icon: PhoneCall,          label: "Contact requested" },
  awaiting:   { bg: REF.tile,       fg: REF.ink2,      rail: "#DEDEE8",  Icon: null,               label: "Awaiting" },
  unknown:    { bg: REF.tile,       fg: REF.ink2,      rail: "#DEDEE8",  Icon: TriangleAlert,      label: "Response unavailable" },
};

const accentOf = (plan) => SOURCE_ACCENT[plan.sources[0]] || REF.violetInk;
const stateOf = (r) => (r?.status === "LIKED" ? "liked" : r?.status === "FEEDBACK" ? "feedback" : "awaiting");
const longDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;

export default function ActionPlanPage() {
  const { user, assignedClients, activeClientId } = useAuth();
  const activeClient = assignedClients.find((c) => c.id === activeClientId);
  const clientName = activeClient?.cugName || "your organisation";
  const PLAN_CLIENT = clientName;
  // The plans come from the server, which fills in their figures from the same
  // dummy data the dashboards show.
  const { data: planData, error: planError } = useSWR(
    activeClientId ? `/api/action-plan?clientId=${encodeURIComponent(activeClientId)}` : null,
    (url) => fetch(url).then((r) => r.json()),
    { revalidateOnFocus: false },
  );
  const PLANS = planData?.plans ?? EMPTY_PLANS;
  // Demo: every client has the same sample plans.
  const isPlanClient = true;

  // Internal roles review what the client chose; they never answer for them.
  const isInternal = INTERNAL_ROLES.has(user?.role ?? "");
  const canRespond = !!user && !isInternal;

  // Demo: responses and replies live in this page's memory, seeded with samples.
  const [data, setData] = useState(() => demoResponses());
  const error = planError ?? null;
  const isLoading = !planData;
  const mutate = async () => {};

  /* Three states, never two. Collapsing "the request failed" into "the client has
     not answered" is how this page used to tell a KAM that a client had ignored
     a plan they had in fact accepted. Nothing below may assert what the client
     did unless the server actually said so. */
  const phase = error ? "unavailable" : isLoading || !data ? "loading" : "ready";
  const ready = phase === "ready";
  const responses = ready ? data.responses ?? {} : {};
  const replies = ready ? data.replies ?? {} : {};

  const [openPlanId, setOpenPlanId] = useState(null);
  const [feedbackPlanId, setFeedbackPlanId] = useState(null);
  const [filter, setFilter] = useState("all");
  const [toast, setToast] = useState(null);
  const [previewConfig, setPreviewConfig] = useState(null);
  const isPreview = previewConfig !== null;
  // This page has no per-chart config, so the only thing to preview is whether
  // the page itself is shown to the client.
  const previewHidden = isPreview && previewConfig?.visible === false;

  const rowRefs = useRef({});
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** Errors stay until dismissed; a confirmation clears itself. */
  const flash = (message, tone = "ok") => {
    clearTimeout(timer.current);
    setToast({ message, tone });
    if (tone === "ok") timer.current = setTimeout(() => setToast(null), 6000);
  };

  /** Record one response in the page's memory. */
  const respond = async (planId, action, extra = {}) => {
    setData((prev) => {
      const cur = prev.responses[planId] ?? { status: null, interested: false, feedbackReason: null, feedbackText: null, by: user?.name ?? null };
      const next = { ...cur, updatedAt: new Date().toISOString(), by: user?.name ?? cur.by };
      if (action === "like") Object.assign(next, { status: "LIKED", feedbackReason: null, feedbackText: null });
      if (action === "feedback") Object.assign(next, { status: "FEEDBACK", feedbackReason: extra.feedbackReason ?? null, feedbackText: extra.feedbackText ?? null });
      if (action === "interest") next.interested = true;
      if (action === "clear-interest") next.interested = false;
      if (action === "clear") Object.assign(next, { status: null, feedbackReason: null, feedbackText: null });
      return { ...prev, responses: { ...prev.responses, [planId]: next } };
    });
    return true;
  };

  // Accept and Talk to us carry nothing the client authored, so a second click
  // safely undoes them. Feedback does not — see openFeedback.
  const like = async (id) => {
    const already = responses[id]?.status === "LIKED";
    if (await respond(id, already ? "clear" : "like")) {
      flash(already
        ? "Cleared. This plan is back to awaiting your response."
        : "Saved. This plan is marked as working for you.");
    }
  };
  const registerInterest = async (id) => {
    const already = responses[id]?.interested;
    if (await respond(id, already ? "clear-interest" : "interest")) {
      flash(already
        ? "Contact request cancelled."
        : "Saved. Your account team will be in touch about this plan.");
    }
  };
  /* Always opens the dialog, never clears. Feedback can hold 2,000 characters
     someone thought about, and there is no undo — removing it is a separate,
     confirmed action inside the dialog. */
  const openFeedback = (id) => setFeedbackPlanId(id);
  const submitFeedback = async (id, reason, text, wasEdit) => {
    setFeedbackPlanId(null);
    if (await respond(id, "feedback", { feedbackReason: reason, feedbackText: text })) {
      flash(wasEdit ? "Feedback updated." : "Feedback sent. The team who wrote this plan will read it.");
    }
  };
  /** Account team only. */
  const sendReply = async (planId, body) => {
    setData((prev) => ({
      ...prev,
      replies: {
        ...prev.replies,
        [planId]: [
          ...(prev.replies[planId] ?? []),
          { id: `reply-${Date.now()}`, body, createdAt: new Date().toISOString(), by: user?.name || "HCL Healthcare", role: user?.role ?? null, mine: true },
        ],
      },
    }));
    flash(`Reply sent. ${PLAN_CLIENT} will see it under this plan.`);
    return true;
  };
  const deleteReply = async (id) => {
    setData((prev) => ({
      ...prev,
      replies: Object.fromEntries(Object.entries(prev.replies).map(([k, v]) => [k, v.filter((r) => r.id !== id)])),
    }));
    flash("Reply deleted.");
  };
  const removeFeedback = async (id) => {
    setFeedbackPlanId(null);
    if (await respond(id, "clear")) {
      flash("Feedback removed. This plan is back to awaiting your response.");
    }
  };

  const counts = useMemo(() => {
    const v = Object.values(responses);
    const liked = v.filter((r) => r.status === "LIKED").length;
    const feedback = v.filter((r) => r.status === "FEEDBACK").length;
    return {
      liked, feedback,
      interested: v.filter((r) => r.interested).length,
      awaiting: PLANS.length - liked - feedback,
      answered: liked + feedback,
    };
  }, [responses]);

  /** The most recent answer, for the KAM's "is this client engaged at all" read. */
  const lastActivity = useMemo(() => {
    const rows = Object.values(responses).filter((r) => r.updatedAt);
    if (!rows.length) return null;
    return rows.reduce((a, b) => (new Date(a.updatedAt) > new Date(b.updatedAt) ? a : b));
  }, [responses]);

  const TABS = [
    { id: "all",        label: "All plans",         count: PLANS.length, Icon: ClipboardList,       accent: REF.violetInk },
    { id: "awaiting",   label: "Awaiting response", count: counts.awaiting,    Icon: Sprout,              accent: REF.ink3 },
    { id: "liked",      label: "Accepted",          count: counts.liked,       Icon: CircleCheck,         accent: REF.green },
    { id: "feedback",   label: "Feedback shared",   count: counts.feedback,    Icon: MessageSquareQuote,  accent: REF.amber },
    { id: "interested", label: "Wants contact",     count: counts.interested,  Icon: PhoneCall,           accent: REF.violet },
  ];

  // Tabs are an internal review tool, so a client always sees the full list.
  const visible = PLANS.filter((p) => {
    if (!isInternal || filter === "all") return true;
    const r = responses[p.id];
    if (filter === "liked") return r?.status === "LIKED";
    if (filter === "feedback") return r?.status === "FEEDBACK";
    if (filter === "interested") return !!r?.interested;
    if (filter === "awaiting") return !r?.status;
    return true;
  });

  const scrollToPlan = (id) => {
    const el = rowRefs.current[id];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.querySelector("[data-plan-heading]")?.focus?.();
  };
  const nextUnanswered = PLANS.find((p) => !responses[p.id]?.status);

  const openPlan = PLANS.find((p) => p.id === openPlanId) || null;
  const feedbackPlan = PLANS.find((p) => p.id === feedbackPlanId) || null;

  /** Every plan in one file, so the client can take the set away. */
  const downloadAll = () => {
    const lines = [
      "HABIT INTELLIGENCE — ACTION PLAN",
      clientName,
      "",
      ...PLANS.flatMap((p, i) => [
        `${"═".repeat(70)}`,
        `${i + 1}. ${p.title}`,
        `${p.heroNumber} ${p.numberLabel}`,
        p.detail,
        `Date range considered: ${p.dateRange}`,
        `Sources: ${p.sources.join(", ")}`,
        ...planBody(p),
        ...(isInternal ? responseLines(responses[p.id], ready) : []),
        "",
      ]),
    ];
    saveText(lines.join("\n"), isInternal ? "action-plan-with-responses.txt" : "action-plan.txt");
  };

  /* How many plans each dashboard contributed. Honest substitute for the
     reference's theme donut: these are counts of things on this screen. */
  const sourceTally = useMemo(() => {
    const m = new Map();
    for (const p of PLANS) for (const s of p.sources) m.set(s, (m.get(s) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [PLANS]);

  if (!isPlanClient) {
    return (
      <div className="max-w-xl mx-auto mt-16 rounded-2xl px-8 py-10 text-center"
        style={{ backgroundColor: "#FFFFFF", border: `1px solid ${REF.line}` }}>
        <ClipboardList size={28} className="mx-auto" style={{ color: REF.ink3 }} />
        <h1 className="text-[18px] font-extrabold mt-3" style={{ color: REF.ink }}>No action plan for {clientName}</h1>
        <p className="text-[13.5px] mt-2 leading-relaxed" style={{ color: REF.ink2 }}>
          {activeClient
            ? "Action plans are prepared client by client, and there is not one for this client yet."
            : "Select a client to see its action plan."}
        </p>
      </div>
    );
  }

  return (
    <ClientNameContext.Provider value={clientName}>
    {/* The lavender-to-peach ground from the reference. Bled past the layout's
       own padding so it fills the scroll area rather than sitting as a panel
       on the portal's grey. */}
    <div className="animate-fade-in animate-stagger -m-6 p-6 min-h-full" style={{ background: REF.ground }}>
    <div className="max-w-[1560px] mx-auto pb-24">

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="rounded-2xl px-7 py-6 relative overflow-hidden mb-5"
        style={{
          backgroundColor: "#FFFFFF",
          /* The background proper: a soft violet-to-rose bloom under the
             right-hand side, behind both the artwork and the controls. */
          backgroundImage:
            "radial-gradient(120% 150% at 84% 50%, rgba(124,108,232,0.13) 0%, rgba(240,113,139,0.07) 40%, rgba(255,255,255,0) 72%)",
          border: `1px solid ${REF.line}`, boxShadow: REF.card,
        }}>
        <div className="relative flex items-center justify-between gap-6 flex-wrap">
          <div className="min-w-0 flex-1">
            <h1 className="text-[30px] font-extrabold tracking-[-0.02em] font-[var(--font-inter)]" style={{ color: REF.ink }}>
              {isInternal ? `Action plan: ${clientName}` : "Your action plan"}
            </h1>
            <p className="text-[13.5px] mt-1.5 max-w-2xl leading-relaxed" style={{ color: REF.ink2 }}>
              {isInternal
                ? `What ${clientName} has said about each of the ${PLANS.length} recommendations. You can read the responses here. You cannot answer on the client's behalf.`
                : `${PLANS.length} health interventions our medical team has written for ${clientName}, each built on figures from your own dashboards. Read each one and tell us whether it works for you.`}
            </p>
          </div>
          <HeaderArt />
          <div className="flex items-center gap-2 shrink-0">
            <ConfigurePanel
              pageSlug={PAGE_SLUG} pageTitle="Action Plan"
              charts={[]} filters={[]}
              onPreview={setPreviewConfig} isPreview={isPreview}
            />
            <Button variant="outline" onClick={downloadAll} className="h-9 px-3.5 rounded-lg text-[13px] font-semibold">
              <Download size={14} className="mr-1.5" />
              {isInternal ? "Download response report" : "Download all plans"}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Progress / review toolbar ─────────────────────────────────────
          Sticky, so a client deep in the list can still see how far through
          they are and a reviewer can re-filter. Bleeds past the layout's
          padding so nothing scrolls visibly behind it. */}
      <div className="sticky top-0 z-30 -mx-6 px-6 py-3 mb-5"
        /* Frosted rather than solid: the ground is a gradient, so an opaque
           strip would cut a flat band across it. */
        style={{ backgroundColor: "rgba(255,255,255,0.55)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}>
        <div className="rounded-xl px-4 py-3" style={{ backgroundColor: "#FFFFFF", border: `1px solid ${REF.line}`, boxShadow: REF.card }}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5 flex-wrap">
              <ProgressPips
                plans={PLANS} responses={responses} phase={phase}
                onJump={scrollToPlan}
              />
              <span className="text-[13px] font-semibold" aria-live="polite" style={{ color: REF.ink }}>
                {phase === "loading"
                  ? (isInternal ? "Checking responses" : "Checking your responses")
                  : phase === "unavailable"
                    ? (isInternal ? "Response counts are unavailable" : "We cannot show your progress right now")
                    : isInternal
                      ? counts.answered === 0
                        ? `${clientName} has not answered any plan yet`
                        : `${clientName} has answered ${counts.answered} of ${PLANS.length} plans`
                      : counts.answered === PLANS.length
                        ? `All ${PLANS.length} answered. Thank you.`
                        : counts.answered === 0
                          ? `None of the ${PLANS.length} plans answered yet`
                          : `${counts.answered} of ${PLANS.length} answered, ${counts.awaiting} still to answer`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {ready && isInternal && lastActivity && (
                <span className="text-[12px]" style={{ color: REF.ink2 }}>
                  Last response {longDate(lastActivity.updatedAt)}{lastActivity.by ? ` by ${lastActivity.by}` : ""}
                </span>
              )}
              {ready && !isInternal && nextUnanswered && (
                <Button variant="outline" onClick={() => scrollToPlan(nextUnanswered.id)}
                  className="h-8 px-3 rounded-lg text-[12.5px] font-semibold">
                  Go to the next unanswered plan <ArrowRight size={13} className="ml-1.5" />
                </Button>
              )}
            </div>
          </div>

          {/* The filter control and the counts are one object, so the same five
              numbers are never rendered twice on the page. */}
          {isInternal && (
            <div role="tablist" aria-label="Filter plans by response"
              className="flex items-center gap-1.5 flex-wrap mt-3 pt-3" style={{ borderTop: `1px solid ${REF.line}` }}>
              {TABS.map((t) => {
                const on = filter === t.id;
                return (
                  <button key={t.id} role="tab" aria-selected={on} onClick={() => setFilter(t.id)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12.5px] font-semibold transition-all"
                    style={{
                      backgroundColor: on ? `${t.accent}14` : "#FFFFFF",
                      border: `1px solid ${on ? t.accent : REF.line}`,
                      color: on ? t.accent : REF.ink2,
                    }}>
                    <t.Icon size={13} />
                    {t.label}
                    {ready && (
                      <span className="text-[11.5px] font-bold px-1.5 rounded"
                        style={{ backgroundColor: on ? `${t.accent}20` : REF.line, color: on ? t.accent : REF.ink3 }}>
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Responses unavailable ─────────────────────────────────────────
          Stated plainly, because the alternative is a page that quietly
          asserts the client said nothing. */}
      {phase === "unavailable" && (
        <div role="alert" className="rounded-xl px-4 py-3.5 flex items-start gap-3 mb-5"
          style={{ backgroundColor: "#FEF2F2", border: "1px solid #FCA5A5" }}>
          <TriangleAlert size={17} className="shrink-0 mt-0.5" style={{ color: "#B91C1C" }} />
          <div className="flex-1 min-w-0">
            <p className="text-[13.5px] font-bold" style={{ color: "#991B1B" }}>
              {isInternal ? "Responses could not be loaded" : "We cannot load your responses right now"}
            </p>
            <p className="text-[12.5px] mt-1 leading-relaxed" style={{ color: "#B91C1C" }}>
              {isInternal
                ? `This page cannot show what ${clientName} has said. Do not treat these plans as unanswered.`
                : "Anything you have already sent is safe, but this page cannot show it, and you cannot record a new answer until the connection is back. If this keeps happening, please tell your HCL Healthcare account team."}
            </p>
          </div>
          <Button variant="outline" onClick={() => mutate()} className="h-8 px-3 rounded-lg text-[12.5px] font-semibold shrink-0">
            <RefreshCw size={13} className="mr-1.5" /> Try again
          </Button>
        </div>
      )}

      {/* ── Provenance ────────────────────────────────────────────────────
          Neutral, not amber: amber is this portal's warning colour and also
          marks "feedback shared" below. This is a footnote, not a caution. */}
      <div className="rounded-xl px-4 py-3 flex items-start gap-3 mb-5"
        style={{ backgroundColor: "#FAFAFC", border: `1px solid ${REF.line}` }}>
        <ShieldCheck size={16} className="shrink-0 mt-0.5" style={{ color: REF.ink2 }} />
        <p className="text-[12.5px] leading-relaxed" style={{ color: REF.ink2 }}>
          These plans are prepared by our medical team and reviewed before they reach you.
        </p>
      </div>

      {/* Preview of the hidden state: the admin toggled the page off, so show what
          the client would get rather than leaving the page looking unchanged. */}
      {previewHidden ? (
        <div className="rounded-2xl py-16 px-6 text-center" style={{ backgroundColor: "#FFFFFF", border: `1px dashed ${REF.line}` }}>
          <EyeOff size={26} className="mx-auto" style={{ color: REF.ink3 }} />
          <p className="text-[15px] font-bold mt-3" style={{ color: REF.ink }}>Hidden from the client</p>
          <p className="text-[12.5px] mt-1.5 max-w-md mx-auto" style={{ color: REF.ink2 }}>
            With this draft published, Action Plan would not appear in the client's sidebar and
            they could not open it. Turn the page back on in Configure to restore it for the client.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <EmptyFilter filter={filter} clientName={clientName} total={PLANS.length} onReset={() => setFilter("all")} />
      ) : (
        /* Two columns from xl: the plans read down the left, the three standing
           cards stack in a sticky rail on the right. As a 3-up row under the
           list they left a band of dead space the height of the tallest card. */
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_336px] gap-4 items-start">
          {/* ── The plans. One per row, all of them, no pager: a client cannot
                finish a set that is hidden behind a Next button. ────────── */}
          <div className="space-y-3.5 min-w-0">
            {visible.map((plan) => (
              <PlanRow
                key={plan.id}
                ref={(el) => { rowRefs.current[plan.id] = el; }}
                plan={plan} index={PLANS.indexOf(plan) + 1}
                response={responses[plan.id]} phase={phase}
                replyCount={(replies[plan.id] || []).length}
                canRespond={canRespond} isInternal={isInternal}
                onRead={() => setOpenPlanId(plan.id)}
                onLike={() => like(plan.id)}
                onInterest={() => registerInterest(plan.id)}
                onFeedback={() => openFeedback(plan.id)}
              />
            ))}
          </div>

          {/* ── Standing cards ────────────────────────────────────────
                Nothing here is per-plan, so it never goes stale as you scroll
                and can safely be pinned. Offset clears the sticky toolbar
                above, which is taller for internal roles because of the
                filter tabs. Below xl the rail drops under the list. */}
          <aside className="space-y-4 xl:sticky" style={{ top: isInternal ? 136 : 88 }}>
            <SourceCard tally={sourceTally} />
            <NextStepsCard clientName={clientName} isInternal={isInternal} done={ready && counts.answered === PLANS.length} />
            <DownloadCard isInternal={isInternal} onDownload={downloadAll} />
          </aside>
        </div>
      )}

      {/* ── Read-plan panel ── */}
      <Sheet open={!!openPlan} onOpenChange={(o) => !o && setOpenPlanId(null)}>
        <SheetContent
          side="right"
          className="p-0 overflow-y-auto"
          /* Half the viewport, with a floor so it stays readable on a laptop and a
             ceiling so it never exceeds the screen on a phone. Inline, because the
             Sheet's own width lives in a data-[side] variant that class merging
             does not reliably override. */
          style={{ width: "min(100vw, max(50vw, 560px))", maxWidth: "none" }}
        >
          <SheetTitle className="sr-only">{openPlan?.title || "Action plan"}</SheetTitle>
          {openPlan && (
            <PlanPanel plan={openPlan} response={responses[openPlan.id]} phase={phase}
              replies={replies[openPlan.id]}
              onReply={(body) => sendReply(openPlan.id, body)}
              onDeleteReply={deleteReply}
              canRespond={canRespond} isInternal={isInternal} clientName={clientName}
              onClose={() => setOpenPlanId(null)}
              onInterest={() => registerInterest(openPlan.id)}
              onLike={() => like(openPlan.id)}
              onFeedback={() => openFeedback(openPlan.id)} />
          )}
        </SheetContent>
      </Sheet>

      {toast && (
        <div role={toast.tone === "error" ? "alert" : "status"} aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] max-w-[90vw] px-4 py-3 rounded-xl text-[13px] font-medium text-white shadow-lg flex items-center gap-3"
          style={{ backgroundColor: toast.tone === "error" ? "#991B1B" : REF.ink }}>
          {toast.tone === "error" && <TriangleAlert size={15} className="shrink-0" />}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Close" className="shrink-0 opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Feedback dialog ── */}
      <Dialog open={!!feedbackPlan} onOpenChange={(o) => !o && setFeedbackPlanId(null)}>
        <DialogContent className="sm:max-w-[560px] p-0">
          <DialogTitle className="sr-only">Tell us what would work better</DialogTitle>
          {feedbackPlan && (
            <FeedbackForm
              plan={feedbackPlan}
              existing={responses[feedbackPlan.id]}
              onCancel={() => setFeedbackPlanId(null)}
              onRemove={() => removeFeedback(feedbackPlan.id)}
              onSubmit={(reason, text, wasEdit) => submitFeedback(feedbackPlan.id, reason, text, wasEdit)} />
          )}
        </DialogContent>
      </Dialog>
    </div>
    </div>
    </ClientNameContext.Provider>
  );
}

/* ─────────────────────── Header artwork ───────────────────────
   Drawn rather than sourced, so it carries meaning instead of decoration:
   four open arcs, one per contributing dashboard in that dashboard's own hue,
   opening outward from a single centre — four plans built from four sources.
   A vital trace runs in from the left and resolves into the rings.

   Inline SVG so it ships with the page, scales without artefacts and recolours
   from REF. Masked to fade left and top, so the headline and the button cluster
   always sit on clean white. */

function HeaderArt() {
  return (
    /* A flex item, not an absolute overlay. Floating it behind the header put
       it under the subtitle at one width and under the buttons at another;
       as a sibling in the row, overlap is impossible at every width. The soft
       wash behind the whole box is a CSS gradient on the header itself. */
    <svg viewBox="0 0 230 104" preserveAspectRatio="xMidYMid meet" aria-hidden focusable="false"
      className="hidden xl:block shrink-0 w-[230px] h-[104px] pointer-events-none select-none">
      <g fill="none" strokeLinecap="round">
        {/* Vital trace: steady, one beat, steady — running in to the rings. */}
        <path d="M 6 54 H 46 l 5 -13 l 6 26 l 6 -20 l 5 7 H 92"
          stroke={REF.violet} strokeOpacity="0.4" strokeWidth="1.8" strokeLinejoin="round" />

        {/* One open arc per source dashboard, in that source's own hue:
            four dashboards opening out from a single centre. */}
        <path d="M 104.9 35.6 A 48 48 0 0 1 186.8 21.2" stroke={REF.violet} strokeOpacity="0.55" strokeWidth="5.5" />
        <path d="M 118.0 70.5 A 37 37 0 0 1 143.6 15.6" stroke={REF.green}  strokeOpacity="0.5"  strokeWidth="5.5" />
        <path d="M 132.6 31.3 A 27 27 0 0 1 176.6 47.3" stroke={REF.rose}   strokeOpacity="0.5"  strokeWidth="5.5" />
        <path d="M 133 52 A 17 17 0 0 1 158.5 37.3"     stroke={REF.amber}  strokeOpacity="0.6"  strokeWidth="5.5" />

        <circle cx="150" cy="52" r="3.5" fill={REF.violetInk} fillOpacity="0.5" />
        <circle cx="150" cy="52" r="8.5" stroke={REF.violetInk} strokeOpacity="0.18" strokeWidth="1" />

        <g fill={REF.violet} fillOpacity="0.28">
          <circle cx="206" cy="26" r="2.5" />
          <circle cx="216" cy="70" r="2" />
          <circle cx="196" cy="86" r="2" />
        </g>
      </g>
    </svg>
  );
}

/* ─────────────────────── Progress pips ───────────────────────
   Five segments, one per plan, in the authored order. Exact where a donut
   would only be approximate: one pip is one plan, and pip 3 is row 3. */

function ProgressPips({ plans, responses, phase, onJump }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Response progress">
      {plans.map((p, i) => {
        const r = responses[p.id];
        const key = phase === "ready" ? stateOf(r) : "unknown";
        const s = STATUS[key];
        const known = phase === "ready";
        const solid = known && key !== "awaiting";
        return (
          <button key={p.id} onClick={() => onJump(p.id)}
            title={`${i + 1}. ${p.title}`}
            aria-label={`Plan ${i + 1} of ${plans.length}, ${p.title}, ${known ? s.label.toLowerCase() : "response unavailable"}${r?.interested ? ", wants contact" : ""}. Go to this plan.`}
            className="relative h-6 w-9 rounded-md inline-flex items-center justify-center transition-all hover:scale-105"
            style={{
              backgroundColor: solid ? s.rail : "#FFFFFF",
              border: `1.5px ${known && !solid ? "dashed" : "solid"} ${solid ? s.rail : REF.line}`,
            }}>
            {solid && s.Icon && <s.Icon size={12} style={{ color: "#FFFFFF" }} />}
            {!known && <TriangleAlert size={11} style={{ color: REF.ink3 }} />}
            {r?.interested && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: STATUS.interested.rail, border: "1.5px solid #FFFFFF" }} />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────── Status chip ───────────────────────
   Always a glyph and a word. Never colour alone, never below 12px. */

function StatusChip({ response, phase }) {
  if (phase !== "ready") {
    const s = STATUS[phase === "loading" ? "awaiting" : "unknown"];
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold"
        style={{ backgroundColor: s.bg, color: s.fg }}>
        {phase === "loading" ? (
          <span className="w-16 h-3 rounded animate-pulse" style={{ backgroundColor: REF.line }} />
        ) : (<><TriangleAlert size={12} /> Response unavailable</>)}
      </span>
    );
  }
  const key = stateOf(response);
  const s = STATUS[key];
  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold"
        style={{ backgroundColor: s.bg, color: s.fg }}>
        {s.Icon ? <s.Icon size={12} /> : <span className="w-2 h-2 rounded-full border-[1.5px]" style={{ borderColor: REF.ink3 }} />}
        {key === "awaiting" ? "Awaiting response" : s.label}
      </span>
      {response?.interested && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold"
          style={{ backgroundColor: STATUS.interested.bg, color: STATUS.interested.fg }}>
          <PhoneCall size={12} /> Contact requested
        </span>
      )}
    </span>
  );
}

/* ─────────────────────── Plan row ─────────────────────── */

function PlanRow({ ref, plan, index, response, phase, replyCount = 0, canRespond, isInternal, onRead, onLike, onInterest, onFeedback }) {
  const accent = accentOf(plan);
  const Icon = PLAN_ICON[plan.id] || Lightbulb;
  const ready = phase === "ready";
  const liked = ready && response?.status === "LIKED";
  const gaveFeedback = ready && response?.status === "FEEDBACK";
  const interested = ready && !!response?.interested;
  const soft = SOURCE_SOFT[plan.sources[0]] || REF.violetSoft;

  return (
    <article ref={ref} aria-labelledby={`plan-${plan.id}`}
      className="rounded-2xl overflow-hidden transition-all hover:-translate-y-px motion-reduce:hover:translate-y-0"
      style={{ border: `1px solid ${REF.line}`, boxShadow: REF.card, backgroundColor: "#FFFFFF" }}>

      {/* Top tier — the whole thing opens the plan. */}
      <button onClick={onRead} aria-label={`Read the full plan: ${plan.title}`}
        className="w-full text-left flex items-center gap-4 px-5 py-4">
        <span className="shrink-0 h-12 w-12 rounded-[14px] inline-flex items-center justify-center"
          style={{ backgroundColor: soft }}>
          <Icon size={22} style={{ color: accent }} />
        </span>

        <span className="flex-1 min-w-0 block">
          <span id={`plan-${plan.id}`} data-plan-heading tabIndex={-1}
            className="block text-[17px] font-extrabold tracking-[-0.01em] leading-snug font-[var(--font-inter)]"
            style={{ color: REF.ink }}>
            <span style={{ color: REF.ink3 }}>{index}.</span> {plan.title}
          </span>
          <span className="block text-[13px] leading-relaxed mt-1" style={{ color: REF.ink2 }}>{plan.detail}</span>
          <span className="flex items-center gap-1.5 flex-wrap mt-2">
            {plan.sources.map((s) => (
              <span key={s} className="px-2 py-0.5 rounded text-[11px] font-semibold"
                style={{ backgroundColor: SOURCE_SOFT[s] || REF.violetSoft, color: SOURCE_INK[s] || REF.violetInk }}>{s}</span>
            ))}
            <span className="text-[11.5px]" style={{ color: REF.ink3 }}>
              · {plan.whyNow.length} data {plan.whyNow.length === 1 ? "point" : "points"}
            </span>
            {replyCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold" style={{ color: REF.violetInk }}>
                · <MessageSquareQuote size={11} /> {replyCount} {replyCount === 1 ? "reply" : "replies"} from {isInternal ? "the account team" : "HCL Healthcare"}
              </span>
            )}
          </span>
        </span>

        {/* The plan's own headline figure, in a filled tile rather than a bare
            column — a fixed-width column left a dead gap whenever the detail
            wrapped short. Authored, and never comparable across rows: these are
            counts, rates and ratios on three different denominators, which is
            also why this page has no chart. */}
        <span className="hidden md:flex shrink-0 w-[176px] self-stretch rounded-xl px-4 py-3 flex-col justify-center text-center"
          style={{ backgroundColor: soft }}>
          <span className="block text-[9.5px] font-bold uppercase tracking-[0.08em]" style={{ color: accent, opacity: 0.75 }}>Key figure</span>
          <span className="block text-[28px] font-extrabold leading-none tracking-[-0.03em] mt-1.5 font-[var(--font-inter)]"
            style={{ color: accent }}>{plan.heroNumber}</span>
          <span className="block text-[11px] leading-snug mt-1.5" style={{ color: REF.ink2 }}>{plan.numberLabel}</span>
        </span>

        <ChevronRight size={18} className="shrink-0" style={{ color: REF.ink3 }} />
      </button>

      {/* Footer — state on the left, the route forward on the right. */}
      <div className="px-5 py-2.5 flex items-center justify-between gap-4 flex-wrap"
        style={{ borderTop: `1px solid ${REF.line}`, backgroundColor: "#FAFAFC" }}>
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <StatusChip response={response} phase={phase} />
          {isInternal && ready && response?.by && (
            <span className="text-[12px]" style={{ color: REF.ink2 }}>
              Answered by {response.by}{response.updatedAt ? `, ${longDate(response.updatedAt)}` : ""}
            </span>
          )}
          {isInternal && ready && gaveFeedback && response?.feedbackReason && (
            <span className="text-[12px] truncate max-w-[420px]" title={[response.feedbackReason, response.feedbackText].filter(Boolean).join(" — ")}
              style={{ color: REF.ink }}>
              · {response.feedbackReason}{response.feedbackText ? ` · “${response.feedbackText}”` : ""}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button onClick={onRead} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12.5px] font-bold transition-colors"
            style={{ color: accent }}>
            Read the full plan <ArrowRight size={13} />
          </button>

          {canRespond && (
            <>
              <button onClick={onLike} disabled={!ready} aria-pressed={liked}
                title={ready ? (liked ? "Selected. Activate to undo." : "Tell us this plan works for you") : "Available once your responses have loaded"}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12.5px] font-bold transition-colors disabled:opacity-40"
                style={liked
                  ? { backgroundColor: REF.greenInk, color: "#FFFFFF", border: "1px solid #3E9E60" }
                  : { backgroundColor: "#FFFFFF", color: REF.ink, border: `1px solid ${REF.line}` }}>
                <Check size={13} /> {liked ? "Accepted" : "This works for us"}
              </button>

              <button onClick={onFeedback} disabled={!ready}
                title={gaveFeedback ? "Open your feedback to read or change it" : "Tell us what would work better"}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12.5px] font-bold transition-colors disabled:opacity-40"
                style={{ backgroundColor: "#FFFFFF", color: REF.ink2, border: `1px solid ${REF.line}` }}>
                {gaveFeedback ? <><Pencil size={13} /> Edit your feedback</> : <><MessageSquareQuote size={13} /> Share feedback</>}
              </button>

              <button onClick={onInterest} disabled={!ready} aria-pressed={interested}
                title={interested ? "Selected. Activate to undo." : "Ask your HCL Healthcare account team to get in touch about this plan"}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12.5px] font-semibold transition-colors disabled:opacity-40"
                style={interested
                  ? { backgroundColor: STATUS.interested.bg, color: STATUS.interested.fg, border: `1px solid ${STATUS.interested.rail}` }
                  : { backgroundColor: "transparent", color: REF.ink2, border: "1px solid transparent" }}>
                <PhoneCall size={13} /> {interested ? "Contact requested" : "Talk to us"}
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/* ─────────────────────── Closing cards ─────────────────────── */

function Card({ children }) {
  return (
    <div className="rounded-2xl p-5" style={{ backgroundColor: "#FFFFFF", border: `1px solid ${REF.line}`, boxShadow: REF.card }}>
      {children}
    </div>
  );
}

function CardHead({ Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-3.5">
      <Icon size={15} style={{ color: REF.ink2 }} />
      <h3 className="text-[13.5px] font-extrabold font-[var(--font-inter)]" style={{ color: REF.ink }}>{title}</h3>
    </div>
  );
}

function SourceCard({ tally }) {
  const total = tally.reduce((s, [, n]) => s + n, 0);
  return (
    <Card>
      <CardHead Icon={Stethoscope} title="Where these figures come from" />
      <div className="flex gap-0.5 h-2.5 rounded-full overflow-hidden mb-3">
        {tally.map(([s, n]) => (
          <span key={s} style={{ flex: n, backgroundColor: SOURCE_ACCENT[s] || REF.line }} />
        ))}
      </div>
      <ul className="space-y-1.5">
        {tally.map(([s, n]) => (
          <li key={s} className="flex items-center justify-between text-[12.5px]">
            <span className="flex items-center gap-2" style={{ color: REF.ink2 }}>
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: SOURCE_ACCENT[s] || REF.line }} />
              {s}
            </span>
            <span className="font-bold" style={{ color: REF.ink }}>{n} {n === 1 ? "plan" : "plans"}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11.5px] mt-3 pt-3" style={{ color: REF.ink3, borderTop: `1px solid ${REF.line}` }}>
        Some plans draw on more than one dashboard, so these add to {total} across {PLAN_COUNT} plans.
      </p>
    </Card>
  );
}

function NextStepsCard({ clientName, isInternal, done }) {
  /* Process, not outcomes. Measures differ in kind across plans, so a card
     promising results would be asserting something the content does not support. */
  const steps = isInternal
    ? [
        "The client tells us which plans work for them",
        "Your account team scopes dates, space and audiences with them",
        "HCL Healthcare runs it and the results come back into these dashboards",
      ]
    : [
        "You tell us which plans work for you",
        `We scope dates, space and audiences with ${clientName}`,
        "HCL Healthcare runs it and you see it back in these dashboards",
      ];
  return (
    <Card>
      <CardHead Icon={Target} title={done ? "Thank you. What happens next" : "What happens next"} />
      <ul className="space-y-2.5">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed" style={{ color: REF.ink2 }}>
            <CircleCheck size={15} className="shrink-0 mt-px" style={{ color: REF.green }} />
            <span>{s}</span>
          </li>
        ))}
      </ul>
      {!isInternal && (
        <p className="text-[11.5px] mt-3 pt-3" style={{ color: REF.ink3, borderTop: `1px solid ${REF.line}` }}>
          You can change any answer on this page at any time.
        </p>
      )}
    </Card>
  );
}

function DownloadCard({ isInternal, onDownload }) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <img src="/pillar-act.png" alt="" width={52} height={52} className="shrink-0 -mt-1" />
        <div className="flex-1 min-w-0">
          <h3 className="text-[13.5px] font-extrabold font-[var(--font-inter)]" style={{ color: REF.ink }}>
            {isInternal ? "Take the review away" : "Take the plans away"}
          </h3>
          <p className="text-[12.5px] mt-1 leading-relaxed" style={{ color: REF.ink2 }}>
            {isInternal
              ? `One file with all ${PLAN_COUNT} plans and the response recorded against each.`
              : `One file with all ${PLAN_COUNT} plans, the figures behind them and the date they were fixed.`}
          </p>
        </div>
      </div>
      <Button onClick={onDownload} className="w-full h-10 mt-4 rounded-lg text-[13px] font-bold text-white"
        style={{ background: REF.violetGrad, boxShadow: "0 2px 10px rgba(107,59,212,0.30)" }}>
        <Download size={14} className="mr-1.5" />
        {isInternal ? "Download response report" : "Download all plans"}
      </Button>
    </Card>
  );
}

function EmptyFilter({ filter, clientName, total, onReset }) {
  /* Stating the fact, not describing the filter. "Nothing here yet" implied
     something was coming. */
  const COPY = {
    awaiting:   ["Nothing is awaiting a response", `${clientName} has answered all ${total} plans.`],
    liked:      ["No plans accepted", `${clientName} has not accepted any plan yet.`],
    feedback:   ["No feedback shared", `${clientName} has not shared feedback on any plan yet.`],
    interested: ["No contact requests", `${clientName} has not asked to be contacted about any plan.`],
  };
  const [heading, body] = COPY[filter] || ["No plans match", "Show all plans to see every recommendation."];
  return (
    <div className="rounded-2xl py-16 text-center" style={{ backgroundColor: "#FFFFFF", border: `1px solid ${REF.line}` }}>
      <p className="text-[15px] font-bold" style={{ color: REF.ink }}>{heading}</p>
      <p className="text-[12.5px] mt-1.5" style={{ color: REF.ink2 }}>{body}</p>
      <Button variant="outline" onClick={onReset} className="h-9 px-4 rounded-lg text-[13px] font-semibold mt-4">
        Show all {total} plans
      </Button>
    </div>
  );
}

/* ─────────────────────── Panel ─────────────────────── */

/** Section headings: the plan's own wording where it has one, else the defaults. */
const headingsOf = (plan) => ({
  whyNow: plan.headings?.whyNow || "Why this, why now",
  hcl: plan.headings?.hcl || "How HCL Healthcare helps you run this",
  yourTeam: plan.headings?.yourTeam || "What your team does",
  measures: plan.headings?.measures || "How we measure this",
});

const itemLines = (item, indent = "  ") => {
  if (typeof item === "string") return [`${indent}- ${item}`];
  return [
    `${indent}- ${item.lead ? `${item.lead}: ` : ""}${item.text}`,
    ...(item.sub || []).map((t) => `${indent}    · ${t}`),
  ];
};

const planBody = (plan) => {
  const h = headingsOf(plan);
  const many = (plan.initiatives?.length || 0) > 1;
  return [
    "",
    h.whyNow.toUpperCase(),
    ...(plan.whyNowLead ? [`  ${plan.whyNowLead}`] : []),
    ...plan.whyNow.map((s) => `  - ${s}`),
    "",
    h.hcl.toUpperCase(),
    ...(plan.initiatives || []).flatMap((ini, i) => [
      `  ${many ? `${i + 1}. ` : ""}${ini.title}${ini.tagline ? ` (${ini.tagline})` : ""}`,
      ...(ini.intro ? [`     ${ini.intro}`] : []),
      ...(ini.items || []).flatMap((it) => itemLines(it, "     ")),
    ]),
    ...(plan.hclRuns || []).flatMap((it) => itemLines(it)),
    "",
    h.yourTeam.toUpperCase(),
    ...plan.yourTeam.map((s) => `  - ${s}`),
    ...(plan.measures?.length ? ["", h.measures.toUpperCase(), ...plan.measures.map((s) => `  - ${s}`)] : []),
  ];
};

const responseLines = (r, ready) => {
  if (!ready) return ["", "RESPONSE: could not be loaded"];
  if (!r?.status && !r?.interested) return ["", "RESPONSE: awaiting"];
  return [
    "",
    `RESPONSE: ${r.status === "LIKED" ? "Accepted" : r.status === "FEEDBACK" ? "Feedback shared" : "Awaiting"}`,
    ...(r.feedbackReason ? [`  Reason: ${r.feedbackReason}`] : []),
    ...(r.feedbackText ? [`  Note: ${r.feedbackText}`] : []),
    ...(r.interested ? ["  Asked to be contacted"] : []),
    ...(r.by ? [`  By ${r.by}${r.updatedAt ? `, ${longDate(r.updatedAt)}` : ""}`] : []),
  ];
};

function saveText(text, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* The heading label is muted grey, not accent — three violet uppercase
   headings down one panel read as three alarms rather than three sections.
   Only the small icon carries the plan's colour, and the content below it is
   the darkest thing in the block, so the eye lands on the words. */
/** One list point: a string, or { lead, text, sub } with nested points. */
function ItemText({ item, accent }) {
  if (typeof item === "string") return <span>{item}</span>;
  return (
    <span className="min-w-0">
      {item.lead && <strong className="font-semibold">{item.lead}: </strong>}
      {item.text}
      {item.sub?.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {item.sub.map((t, j) => (
            <li key={j} className="flex gap-2.5" style={{ color: REF.ink2 }}>
              <span className="mt-[11px] shrink-0 w-2 h-px" style={{ backgroundColor: accent }} />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

function ItemList({ items, accent }) {
  return (
    <ul className="space-y-2.5">
      {items.map((t, i) => (
        <li key={i} className="flex gap-3 text-[13.5px] leading-[1.65]" style={{ color: REF.ink }}>
          <span className="mt-[7px] shrink-0 w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent, opacity: 0.5 }} />
          <ItemText item={t} accent={accent} />
        </li>
      ))}
    </ul>
  );
}

/* Collapsible: the whole header row is the toggle. Only the first section starts
   open, so the panel reads as a short outline and each part is one click away. */
function SectionShell({ Icon, title, accent, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: "#FFFFFF", border: `1px solid ${accent}40` }}>
      {/* An accent-tinted bar with dark text, so the headers read as controls
          even when every section is closed. */}
      <h4 className="m-0">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
          className="w-full flex items-center gap-2.5 px-5 py-3.5 text-left text-[12px] font-bold uppercase tracking-[0.07em] transition-[filter] hover:brightness-[0.97]"
          style={{ color: REF.ink, backgroundColor: `${accent}14`, borderBottom: open ? `1px solid ${accent}33` : "none" }}>
          <span className="shrink-0 w-6 h-6 rounded-md inline-flex items-center justify-center" style={{ backgroundColor: `${accent}26` }}>
            <Icon size={13} style={{ color: accent }} />
          </span>
          <span className="flex-1 min-w-0">{title}</span>
          <ChevronDown size={17} strokeWidth={2.5} className="shrink-0 transition-transform duration-200"
            style={{ transform: open ? "rotate(180deg)" : "none", color: accent }} />
        </button>
      </h4>
      {open && <div className="px-5 pt-4 pb-5">{children}</div>}
    </div>
  );
}

function Section({ Icon, title, items, lead = null, accent, defaultOpen = false }) {
  if (!items?.length) return null;
  return (
    <SectionShell Icon={Icon} title={title} accent={accent} defaultOpen={defaultOpen}>
      {lead && <p className="text-[14px] font-semibold leading-snug mb-3" style={{ color: REF.ink }}>{lead}</p>}
      <ItemList items={items} accent={accent} />
    </SectionShell>
  );
}

/* Named initiatives (a campaign, a process change). Numbered only when there
   is more than one, as the content doc does. */
function InitiativesSection({ Icon, title, initiatives, accent }) {
  if (!initiatives?.length) return null;
  const many = initiatives.length > 1;
  return (
    <SectionShell Icon={Icon} title={title} accent={accent}>
      <div className="space-y-4">
        {initiatives.map((ini, i) => (
          <div key={i} className={i > 0 ? "pt-4" : ""} style={i > 0 ? { borderTop: `1px solid ${REF.line}` } : undefined}>
            <div className="flex gap-3">
              {many && (
                <span className="shrink-0 w-4 text-right text-[12px] font-bold tabular-nums leading-[1.5]" style={{ color: REF.ink3 }}>{i + 1}</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-snug" style={{ color: REF.ink }}>{ini.title}</p>
                {ini.tagline && <p className="text-[12.5px] italic mt-0.5" style={{ color: accent }}>{ini.tagline}</p>}
                {ini.intro && <p className="text-[13.5px] leading-[1.65] mt-1.5" style={{ color: REF.ink }}>{ini.intro}</p>}
                {ini.items?.length > 0 && <div className="mt-2.5"><ItemList items={ini.items} accent={accent} /></div>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/* ─────────────────────── Conversation ───────────────────────
   The client's feedback and the account team's replies on one plan, in time
   order. The account team (Super Admin, Internal Ops, KAM) can reply; the
   client reads the replies here. A client's own words still go through the
   feedback form, so nobody can post as the client. */

const MAX_REPLY = 2000;
const shortDateTime = (d) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

function Bubble({ who, when, tone, children, action }) {
  const team = tone === "team";
  return (
    <div className="rounded-xl px-4 py-3" style={{
      backgroundColor: team ? REF.violetSoft : "#FAFAFC",
      border: `1px solid ${team ? `${REF.violet}33` : REF.line}`,
      marginLeft: team ? 24 : 0, marginRight: team ? 0 : 24,
    }}>
      <div className="flex items-center justify-between gap-3 mb-1">
        <span className="text-[12px] font-bold" style={{ color: team ? REF.violetInk : REF.ink }}>{who}</span>
        <span className="flex items-center gap-2 shrink-0">
          {when && <span className="text-[11.5px]" style={{ color: REF.ink3 }}>{when}</span>}
          {action}
        </span>
      </div>
      <div className="text-[13px] leading-relaxed whitespace-pre-wrap break-words" style={{ color: REF.ink }}>{children}</div>
    </div>
  );
}

function ConversationSection({ plan, response, replies, ready, isInternal, accent, onReply, onDeleteReply }) {
  const PLAN_CLIENT = useContext(ClientNameContext);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const hasFeedback = ready && response?.status === "FEEDBACK" && (response.feedbackReason || response.feedbackText);
  const list = ready ? replies || [] : [];

  // A client with nothing to read sees no section at all.
  if (!isInternal && !hasFeedback && list.length === 0) return null;

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const ok = await onReply(body);
    setSending(false);
    if (ok) setText("");
  };
  const left = MAX_REPLY - text.length;

  return (
    <SectionShell key={`conv-${plan.id}`} Icon={MessageSquareQuote} accent={accent}
      title={list.length ? `Conversation · ${list.length} ${list.length === 1 ? "reply" : "replies"}` : "Conversation"}
      defaultOpen={hasFeedback || list.length > 0}>
      <div className="space-y-2.5">
        {hasFeedback && (
          <Bubble tone="client"
            who={isInternal ? `${PLAN_CLIENT}${response.by ? ` · ${response.by}` : ""}` : "Your feedback"}
            when={shortDateTime(response.updatedAt)}>
            {response.feedbackReason && <strong className="font-semibold">{response.feedbackReason}</strong>}
            {response.feedbackReason && response.feedbackText ? " — " : ""}
            {response.feedbackText}
          </Bubble>
        )}

        {list.map((r) => (
          <Bubble key={r.id} tone="team"
            who={`${isInternal ? "" : "HCL Healthcare · "}${r.by}${r.mine ? " (you)" : ""}`}
            when={shortDateTime(r.createdAt)}
            action={isInternal && r.mine ? (
              confirmId === r.id ? (
                <span className="flex items-center gap-1.5">
                  <button onClick={() => { setConfirmId(null); onDeleteReply(r.id); }}
                    className="text-[11.5px] font-bold" style={{ color: "#B91C1C" }}>Delete</button>
                  <button onClick={() => setConfirmId(null)} className="text-[11.5px] font-semibold" style={{ color: REF.ink3 }}>Keep</button>
                </span>
              ) : (
                <button onClick={() => setConfirmId(r.id)} aria-label="Delete this reply" title="Delete this reply"
                  className="p-0.5 rounded hover:bg-white/70" style={{ color: REF.ink3 }}>
                  <Trash2 size={12} />
                </button>
              )
            ) : null}>
            {r.body}
          </Bubble>
        ))}

        {!isInternal && hasFeedback && list.length === 0 && (
          <p className="text-[12.5px]" style={{ color: REF.ink3 }}>
            Your HCL Healthcare account team has not replied yet. Their reply will appear here.
          </p>
        )}

        {isInternal && (
          <div className="pt-1">
            {!hasFeedback && list.length === 0 && (
              <p className="text-[12.5px] mb-2" style={{ color: REF.ink3 }}>
                {PLAN_CLIENT} has not left feedback on this plan. You can still write to them about it.
              </p>
            )}
            <label htmlFor={`reply-${plan.id}`} className="sr-only">Reply to {PLAN_CLIENT}</label>
            <textarea id={`reply-${plan.id}`} value={text} rows={3} maxLength={MAX_REPLY} disabled={!ready}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Reply to ${PLAN_CLIENT}. They will see this under the plan.`}
              className="w-full rounded-lg px-3.5 py-2.5 text-[13px] resize-none disabled:opacity-50"
              style={{ border: `1px solid ${REF.line}`, color: REF.ink, backgroundColor: "#FFFFFF" }} />
            <div className="flex items-center justify-between gap-3 mt-2">
              <span className="text-[11.5px]" aria-live="polite" style={{ color: left <= 0 ? "#B91C1C" : REF.ink3 }}>
                {left <= 200 ? `${left} characters left` : ""}
              </span>
              <button onClick={send} disabled={!ready || sending || !text.trim()}
                className="h-9 px-4 rounded-lg inline-flex items-center gap-1.5 text-[12.5px] font-bold text-white disabled:opacity-40"
                style={{ background: REF.violetGrad, boxShadow: "0 2px 8px rgba(107,59,212,0.28)" }}>
                <Send size={13} /> {sending ? "Sending…" : `Send to ${PLAN_CLIENT}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </SectionShell>
  );
}

function PlanPanel({ plan, response, phase, replies = [], onReply, onDeleteReply, canRespond, isInternal, clientName, onClose, onInterest, onLike, onFeedback }) {
  const PLAN_CLIENT = useContext(ClientNameContext);
  const accent = accentOf(plan);
  const Icon = PLAN_ICON[plan.id] || Lightbulb;
  const h = headingsOf(plan);
  const ready = phase === "ready";
  const liked = ready && response?.status === "LIKED";
  const gaveFeedback = ready && response?.status === "FEEDBACK";
  const interested = ready && !!response?.interested;
  const headingRef = useRef(null);
  useEffect(() => { headingRef.current?.focus(); }, [plan.id]);

  const download = () => saveText(
    [
      "HABIT INTELLIGENCE — ACTION PLAN",
      plan.title, "",
      `${plan.heroNumber} ${plan.numberLabel}`,
      plan.detail, "",
      `Date range considered: ${plan.dateRange}`,
      ...planBody(plan), "",
      `Sources: ${plan.sources.join(", ")}`,
    ].join("\n"),
    `action-plan-${plan.id}.txt`,
  );

  return (
    <div className="flex flex-col min-h-full">
      {/* Everything is capped to a reading measure and centred. At 50vw the
          panel is ~1000px on a large screen, and text set edge to edge ran to
          ~110 characters a line — well past the point where the eye loses its
          place returning to the left margin. */}
      <div className="px-7 pt-6 pb-4 sticky top-0 z-10" style={{ backgroundColor: "#FFFFFF", borderBottom: `1px solid ${REF.line}` }}>
        <div className="max-w-[680px] mx-auto w-full">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {plan.sources.map((s) => (
                <span key={s} className="px-2 py-0.5 rounded text-[11px] font-semibold"
                  style={{ backgroundColor: SOURCE_SOFT[s] || REF.violetSoft, color: SOURCE_INK[s] || REF.violetInk }}>{s}</span>
              ))}
              <StatusChip response={response} phase={phase} />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={download} variant="outline" className="h-8 px-3 rounded-lg text-[12px] font-semibold"
                aria-label={`Download ${plan.title} as a text file`}>
                <Download size={13} className="mr-1.5" /> Download plan
              </Button>
              <button onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-gray-50" style={{ border: `1px solid ${REF.line}` }}>
                <X size={14} style={{ color: REF.ink3 }} />
              </button>
            </div>
          </div>
          <div className="flex items-start gap-3 mt-3.5">
            <span className="shrink-0 h-11 w-11 rounded-[13px] inline-flex items-center justify-center" style={{ backgroundColor: `${accent}1A` }}>
              <Icon size={21} style={{ color: accent }} />
            </span>
            <div className="min-w-0">
              <h2 ref={headingRef} tabIndex={-1} className="text-[21px] font-extrabold tracking-[-0.02em] leading-snug font-[var(--font-inter)] outline-none"
                style={{ color: REF.ink }}>{plan.title}</h2>
              <p className="text-[13px] mt-1 leading-relaxed" style={{ color: REF.ink2 }}>{plan.detail}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Each section is its own card on a tinted ground, so the panel reads as
          a short stack of discrete blocks rather than one long column of text
          split by hairlines. */}
      <div className="px-7 py-6 flex-1" style={{ backgroundColor: "#F7F7FB" }}>
        <div className="max-w-[680px] mx-auto w-full space-y-3.5">
        {/* Snapshot: the figure and its provenance on two tight lines rather
            than a tall slab with the number marooned on the left. */}
        <div className="rounded-2xl px-5 py-4" style={{ backgroundColor: `${accent}14`, border: `1px solid ${accent}26` }}>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em] font-[var(--font-inter)]" style={{ color: accent }}>
              {plan.heroNumber}
            </span>
            <span className="text-[13px]" style={{ color: REF.ink2 }}>{plan.numberLabel}</span>
          </div>
          <div className="mt-3 pt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11.5px]" style={{ borderTop: `1px solid ${accent}22`, color: REF.ink2 }}>
            <span><strong style={{ color: REF.ink }}>Date range considered:</strong> {plan.dateRange}</span>
          </div>
        </div>

        {/* Keyed on the plan so switching plans resets which sections are open. */}
        <Section key={`why-${plan.id}`} Icon={Lightbulb} title={h.whyNow} lead={plan.whyNowLead} items={plan.whyNow} accent={accent} defaultOpen />
        <InitiativesSection key={`ini-${plan.id}`} Icon={Stethoscope} title={h.hcl} initiatives={plan.initiatives} accent={accent} />
        <Section key={`hcl-${plan.id}`} Icon={Stethoscope} title={h.hcl} items={plan.hclRuns} accent={accent} />
        <Section key={`team-${plan.id}`} Icon={Users} title={h.yourTeam} items={plan.yourTeam} accent={accent} />
        {plan.measures?.length > 0 && (
          <SectionShell key={`measures-${plan.id}`} Icon={Target} title={h.measures} accent={accent}>
            <div className="flex flex-wrap gap-2">
              {plan.measures.map((m, i) => (
                <span key={i} className="px-3 py-1.5 rounded-lg text-[12.5px]"
                  style={{ backgroundColor: "#FAFAFC", border: `1px solid ${REF.line}`, color: REF.ink }}>{m}</span>
              ))}
            </div>
          </SectionShell>
        )}

        <ConversationSection key={`conv-${plan.id}`} plan={plan} response={response} replies={replies}
          ready={ready} isInternal={isInternal} accent={accent}
          onReply={onReply} onDeleteReply={onDeleteReply} />

        <div className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4 flex-wrap"
          style={{ backgroundColor: REF.violetSoft, border: `1px solid ${REF.violet}30` }}>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-bold" style={{ color: REF.violetInk }}>Need help implementing this?</p>
            <p className="text-[12.5px] mt-0.5 leading-relaxed" style={{ color: REF.violetInk }}>
              Your HCL Healthcare account team can scope this plan with you, agree dates, and confirm what we would need from {PLAN_CLIENT}.
            </p>
          </div>
          {canRespond ? (
            <button onClick={onInterest} disabled={!ready} aria-pressed={interested}
              className="h-9 px-4 rounded-lg inline-flex items-center gap-1.5 text-[12.5px] font-bold transition-colors shrink-0 disabled:opacity-40"
              style={interested
                ? { backgroundColor: "#FFFFFF", color: STATUS.interested.fg, border: `1px solid ${STATUS.interested.rail}` }
                : { background: REF.violetGrad, color: "#FFFFFF", border: "1px solid transparent", boxShadow: "0 2px 8px rgba(107,59,212,0.28)" }}>
              {interested ? <><Check size={13} /> Contact requested</> : <><PhoneCall size={13} /> Talk to us</>}
            </button>
          ) : interested ? (
            <span className="text-[12.5px] font-semibold shrink-0" style={{ color: STATUS.interested.fg }}>
              {`${PLAN_CLIENT} asked to be contacted about this plan${response?.updatedAt ? ` on ${longDate(response.updatedAt)}` : ""}.`}
            </span>
          ) : null}
        </div>
        </div>
      </div>

      {/* The decision is formed here, so it can be closed here. */}
      <div className="px-7 py-4 sticky bottom-0" style={{ backgroundColor: "#FFFFFF", borderTop: `1px solid ${REF.line}` }}>
        <div className="max-w-[680px] mx-auto w-full flex items-center gap-2.5 flex-wrap">
        {canRespond ? (
          <>
            <button onClick={onLike} disabled={!ready} aria-pressed={liked}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-[10px] text-[13px] font-bold transition-colors disabled:opacity-40"
              style={liked
                ? { backgroundColor: REF.greenInk, color: "#FFFFFF", border: "1px solid #3E9E60" }
                : { background: REF.violetGrad, color: "#FFFFFF", border: "1px solid transparent", boxShadow: "0 2px 8px rgba(107,59,212,0.28)" }}>
              <Check size={14} /> {liked ? "Accepted" : "This works for us"}
            </button>
            <button onClick={onFeedback} disabled={!ready}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-[10px] text-[13px] font-bold transition-colors disabled:opacity-40"
              style={{ backgroundColor: "#FFFFFF", color: REF.ink, border: `1px solid ${REF.line}` }}>
              {gaveFeedback ? <><Pencil size={14} /> Edit your feedback</> : <><MessageSquareQuote size={14} /> Share feedback</>}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-[12.5px]" style={{ color: REF.ink3 }}>Client response:</span>
            <StatusChip response={response} phase={phase} />
            {ready && response?.by && (
              <span className="text-[12px]" style={{ color: REF.ink2 }}>
                Answered by {response.by}{response.updatedAt ? `, ${longDate(response.updatedAt)}` : ""}
              </span>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────── Feedback ─────────────────────── */

function FeedbackForm({ plan, existing, onCancel, onSubmit, onRemove }) {
  const isEdit = existing?.status === "FEEDBACK";
  const [reason, setReason] = useState(isEdit ? existing.feedbackReason : null);
  const [text, setText] = useState(isEdit ? existing.feedbackText || "" : "");
  const [confirmRemove, setConfirmRemove] = useState(false);

  // This reason is a data-quality report, not a scheduling objection, so the
  // placeholder asks for what a data report needs. The stored string is unchanged.
  const isDataReason = reason === "The data does not match what we see";
  const left = MAX_FEEDBACK - text.length;

  return (
    <div className="p-6">
      <h3 className="text-[18px] font-extrabold tracking-[-0.01em] font-[var(--font-inter)]" style={{ color: REF.ink }}>
        {isEdit ? "Edit your feedback" : "Tell us what would work better"}
      </h3>
      <p className="text-[12.5px] mt-1" style={{ color: REF.ink2 }}>{plan.title}</p>

      <fieldset className="mt-5 border-0 p-0 m-0">
        <legend className="text-[13px] font-bold mb-1" style={{ color: REF.ink }}>
          What does not fit?
        </legend>
        <p className="text-[12px] mb-2.5" style={{ color: REF.ink3 }}>Required. Pick one.</p>
        <div className="space-y-1.5">
          {FEEDBACK_REASONS.map((r) => {
            const on = reason === r;
            return (
              <label key={r} className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg cursor-pointer text-[13px] transition-colors"
                style={{
                  border: `1px solid ${on ? REF.violetInk : REF.line}`,
                  backgroundColor: on ? REF.violetSoft : "#FFFFFF",
                  color: on ? REF.violetInk : REF.ink,
                  fontWeight: on ? 700 : 400,
                }}>
                <input type="radio" name="feedback-reason" value={r} checked={on}
                  onChange={() => setReason(r)} className="sr-only" />
                <span aria-hidden className="w-4 h-4 rounded-full shrink-0 inline-flex items-center justify-center"
                  style={{ border: `1.5px solid ${on ? REF.violetInk : REF.line}` }}>
                  {on && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: REF.violetInk }} />}
                </span>
                {r}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-5">
        <label htmlFor="feedback-text" className="text-[13px] font-bold block mb-2" style={{ color: REF.ink }}>
          What would you like a plan on instead? (optional)
        </label>
        <textarea id="feedback-text" value={text} rows={4} maxLength={MAX_FEEDBACK}
          onChange={(e) => setText(e.target.value)}
          placeholder={isDataReason
            ? "For example, the number you expected and where you saw it"
            : "For example, what you would rather we tackle, or when this might work better"}
          className="w-full rounded-lg px-3.5 py-2.5 text-[13px] resize-none"
          style={{ border: `1px solid ${REF.line}`, color: REF.ink }} />
        {left <= 200 && (
          <p className="text-[11.5px] mt-1 text-right" aria-live="polite" style={{ color: left <= 0 ? "#B91C1C" : REF.ink3 }}>
            {left} characters left
          </p>
        )}
      </div>

      {confirmRemove ? (
        <div className="mt-6 rounded-lg px-4 py-3" style={{ backgroundColor: "#FEF2F2", border: "1px solid #FCA5A5" }}>
          <p className="text-[13px] font-semibold" style={{ color: "#991B1B" }}>
            Remove your feedback? Your reason and your note will be deleted.
          </p>
          <div className="flex items-center gap-2.5 mt-3">
            <Button onClick={onRemove} className="h-9 px-4 rounded-lg text-[13px] font-bold text-white" style={{ backgroundColor: "#B91C1C" }}>
              <Trash2 size={13} className="mr-1.5" /> Remove feedback
            </Button>
            <Button variant="outline" autoFocus onClick={() => setConfirmRemove(false)} className="h-9 px-4 rounded-lg text-[13px] font-semibold">
              Keep it
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex items-center justify-between gap-2.5 flex-wrap">
          {isEdit ? (
            <button onClick={() => setConfirmRemove(true)} className="h-9 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5" style={{ color: "#B91C1C" }}>
              <Trash2 size={13} /> Remove feedback
            </button>
          ) : <span />}
          <div className="flex items-center gap-2.5">
            {!reason && <span id="reason-hint" className="text-[12px]" style={{ color: REF.ink3 }}>Pick a reason to continue.</span>}
            <Button variant="outline" onClick={onCancel} className="h-9 px-4 rounded-lg text-[13px]">Cancel</Button>
            <Button onClick={() => reason && onSubmit(reason, text, isEdit)}
              aria-disabled={!reason} aria-describedby={!reason ? "reason-hint" : undefined}
              className="h-9 px-4 rounded-lg text-[13px] font-bold text-white"
              style={reason ? { background: REF.violetGrad, boxShadow: "0 2px 8px rgba(107,59,212,0.28)" } : { backgroundColor: REF.ink3 }}>
              {isEdit ? "Save changes" : "Send to the Habit Intelligence team"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
