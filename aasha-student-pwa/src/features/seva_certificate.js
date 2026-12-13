/**
 * Aasha Student PWA — G46 Seva Certificate & Active Tab Handlers
 * Modularized from src/app.js with zero circular dependencies.
 */

/**
 * Escapes HTML special characters for safe rendering inside Seva Certificate markup.
 * @param {string} [val=""] - Raw string value to escape.
 * @returns {string} Escaped HTML string.
 */
function escapeHtml(val = "") {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds the inner HTML body for the Student Seva Certificate preview card.
 * @param {Object|null} [certificate=null] - Seva certificate payload returned by the backend.
 * @param {string} [studentId="stu_local_01"] - Student identifier.
 * @param {Function} [escapeHtmlFn=escapeHtml] - Optional HTML escaper function.
 * @returns {string} Inner HTML markup for the certificate body.
 */
export function buildStudentSevaCertificateBodyHtml(
  certificate = null,
  studentId = "stu_local_01",
  escapeHtmlFn = escapeHtml
) {
  const esc = typeof escapeHtmlFn === "function" ? escapeHtmlFn : escapeHtml;
  const sid = String(studentId || "stu_local_01").trim() || "stu_local_01";
  if (!certificate || typeof certificate !== "object") {
    return `<p style="margin:0;color:#475569;">No Seva Certificate loaded yet for <code>${esc(sid)}</code>. Click Refresh Seva Certificate to fetch.</p>`;
  }
  const mission = esc(String(certificate.seva_mission ?? ""));
  const chaptersPassed = esc(String(certificate.chapters_passed ?? 0));
  const coinsBalance = esc(String(certificate.coins_balance ?? 0));
  const sha256 = esc(String(certificate.certificate_sha256 ?? ""));
  const smsHi = esc(String(certificate.parent_sms_hi ?? ""));
  const smsEn = esc(String(certificate.parent_sms_en ?? ""));
  return [
    `<div><strong>Seva Mission:</strong> ${mission}</div>`,
    `<div><strong>Chapters Passed:</strong> ${chaptersPassed} • <strong>Coins Balance:</strong> ${coinsBalance}</div>`,
    `<div><strong>Certificate SHA-256:</strong> <code>${sha256}</code></div>`,
    `<div><strong>Parent SMS (HI):</strong> ${smsHi}</div>`,
    `<div><strong>Parent SMS (EN):</strong> ${smsEn}</div>`,
  ].join("");
}

/**
 * Fetches a student's Seva Certificate from the API with offline localStorage fallback.
 * @param {string} [studentId="stu_local_01"] - Student identifier.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, certificate?: Object, cachedOffline?: boolean, offline?: boolean, error?: string}>}
 */
export async function fetchStudentSevaCertificate(
  studentId = "stu_local_01",
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  const sid = String(studentId || "stu_local_01").trim() || "stu_local_01";
  const base = String(apiBase || "").trim();
  const cacheKey = "aasha_seva_cert_" + sid;
  const readCachedCert = () => {
    try {
      const raw = globalThis.localStorage?.getItem?.(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch (_) {
      return null;
    }
  };
  try {
    if (globalThis.navigator?.onLine === false) {
      const cached = readCachedCert();
      if (cached) return { ok: true, cachedOffline: true, certificate: cached };
      return { ok: false, offline: true, error: "OFFLINE_NAVIGATOR" };
    }
    if (typeof fetchFn !== "function") {
      const cached = readCachedCert();
      if (cached) return { ok: true, cachedOffline: true, certificate: cached };
      return { ok: false, offline: true, error: "OFFLINE_NO_FETCH" };
    }
    const res = await fetchFn(`${base}/api/student/${encodeURIComponent(sid)}/seva-certificate`);
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || !data || data?.status === "error") {
      return {
        ok: false,
        offline: false,
        error: String(data?.error || `HTTP_${res?.status || 0}`),
      };
    }
    try {
      globalThis.localStorage?.setItem?.(cacheKey, JSON.stringify(data));
    } catch (_) {}
    return { ok: true, certificate: data };
  } catch (err) {
    const cached = readCachedCert();
    if (cached) return { ok: true, cachedOffline: true, certificate: cached };
    const msg = String(err?.message || "FETCH_FAILED");
    const offline =
      msg === "OFFLINE_NAVIGATOR" ||
      msg === "OFFLINE_NO_FETCH" ||
      /network|fetch|offline/i.test(msg);
    return { ok: false, offline, error: msg };
  }
}

/**
 * Renders the Student Seva Certificate preview card HTML section.
 * @param {Object|null} [certificate=null] - Seva certificate payload.
 * @param {string} [studentId="stu_local_01"] - Student identifier.
 * @param {Function} [escapeHtmlFn=escapeHtml] - Optional HTML escaper function.
 * @returns {string} Rendered section HTML.
 */
export function renderStudentSevaCertificatePreviewCard(
  certificate = null,
  studentId = "stu_local_01",
  escapeHtmlFn = escapeHtml
) {
  const esc = typeof escapeHtmlFn === "function" ? escapeHtmlFn : escapeHtml;
  const sid = String(studentId || "stu_local_01").trim() || "stu_local_01";
  const bodyHtml = buildStudentSevaCertificateBodyHtml(certificate, sid, esc);
  return `
    <section id="student-seva-certificate-preview-card" aria-label="Student Seva Certificate Preview" data-student-id="${esc(sid)}"
             style="padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #4ade80;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#166534;">📜 Student Seva Certificate Preview</h3>
        <div style="display:flex;align-items:center;gap:6px;">
          <input id="seva-student-id-input" type="text" value="${esc(sid)}" aria-label="Student ID for Seva Certificate" style="padding:5px 8px;border-radius:6px;border:1px solid #86efac;font-size:0.85rem;width:130px;" />
          <button type="button" id="btn-fetch-seva-certificate" style="padding:6px 12px;border-radius:8px;border:1px solid #16a34a;background:#16a34a;color:#fff;cursor:pointer;">Refresh Seva Certificate</button>
        </div>
      </header>
      <div id="student-seva-certificate-body" style="font-size:0.88rem;color:#14532d;display:flex;flex-direction:column;gap:4px;">${bodyHtml}</div>
    </section>
  `.trim();
}

/**
 * Wires idempotent click handlers for refreshing the Student Seva Certificate preview card.
 * @param {Object|null} rootEl - Card or document root element.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @param {string} [studentId="stu_local_01"] - Fallback student identifier.
 * @param {Function} [escapeHtmlFn=escapeHtml] - Optional HTML escaper function.
 * @returns {boolean} True if rootEl was provided and processed, otherwise false.
 */
export function wireStudentSevaCertificateHandlers(
  rootEl,
  apiBase = "",
  fetchFn = globalThis.fetch,
  studentId = "stu_local_01",
  escapeHtmlFn = escapeHtml
) {
  if (!rootEl) return false;
  const esc = typeof escapeHtmlFn === "function" ? escapeHtmlFn : escapeHtml;
  const findEl = (sel) => {
    if (typeof rootEl.querySelector === "function") return rootEl.querySelector(sel);
    if (typeof rootEl.getElementById === "function") return rootEl.getElementById(sel.replace(/^#/, ""));
    return null;
  };
  const btn = findEl("#btn-fetch-seva-certificate");
  if (btn && typeof btn.addEventListener === "function") {
    const alreadyWired = Boolean(btn.dataset?.sevaWired === "1" || btn.__sevaWired);
    if (!alreadyWired) {
      if (btn.dataset) btn.dataset.sevaWired = "1";
      btn.__sevaWired = true;
      btn.addEventListener("click", async () => {
        const sid = String(findEl("#seva-student-id-input")?.value || rootEl.getAttribute?.("data-student-id") || studentId || "stu_local_01").trim() || "stu_local_01";
        const bodyEl = findEl("#student-seva-certificate-body");
        const res = await fetchStudentSevaCertificate(sid, apiBase, fetchFn);
        if (bodyEl) {
          if (res.ok && res.certificate) {
            const html = buildStudentSevaCertificateBodyHtml(res.certificate, sid, esc);
            if ("innerHTML" in bodyEl) bodyEl.innerHTML = html;
            else if ("textContent" in bodyEl) bodyEl.textContent = html.replace(/<[^>]+>/g, " ").trim();
          } else {
            const errText = res.offline ? `Offline: ${res.error}` : `Error: ${res.error || "Unknown error"}`;
            const errHtml = `<p style="margin:0;color:#b91c1c;">${esc(errText)}</p>`;
            if ("innerHTML" in bodyEl) bodyEl.innerHTML = errHtml;
            else if ("textContent" in bodyEl) bodyEl.textContent = errText;
          }
        }
      });
    }
  }
  return true;
}

/**
 * Wires interactive handlers on the Teacher Cohort Dashboard (including the Seva Certificate card).
 * @param {Object|null} [rootEl=globalThis.document] - Dashboard root element.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @param {Object} [cohortSummary={}] - Cohort summary containing optional studentId.
 * @returns {{ok: boolean, wiredSevaCertificate: boolean, studentId?: string}}
 */
export function wireTeacherCohortDashboardHandlers(
  rootEl = globalThis.document,
  apiBase = "",
  fetchFn = globalThis.fetch,
  cohortSummary = {}
) {
  if (!rootEl) return { ok: false, wiredSevaCertificate: false };
  const sevaCard =
    rootEl.querySelector?.("#student-seva-certificate-preview-card") ||
    rootEl.getElementById?.("student-seva-certificate-preview-card") ||
    null;
  const studentId =
    String(cohortSummary?.studentId || sevaCard?.getAttribute?.("data-student-id") || "stu_local_01").trim() ||
    "stu_local_01";
  const wired = wireStudentSevaCertificateHandlers(sevaCard || rootEl, apiBase, fetchFn, studentId);
  return { ok: true, wiredSevaCertificate: Boolean(wired), studentId };
}

/**
 * Wires handlers for the currently active PWA tab (facilitator, learn, practice, etc.).
 * @param {Object|null} [rootEl=globalThis.document] - Active tab container element.
 * @param {string} [activeTab="home"] - Active tab identifier.
 * @param {Object} [state={}] - Application state object.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @param {Object} [handlers={}] - Optional dependency-injected tab handlers (`wireK12ArenaLauncherHandlers`, `wireBookCompilerStudioHandlers`).
 * @returns {{ok: boolean, tab: string, wiredSevaCertificate: boolean, studentId?: string, wiredStudioCompiler?: boolean}}
 */
export function wireActiveTabHandlers(
  rootEl = globalThis.document,
  activeTab = "home",
  state = {},
  apiBase = "",
  fetchFn = globalThis.fetch,
  handlers = {}
) {
  const tab = String(activeTab || "home").trim().toLowerCase();
  if (!rootEl) {
    return { ok: false, tab, wiredSevaCertificate: false };
  }
  if (tab === "facilitator") {
    const dashRes = wireTeacherCohortDashboardHandlers(
      rootEl,
      apiBase,
      fetchFn,
      state?.cohortSummary || {}
    );
    return {
      ok: true,
      tab,
      wiredSevaCertificate: Boolean(dashRes.wiredSevaCertificate),
      studentId: dashRes.studentId || "stu_local_01",
    };
  }
  if (tab === "learn" || tab === "practice") {
    const wireArena = handlers?.wireK12ArenaLauncherHandlers || state?.wireK12ArenaLauncherHandlers;
    const wireStudio = handlers?.wireBookCompilerStudioHandlers || state?.wireBookCompilerStudioHandlers;
    const hasLauncher =
      rootEl.querySelector?.("#k12-arena-launcher") ||
      rootEl.getElementById?.("k12-arena-launcher");
    if (hasLauncher && typeof wireArena === "function") {
      wireArena(rootEl, state?.chapters || [], apiBase);
    }
    const hasStudioCompiler =
      rootEl.querySelector?.("#studio-book-compiler-panel") ||
      rootEl.getElementById?.("studio-book-compiler-panel");
    if (hasStudioCompiler && typeof wireStudio === "function") {
      wireStudio(rootEl, apiBase, fetchFn, null, state?.syncState || null);
      return { ok: true, tab, wiredSevaCertificate: false, wiredStudioCompiler: true };
    }
    return { ok: true, tab, wiredSevaCertificate: false };
  }
  return { ok: true, tab, wiredSevaCertificate: false };
}
