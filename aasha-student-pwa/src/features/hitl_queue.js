/**
 * Aasha Student PWA — K-12 Arena Launcher, HITL Review Queue & Readiness Remediation Domain.
 * Modularized from src/app.js with zero circular dependencies.
 */

import {
  renderBookCompilerStudioPanel,
  wireBookCompilerStudioHandlers,
} from "./studio_compiler.js";
import {
  enqueueHitlReview,
  syncPendingHitlReviewsWithServer,
  syncHitlReviewsBatchWithServer,
  exportHitlReviewPackFromServer,
  importHitlReviewPackToServer,
  syncK12TeasTelemetryWithServer,
  exportK12TeasPackFromServer,
  importK12TeasPackToServer,
  enqueueRemediationCompletion,
} from "../sync.js";

/**
 * Canonical K-12 grade band definitions for filtering Arena chapters.
 * @type {Array<{id: string, label: string, minGrade: number, maxGrade: number}>}
 */
export const K12_GRADE_BANDS = [
  { id: "ALL", label: "All", minGrade: 1, maxGrade: 12 },
  { id: "G1-G5", label: "Foundational G1-G5", minGrade: 1, maxGrade: 5 },
  { id: "G6-G8", label: "Middle G6-G8", minGrade: 6, maxGrade: 8 },
  { id: "G9-G10", label: "Secondary G9-G10", minGrade: 9, maxGrade: 10 },
  { id: "G11-G12", label: "Senior STEM G11-G12", minGrade: 11, maxGrade: 12 },
];

/**
 * Maps a numeric grade (1-12) to its K-12 grade band identifier.
 * @param {number|string} grade - Student or chapter grade level.
 * @returns {string} Grade band ID (e.g. 'G1-G5', 'G6-G8', 'G9-G10', 'G11-G12', or 'ALL').
 */
export function getK12GradeBand(grade) {
  const g = Number(grade || 0);
  if (g >= 1 && g <= 5) return "G1-G5";
  if (g >= 6 && g <= 8) return "G6-G8";
  if (g >= 9 && g <= 10) return "G9-G10";
  if (g >= 11 && g <= 12) return "G11-G12";
  return "ALL";
}

/**
 * Filters K-12 chapters by the selected grade band ID or label.
 * @param {Array<Object>} [chapters=[]] - List of K-12 curriculum chapter objects.
 * @param {string} [activeBand='ALL'] - Active grade band ID or label.
 * @returns {Array<Object>} Filtered list of chapters.
 */
export function filterK12ChaptersByBand(chapters = [], activeBand = "ALL") {
  const list = Array.isArray(chapters) ? chapters : [];
  const bandKey = String(activeBand || "ALL").trim();
  if (!bandKey || bandKey === "ALL" || bandKey.toLowerCase() === "all") {
    return list;
  }
  const band = K12_GRADE_BANDS.find(
    (b) => b.id === bandKey || b.label.toLowerCase() === bandKey.toLowerCase()
  );
  if (!band) return list;
  return list.filter((ch) => {
    const g = Number(ch.grade || 0);
    return g >= band.minGrade && g <= band.maxGrade;
  });
}

/**
 * Renders the K-12 Offline Arena Launcher card HTML with grade-band filter pills.
 * @param {Array<Object>} [chapters=[]] - K-12 curriculum chapters.
 * @param {string} [apiBase=''] - Base URL for arena links.
 * @param {string} [activeBand='ALL'] - Currently active grade band filter.
 * @returns {string} HTML string for the K-12 Arena Launcher card.
 */
export function renderK12ArenaLauncherCard(chapters = [], apiBase = "", activeBand = "ALL") {
  const list = Array.isArray(chapters) ? chapters : [];
  const selectedBandObj =
    K12_GRADE_BANDS.find(
      (b) => b.id === activeBand || b.label.toLowerCase() === String(activeBand || "ALL").toLowerCase()
    ) || K12_GRADE_BANDS[0];
  const selectedBandId = selectedBandObj.id;
  const filtered = filterK12ChaptersByBand(list, selectedBandId);

  const pillsHtml = K12_GRADE_BANDS.map((band) => {
    const bandCount = filterK12ChaptersByBand(list, band.id).length;
    const isSel = band.id === selectedBandId;
    return `<button type="button" class="k12-band-filter-pill" data-action="filter-k12-band" data-band="${band.id}" aria-pressed="${isSel ? "true" : "false"}" style="min-width:44px;min-height:44px;padding:6px 12px;border-radius:999px;border:1px solid ${isSel ? "#0f766e" : "#cbd5e1"};background:${isSel ? "#0f766e" : "#f8fafc"};color:${isSel ? "#ffffff" : "#334155"};font-weight:600;cursor:pointer;">${band.label} (${bandCount})</button>`;
  }).join("");

  const items = filtered.map((ch) => {
    const cid = String(ch.chapter_id || "").trim();
    const grade = Number(ch.grade || 0);
    const bandId = getK12GradeBand(grade);
    const topic = String(ch.topic || cid);
    const tier = String(ch.tier || "TIER_1");
    const hasPerseus = Boolean(ch.perseus) || String(ch.engine || "").toLowerCase().includes("perseus") || grade >= 6;
    const rawHitlStatus = String(ch.hitlStatus || ch.hitl_status || "PENDING").trim().toUpperCase();
    const hitlStatus =
      rawHitlStatus === "APPROVED" || rawHitlStatus === "NEEDS_REVISION"
        ? rawHitlStatus
        : "PENDING";
    const hitlBadgeColors =
      hitlStatus === "APPROVED"
        ? { bg: "#dcfce7", color: "#166534" }
        : hitlStatus === "NEEDS_REVISION"
          ? { bg: "#fee2e2", color: "#991b1b" }
          : { bg: "#fef3c7", color: "#92400e" };
    const hitlTag = `<span class="k12-hitl-status-badge" data-hitl-status="${hitlStatus}" style="margin-left:8px;padding:2px 8px;border-radius:999px;background:${hitlBadgeColors.bg};color:${hitlBadgeColors.color};font-size:0.75rem;font-weight:700;">${hitlStatus}</span>`;
    const perseusTag = hasPerseus
      ? `<span class="k12-perseus-badge" style="margin-left:8px;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#0369a1;font-size:0.75rem;font-weight:700;">Perseus</span>`
      : "";
    return `<li data-grade="${grade}" data-band="${bandId}" data-hitl-status="${hitlStatus}" style="margin:6px 0;"><a class="k12-launch-link" href="${apiBase}/hitl-arena/${cid}" style="display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:6px 10px;">Class ${grade}: ${topic} (${tier})${perseusTag}${hitlTag}</a></li>`;
  }).join("");

  return `
    <section id="k12-arena-launcher-card" data-active-band="${selectedBandId}" aria-label="K-12 Offline Arena Launcher" style="margin-top:12px;padding:12px;border:1px solid #334155;border-radius:10px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">K-12 Offline Arena Launcher (Class 1–12)</h3>
        <div class="k12-badges-row" style="display:flex;gap:6px;flex-wrap:wrap;">
          <span id="k12-chapter-count-badge" class="k12-count-badge" style="padding:4px 10px;border-radius:999px;background:#ecfdf5;color:#065f46;font-size:0.8rem;font-weight:700;">${filtered.length} / ${list.length} Chapters</span>
          <span id="k12-perseus-badge" class="k12-perseus-badge" style="padding:4px 10px;border-radius:999px;background:#e0f2fe;color:#0369a1;font-size:0.8rem;font-weight:700;">Perseus Offline Ready</span>
        </div>
      </div>
      <div class="k12-band-pills-row" role="group" aria-label="Grade band filters" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">${pillsHtml}</div>
      <ul id="k12-arena-list" style="list-style:none;padding:0;margin:0;">${items || "<li>Connect to local Centre Server to load K-12 chapters.</li>"}</ul>
    </section>
  `.trim();
}

/**
 * Wires click handlers for K-12 grade-band filter pills in the Arena Launcher.
 * @param {Document|Element} [rootDoc=globalThis.document] - Root DOM element.
 * @param {Array<Object>} [chapters=[]] - K-12 curriculum chapters.
 * @param {string} [apiBase=''] - Base URL for arena links.
 * @returns {boolean} True if handlers were wired, false otherwise.
 */
export function wireK12ArenaLauncherHandlers(rootDoc = globalThis.document, chapters = [], apiBase = "") {
  if (!rootDoc || typeof rootDoc.querySelectorAll !== "function") return false;
  const pills = rootDoc.querySelectorAll('[data-action="filter-k12-band"]');
  pills.forEach((btn) => {
    btn.addEventListener("click", () => {
      const band = btn.getAttribute("data-band") || "ALL";
      const container = rootDoc.getElementById("k12-arena-launcher-card");
      if (container && container.parentElement) {
        container.outerHTML = renderK12ArenaLauncherCard(chapters, apiBase, band);
        wireK12ArenaLauncherHandlers(rootDoc, chapters, apiBase);
      }
    });
  });
  return true;
}

/**
 * Fetches K-12 curriculum chapters from the server and renders the Arena Launcher card.
 * @param {Function} [fetchImpl=globalThis.fetch] - Fetch implementation.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @returns {Promise<{ok: boolean, chapters: Array<Object>, html: string}>} Loaded curriculum result.
 */
export async function loadK12CurriculumIntoPwa(fetchImpl = globalThis.fetch, apiBase = "") {
  const res = await fetchImpl(`${apiBase}/api/k12-curriculum`);
  if (!res || !res.ok) {
    return { ok: false, html: renderK12ArenaLauncherCard([], apiBase), chapters: [] };
  }
  const data = await res.json();
  const chapters = Array.isArray(data.chapters) ? data.chapters : [];
  return {
    ok: true,
    chapters,
    html: renderK12ArenaLauncherCard(chapters, apiBase),
  };
}

/**
 * Builds a normalized HITL review payload suitable for online submission or offline outbox queueing.
 * @param {string} [chapterId=''] - Target chapter ID.
 * @param {string} [reviewerId=''] - Reviewer identifier.
 * @param {string} [decision='PENDING'] - Review decision ('APPROVED', 'NEEDS_REVISION', or 'PENDING').
 * @param {string} [notes=''] - Optional reviewer notes.
 * @returns {Object} Normalized HITL review payload.
 */
export function buildHitlReviewPayload(chapterId = "", reviewerId = "", decision = "PENDING", notes = "") {
  const normalizedDecision = String(decision || "PENDING").trim().toUpperCase();
  const validDecision =
    normalizedDecision === "APPROVED" || normalizedDecision === "NEEDS_REVISION"
      ? normalizedDecision
      : "PENDING";
  const cid = String(chapterId || "").trim();
  const rid = String(reviewerId || "").trim();
  return {
    chapterId: cid,
    chapter_id: cid,
    reviewerId: rid,
    reviewer_id: rid,
    decision: validDecision,
    hitlStatus: validDecision,
    notes: String(notes ?? "").trim(),
    reviewedAt: new Date().toISOString(),
    offlineQueued: true,
    syncTarget: "/api/hitl-arena/reviews"
  };
}

/**
 * Escapes HTML special characters for safe rendering inside HITL and remediation markup.
 * @param {string} [val=''] - Raw string value to escape.
 * @returns {string} Escaped HTML string.
 */
export function escapeHitlHtml(val = "") {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Computes K-12 readiness statistics across chapters, HITL reviews, and TEAS telemetry events.
 * @param {Array<Object>} [chapters=[]] - K-12 curriculum chapters.
 * @param {Array<Object>} [reviews=[]] - HITL review records.
 * @param {Array<Object>} [telemetryEvents=[]] - TEAS telemetry events.
 * @returns {Object} Aggregated K-12 readiness summary.
 */
export function computeK12ReadinessStats(chapters = [], reviews = [], telemetryEvents = []) {
  const chapterList = Array.isArray(chapters) ? chapters : [];
  const reviewList = Array.isArray(reviews) ? reviews : [];
  const telemetryList = Array.isArray(telemetryEvents) ? telemetryEvents : [];

  const reviewMap = new Map();
  for (const r of reviewList) {
    const rcid = String(r?.chapterId || r?.chapter_id || "").trim().toUpperCase();
    if (rcid) reviewMap.set(rcid, r);
  }

  const grade_bands = {
    "G1-G5": 0,
    "G6-G8": 0,
    "G9-G10": 0,
    "G11-G12": 0,
  };
  let perseus_ready_count = 0;
  const hitl_counts = {
    approved: 0,
    needs_revision: 0,
    pending: 0,
  };

  for (const ch of chapterList) {
    const grade = Number(ch?.grade || 0);
    if (grade >= 1 && grade <= 5) grade_bands["G1-G5"] += 1;
    else if (grade >= 6 && grade <= 8) grade_bands["G6-G8"] += 1;
    else if (grade >= 9 && grade <= 10) grade_bands["G9-G10"] += 1;
    else if (grade >= 11 && grade <= 12) grade_bands["G11-G12"] += 1;

    const hasPerseus =
      Boolean(ch?.perseus) ||
      String(ch?.engine || "").toLowerCase().includes("perseus") ||
      grade >= 6;
    if (hasPerseus) perseus_ready_count += 1;

    const cid = String(ch?.chapter_id || ch?.chapterId || "").trim();
    const rev = reviewMap.get(cid.toUpperCase());
    const rawStatus = String(rev?.decision || ch?.hitlStatus || ch?.hitl_status || "PENDING").trim().toUpperCase();
    if (rawStatus === "APPROVED") hitl_counts.approved += 1;
    else if (rawStatus === "NEEDS_REVISION") hitl_counts.needs_revision += 1;
    else hitl_counts.pending += 1;
  }

  const studentSet = new Set();
  let scoreSum = 0;
  let scoreCount = 0;
  let perseusCorrectSum = 0;
  let perseusTotalSum = 0;
  for (const ev of telemetryList) {
    if (!ev || typeof ev !== "object") continue;
    const sid = String(ev.studentId ?? ev.student_id ?? "").trim();
    if (sid) studentSet.add(sid);
    const rawScore = ev.scorePct ?? ev.score_pct ?? ev.score;
    const score = Number(rawScore);
    if (rawScore !== undefined && rawScore !== null && rawScore !== "" && Number.isFinite(score)) {
      scoreSum += score;
      scoreCount += 1;
    }
    const pCorrect = Number(ev.perseusCorrect ?? ev.perseus_correct ?? 0);
    const pTotal = Number(ev.perseusTotal ?? ev.perseus_total ?? 0);
    if (Number.isFinite(pCorrect) && pCorrect > 0) perseusCorrectSum += pCorrect;
    if (Number.isFinite(pTotal) && pTotal > 0) perseusTotalSum += pTotal;
  }
  const avg_score_pct = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : 0;
  const perseus_accuracy_pct = perseusTotalSum > 0 ? Math.round((perseusCorrectSum / perseusTotalSum) * 1000) / 10 : 0;

  return {
    status: "ok",
    total_chapters: chapterList.length,
    grade_bands,
    perseus_ready_count,
    hitl_counts,
    teas_telemetry: {
      total_events: telemetryList.length,
      unique_students: studentSet.size,
      avg_score_pct,
      perseus_accuracy_pct,
    },
  };
}

/**
 * Builds remediation link pills for chapters flagged with low mastery.
 * @param {Object|null} [lowMasteryData=null] - Low-mastery response payload.
 * @returns {{lowCount: number, lowLinksHtml: string}} Flagged count and rendered HTML links.
 */
function buildLowMasteryLinksHtml(lowMasteryData = null) {
  const lowChapters = Array.isArray(lowMasteryData?.chapters) ? lowMasteryData.chapters : [];
  const lowCount = Number.isFinite(Number(lowMasteryData?.total_flagged))
    ? Number(lowMasteryData.total_flagged)
    : lowChapters.length;
  const lowLinksHtml = lowChapters.map((ch) => {
    const cid = String(ch?.chapter_id || ch?.chapterId || "").trim();
    const shortId = cid.replace(/^NCERT-/i, "") || cid;
    const avgScore = Number.isFinite(Number(ch?.avg_score_pct)) ? Number(ch.avg_score_pct) : 0;
    const wsId = String(ch?.worksheet_id || ch?.worksheetId || "").trim();
    const label = wsId ? `${shortId} (${avgScore}% • ${wsId})` : `${shortId} (${avgScore}%)`;
    return `<a class="k12-remediation-link" data-chapter-id="${escapeHitlHtml(cid)}" data-worksheet-id="${escapeHitlHtml(wsId)}" href="#k12-chapter-${escapeHitlHtml(cid)}" style="display:inline-block;padding:3px 8px;border-radius:999px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.75rem;font-weight:700;text-decoration:none;">${escapeHitlHtml(label)}</a>`;
  }).join("");
  return { lowCount, lowLinksHtml };
}

/**
 * Fetches chapters below the mastery threshold from the Centre Server.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {number} [threshold=70] - Mastery percentage threshold.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @returns {Promise<{ok: boolean, total_flagged: number, chapters: Array<Object>}>} Low-mastery result.
 */
export async function fetchLowMasteryChapters(apiBase = "", threshold = 70, fetchFn = globalThis.fetch) {
  const base = String(apiBase || "").trim();
  const numericThreshold = Number.isFinite(Number(threshold)) ? Number(threshold) : 70;
  try {
    if (globalThis.navigator?.onLine === false) {
      return { ok: false, total_flagged: 0, chapters: [] };
    }
    if (typeof fetchFn !== "function") {
      return { ok: false, total_flagged: 0, chapters: [] };
    }
    const res = await fetchFn(
      `${base}/api/k12-curriculum/teas-telemetry/low-mastery?threshold=${encodeURIComponent(numericThreshold)}`
    );
    if (!res || !res.ok || typeof res.json !== "function") {
      return { ok: false, total_flagged: 0, chapters: [] };
    }
    const data = await res.json();
    const chapters = Array.isArray(data?.chapters) ? data.chapters : [];
    const total_flagged = Number.isFinite(Number(data?.total_flagged))
      ? Number(data.total_flagged)
      : chapters.length;
    return {
      ok: true,
      ...data,
      total_flagged,
      chapters,
    };
  } catch {
    return { ok: false, total_flagged: 0, chapters: [] };
  }
}

/**
 * Fetches a bilingual remediation worksheet for a chapter with curriculum fallback.
 * @param {string} chapterId - Target chapter ID.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @returns {Promise<Object>} Remediation worksheet payload.
 */
export async function fetchRemediationWorksheet(chapterId, apiBase = "", fetchFn = globalThis.fetch) {
  const cid = String(chapterId || "").trim();
  const base = String(apiBase || "").trim();
  const offlineFallback = {
    ok: false,
    chapterId: cid,
    worksheet: null,
    bilingualRemediationSteps: [],
  };
  if (!cid || globalThis.navigator?.onLine === false || typeof fetchFn !== "function") {
    return offlineFallback;
  }

  let teacherData = null;
  try {
    const res = await fetchFn(`${base}/api/teacher/remediation-worksheet/${encodeURIComponent(cid)}`);
    if (res && res.ok && typeof res.json === "function") {
      teacherData = await res.json();
      const directWs =
        teacherData?.worksheet && typeof teacherData.worksheet === "object"
          ? teacherData.worksheet
          : (teacherData?.worksheet_id ? teacherData : null);
      if (directWs) {
        return {
          ok: true,
          ...teacherData,
          chapterId: String(teacherData?.chapterId || teacherData?.chapter_id || cid).trim(),
          worksheet: directWs,
          bilingualRemediationSteps: Array.isArray(teacherData?.bilingualRemediationSteps)
            ? teacherData.bilingualRemediationSteps
            : [],
        };
      }
    }
  } catch {
    // Fall through to k12-curriculum/remediation-worksheets fallback
  }

  try {
    const wsRes = await fetchFn(`${base}/api/k12-curriculum/remediation-worksheets`);
    if (wsRes && wsRes.ok && typeof wsRes.json === "function") {
      const wsListData = await wsRes.json();
      const worksheets = Array.isArray(wsListData?.worksheets) ? wsListData.worksheets : [];
      const matched =
        worksheets.find((w) => String(w?.chapter_id || w?.chapterId || "").trim() === cid) || null;
      if (matched) {
        return {
          ok: true,
          chapterId: cid,
          worksheet: matched,
          bilingualRemediationSteps: Array.isArray(teacherData?.bilingualRemediationSteps)
            ? teacherData.bilingualRemediationSteps
            : [],
          strugglingNodes: Array.isArray(teacherData?.strugglingNodes)
            ? teacherData.strugglingNodes
            : [],
        };
      }
    }
  } catch {
    // Fall through to fallback
  }

  if (teacherData && typeof teacherData === "object") {
    return {
      ok: true,
      ...teacherData,
      chapterId: String(teacherData?.chapterId || teacherData?.chapter_id || cid).trim(),
      worksheet: null,
      bilingualRemediationSteps: Array.isArray(teacherData?.bilingualRemediationSteps)
        ? teacherData.bilingualRemediationSteps
        : [],
    };
  }

  return offlineFallback;
}

/**
 * Renders the interactive bilingual K-12 remediation worksheet drawer HTML.
 * @param {Object|null} [worksheetData=null] - Remediation worksheet data.
 * @param {string} [chapterId=''] - Target chapter ID.
 * @returns {string} HTML string for the remediation drawer.
 */
export function renderK12RemediationDrawer(worksheetData = null, chapterId = "") {
  const ws =
    worksheetData && typeof worksheetData === "object"
      ? (worksheetData.worksheet && typeof worksheetData.worksheet === "object"
          ? worksheetData.worksheet
          : (worksheetData.worksheet_id ? worksheetData : null))
      : null;
  const resolvedChapterId = String(
    chapterId ||
      ws?.chapter_id ||
      ws?.chapterId ||
      worksheetData?.chapterId ||
      worksheetData?.chapter_id ||
      ""
  ).trim();
  const wsId = String(ws?.worksheet_id || ws?.worksheetId || "").trim();
  const conceptNode = String(ws?.target_concept_node || "").trim();
  const misconception = String(ws?.misconception_addressed || "").trim();
  const explanationEn = String(ws?.bilingual_explanation_en || "").trim();
  const explanationHi = String(ws?.bilingual_explanation_hi || "").trim();
  const practiceItems = Array.isArray(ws?.guided_practice_items) ? ws.guided_practice_items : [];
  const fallbackSteps = Array.isArray(worksheetData?.bilingualRemediationSteps)
    ? worksheetData.bilingualRemediationSteps
    : [];

  const practiceHtml = practiceItems.length
    ? `<ol class="k12-guided-practice-list" style="margin:6px 0 0 18px;padding:0;display:flex;flex-direction:column;gap:6px;">${practiceItems
        .map((item, idx) => {
          const promptEn = String(item?.prompt_en || "").trim();
          const promptHi = String(item?.prompt_hi || "").trim();
          const answer = String(item?.answer || "").trim();
          return `
            <li class="k12-guided-practice-item" style="background:#ffffff;border:1px solid #fed7aa;border-radius:6px;padding:8px;">
              ${promptEn ? `<div class="k12-practice-en" style="font-weight:600;color:#0f172a;">${escapeHitlHtml(promptEn)}</div>` : ""}
              ${promptHi ? `<div class="k12-practice-hi" style="color:#334155;margin-top:2px;">${escapeHitlHtml(promptHi)}</div>` : ""}
              <input class="k12-remediation-answer-input" data-item-index="${idx}" data-expected-answer="${escapeHitlHtml(answer)}" type="text" placeholder="Your answer..." style="margin-top:6px;width:100%;max-width:280px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.82rem;" />
              ${answer ? `<div class="k12-practice-answer" style="margin-top:4px;font-size:0.8rem;color:#166534;font-weight:700;">Answer: ${escapeHitlHtml(answer)}</div>` : ""}
            </li>
          `.trim();
        })
        .join("")}</ol>`
    : (fallbackSteps.length
        ? `<ul class="k12-bilingual-steps-list" style="margin:6px 0 0 18px;padding:0;">${fallbackSteps
            .map((step) => `<li>${escapeHitlHtml(step?.lang_en || "")}${step?.lang_hi ? ` / ${escapeHitlHtml(step.lang_hi)}` : ""}</li>`)
            .join("")}</ul>`
        : `<p style="margin:6px 0 0 0;color:#64748b;">No guided practice items available offline for this chapter.</p>`);

  return `
    <div id="k12-remediation-drawer" data-chapter-id="${escapeHitlHtml(resolvedChapterId)}" data-worksheet-id="${escapeHitlHtml(wsId)}" data-node-id="${escapeHitlHtml(conceptNode)}" style="width:100%;margin-top:8px;padding:12px;border:1px solid #fecaca;border-radius:8px;background:#fff7ed;color:#1e293b;font-size:0.85rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <div>
          <strong style="color:#991b1b;">Remediation Worksheet${wsId ? `: ${escapeHitlHtml(wsId)}` : ""}</strong>
          ${resolvedChapterId ? `<span style="margin-left:8px;color:#475569;font-size:0.78rem;">Chapter: ${escapeHitlHtml(resolvedChapterId)}</span>` : ""}
          ${conceptNode ? `<span style="margin-left:8px;color:#475569;font-size:0.78rem;">Node: ${escapeHitlHtml(conceptNode)}</span>` : ""}
        </div>
        <button type="button" id="k12-remediation-drawer-close" data-action="k12-close-remediation-drawer" style="min-width:44px;min-height:44px;padding:6px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;color:#1e293b;font-size:0.8rem;font-weight:700;cursor:pointer;">Close</button>
      </div>
      ${misconception ? `<div class="k12-remediation-misconception" style="margin-bottom:6px;"><strong>Misconception:</strong> ${escapeHitlHtml(misconception)}</div>` : ""}
      ${explanationEn ? `<div class="k12-remediation-en" style="margin-bottom:4px;"><strong>EN:</strong> ${escapeHitlHtml(explanationEn)}</div>` : ""}
      ${explanationHi ? `<div class="k12-remediation-hi" style="margin-bottom:8px;"><strong>HI:</strong> ${escapeHitlHtml(explanationHi)}</div>` : ""}
      <div>
        <strong>Guided Practice:</strong>
        ${practiceHtml}
      </div>
      <div style="margin-top:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <button type="button" id="k12-remediation-submit-btn" data-chapter-id="${escapeHitlHtml(resolvedChapterId)}" data-worksheet-id="${escapeHitlHtml(wsId)}" data-node-id="${escapeHitlHtml(conceptNode)}" style="min-height:40px;padding:6px 14px;border:1px solid #15803d;border-radius:8px;background:#166534;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Check Practice &amp; Submit Mastery</button>
        <div id="k12-remediation-feedback" style="font-size:0.82rem;font-weight:600;color:#0f172a;"></div>
      </div>
    </div>
  `.trim();
}

/**
 * Evaluates student answers against guided remediation practice items.
 * @param {Array<Object>} [guidedItems=[]] - Guided practice items with expected answers.
 * @param {Array<string>} [userAnswers=[]] - Student-submitted answers.
 * @returns {{correctCount: number, totalCount: number, postScorePct: number, masteryCleared: boolean}} Evaluation result.
 */
export function evaluateRemediationPractice(guidedItems = [], userAnswers = []) {
  const items = Array.isArray(guidedItems) ? guidedItems : [];
  const answers = Array.isArray(userAnswers) ? userAnswers : [];
  const totalCount = items.length;
  let correctCount = 0;

  for (let i = 0; i < totalCount; i += 1) {
    const expected = String(items[i]?.answer ?? "").trim().toLowerCase();
    const actual = String(answers[i] ?? "").trim().toLowerCase();
    if (expected !== "" && actual === expected) {
      correctCount += 1;
    }
  }

  const postScorePct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const masteryCleared = postScorePct >= 75;
  return { correctCount, totalCount, postScorePct, masteryCleared };
}

/**
 * Submits remediation practice completion to the server, queueing offline if unreachable.
 * @param {Object} [params={}] - Completion parameters.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {Object|null} [syncState=null] - Offline sync state object.
 * @returns {Promise<Object>} Submission or offline-queue result.
 */
export async function submitRemediationCompletion(
  { studentId = "student-pwa", exportId, nodeId, postScorePct, attempts = 1 } = {},
  apiBase = "",
  fetchFn = globalThis.fetch,
  syncState = null
) {
  const base = String(apiBase || "").trim().replace(/\/+$/, "");
  const payload = {
    studentId: String(studentId || "student-pwa").trim() || "student-pwa",
    exportId: String(exportId || "").trim(),
    nodeId: String(nodeId || "").trim(),
    postScorePct: Number(postScorePct ?? 0),
    attempts: Math.max(1, Number(attempts ?? 1) || 1),
  };

  try {
    if (typeof fetchFn !== "function") {
      throw new Error("OFFLINE_NO_FETCH");
    }
    const res = await fetchFn(`${base}/api/student/remediation-completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = res && typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) {
      if (res?.status === 409) {
        return {
          ok: false,
          queuedOffline: false,
          status: 409,
          error: data?.error || "DUPLICATE_REMEDIATION_COMPLETION",
          ...data,
        };
      }
      throw new Error(data?.error || `HTTP_${res?.status || "ERROR"}`);
    }
    return {
      ok: true,
      queuedOffline: false,
      ...data,
    };
  } catch (err) {
    const queuedCount =
      syncState && typeof syncState === "object"
        ? enqueueRemediationCompletion(syncState, payload)
        : 0;
    return {
      ok: false,
      queuedOffline: queuedCount > 0,
      queuedCount,
      ...payload,
      masteryCleared: payload.postScorePct >= 75,
      error: err?.message || "OFFLINE_QUEUED",
    };
  }
}

/**
 * Renders the K-12 readiness summary strip with telemetry, low-mastery, and pack controls.
 * @param {Object|null} [stats=null] - Readiness stats object.
 * @param {Object|number|null} [syncStateOrOutbox=null] - Sync state or queued TEAS outbox count.
 * @param {Object|null} [lowMasteryData=null] - Low-mastery chapters data.
 * @returns {string} HTML string for the readiness summary strip.
 */
export function renderK12ReadinessSummaryStrip(stats = null, syncStateOrOutbox = null, lowMasteryData = null) {
  const fallbackStats = computeK12ReadinessStats([], []);
  const resolvedStats = stats && typeof stats === "object" ? {
    total_chapters: Number.isFinite(Number(stats.total_chapters)) ? Number(stats.total_chapters) : fallbackStats.total_chapters,
    grade_bands: {
      "G1-G5": Number.isFinite(Number(stats.grade_bands?.["G1-G5"])) ? Number(stats.grade_bands["G1-G5"]) : fallbackStats.grade_bands["G1-G5"],
      "G6-G8": Number.isFinite(Number(stats.grade_bands?.["G6-G8"])) ? Number(stats.grade_bands["G6-G8"]) : fallbackStats.grade_bands["G6-G8"],
      "G9-G10": Number.isFinite(Number(stats.grade_bands?.["G9-G10"])) ? Number(stats.grade_bands["G9-G10"]) : fallbackStats.grade_bands["G9-G10"],
      "G11-G12": Number.isFinite(Number(stats.grade_bands?.["G11-G12"])) ? Number(stats.grade_bands["G11-G12"]) : fallbackStats.grade_bands["G11-G12"],
    },
    perseus_ready_count: Number.isFinite(Number(stats.perseus_ready_count)) ? Number(stats.perseus_ready_count) : fallbackStats.perseus_ready_count,
    hitl_counts: {
      approved: Number.isFinite(Number(stats.hitl_counts?.approved)) ? Number(stats.hitl_counts.approved) : fallbackStats.hitl_counts.approved,
      needs_revision: Number.isFinite(Number(stats.hitl_counts?.needs_revision)) ? Number(stats.hitl_counts.needs_revision) : fallbackStats.hitl_counts.needs_revision,
      pending: Number.isFinite(Number(stats.hitl_counts?.pending)) ? Number(stats.hitl_counts.pending) : fallbackStats.hitl_counts.pending,
    },
    teas_telemetry: {
      total_events: Number.isFinite(Number(stats.teas_telemetry?.total_events)) ? Number(stats.teas_telemetry.total_events) : fallbackStats.teas_telemetry.total_events,
      unique_students: Number.isFinite(Number(stats.teas_telemetry?.unique_students)) ? Number(stats.teas_telemetry.unique_students) : fallbackStats.teas_telemetry.unique_students,
      avg_score_pct: Number.isFinite(Number(stats.teas_telemetry?.avg_score_pct)) ? Number(stats.teas_telemetry.avg_score_pct) : fallbackStats.teas_telemetry.avg_score_pct,
      perseus_accuracy_pct: Number.isFinite(Number(stats.teas_telemetry?.perseus_accuracy_pct)) ? Number(stats.teas_telemetry.perseus_accuracy_pct) : fallbackStats.teas_telemetry.perseus_accuracy_pct,
    },
  } : fallbackStats;

  const teasOutboxCount = typeof syncStateOrOutbox === "number"
    ? syncStateOrOutbox
    : (Array.isArray(syncStateOrOutbox?.k12TeasOutbox) ? syncStateOrOutbox.k12TeasOutbox.length : 0);
  const { lowCount, lowLinksHtml } = buildLowMasteryLinksHtml(lowMasteryData);
  const badgeBg = lowCount > 0 ? "#fee2e2" : "#dcfce7";
  const badgeColor = lowCount > 0 ? "#991b1b" : "#166534";

  return `
      <div id="k12-readiness-summary-strip" data-total-chapters="${resolvedStats.total_chapters}" data-perseus-ready="${resolvedStats.perseus_ready_count}" data-teas-events="${resolvedStats.teas_telemetry.total_events}" data-teas-avg-score="${resolvedStats.teas_telemetry.avg_score_pct}" data-teas-perseus-acc="${resolvedStats.teas_telemetry.perseus_accuracy_pct}" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;margin-bottom:12px;font-size:0.8rem;color:#1e293b;">
        <span style="font-weight:700;">K-12 Chapters: ${resolvedStats.total_chapters}</span>
        <span>G1-G5: ${resolvedStats.grade_bands["G1-G5"]}</span>
        <span>G6-G8: ${resolvedStats.grade_bands["G6-G8"]}</span>
        <span>G9-G10: ${resolvedStats.grade_bands["G9-G10"]}</span>
        <span>G11-G12: ${resolvedStats.grade_bands["G11-G12"]}</span>
        <span style="font-weight:700;color:#0f766e;">Perseus Ready: ${resolvedStats.perseus_ready_count}</span>
        <span>HITL Ready: ${resolvedStats.hitl_counts.approved} Approved / ${resolvedStats.hitl_counts.needs_revision} Revision / ${resolvedStats.hitl_counts.pending} Pending</span>
        <span>TEAS Telemetry: ${resolvedStats.teas_telemetry.total_events} Events • Avg ${resolvedStats.teas_telemetry.avg_score_pct}% • Perseus ${resolvedStats.teas_telemetry.perseus_accuracy_pct}%</span>
        <span id="k12-low-mastery-badge" data-low-mastery-count="${lowCount}" style="padding:4px 10px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:0.8rem;font-weight:700;">Needs Remediation: ${lowCount}</span>
        <span id="k12-low-mastery-links" style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center;">${lowLinksHtml}</span>
        <span id="k12-teas-outbox-badge" data-teas-outbox-count="${teasOutboxCount}" style="padding:4px 10px;border-radius:999px;background:#e0e7ff;color:#3730a3;font-size:0.8rem;font-weight:700;">Telemetry Queued: ${teasOutboxCount}</span>
        <button type="button" id="k12-sync-teas-btn" data-action="k12-sync-teas" style="min-width:44px;min-height:44px;padding:6px 12px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Sync Telemetry Outbox</button>
        <button type="button" id="k12-export-teas-pack-btn" data-action="k12-export-teas-pack" style="min-width:44px;min-height:44px;padding:6px 12px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Export Signed TEAS Pack</button>
        <textarea id="k12-import-teas-pack-input" rows="2" placeholder="Paste signed TEAS telemetry pack JSON..." aria-label="Signed TEAS telemetry pack JSON" style="flex:1;min-width:220px;min-height:44px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-family:monospace;font-size:0.8rem;"></textarea>
        <button type="button" id="k12-import-teas-pack-btn" data-action="k12-import-teas-pack" style="min-width:44px;min-height:44px;padding:8px 14px;border:none;border-radius:8px;background:#7c3aed;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Import Signed TEAS Pack</button>
        <div id="k12-remediation-drawer-host" style="width:100%;flex-basis:100%;"></div>
      </div>
  `.trim();
}

/**
 * Renders the Teacher HITL Review Queue panel including readiness strip and Studio compiler host.
 * @param {Array<Object>} [chapters=[]] - K-12 curriculum chapters.
 * @param {Array<Object>} [reviews=[]] - Existing HITL reviews.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Object|null} [syncState=null] - Offline sync state.
 * @param {Object|null} [stats=null] - Precomputed readiness stats.
 * @param {Object|null} [lowMasteryData=null] - Low-mastery chapters data.
 * @returns {string} HTML string for the HITL Review Queue panel.
 */
export function renderHitlReviewQueuePanel(chapters = [], reviews = [], apiBase = "", syncState = null, stats = null, lowMasteryData = null) {
  const outboxCount = Array.isArray(syncState?.hitlReviewOutbox) ? syncState.hitlReviewOutbox.length : 0;
  const teasOutboxCount = Array.isArray(syncState?.k12TeasOutbox) ? syncState.k12TeasOutbox.length : 0;
  const chapterList = Array.isArray(chapters) ? chapters : [];
  const reviewList = Array.isArray(reviews) ? reviews : [];
  const base = String(apiBase || "").trim();

  const computedStats = computeK12ReadinessStats(
    chapterList,
    reviewList,
    Array.isArray(syncState?.k12TeasOutbox) ? syncState.k12TeasOutbox : []
  );
  const resolvedStats = stats && typeof stats === "object" ? {
    total_chapters: Number.isFinite(Number(stats.total_chapters)) ? Number(stats.total_chapters) : computedStats.total_chapters,
    grade_bands: {
      "G1-G5": Number.isFinite(Number(stats.grade_bands?.["G1-G5"])) ? Number(stats.grade_bands["G1-G5"]) : computedStats.grade_bands["G1-G5"],
      "G6-G8": Number.isFinite(Number(stats.grade_bands?.["G6-G8"])) ? Number(stats.grade_bands["G6-G8"]) : computedStats.grade_bands["G6-G8"],
      "G9-G10": Number.isFinite(Number(stats.grade_bands?.["G9-G10"])) ? Number(stats.grade_bands["G9-G10"]) : computedStats.grade_bands["G9-G10"],
      "G11-G12": Number.isFinite(Number(stats.grade_bands?.["G11-G12"])) ? Number(stats.grade_bands["G11-G12"]) : computedStats.grade_bands["G11-G12"],
    },
    perseus_ready_count: Number.isFinite(Number(stats.perseus_ready_count)) ? Number(stats.perseus_ready_count) : computedStats.perseus_ready_count,
    hitl_counts: {
      approved: Number.isFinite(Number(stats.hitl_counts?.approved)) ? Number(stats.hitl_counts.approved) : computedStats.hitl_counts.approved,
      needs_revision: Number.isFinite(Number(stats.hitl_counts?.needs_revision)) ? Number(stats.hitl_counts.needs_revision) : computedStats.hitl_counts.needs_revision,
      pending: Number.isFinite(Number(stats.hitl_counts?.pending)) ? Number(stats.hitl_counts.pending) : computedStats.hitl_counts.pending,
    },
    teas_telemetry: {
      total_events: Number.isFinite(Number(stats.teas_telemetry?.total_events)) ? Number(stats.teas_telemetry.total_events) : computedStats.teas_telemetry.total_events,
      unique_students: Number.isFinite(Number(stats.teas_telemetry?.unique_students)) ? Number(stats.teas_telemetry.unique_students) : computedStats.teas_telemetry.unique_students,
      avg_score_pct: Number.isFinite(Number(stats.teas_telemetry?.avg_score_pct)) ? Number(stats.teas_telemetry.avg_score_pct) : computedStats.teas_telemetry.avg_score_pct,
      perseus_accuracy_pct: Number.isFinite(Number(stats.teas_telemetry?.perseus_accuracy_pct)) ? Number(stats.teas_telemetry.perseus_accuracy_pct) : computedStats.teas_telemetry.perseus_accuracy_pct,
    },
  } : computedStats;

  const reviewMap = new Map();
  for (const r of reviewList) {
    const rcid = String(r?.chapterId || r?.chapter_id || "").trim().toUpperCase();
    if (rcid) reviewMap.set(rcid, r);
  }

  let approvedCount = 0;
  let needsRevisionCount = 0;
  let pendingCount = 0;

  const rowsHtml = chapterList.map((ch) => {
    const cid = String(ch?.chapter_id || ch?.chapterId || "").trim();
    const rev = reviewMap.get(cid.toUpperCase());
    const rawStatus = String(rev?.decision || ch?.hitlStatus || ch?.hitl_status || "PENDING").trim().toUpperCase();
    const hitlStatus =
      rawStatus === "APPROVED" || rawStatus === "NEEDS_REVISION"
        ? rawStatus
        : "PENDING";

    if (hitlStatus === "APPROVED") approvedCount += 1;
    else if (hitlStatus === "NEEDS_REVISION") needsRevisionCount += 1;
    else pendingCount += 1;

    const grade = Number(ch?.grade || 0);
    const topic = String(ch?.topic || cid);
    const reviewerId = String(rev?.reviewerId || rev?.reviewer_id || ch?.reviewerId || ch?.reviewer_id || "").trim();
    const notes = String(rev?.notes ?? ch?.notes ?? "").trim();

    const badgeColors =
      hitlStatus === "APPROVED"
        ? { bg: "#dcfce7", color: "#166534" }
        : hitlStatus === "NEEDS_REVISION"
          ? { bg: "#fee2e2", color: "#991b1b" }
          : { bg: "#fef3c7", color: "#92400e" };

    return `
      <div class="hitl-review-row" data-chapter-id="${escapeHitlHtml(cid)}" data-hitl-status="${hitlStatus}" style="padding:12px;border:1px solid #cbd5e1;border-radius:10px;background:#ffffff;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <a class="hitl-chapter-link" href="${escapeHitlHtml(base)}/hitl-arena/${escapeHitlHtml(cid)}" style="font-weight:700;color:#0f172a;text-decoration:none;">
              Class ${grade}: ${escapeHitlHtml(topic)}
            </a>
            <span style="margin-left:6px;font-size:0.8rem;color:#64748b;">(${escapeHitlHtml(cid)})</span>
          </div>
          <span class="hitl-status-badge" data-hitl-status="${hitlStatus}" style="padding:3px 10px;border-radius:999px;background:${badgeColors.bg};color:${badgeColors.color};font-size:0.75rem;font-weight:700;">${hitlStatus}</span>
        </div>
        <div class="hitl-review-meta" style="font-size:0.82rem;color:#475569;margin-bottom:8px;">
          <span class="hitl-reviewer-label">Reviewer: ${reviewerId ? escapeHitlHtml(reviewerId) : "Unassigned"}</span>
          <span> • </span>
          <span class="hitl-notes-label">Notes: ${notes ? escapeHitlHtml(notes) : "None"}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="text" class="hitl-notes-input" data-chapter-id="${escapeHitlHtml(cid)}" value="${escapeHitlHtml(notes)}" placeholder="Add review notes..." aria-label="Review notes for ${escapeHitlHtml(cid)}" style="flex:1;min-width:180px;min-height:44px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;" />
          <button type="button" class="hitl-approve-btn" data-action="hitl-approve" data-chapter-id="${escapeHitlHtml(cid)}" style="min-width:44px;min-height:44px;padding:8px 14px;border:none;border-radius:8px;background:#16a34a;color:#ffffff;font-weight:700;cursor:pointer;">Approve</button>
          <button type="button" class="hitl-revision-btn" data-action="hitl-revision" data-chapter-id="${escapeHitlHtml(cid)}" style="min-width:44px;min-height:44px;padding:8px 14px;border:none;border-radius:8px;background:#dc2626;color:#ffffff;font-weight:700;cursor:pointer;">Needs Revision</button>
        </div>
      </div>
    `.trim();
  }).join("");

  return `
    <section id="hitl-review-queue-panel" aria-label="Teacher HITL Review Queue" data-approved-count="${approvedCount}" data-needs-revision-count="${needsRevisionCount}" data-pending-count="${pendingCount}" style="margin-top:16px;padding:14px;border:1px solid #334155;border-radius:12px;background:#f8fafc;">
      <header style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <h3 style="margin:0;color:#0f172a;">Teacher HITL Review Queue</h3>
        <div class="hitl-summary-counts" style="display:flex;gap:8px;flex-wrap:wrap;">
          <span id="hitl-approved-count" data-count-type="approvedCount" style="padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.8rem;font-weight:700;">Approved: ${approvedCount}</span>
          <span id="hitl-needs-revision-count" data-count-type="needsRevisionCount" style="padding:4px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;font-size:0.8rem;font-weight:700;">Needs Revision: ${needsRevisionCount}</span>
          <span id="hitl-pending-count" data-count-type="pendingCount" style="padding:4px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:0.8rem;font-weight:700;">Pending: ${pendingCount}</span>
          <span id="hitl-outbox-count-badge" data-outbox-count="${outboxCount}" style="padding:4px 10px;border-radius:999px;background:#e0e7ff;color:#3730a3;font-size:0.8rem;font-weight:700;">Queued Offline: ${outboxCount}</span>
          <button type="button" id="hitl-sync-queued-btn" data-action="hitl-sync-queued" style="min-width:44px;min-height:44px;padding:6px 12px;border:none;border-radius:8px;background:#2563eb;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Sync Queued Reviews</button>
          <button type="button" id="hitl-export-pack-btn" data-action="hitl-export-pack" style="min-width:44px;min-height:44px;padding:6px 12px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Export Signed HITL Pack</button>
        </div>
      </header>
      ${renderK12ReadinessSummaryStrip(resolvedStats, teasOutboxCount, lowMasteryData)}
      <div class="hitl-pack-import-bar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
        <textarea id="hitl-import-pack-input" rows="2" placeholder="Paste signed HITL review pack JSON..." aria-label="Signed HITL review pack JSON" style="flex:1;min-width:220px;min-height:44px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-family:monospace;font-size:0.8rem;"></textarea>
        <button type="button" id="hitl-import-pack-btn" data-action="hitl-import-pack" style="min-width:44px;min-height:44px;padding:8px 14px;border:none;border-radius:8px;background:#7c3aed;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Import Signed HITL Pack</button>
      </div>
      <div class="hitl-review-list">${rowsHtml || '<p style="margin:0;color:#64748b;">No chapters in HITL review queue.</p>'}</div>
      <div id="studio-book-compiler-host">${renderBookCompilerStudioPanel([], syncState)}</div>
    </section>
  `.trim();
}

/**
 * Loads K-12 curriculum stats and low-mastery chapters from the server.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {number} [threshold=70] - Mastery percentage threshold.
 * @returns {Promise<{ok: boolean, stats: Object, lowMastery: Object, html: string}>} Loaded stats result.
 */
export async function loadK12StatsIntoPwa(fetchFn = globalThis.fetch, apiBase = "", threshold = 70) {
  const base = String(apiBase || "").trim();
  const fallbackLowMastery = { ok: false, total_flagged: 0, chapters: [] };
  try {
    const [statsRes, lowMastery] = await Promise.all([
      Promise.resolve()
        .then(() => fetchFn(`${base}/api/k12-curriculum/stats`))
        .catch(() => null),
      fetchLowMasteryChapters(base, threshold, fetchFn),
    ]);
    let stats = null;
    let ok = false;
    if (statsRes && statsRes.ok && typeof statsRes.json === "function") {
      try {
        const statsData = await statsRes.json();
        if (statsData && typeof statsData === "object" && statsData.grade_bands) {
          stats = statsData;
          ok = true;
        }
      } catch {
        stats = null;
      }
    }
    if (!stats) {
      stats = computeK12ReadinessStats([], []);
    }
    return {
      ok,
      stats,
      lowMastery: lowMastery || fallbackLowMastery,
      html: renderK12ReadinessSummaryStrip(stats, null, lowMastery || fallbackLowMastery),
    };
  } catch {
    const fallbackStats = computeK12ReadinessStats([], []);
    return {
      ok: false,
      stats: fallbackStats,
      lowMastery: fallbackLowMastery,
      html: renderK12ReadinessSummaryStrip(fallbackStats, null, fallbackLowMastery),
    };
  }
}

/**
 * Refreshes the K-12 readiness summary strip in the DOM with latest low-mastery counts.
 * @param {Document|Element} [rootEl=globalThis.document] - Root DOM element.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {Object|null} [syncState=null] - Offline sync state.
 * @param {number} [threshold=70] - Mastery percentage threshold.
 * @returns {Promise<{ok: boolean, stats: Object, lowMastery: Object, html: string}>} Refresh result.
 */
export async function refreshK12ReadinessStrip(
  rootEl = globalThis.document,
  apiBase = "",
  fetchFn = globalThis.fetch,
  syncState = null,
  threshold = 70
) {
  const base = String(apiBase || "").trim();
  const { ok, stats, lowMastery } = await loadK12StatsIntoPwa(fetchFn, base, threshold);
  const { lowCount, lowLinksHtml } = buildLowMasteryLinksHtml(lowMastery);
  if (rootEl && (typeof rootEl.querySelector === "function" || typeof rootEl.querySelectorAll === "function")) {
    const findEl = (selector) => (
      typeof rootEl.querySelector === "function"
        ? rootEl.querySelector(selector)
        : (rootEl.querySelectorAll(selector)?.[0] || null)
    );
    const badgeEl = findEl("#k12-low-mastery-badge");
    if (badgeEl) {
      if (typeof badgeEl.setAttribute === "function") {
        badgeEl.setAttribute("data-low-mastery-count", String(lowCount));
      }
      if ("textContent" in badgeEl) {
        badgeEl.textContent = `Needs Remediation: ${lowCount}`;
      }
    }
    const linksEl = findEl("#k12-low-mastery-links");
    if (linksEl && "innerHTML" in linksEl) {
      linksEl.innerHTML = lowLinksHtml;
    }
  }
  return {
    ok,
    stats,
    lowMastery,
    html: renderK12ReadinessSummaryStrip(stats, syncState, lowMastery),
  };
}

/**
 * Loads K-12 curriculum, HITL reviews, stats, and low-mastery data into the HITL Queue panel.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @returns {Promise<Object>} Loaded HITL queue state and rendered HTML.
 */
export async function loadHitlReviewsIntoPwa(fetchFn = globalThis.fetch, apiBase = "") {
  const base = String(apiBase || "").trim();
  const fallbackLowMastery = { ok: false, total_flagged: 0, chapters: [] };
  try {
    const [currRes, revRes, statsRes, lowMastery] = await Promise.all([
      fetchFn(`${base}/api/k12-curriculum`),
      fetchFn(`${base}/api/hitl-arena/reviews`),
      Promise.resolve()
        .then(() => fetchFn(`${base}/api/k12-curriculum/stats`))
        .catch(() => null),
      fetchLowMasteryChapters(base, 70, fetchFn).catch(() => fallbackLowMastery)
    ]);
    if (!currRes || !currRes.ok || !revRes || !revRes.ok) {
      const fallbackStats = computeK12ReadinessStats([], []);
      return {
        ok: false,
        chapters: [],
        reviews: [],
        stats: fallbackStats,
        lowMastery: lowMastery || fallbackLowMastery,
        html: renderHitlReviewQueuePanel([], [], base, null, fallbackStats, lowMastery || fallbackLowMastery)
      };
    }
    const [currData, revData] = await Promise.all([currRes.json(), revRes.json()]);
    const chapters = Array.isArray(currData?.chapters) ? currData.chapters : [];
    const reviews = Array.isArray(revData?.reviews) ? revData.reviews : [];
    let stats = null;
    if (statsRes && statsRes.ok && typeof statsRes.json === "function") {
      try {
        const statsData = await statsRes.json();
        if (statsData && typeof statsData === "object" && statsData.grade_bands) {
          stats = statsData;
        }
      } catch {
        stats = null;
      }
    }
    if (!stats) {
      stats = computeK12ReadinessStats(chapters, reviews);
    }
    return {
      ok: true,
      chapters,
      reviews,
      stats,
      lowMastery: lowMastery || fallbackLowMastery,
      html: renderHitlReviewQueuePanel(chapters, reviews, base, null, stats, lowMastery || fallbackLowMastery)
    };
  } catch {
    const fallbackStats = computeK12ReadinessStats([], []);
    return {
      ok: false,
      chapters: [],
      reviews: [],
      stats: fallbackStats,
      lowMastery: fallbackLowMastery,
      html: renderHitlReviewQueuePanel([], [], base, null, fallbackStats, fallbackLowMastery)
    };
  }
}

/**
 * Wires DOM event handlers for HITL approvals, outbox sync, signed packs, TEAS telemetry, and remediation.
 * @param {Document|Element} [rootEl=globalThis.document] - Root DOM element.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {Function|null} [onUpdated=null] - Callback invoked on queue actions.
 * @param {Object|null} [syncState=null] - Offline sync state.
 * @returns {boolean} True if handlers were wired, false otherwise.
 */
export function wireHitlReviewQueueHandlers(rootEl = globalThis.document, apiBase = "", fetchFn = globalThis.fetch, onUpdated = null, syncState = null) {
  if (!rootEl || typeof rootEl.querySelectorAll !== "function") return false;
  const base = String(apiBase || "").trim();
  const buttons = rootEl.querySelectorAll(".hitl-approve-btn, .hitl-revision-btn");
  buttons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const row = typeof btn.closest === "function" ? btn.closest(".hitl-review-row") : null;
      const chapterId = String(
        btn.getAttribute("data-chapter-id") ||
        (row && typeof row.getAttribute === "function" ? row.getAttribute("data-chapter-id") : "") ||
        ""
      ).trim();
      if (!chapterId) return;

      const isApprove =
        (btn.classList && typeof btn.classList.contains === "function" && btn.classList.contains("hitl-approve-btn")) ||
        btn.getAttribute("data-action") === "hitl-approve";
      const decision = isApprove ? "APPROVED" : "NEEDS_REVISION";

      const notesEl =
        (row && typeof row.querySelector === "function" ? row.querySelector(".hitl-notes-input") : null) ||
        (typeof rootEl.querySelector === "function" ? rootEl.querySelector(`.hitl-notes-input[data-chapter-id="${chapterId}"]`) : null);
      const notes = notesEl && "value" in notesEl ? String(notesEl.value || "").trim() : "";

      const reviewerEl = typeof rootEl.querySelector === "function" ? rootEl.querySelector(".hitl-reviewer-input") : null;
      const reviewerId = String(
        (reviewerEl && "value" in reviewerEl ? reviewerEl.value : "") ||
        (typeof rootEl.getAttribute === "function" ? rootEl.getAttribute("data-reviewer-id") : "") ||
        "teacher-pwa"
      ).trim();

      try {
        if (globalThis.navigator?.onLine === false) throw new Error("OFFLINE_NAVIGATOR");
        if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
        const res = await fetchFn(`${base}/api/hitl-arena/${encodeURIComponent(chapterId)}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewerId, decision, notes })
        });
        if (!res || !res.ok) throw new Error(`HTTP_${res ? res.status : "ERROR"}`);
        const data = await res.json();
        if (typeof onUpdated === "function") {
          onUpdated({ ok: true, offline: false, ...data });
        }
      } catch {
        const offlinePayload = buildHitlReviewPayload(chapterId, reviewerId, decision, notes);
        const queuedCount = syncState && typeof syncState === "object"
          ? enqueueHitlReview(syncState, offlinePayload)
          : 0;
        if (typeof onUpdated === "function") {
          onUpdated({ ok: false, offline: true, payload: offlinePayload, queuedCount });
        }
      }
    });
  });

  const findEl = (selector) => (
    typeof rootEl.querySelector === "function"
      ? rootEl.querySelector(selector)
      : (rootEl.querySelectorAll(selector)?.[0] || null)
  );

  const syncQueuedBtn = findEl("#hitl-sync-queued-btn");
  if (syncQueuedBtn && typeof syncQueuedBtn.addEventListener === "function") {
    syncQueuedBtn.addEventListener("click", async () => {
      const stateObj = syncState && typeof syncState === "object" ? syncState : { hitlReviewOutbox: [] };
      let syncResult = await syncHitlReviewsBatchWithServer(stateObj, base, fetchFn);
      if (syncResult && (syncResult.status === 404 || syncResult.error === "HTTP_404")) {
        syncResult = await syncPendingHitlReviewsWithServer(stateObj, base, fetchFn);
      }
      const queuedCount = Array.isArray(stateObj.hitlReviewOutbox) ? stateObj.hitlReviewOutbox.length : 0;
      if (typeof onUpdated === "function") {
        onUpdated({ action: "sync-queued", ...syncResult, queuedCount });
      }
    });
  }

  const exportPackBtn = findEl("#hitl-export-pack-btn");
  if (exportPackBtn && typeof exportPackBtn.addEventListener === "function") {
    exportPackBtn.addEventListener("click", async () => {
      const exportResult = await exportHitlReviewPackFromServer(base, fetchFn);
      if (typeof onUpdated === "function") {
        onUpdated({ action: "export-pack", ...exportResult });
      }
    });
  }

  const importPackBtn = findEl("#hitl-import-pack-btn");
  if (importPackBtn && typeof importPackBtn.addEventListener === "function") {
    importPackBtn.addEventListener("click", async () => {
      const inputEl = findEl("#hitl-import-pack-input");
      const rawValue = inputEl && "value" in inputEl ? String(inputEl.value || "").trim() : "";
      let pack = null;
      let parseError = null;
      if (!rawValue) {
        parseError = "EMPTY_PACK_INPUT";
      } else {
        try {
          pack = JSON.parse(rawValue);
        } catch (err) {
          parseError = err?.message || "INVALID_JSON";
        }
      }

      if (parseError) {
        if (typeof onUpdated === "function") {
          onUpdated({
            action: "import-pack",
            ok: false,
            reason: "INVALID_JSON",
            imported: 0,
            error: parseError
          });
        }
        return;
      }

      const importResult = await importHitlReviewPackToServer(pack, base, fetchFn);
      if (typeof onUpdated === "function") {
        onUpdated({ action: "import-pack", ...importResult });
      }
    });
  }

  const syncTeasBtn = findEl("#k12-sync-teas-btn");
  if (syncTeasBtn && typeof syncTeasBtn.addEventListener === "function") {
    syncTeasBtn.addEventListener("click", async () => {
      const stateObj = syncState && typeof syncState === "object" ? syncState : { k12TeasOutbox: [] };
      const syncResult = await syncK12TeasTelemetryWithServer(stateObj, base, fetchFn);
      const teasQueuedCount = Array.isArray(stateObj.k12TeasOutbox) ? stateObj.k12TeasOutbox.length : 0;
      const badgeEl = findEl("#k12-teas-outbox-badge");
      if (badgeEl) {
        if (typeof badgeEl.setAttribute === "function") {
          badgeEl.setAttribute("data-teas-outbox-count", String(teasQueuedCount));
        }
        if ("textContent" in badgeEl) {
          badgeEl.textContent = `Telemetry Queued: ${teasQueuedCount}`;
        }
      }
      if (typeof onUpdated === "function") {
        onUpdated({ action: "sync-teas-telemetry", ...syncResult, teasQueuedCount });
      }
    });
  }

  const exportTeasPackBtn = findEl("#k12-export-teas-pack-btn");
  if (exportTeasPackBtn && typeof exportTeasPackBtn.addEventListener === "function") {
    exportTeasPackBtn.addEventListener("click", async () => {
      const exportResult = await exportK12TeasPackFromServer(base, fetchFn);
      if (typeof onUpdated === "function") {
        onUpdated({ action: "export-teas-pack", ...exportResult });
      }
    });
  }

  wireK12ReadinessRemediationHandlers(rootEl, base, fetchFn, onUpdated);

  const importTeasPackBtn = findEl("#k12-import-teas-pack-btn");
  if (importTeasPackBtn && typeof importTeasPackBtn.addEventListener === "function") {
    importTeasPackBtn.addEventListener("click", async () => {
      const inputEl = findEl("#k12-import-teas-pack-input");
      const rawValue = inputEl && "value" in inputEl ? String(inputEl.value || "").trim() : "";
      let pack = null;
      let parseError = null;
      if (!rawValue) {
        parseError = "EMPTY_PACK_INPUT";
      } else {
        try {
          pack = JSON.parse(rawValue);
        } catch (err) {
          parseError = err?.message || "INVALID_JSON";
        }
      }

      if (parseError) {
        if (typeof onUpdated === "function") {
          onUpdated({
            action: "import-teas-pack",
            ok: false,
            reason: "INVALID_JSON",
            imported: 0,
            error: parseError
          });
        }
        return;
      }

      const importResult = await importK12TeasPackToServer(pack, base, fetchFn);
      if (typeof onUpdated === "function") {
        onUpdated({ action: "import-teas-pack", ...importResult });
      }
    });
  }

  if (findEl("#studio-book-compile-btn")) {
    wireBookCompilerStudioHandlers(rootEl, base, fetchFn, null, syncState);
  }

  return true;
}

/**
 * Wires DOM event handlers for opening, closing, and submitting K-12 remediation worksheets.
 * @param {Document|Element} [rootEl=globalThis.document] - Root DOM element.
 * @param {string} [apiBase=''] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation.
 * @param {Function|null} [onUpdated=null] - Callback invoked on remediation actions.
 * @param {Object|null} [syncState=null] - Offline sync state.
 * @returns {boolean} True if handlers were wired, false otherwise.
 */
export function wireK12ReadinessRemediationHandlers(rootEl = globalThis.document, apiBase = "", fetchFn = globalThis.fetch, onUpdated = null, syncState = null) {
  if (!rootEl || typeof rootEl.querySelectorAll !== "function") return false;
  const base = String(apiBase || "").trim();
  const findEl = (selector) => (
    typeof rootEl.querySelector === "function"
      ? rootEl.querySelector(selector)
      : (rootEl.querySelectorAll(selector)?.[0] || null)
  );

  const wireCloseButton = (host, chapterId = "") => {
    const closeBtn =
      (host && typeof host.querySelector === "function" ? host.querySelector("#k12-remediation-drawer-close") : null) ||
      findEl("#k12-remediation-drawer-close");
    if (closeBtn && typeof closeBtn.addEventListener === "function") {
      closeBtn.addEventListener("click", () => {
        if (host && "innerHTML" in host) {
          host.innerHTML = "";
        }
        if (typeof onUpdated === "function") {
          onUpdated({ action: "close-remediation-drawer", chapterId });
        }
      });
    }
  };

  const wireSubmitButton = (host, chapterId = "", worksheetData = null) => {
    const submitBtn =
      (host && typeof host.querySelector === "function" ? host.querySelector("#k12-remediation-submit-btn") : null) ||
      findEl("#k12-remediation-submit-btn");
    if (!submitBtn || typeof submitBtn.addEventListener !== "function") return;
    submitBtn.addEventListener("click", async () => {
      const inputs = Array.from(
        (host && typeof host.querySelectorAll === "function" ? host.querySelectorAll(".k12-remediation-answer-input") : null) ||
          rootEl.querySelectorAll(".k12-remediation-answer-input") ||
          []
      );
      const userAnswers = inputs.map((inp) => String(inp?.value ?? ""));
      const ws = worksheetData?.worksheet || worksheetData || null;
      const guidedItems = Array.isArray(ws?.guided_practice_items)
        ? ws.guided_practice_items
        : inputs.map((inp) => ({
            answer: String(
              (typeof inp?.getAttribute === "function" ? inp.getAttribute("data-expected-answer") : "") || ""
            ).trim(),
          }));

      const evalResult = evaluateRemediationPractice(guidedItems, userAnswers);
      const resolvedChapterId = String(
        (typeof submitBtn.getAttribute === "function" ? submitBtn.getAttribute("data-chapter-id") : "") || chapterId || ""
      ).trim();
      const worksheetId = String(
        (typeof submitBtn.getAttribute === "function" ? submitBtn.getAttribute("data-worksheet-id") : "") ||
          ws?.worksheet_id ||
          ws?.worksheetId ||
          resolvedChapterId
      ).trim();
      const nodeId = String(
        (typeof submitBtn.getAttribute === "function" ? submitBtn.getAttribute("data-node-id") : "") ||
          ws?.target_concept_node ||
          resolvedChapterId
      ).trim();
      const studentId = String(
        (typeof rootEl.getAttribute === "function" ? rootEl.getAttribute("data-student-id") : "") || "student-pwa"
      ).trim();

      const submitResult = await submitRemediationCompletion(
        {
          studentId,
          exportId: worksheetId || resolvedChapterId || "REM-WS",
          nodeId: nodeId || resolvedChapterId || "NODE",
          postScorePct: evalResult.postScorePct,
          attempts: 1,
        },
        base,
        fetchFn,
        syncState
      );

      const feedbackEl =
        (host && typeof host.querySelector === "function" ? host.querySelector("#k12-remediation-feedback") : null) ||
        findEl("#k12-remediation-feedback");
      if (feedbackEl) {
        const msg = submitResult.ok
          ? `Score: ${evalResult.postScorePct}% (${evalResult.correctCount}/${evalResult.totalCount}) - ${submitResult.masteryCleared ? "Mastery Cleared!" : "Keep Practicing"} (+${submitResult.xpEarned ?? 0} XP)`
          : submitResult.queuedOffline
            ? `Score: ${evalResult.postScorePct}% (${evalResult.correctCount}/${evalResult.totalCount}) - Queued offline for sync.`
            : `Score: ${evalResult.postScorePct}% (${evalResult.correctCount}/${evalResult.totalCount}) - ${submitResult.error || "Submission failed"}`;
        if ("textContent" in feedbackEl) feedbackEl.textContent = msg;
        else if ("innerHTML" in feedbackEl) feedbackEl.innerHTML = msg;
      }

      if (typeof onUpdated === "function") {
        onUpdated({
          action: "submit-remediation-completion",
          chapterId: resolvedChapterId,
          worksheetId,
          nodeId,
          ...evalResult,
          ...submitResult,
        });
      }
    });
  };

  const rawLinks = rootEl.querySelectorAll(".k12-remediation-link");
  const links = Array.from(rawLinks || []).filter((el) => {
    if (!el) return false;
    if (el.classList && typeof el.classList.contains === "function") {
      if (el.classList.contains("hitl-approve-btn") || el.classList.contains("hitl-revision-btn")) {
        return false;
      }
    }
    return true;
  });
  links.forEach((link) => {
    if (!link || typeof link.addEventListener !== "function") return;
    link.addEventListener("click", async (event) => {
      if (event && typeof event.preventDefault === "function") {
        event.preventDefault();
      }
      const chapterId = String(
        (typeof link.getAttribute === "function" ? link.getAttribute("data-chapter-id") : "") || ""
      ).trim();
      if (!chapterId) return;

      const worksheetData = await fetchRemediationWorksheet(chapterId, base, fetchFn);
      const host = findEl("#k12-remediation-drawer-host");
      const drawerHtml = renderK12RemediationDrawer(worksheetData, chapterId);
      if (host && "innerHTML" in host) {
        host.innerHTML = drawerHtml;
      }
      wireCloseButton(host, chapterId);
      wireSubmitButton(host, chapterId, worksheetData);

      if (typeof onUpdated === "function") {
        onUpdated({
          action: "open-remediation-drawer",
          chapterId,
          drawerHtml,
          ...worksheetData,
        });
      }
    });
  });

  const existingHost = findEl("#k12-remediation-drawer-host");
  wireCloseButton(existingHost, "");
  wireSubmitButton(existingHost, "", null);

  return true;
}
