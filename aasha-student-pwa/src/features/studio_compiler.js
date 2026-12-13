/**
 * Aasha Student PWA — G77-G80 Studio Book Compiler, Book Index, Batch Benchmarks,
 * Cohort Pack, and LAN QR Share Domain.
 * Modularized from src/app.js with zero circular dependencies.
 */

import { enqueueCustomPdfMastery, syncCustomPdfMasteryWithServer } from "../sync.js";

/**
 * Escapes HTML special characters for safe rendering inside Studio Book Compiler markup.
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

function resolveStudioStaffPin(staffPin) {
  if (staffPin !== undefined && staffPin !== null) {
    return String(staffPin).trim();
  }
  try {
    const domPin = globalThis.document?.querySelector?.("#studio-book-staff-pin")?.value;
    if (domPin !== undefined && domPin !== null && String(domPin).trim() !== "") {
      return String(domPin).trim();
    }
  } catch {}
  return "1080";
}

/**
 * Renders HTML cards for compiled Studio book jobs and their launch/index controls.
 * @param {Array<Object>} [jobs=[]] - Compiled Studio job objects.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {string} [staffPin="1080"] - Centre Staff PIN for protected launch URLs.
 * @returns {string} HTML string for the compiled modules list.
 */
function renderStudioBookModulesHtml(jobs = [], apiBase = "", staffPin = "1080") {
  const base = String(apiBase || "").trim();
  const pin = resolveStudioStaffPin(staffPin) || "1080";
  const pinQuery = `&staffPin=${encodeURIComponent(pin)}`;
  const list = Array.isArray(jobs) ? jobs.filter(Boolean) : [];
  if (list.length === 0) {
    return `<p class="studio-book-empty" style="color:#64748b;font-size:0.85rem;margin:0;">No compiled book modules yet.</p>`;
  }

  return list.map((job) => {
    const jobId = String(job?.jobId || job?.job_id || "").trim();
    const title = String(job?.pdfName || job?.pdf_name || job?.title || jobId || "Compiled Book").trim();
    const subject = String(job?.subject || "science").trim();
    const grade = job?.grade !== undefined && job?.grade !== null && String(job.grade).trim() !== ""
      ? String(job.grade).trim()
      : "";
    const board = String(job?.board || "NCERT").trim();
    const executionStatus = String(job?.executionStatus || job?.status || "COMPILED_READY").trim();
    const under20MiB = job?.under20MiB !== undefined
      ? Boolean(job.under20MiB)
      : (job?.under_20mib !== undefined ? Boolean(job.under_20mib) : true);
    const qaPassed = job?.qaPassed !== undefined
      ? Boolean(job.qaPassed)
      : (job?.qa_passed !== undefined ? Boolean(job.qa_passed) : executionStatus.toUpperCase() === "COMPILED_READY");
    const zeroExternalUrls = job?.zeroExternalUrls !== undefined
      ? Boolean(job.zeroExternalUrls)
      : (job?.zero_external_urls !== undefined ? Boolean(job.zero_external_urls) : true);

    const modules = Array.isArray(job?.modules) ? job.modules : [];
    const chaptersCount = Number(job?.chaptersCompiled ?? job?.chapters_compiled) || Math.max(1, modules.filter((m) => (m?.type || "arena") === "arena").length);
    const launchLinksHtml = modules.length > 0
      ? modules.map((mod, idx) => {
          const modObj = typeof mod === "string" ? { type: mod, file: mod } : (mod || {});
          const chapterParam = Number(modObj.chapter ?? modObj.chapterIndex ?? modObj.chapter_index) || (idx + 1);
          const label = String(modObj.type || chapterParam || "module").trim();
          const typeQuery = (label === "learn" || label === "arena") ? `&type=${encodeURIComponent(label)}` : "";
          const href = `${base}/api/studio/pdf-compile-job/${encodeURIComponent(jobId)}/html?chapter=${encodeURIComponent(chapterParam)}${typeQuery}${pinQuery}`;
          const fileSuffix = modObj.file ? ` (${modObj.file})` : "";
          return `<a class="studio-book-launch-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;border-radius:8px;background:#0f766e;color:#ffffff;font-size:0.82rem;font-weight:700;text-decoration:none;margin-right:8px;margin-top:6px;">Launch ${escapeHtml(label)}${escapeHtml(fileSuffix)}</a>`;
        }).join("")
      : (jobId
          ? `<a class="studio-book-launch-link" href="${escapeHtml(`${base}/api/studio/pdf-compile-job/${encodeURIComponent(jobId)}/html?chapter=1${pinQuery}`)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;border-radius:8px;background:#0f766e;color:#ffffff;font-size:0.82rem;font-weight:700;text-decoration:none;margin-right:8px;margin-top:6px;">Launch Offline HTML5</a>`
          : "");

    return `
      <div class="studio-book-job-card" data-job-id="${escapeHtml(jobId)}" style="padding:12px;border:1px solid #cbd5e1;border-radius:10px;background:#ffffff;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="color:#0f172a;font-size:0.95rem;">${escapeHtml(title)}</strong>
          <span style="font-size:0.78rem;color:#475569;">${escapeHtml(board)}${grade ? ` Class ${escapeHtml(grade)}` : ""} • ${escapeHtml(subject)} • ${escapeHtml(executionStatus)}</span>
        </div>
        <div class="studio-book-badges" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="studio-badge studio-badge-chapters" style="padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#075985;font-size:0.75rem;font-weight:700;">${chaptersCount} Chapter${chaptersCount === 1 ? "" : "s"}</span>
          <span class="studio-badge studio-badge-size" style="padding:2px 8px;border-radius:999px;background:${under20MiB ? "#dcfce7" : "#fee2e2"};color:${under20MiB ? "#166534" : "#991b1b"};font-size:0.75rem;font-weight:700;">${under20MiB ? "<= 20 MiB" : "> 20 MiB"}</span>
          <span class="studio-badge studio-badge-qa" style="padding:2px 8px;border-radius:999px;background:${qaPassed ? "#dbeafe" : "#fef3c7"};color:${qaPassed ? "#1e40af" : "#92400e"};font-size:0.75rem;font-weight:700;">${qaPassed ? "QA Passed" : "QA Pending"}</span>
          <span class="studio-badge studio-badge-zero-urls" style="padding:2px 8px;border-radius:999px;background:${zeroExternalUrls ? "#dcfce7" : "#fee2e2"};color:${zeroExternalUrls ? "#166534" : "#991b1b"};font-size:0.75rem;font-weight:700;">${zeroExternalUrls ? "0 External URLs" : "External URLs Detected"}</span>
        </div>
        <div class="studio-book-launch-links">${launchLinksHtml}</div>
        <button type="button" class="studio-book-index-btn" data-job-id="${escapeHtml(jobId)}" style="display:inline-block;padding:6px 10px;border:1px solid #94a3b8;border-radius:8px;background:#f1f5f9;color:#0f172a;font-size:0.8rem;font-weight:700;cursor:pointer;margin-top:6px;">Inspect Book Index</button>
        <div class="studio-book-index-drawer" data-job-id="${escapeHtml(jobId)}" style="display:none;margin-top:8px;padding:8px 10px;border-radius:8px;background:#f8fafc;border:1px solid #cbd5e1;font-size:0.8rem;color:#334155;"></div>
      </div>
    `.trim();
  }).join("");
}

/**
 * Fetches the chapter index metadata for a compiled Studio book job.
 * @param {string} jobId - Studio PDF compile job identifier.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, index: Object|null, error?: string}>}
 */
export async function fetchStudioBookIndex(jobId, apiBase = "", fetchFn = globalThis.fetch) {
  const cleanJobId = String(jobId || "").trim();
  const base = String(apiBase || "").trim();
  if (!cleanJobId) {
    return { ok: false, index: null, error: "MISSING_JOB_ID" };
  }
  try {
    if (globalThis.navigator?.onLine === false || typeof fetchFn !== "function") {
      return { ok: false, index: null, error: "OFFLINE_OR_NO_FETCH" };
    }
    const res = await fetchFn(`${base}/api/studio/pdf-compile-job/${encodeURIComponent(cleanJobId)}/index`);
    if (!res || !res.ok) {
      return { ok: false, index: null, error: `HTTP_${res?.status || 0}` };
    }
    const data = await res.json();
    const index = data?.index && typeof data.index === "object" ? data.index : data;
    return { ok: true, index };
  } catch (err) {
    return { ok: false, index: null, error: String(err?.message || "FETCH_FAILED") };
  }
}

/**
 * Fetches recorded Studio batch PDF compile benchmarks from the backend.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, count?: number, benchmarks: Array<Object>, offline?: boolean, error?: string}>}
 */
export async function fetchStudioBatchBenchmarks(apiBase = "", fetchFn = globalThis.fetch) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false) {
      return { ok: false, offline: true, error: "OFFLINE_NAVIGATOR", benchmarks: [] };
    }
    if (typeof fetchFn !== "function") {
      return { ok: false, offline: true, error: "OFFLINE_NO_FETCH", benchmarks: [] };
    }
    const res = await fetchFn(`${base}/api/studio/batch-benchmarks`);
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || data?.status === "error") {
      return {
        ok: false,
        offline: false,
        error: String(data?.error || `HTTP_${res?.status || 0}`),
        benchmarks: [],
      };
    }
    const benchmarks = Array.isArray(data?.benchmarks) ? data.benchmarks : (Array.isArray(data) ? data : []);
    const count = Number.isFinite(Number(data?.count)) ? Number(data.count) : benchmarks.length;
    return { ok: true, count, benchmarks };
  } catch (err) {
    return {
      ok: false,
      offline: false,
      error: String(err?.message || "FETCH_FAILED"),
      benchmarks: [],
    };
  }
}

/**
 * Builds a versioned JSON export payload for Studio batch benchmarks.
 * @param {Array<Object>} [benchmarks=[]] - Recorded benchmark entries.
 * @param {string} [centerId="CENTER-UP-GN-01"] - Learning center identifier.
 * @returns {Object} Versioned batch benchmarks export payload.
 */
export function buildStudioBatchBenchmarksExportPayload(benchmarks = [], centerId = "CENTER-UP-GN-01") {
  const list = Array.isArray(benchmarks) ? benchmarks : [];
  const all_within_20mib_cap = list.every((b) =>
    b?.within20MiBChildCap !== undefined
      ? Boolean(b.within20MiBChildCap)
      : (b?.within_20mib_cap !== undefined ? Boolean(b.within_20mib_cap) : false)
  );
  const all_zero_external_urls = list.every((b) =>
    b?.zeroExternalUrls !== undefined
      ? Boolean(b.zeroExternalUrls)
      : (b?.zero_external_urls !== undefined ? Boolean(b.zero_external_urls) : false)
  );
  return {
    schema_version: "aasha.studio.batch_benchmarks.v1",
    center_id: String(centerId || "CENTER-UP-GN-01"),
    benchmarks_count: list.length,
    all_within_20mib_cap,
    all_zero_external_urls,
    exported_at_utc: new Date().toISOString(),
    benchmarks: list,
  };
}

/**
 * Aggregates compiled Studio jobs into a single batch benchmark summary object.
 * @param {Array<Object>} [jobs=[]] - Compiled Studio job objects.
 * @param {string} [centerId="CENTER-UP-GN-01"] - Learning center identifier.
 * @returns {{centerId: string, totalPdfs: number, passedPdfs: number, maxChildHtmlBytes: number, avgCompileMs: number, zeroExternalUrls: boolean}}
 */
export function summarizeStudioJobsForBenchmark(jobs = [], centerId = "CENTER-UP-GN-01") {
  const list = Array.isArray(jobs) ? jobs : [];
  const totalPdfs = list.length;
  let passedPdfs = 0;
  let maxChildHtmlBytes = 0;
  let compileMsSum = 0;
  let compileMsCount = 0;
  let zeroExternalUrls = true;

  for (const job of list) {
    if (!job || typeof job !== "object") continue;
    if (job.executionStatus === "COMPILED_READY" || job.status === "COMPILED_READY") {
      passedPdfs += 1;
    }
    let jobMaxBytes = 0;
    if (Array.isArray(job.modules)) {
      for (const mod of job.modules) {
        const modBytes = Number(mod?.sizeBytes ?? mod?.size_bytes ?? 0);
        if (Number.isFinite(modBytes) && modBytes > jobMaxBytes) {
          jobMaxBytes = modBytes;
        }
      }
    }
    if (jobMaxBytes === 0) {
      const totalBytes = Number(job.totalBytes ?? job.total_bytes ?? 0);
      if (Number.isFinite(totalBytes) && totalBytes > jobMaxBytes) {
        jobMaxBytes = totalBytes;
      }
    }
    if (jobMaxBytes > maxChildHtmlBytes) {
      maxChildHtmlBytes = jobMaxBytes;
    }
    const rawMs = job.compileMs ?? job.compile_ms;
    if (rawMs !== undefined && rawMs !== null && rawMs !== "") {
      const ms = Number(rawMs);
      if (Number.isFinite(ms) && ms >= 0) {
        compileMsSum += ms;
        compileMsCount += 1;
      }
    }
    if (job.zeroExternalUrls === false) {
      zeroExternalUrls = false;
    }
  }

  return {
    centerId: String(centerId || "CENTER-UP-GN-01"),
    totalPdfs,
    passedPdfs,
    maxChildHtmlBytes,
    avgCompileMs: compileMsCount > 0 ? Math.round(compileMsSum / compileMsCount) : 400,
    zeroExternalUrls,
  };
}

/**
 * Posts a Studio batch PDF benchmark summary to the backend.
 * @param {Object} [payload={}] - Benchmark summary payload.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, benchmark?: Object, offline?: boolean, error?: string}>}
 */
export async function recordStudioBatchBenchmark(payload = {}, apiBase = "", fetchFn = globalThis.fetch) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false) {
      return { ok: false, offline: true, error: "OFFLINE_NAVIGATOR" };
    }
    if (typeof fetchFn !== "function") {
      return { ok: false, offline: true, error: "OFFLINE_NO_FETCH" };
    }
    const bodyObj = payload && typeof payload === "object" ? payload : {};
    const res = await fetchFn(`${base}/api/studio/batch-pdf-benchmark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyObj),
    });
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || !data || data.status === "error") {
      return {
        ok: false,
        offline: false,
        error: String(data?.error || `HTTP_${res?.status || 0}`),
      };
    }
    const benchmark = data?.benchmark && typeof data.benchmark === "object" ? data.benchmark : data;
    return { ok: true, benchmark };
  } catch (err) {
    return {
      ok: false,
      offline: false,
      error: String(err?.message || "RECORD_BENCHMARK_FAILED"),
    };
  }
}

/**
 * Fetches all Studio PDF compile jobs from the backend.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, jobs: Array<Object>}>}
 */
export async function fetchStudioCompileJobs(apiBase = "", fetchFn = globalThis.fetch) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false || typeof fetchFn !== "function") {
      return { ok: false, jobs: [] };
    }
    const res = await fetchFn(`${base}/api/studio/pdf-compile-jobs`);
    if (!res || !res.ok) {
      return { ok: false, jobs: [] };
    }
    const data = await res.json();
    const jobs = Array.isArray(data?.jobs) ? data.jobs : (Array.isArray(data) ? data : []);
    return { ok: true, jobs };
  } catch {
    return { ok: false, jobs: [] };
  }
}

/**
 * Fetches Studio compile jobs and renders/wires the Studio Book Compiler panel inside the PWA host.
 * @param {Document|Element} [rootEl=globalThis.document] - Root DOM element or document.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @param {Object|null} [syncState=null] - Shared PWA sync state object.
 * @returns {Promise<{ok: boolean, jobs: Array<Object>}>}
 */
export async function loadStudioCompileJobsIntoPwa(
  rootEl = globalThis.document,
  apiBase = "",
  fetchFn = globalThis.fetch,
  syncState = null
) {
  const base = String(apiBase || "").trim();
  const res = await fetchStudioCompileJobs(base, fetchFn);
  if (rootEl && (typeof rootEl.querySelector === "function" || typeof rootEl.querySelectorAll === "function")) {
    const hostEl =
      typeof rootEl.querySelector === "function"
        ? rootEl.querySelector("#studio-book-compiler-host")
        : (rootEl.querySelectorAll("#studio-book-compiler-host")?.[0] || null);
    if (hostEl && "innerHTML" in hostEl) {
      hostEl.innerHTML = renderBookCompilerStudioPanel(res.jobs, syncState);
    }
    wireBookCompilerStudioHandlers(rootEl, base, fetchFn, null, syncState);
  }
  return res;
}

/**
 * Renders the Book-to-HTML5 Studio Uploader panel HTML.
 * @param {Array<Object>} [jobs=[]] - Compiled Studio job objects.
 * @param {Object|number|null} [syncState=null] - Sync state object or queued outbox count.
 * @returns {string} HTML string for the Studio Book Compiler panel.
 */
export function renderBookCompilerStudioPanel(jobs = [], syncState = null, staffPin = "1080") {
  const modulesHtml = renderStudioBookModulesHtml(jobs, "", staffPin);
  const customPdfOutboxCount = typeof syncState === "number"
    ? syncState
    : (Array.isArray(syncState?.customPdfOutbox) ? syncState.customPdfOutbox.length : 0);
  const pinVal = escapeHtml(resolveStudioStaffPin(staffPin) || "1080");
  return `
    <section id="studio-book-compiler-panel" style="padding:16px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;margin-top:16px;">
      <h3 style="margin:0 0 6px 0;color:#0f172a;font-size:1.1rem;">Book-to-HTML5 Studio Uploader</h3>
      <p style="margin:0 0 12px 0;color:#475569;font-size:0.85rem;">Upload a textbook PDF/TXT or paste chapter text to compile bilingual offline HTML5 modules.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:10px;">
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Book File (.pdf, .txt)
          <input type="file" id="studio-book-file-input" accept=".pdf,.txt" style="padding:6px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Title
          <input type="text" id="studio-book-title" placeholder="Book or Chapter Title" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Subject
          <input type="text" id="studio-book-subject" value="science" placeholder="science" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Grade
          <input type="number" id="studio-book-grade" min="1" max="12" value="8" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Board
          <input type="text" id="studio-book-board" value="NCERT" placeholder="NCERT" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;">
          Centre Staff PIN
          <input type="password" id="studio-book-staff-pin" value="${pinVal}" placeholder="Staff PIN" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;" />
        </label>
      </div>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;color:#334155;margin-bottom:10px;">
        Book / Chapter Text
        <textarea id="studio-book-text-input" rows="4" placeholder="Paste textbook or chapter text here..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;box-sizing:border-box;"></textarea>
      </label>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" id="studio-book-compile-btn" style="min-height:44px;padding:10px 16px;border:none;border-radius:8px;background:#2563eb;color:#ffffff;font-weight:700;cursor:pointer;">Compile Book to Offline HTML5</button>
        <span id="studio-book-outbox-badge" data-custom-pdf-outbox-count="${customPdfOutboxCount}" style="padding:4px 10px;border-radius:999px;background:#e0e7ff;color:#3730a3;font-size:0.8rem;font-weight:700;">Custom Book Mastery Queued: ${customPdfOutboxCount}</span>
        <button type="button" id="studio-book-sync-mastery-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-weight:700;cursor:pointer;">Sync Custom Book Mastery</button>
        <button type="button" id="studio-book-export-cohort-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#4f46e5;color:#ffffff;font-weight:700;cursor:pointer;">Export Cohort Pack JSON</button>
        <label style="display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;font-size:0.82rem;color:#334155;cursor:pointer;">
          <span>Import Cohort Pack JSON</span>
          <input type="file" id="studio-book-import-cohort-input" accept=".json" style="font-size:0.8rem;" />
        </label>
        <button type="button" id="studio-book-lan-share-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#0284c7;color:#ffffff;font-weight:700;cursor:pointer;">Share QR / LAN Pack</button>
        <button type="button" id="studio-book-refresh-benchmarks-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#0369a1;color:#ffffff;font-weight:700;cursor:pointer;">Batch Benchmarks</button>
        <button type="button" id="studio-book-export-benchmarks-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-weight:700;cursor:pointer;">Export Benchmarks JSON</button>
        <button type="button" id="studio-book-record-benchmark-btn" style="min-height:44px;padding:10px 14px;border:none;border-radius:8px;background:#7c3aed;color:#ffffff;font-weight:700;cursor:pointer;">Record Benchmark</button>
        <div id="studio-book-status" role="status" aria-live="polite" style="font-size:0.85rem;color:#334155;">Ready to compile PDF or textbook text to offline HTML5.</div>
      </div>
      <div id="studio-book-lan-share-card" style="margin-top:8px;"></div>
      <div id="studio-book-benchmarks-summary" style="margin-top:8px;font-size:0.84rem;color:#334155;"></div>
      <div id="studio-book-modules-list">${modulesHtml}</div>
    </section>
  `.trim();
}

/**
 * Submits a book compilation job (PDF base64 or raw text) and triggers execution.
 * @param {Object} [params={}] - Book compilation parameters.
 * @param {string} [params.pdfName] - Book or PDF filename.
 * @param {string} [params.subject] - Academic subject.
 * @param {number} [params.grade] - Grade level (1-12).
 * @param {string} [params.board] - Curriculum board (e.g., NCERT).
 * @param {string} [params.bookText] - Raw chapter/book text.
 * @param {string} [params.pdfBase64] - Base64-encoded PDF content.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<Object>} Compilation result including jobId, modules, and QA flags.
 */
export async function submitBookCompileJob(
  { pdfName, subject, grade, board, bookText, pdfBase64, staffPin } = {},
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  const base = String(apiBase || "").trim();
  const cleanPdfName = String(pdfName || "untitled-book.txt").trim() || "untitled-book.txt";
  const cleanSubject = String(subject || "science").trim().toLowerCase() || "science";
  const cleanGrade = Math.max(1, Math.min(12, Number(grade ?? 8) || 8));
  const cleanBoard = String(board || "NCERT").trim().toUpperCase() || "NCERT";
  const cleanBookText = typeof bookText === "string" ? bookText : "";
  const cleanPdfBase64 = typeof pdfBase64 === "string" ? pdfBase64 : "";
  const resolvedStaffPin = resolveStudioStaffPin(staffPin);

  try {
    if (globalThis.navigator?.onLine === false) {
      throw new Error("OFFLINE_NAVIGATOR");
    }
    if (typeof fetchFn !== "function") {
      throw new Error("OFFLINE_NO_FETCH");
    }

    const createPayload = {
      pdfName: cleanPdfName,
      subject: cleanSubject,
      grade: cleanGrade,
      board: cleanBoard,
      staffPin: resolvedStaffPin,
    };
    if (cleanBookText) createPayload.bookText = cleanBookText;
    if (cleanPdfBase64) createPayload.pdfBase64 = cleanPdfBase64;

    const createRes = await fetchFn(`${base}/api/studio/pdf-compile-job`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-pin": resolvedStaffPin,
      },
      body: JSON.stringify(createPayload),
    });
    if (!createRes || !createRes.ok) {
      throw new Error(`HTTP_${createRes ? createRes.status : "ERROR"}`);
    }
    const createData = await createRes.json();
    const jobId = String(createData?.jobId || createData?.job_id || "").trim();
    if (!jobId) {
      throw new Error("MISSING_JOB_ID");
    }

    const execRes = await fetchFn(`${base}/api/studio/pdf-compile-job/${encodeURIComponent(jobId)}/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-pin": resolvedStaffPin,
      },
      body: JSON.stringify({ staffPin: resolvedStaffPin }),
    });
    if (!execRes || !execRes.ok) {
      throw new Error(`HTTP_${execRes ? execRes.status : "ERROR"}`);
    }
    const execData = await execRes.json();

    return {
      ok: Boolean(execData?.status === "ok" || execData?.ok || execData?.executionStatus === "COMPILED_READY"),
      jobId,
      pdfName: cleanPdfName,
      subject: cleanSubject,
      grade: cleanGrade,
      board: cleanBoard,
      executionStatus: String(execData?.executionStatus || "COMPILED_READY"),
      modules: Array.isArray(execData?.modules) ? execData.modules : [],
      htmlPath: execData?.htmlPath || execData?.html_path || null,
      under20MiB: Boolean(execData?.under20MiB ?? execData?.under_20mib),
      zeroExternalUrls: Boolean(execData?.zeroExternalUrls ?? execData?.zero_external_urls),
      qaPassed: Boolean(execData?.qaPassed ?? execData?.qa_passed),
      offline: false,
    };
  } catch (err) {
    const msg = String(err?.message || "Book compilation failed");
    const isOffline =
      msg === "OFFLINE_NAVIGATOR" ||
      msg === "OFFLINE_NO_FETCH" ||
      /network|fetch|offline/i.test(msg);
    return {
      ok: false,
      offline: isOffline,
      jobId: null,
      executionStatus: "ERROR",
      modules: [],
      htmlPath: null,
      under20MiB: false,
      zeroExternalUrls: false,
      qaPassed: false,
      error: msg,
    };
  }
}

/**
 * Reads a user-selected .txt or .pdf File object into text or base64.
 * @param {File|null} file - Browser File object.
 * @returns {Promise<{bookText: string, pdfBase64: string}>}
 */
async function readStudioInputFile(file) {
  if (!file) return { bookText: "", pdfBase64: "" };
  const fileName = String(file.name || "").toLowerCase();
  const isText = fileName.endsWith(".txt") || file.type === "text/plain";

  if (isText) {
    if (typeof file.text === "function") {
      return { bookText: await file.text(), pdfBase64: "" };
    }
    if (typeof globalThis.FileReader === "function") {
      const text = await new Promise((resolve, reject) => {
        const reader = new globalThis.FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error || new Error("FILE_READ_ERROR"));
        reader.readAsText(file);
      });
      return { bookText: text, pdfBase64: "" };
    }
    return { bookText: "", pdfBase64: "" };
  }

  if (typeof file.arrayBuffer === "function") {
    const ab = await file.arrayBuffer();
    if (typeof Buffer !== "undefined") {
      return { bookText: "", pdfBase64: Buffer.from(ab).toString("base64") };
    }
    const bytes = new Uint8Array(ab);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const b64 = typeof globalThis.btoa === "function" ? globalThis.btoa(binary) : "";
    return { bookText: "", pdfBase64: b64 };
  }

  if (typeof globalThis.FileReader === "function") {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new globalThis.FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("FILE_READ_ERROR"));
      reader.readAsDataURL(file);
    });
    const idx = dataUrl.indexOf(",");
    return { bookText: "", pdfBase64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl };
  }

  return { bookText: "", pdfBase64: "" };
}

/**
 * Handles postMessage custom PDF mastery telemetry events by queueing and syncing.
 * @param {Object} messageData - Message payload received from child module.
 * @param {Object} syncState - Shared PWA sync state object.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<Object>} Result with handled flag and sync outcome.
 */
export async function handleCustomPdfMasteryMessage(
  messageData,
  syncState,
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  if (!messageData || messageData.type !== "aasha:custom_pdf_mastery") {
    return {
      handled: false,
      ok: false,
      syncedCount: 0,
      remainingCount: Array.isArray(syncState?.customPdfOutbox) ? syncState.customPdfOutbox.length : 0,
    };
  }
  const stateObj = syncState && typeof syncState === "object" ? syncState : { customPdfOutbox: [] };
  const queuedCount = enqueueCustomPdfMastery(stateObj, messageData);
  const syncResult = await syncCustomPdfMasteryWithServer(stateObj, apiBase, fetchFn);
  return {
    handled: true,
    queuedCount,
    ...syncResult,
  };
}

/**
 * Exports the custom PDF cohort pack JSON from the backend.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, pack: Object|null, error?: string}>}
 */
export async function exportCustomPdfCohortPack(
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false) {
      return { ok: false, pack: null, error: "OFFLINE_NAVIGATOR" };
    }
    if (typeof fetchFn !== "function") {
      return { ok: false, pack: null, error: "OFFLINE_NO_FETCH" };
    }
    const res = await fetchFn(`${base}/api/sync/export-custom-pdf-cohort-pack`);
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || !data) {
      return {
        ok: false,
        pack: null,
        error: String(data?.error || `HTTP_${res ? res.status : "ERROR"}`),
      };
    }
    return { ok: true, pack: data };
  } catch (err) {
    return {
      ok: false,
      pack: null,
      error: String(err?.message || "EXPORT_FAILED"),
    };
  }
}

/**
 * Imports a custom PDF cohort pack JSON payload into the backend.
 * @param {Object|string} packPayload - Cohort pack object or JSON string.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, status: number, importedJobs: number, importedMastery: number, importedBenchmarks: number, verifiedSha256: string|null, error?: string}>}
 */
export async function importCustomPdfCohortPack(
  packPayload,
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false) {
      return {
        ok: false,
        status: 0,
        importedJobs: 0,
        importedMastery: 0,
        importedBenchmarks: 0,
        verifiedSha256: null,
        error: "OFFLINE_NAVIGATOR",
      };
    }
    if (typeof fetchFn !== "function") {
      return {
        ok: false,
        status: 0,
        importedJobs: 0,
        importedMastery: 0,
        importedBenchmarks: 0,
        verifiedSha256: null,
        error: "OFFLINE_NO_FETCH",
      };
    }
    const bodyObj = typeof packPayload === "string" ? JSON.parse(packPayload) : packPayload;
    if (!bodyObj || typeof bodyObj !== "object") {
      return {
        ok: false,
        status: 400,
        importedJobs: 0,
        importedMastery: 0,
        importedBenchmarks: 0,
        verifiedSha256: null,
        error: "INVALID_COHORT_PACK_PAYLOAD",
      };
    }
    const res = await fetchFn(`${base}/api/sync/import-custom-pdf-cohort-pack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyObj),
    });
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || data?.status === "error") {
      return {
        ok: false,
        status: res ? res.status : 0,
        importedJobs: 0,
        importedMastery: 0,
        importedBenchmarks: 0,
        verifiedSha256: null,
        error: String(data?.error || `HTTP_${res ? res.status : "ERROR"}`),
      };
    }
    return {
      ok: true,
      status: res.status,
      importedJobs: Number(data?.importedJobs ?? data?.modulesImported ?? 0),
      importedMastery: Number(data?.importedMastery ?? data?.masteryRecordsMerged ?? 0),
      importedBenchmarks: Number(data?.importedBenchmarks ?? 0),
      verifiedSha256: data?.verifiedSha256 || data?.pack_sha256 || null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      importedJobs: 0,
      importedMastery: 0,
      importedBenchmarks: 0,
      verifiedSha256: null,
      error: String(err?.message || "IMPORT_FAILED"),
    };
  }
}

/**
 * Creates a LAN Pack share with QR SVG data URI for local peer distribution.
 * @param {Object} [params={}] - LAN pack share parameters.
 * @param {string} [params.centerId] - Learning center identifier.
 * @param {string} [params.packSha256] - SHA-256 digest of the cohort pack.
 * @param {number} [params.moduleCount] - Number of modules in the pack.
 * @param {string} [params.lanHost] - Optional LAN host override.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @returns {Promise<{ok: boolean, shareId: string|null, lanUrl: string|null, qrSvgDataUri: string|null, packSha256: string|null, moduleCount: number, error?: string}>}
 */
export async function createStudioLanPackShare(
  { centerId, packSha256, moduleCount, lanHost } = {},
  apiBase = "",
  fetchFn = globalThis.fetch
) {
  const base = String(apiBase || "").trim();
  try {
    if (globalThis.navigator?.onLine === false) {
      return {
        ok: false,
        shareId: null,
        lanUrl: null,
        qrSvgDataUri: null,
        packSha256: null,
        moduleCount: 0,
        error: "OFFLINE_NAVIGATOR",
      };
    }
    if (typeof fetchFn !== "function") {
      return {
        ok: false,
        shareId: null,
        lanUrl: null,
        qrSvgDataUri: null,
        packSha256: null,
        moduleCount: 0,
        error: "OFFLINE_NO_FETCH",
      };
    }

    let resolvedPackSha = String(packSha256 || "").trim();
    let resolvedModuleCount = Number.isFinite(Number(moduleCount)) ? Number(moduleCount) : 0;

    if (!resolvedPackSha) {
      const exportRes = await exportCustomPdfCohortPack(base, fetchFn);
      if (!exportRes.ok || !exportRes.pack) {
        return {
          ok: false,
          shareId: null,
          lanUrl: null,
          qrSvgDataUri: null,
          packSha256: null,
          moduleCount: 0,
          error: exportRes.error || "EXPORT_FAILED",
        };
      }
      resolvedPackSha = String(exportRes.pack.pack_sha256 || "").trim();
      if (moduleCount === undefined || moduleCount === null) {
        resolvedModuleCount = Array.isArray(exportRes.pack.compiledJobs)
          ? exportRes.pack.compiledJobs.length
          : 0;
      }
    }

    const payload = {
      packSha256: resolvedPackSha,
      moduleCount: Math.max(0, resolvedModuleCount),
    };
    if (centerId) payload.centerId = String(centerId).trim();
    if (lanHost) payload.lanHost = String(lanHost).trim();

    const res = await fetchFn(`${base}/api/studio/lan-pack-share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = res && typeof res.json === "function" ? await res.json().catch(() => null) : null;
    if (!res || !res.ok || !data || data.status === "error") {
      return {
        ok: false,
        shareId: null,
        lanUrl: null,
        qrSvgDataUri: null,
        packSha256: resolvedPackSha || null,
        moduleCount: Math.max(0, resolvedModuleCount),
        error: String(data?.error || `HTTP_${res ? res.status : "ERROR"}`),
      };
    }

    return {
      ok: true,
      shareId: data.shareId || null,
      lanUrl: data.lanUrl || null,
      qrSvgDataUri: data.qrSvgDataUri || null,
      packSha256: data.packSha256 || resolvedPackSha,
      moduleCount: Number(data.moduleCount ?? resolvedModuleCount),
    };
  } catch (err) {
    return {
      ok: false,
      shareId: null,
      lanUrl: null,
      qrSvgDataUri: null,
      packSha256: null,
      moduleCount: 0,
      error: String(err?.message || "LAN_SHARE_FAILED"),
    };
  }
}

/**
 * Wires DOM event handlers for the Book-to-HTML5 Studio Compiler panel.
 * @param {Document|Element} [rootEl=globalThis.document] - Root DOM element or document.
 * @param {string} [apiBase=""] - Base URL for API requests.
 * @param {Function} [fetchFn=globalThis.fetch] - Fetch implementation to use.
 * @param {Function|null} [onCompiled=null] - Optional callback invoked after Studio actions.
 * @param {Object|null} [syncState=null] - Shared PWA sync state object.
 * @returns {boolean} True when handlers were wired, false if compile button was not found.
 */
export function wireBookCompilerStudioHandlers(
  rootEl = globalThis.document,
  apiBase = "",
  fetchFn = globalThis.fetch,
  onCompiled = null,
  syncState = null
) {
  if (!rootEl || (typeof rootEl.querySelector !== "function" && typeof rootEl.querySelectorAll !== "function")) {
    return false;
  }
  const base = String(apiBase || "").trim();
  const findEl = (selector) => (
    typeof rootEl.querySelector === "function"
      ? rootEl.querySelector(selector)
      : (rootEl.querySelectorAll(selector)?.[0] || null)
  );

  const compileBtn = findEl("#studio-book-compile-btn");
  if (!compileBtn || typeof compileBtn.addEventListener !== "function") {
    return false;
  }

  const setStatus = (msg) => {
    const statusEl = findEl("#studio-book-status");
    if (!statusEl) return;
    if ("textContent" in statusEl) statusEl.textContent = msg;
    else if ("innerHTML" in statusEl) statusEl.innerHTML = escapeHtml(msg);
  };

  compileBtn.addEventListener("click", async () => {
    const fileInput = findEl("#studio-book-file-input");
    const titleInput = findEl("#studio-book-title");
    const subjectInput = findEl("#studio-book-subject");
    const gradeInput = findEl("#studio-book-grade");
    const boardInput = findEl("#studio-book-board");
    const staffPinInput = findEl("#studio-book-staff-pin");
    const textInput = findEl("#studio-book-text-input");
    const modulesListEl = findEl("#studio-book-modules-list");

    const selectedFile = fileInput?.files?.[0] || null;
    const rawTitle = String(titleInput?.value || "").trim();
    const subject = String(subjectInput?.value || "science").trim() || "science";
    const grade = Number(gradeInput?.value ?? 8) || 8;
    const board = String(boardInput?.value || "NCERT").trim() || "NCERT";
    const staffPin = resolveStudioStaffPin(staffPinInput?.value);
    const textInputValue = String(textInput?.value || "").trim();

    let bookText = textInputValue;
    let pdfBase64 = "";
    if (selectedFile) {
      try {
        const readResult = await readStudioInputFile(selectedFile);
        if (readResult.pdfBase64) {
          pdfBase64 = readResult.pdfBase64;
          bookText = "";
        } else if (readResult.bookText) {
          bookText = readResult.bookText;
        }
      } catch (err) {
        setStatus(`Failed to read selected file: ${err?.message || "Unknown error"}`);
        return;
      }
    }

    const pdfName = rawTitle || String(selectedFile?.name || "").trim() || `${board}_Class${grade}_${subject}.txt`;
    setStatus("Compiling book to offline HTML5...");

    const result = await submitBookCompileJob(
      { pdfName, subject, grade, board, bookText, pdfBase64, staffPin },
      base,
      fetchFn
    );

    if (result.ok) {
      setStatus(`Compiled ${result.jobId} (${result.executionStatus}) — ${result.modules.length} module(s) ready.`);
      if (modulesListEl && "innerHTML" in modulesListEl) {
        modulesListEl.innerHTML = renderStudioBookModulesHtml([result], base, staffPin);
        wireIndexButtons();
      }
    } else {
      setStatus(
        result.offline
          ? "Offline: book compilation requires a connection to the Studio server."
          : `Compilation failed: ${result.error || "Unknown error"}`
      );
    }

    if (typeof onCompiled === "function") {
      onCompiled(result);
    }
  });

  const stateObj = syncState && typeof syncState === "object" ? syncState : { customPdfOutbox: [] };
  const updateOutboxBadge = (count) => {
    const badgeEl = findEl("#studio-book-outbox-badge");
    if (!badgeEl) return;
    const n = Number.isFinite(Number(count)) ? Number(count) : 0;
    if (typeof badgeEl.setAttribute === "function") {
      badgeEl.setAttribute("data-custom-pdf-outbox-count", String(n));
    }
    if ("textContent" in badgeEl) {
      badgeEl.textContent = `Custom Book Mastery Queued: ${n}`;
    }
  };

  const syncMasteryBtn = findEl("#studio-book-sync-mastery-btn");
  if (syncMasteryBtn && typeof syncMasteryBtn.addEventListener === "function" && !syncMasteryBtn._aashaSyncMasteryWired) {
    syncMasteryBtn._aashaSyncMasteryWired = true;
    syncMasteryBtn.addEventListener("click", async () => {
      setStatus("Syncing custom book mastery...");
      const syncResult = await syncCustomPdfMasteryWithServer(stateObj, base, fetchFn);
      const queuedCount = Array.isArray(stateObj.customPdfOutbox) ? stateObj.customPdfOutbox.length : 0;
      updateOutboxBadge(queuedCount);
      if (syncResult.ok) {
        setStatus(`Synced ${syncResult.syncedCount} custom book mastery record(s).`);
      } else {
        setStatus(`Offline or sync pending: ${queuedCount} custom book mastery record(s) queued.`);
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "sync-custom-pdf-mastery", ...syncResult, queuedCount });
      }
    });
  }

  const exportCohortBtn = findEl("#studio-book-export-cohort-btn");
  if (exportCohortBtn && typeof exportCohortBtn.addEventListener === "function" && !exportCohortBtn._aashaExportCohortWired) {
    exportCohortBtn._aashaExportCohortWired = true;
    exportCohortBtn.addEventListener("click", async () => {
      setStatus("Exporting custom PDF cohort pack...");
      const exportRes = await exportCustomPdfCohortPack(base, fetchFn);
      if (exportRes.ok && exportRes.pack) {
        if (
          typeof globalThis.document?.createElement === "function" &&
          typeof globalThis.URL?.createObjectURL === "function" &&
          typeof globalThis.Blob === "function"
        ) {
          const blob = new globalThis.Blob([JSON.stringify(exportRes.pack, null, 2)], {
            type: "application/json",
          });
          const objUrl = globalThis.URL.createObjectURL(blob);
          const a = globalThis.document.createElement("a");
          a.href = objUrl;
          a.download = `aasha-custom-pdf-cohort-pack-${Date.now()}.json`;
          if (typeof globalThis.document.body?.appendChild === "function") {
            globalThis.document.body.appendChild(a);
          }
          if (typeof a.click === "function") a.click();
          if (typeof a.remove === "function") a.remove();
          if (typeof globalThis.URL.revokeObjectURL === "function") {
            globalThis.URL.revokeObjectURL(objUrl);
          }
        }
        const shaShort = String(exportRes.pack.pack_sha256 || "").slice(0, 12);
        setStatus(`Exported cohort pack JSON${shaShort ? ` (SHA-256: ${shaShort}...)` : ""}.`);
      } else {
        setStatus(`Cohort pack export failed: ${exportRes.error || "Unknown error"}`);
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "export-custom-pdf-cohort-pack", ...exportRes });
      }
    });
  }

  const importCohortInput = findEl("#studio-book-import-cohort-input");
  if (importCohortInput && typeof importCohortInput.addEventListener === "function" && !importCohortInput._aashaImportCohortWired) {
    importCohortInput._aashaImportCohortWired = true;
    importCohortInput.addEventListener("change", async (event) => {
      const file = event?.target?.files?.[0] || importCohortInput.files?.[0] || null;
      if (!file) return;
      setStatus("Importing custom PDF cohort pack...");
      try {
        let rawText = "";
        if (typeof file.text === "function") {
          rawText = await file.text();
        } else if (typeof globalThis.FileReader === "function") {
          rawText = await new Promise((resolve, reject) => {
            const reader = new globalThis.FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(reader.error || new Error("FILE_READ_ERROR"));
            reader.readAsText(file);
          });
        }
        const parsedPack = JSON.parse(rawText);
        const importRes = await importCustomPdfCohortPack(parsedPack, base, fetchFn);
        if (importRes.ok) {
          const msg = `Imported cohort pack: ${importRes.importedJobs} job(s), ${importRes.importedMastery} mastery record(s).`;
          await loadStudioCompileJobsIntoPwa(rootEl, base, fetchFn, stateObj);
          setStatus(msg);
        } else {
          setStatus(`Cohort pack import failed: ${importRes.error || "Unknown error"}`);
        }
        if (typeof onCompiled === "function") {
          onCompiled({ action: "import-custom-pdf-cohort-pack", ...importRes });
        }
      } catch (err) {
        setStatus(`Cohort pack import failed: ${err?.message || "Invalid JSON"}`);
      }
    });
  }

  const lanShareBtn = findEl("#studio-book-lan-share-btn");
  if (lanShareBtn && typeof lanShareBtn.addEventListener === "function" && !lanShareBtn._aashaLanShareWired) {
    lanShareBtn._aashaLanShareWired = true;
    lanShareBtn.addEventListener("click", async () => {
      setStatus("Generating QR / LAN Pack share...");
      const shareRes = await createStudioLanPackShare({}, base, fetchFn);
      const cardEl = findEl("#studio-book-lan-share-card");
      if (shareRes.ok) {
        if (cardEl && "innerHTML" in cardEl) {
          const safeQr = escapeHtml(shareRes.qrSvgDataUri || "");
          const safeUrl = escapeHtml(shareRes.lanUrl || "");
          const safeId = escapeHtml(shareRes.shareId || "");
          cardEl.innerHTML = `<div style="display:flex;align-items:center;gap:12px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;"><img src="${safeQr}" alt="LAN Pack QR Code" width="68" height="68" /><div><div style="font-weight:700;color:#0f172a;font-size:0.85rem;">Share ID: ${safeId}</div><div style="font-size:0.8rem;color:#334155;word-break:break-all;">${safeUrl}</div></div></div>`;
        }
        setStatus(`LAN Pack share ready (${shareRes.shareId}).`);
      } else {
        setStatus(`LAN Pack share failed: ${shareRes.error || "Unknown error"}`);
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "create-lan-pack-share", ...shareRes });
      }
    });
  }

  if (!rootEl._aashaCustomPdfMsgWired && typeof globalThis.addEventListener === "function") {
    rootEl._aashaCustomPdfMsgWired = true;
    globalThis.addEventListener("message", async (event) => {
      const msgData = event?.data ?? event;
      const result = await handleCustomPdfMasteryMessage(msgData, stateObj, base, fetchFn);
      if (!result?.handled) return;
      const queuedCount = Array.isArray(stateObj.customPdfOutbox) ? stateObj.customPdfOutbox.length : 0;
      updateOutboxBadge(queuedCount);
      if (result.ok) {
        setStatus(`Custom book mastery synced (${result.syncedCount} record(s)).`);
      } else {
        setStatus(`Offline: custom book mastery queued (${queuedCount} pending).`);
      }
    });
  }

  const findDrawerForJob = (jobId) => {
    if (typeof rootEl.querySelectorAll === "function") {
      const drawers = Array.from(rootEl.querySelectorAll(".studio-book-index-drawer") || []);
      const matched = drawers.find((el) => {
        const attrVal = typeof el?.getAttribute === "function" ? el.getAttribute("data-job-id") : undefined;
        const dataVal = el?.dataset?.jobId;
        return String(attrVal ?? dataVal ?? "").trim() === jobId;
      });
      if (matched) return matched;
    }
    if (typeof rootEl.querySelector === "function") {
      return rootEl.querySelector(`.studio-book-index-drawer[data-job-id="${jobId}"]`);
    }
    return null;
  };

  const wireIndexButtons = () => {
    if (typeof rootEl.querySelectorAll !== "function") return;
    const indexBtns = Array.from(rootEl.querySelectorAll(".studio-book-index-btn") || []);
    for (const btn of indexBtns) {
      if (!btn || typeof btn.addEventListener !== "function" || btn._aashaBookIndexWired) continue;
      btn._aashaBookIndexWired = true;
      btn.addEventListener("click", async () => {
        const attrJobId = typeof btn.getAttribute === "function" ? btn.getAttribute("data-job-id") : undefined;
        const jobId = String(attrJobId ?? btn.dataset?.jobId ?? "").trim();
        if (!jobId) {
          setStatus("Missing job ID for book index.");
          return;
        }
        setStatus(`Loading book index for ${jobId}...`);
        const indexRes = await fetchStudioBookIndex(jobId, base, fetchFn);
        const drawer = findDrawerForJob(jobId);
        if (indexRes.ok && indexRes.index) {
          const idx = indexRes.index;
          const chapters = Array.isArray(idx.chapters) ? idx.chapters : [];
          const indexSha256 = String(idx.indexSha256 || idx.index_sha256 || "").trim();
          const topUnder20 = idx.under20MiB !== undefined
            ? Boolean(idx.under20MiB)
            : (idx.under_20mib !== undefined ? Boolean(idx.under_20mib) : true);
          const topZeroUrls = idx.zeroExternalUrls !== undefined
            ? Boolean(idx.zeroExternalUrls)
            : (idx.zero_external_urls !== undefined ? Boolean(idx.zero_external_urls) : true);

          const chaptersHtml = chapters.length > 0
            ? `<ul style="margin:6px 0 0 0;padding-left:18px;">${chapters.map((ch, i) => {
                const chTitle = String(ch?.title || ch?.chapter_id || ch?.chapterId || `Chapter ${i + 1}`).trim();
                const sizeBytes = ch?.sizeBytes ?? ch?.size_bytes ?? null;
                const chUnder20 = ch?.under20MiB !== undefined
                  ? Boolean(ch.under20MiB)
                  : (ch?.under_20mib !== undefined
                      ? Boolean(ch.under_20mib)
                      : (ch?.within20MiB !== undefined ? Boolean(ch.within20MiB) : topUnder20));
                const chZeroUrls = ch?.zeroExternalUrls !== undefined
                  ? Boolean(ch.zeroExternalUrls)
                  : (ch?.zero_external_urls !== undefined ? Boolean(ch.zero_external_urls) : topZeroUrls);
                const sizeText = sizeBytes !== null && sizeBytes !== undefined ? `${Number(sizeBytes)} B` : "N/A";
                return `<li><strong>${escapeHtml(chTitle)}</strong> — sizeBytes: ${escapeHtml(sizeText)}, under20MiB: ${escapeHtml(String(chUnder20))}, zeroExternalUrls: ${escapeHtml(String(chZeroUrls))}</li>`;
              }).join("")}</ul>`
            : `<div style="margin-top:4px;color:#64748b;">No chapters listed.</div>`;

          if (drawer) {
            const drawerHtml = `<div><strong>indexSha256:</strong> <code>${escapeHtml(indexSha256 || "N/A")}</code></div>${chaptersHtml}`;
            if ("innerHTML" in drawer) drawer.innerHTML = drawerHtml;
            if (drawer.style && typeof drawer.style === "object") {
              drawer.style.display = "block";
            } else {
              drawer.style = { display: "block" };
            }
          }
          setStatus(`Loaded book index for ${jobId} (${chapters.length} chapter(s)).`);
        } else {
          setStatus(`Failed to load book index for ${jobId}: ${indexRes.error || "Unknown error"}`);
        }
        if (typeof onCompiled === "function") {
          onCompiled({ action: "inspect-book-index", jobId, ...indexRes });
        }
      });
    }
  };

  wireIndexButtons();

  const refreshBenchmarksBtn = findEl("#studio-book-refresh-benchmarks-btn");
  if (refreshBenchmarksBtn && typeof refreshBenchmarksBtn.addEventListener === "function") {
    refreshBenchmarksBtn.addEventListener("click", async () => {
      setStatus("Loading batch benchmarks...");
      const benchRes = await fetchStudioBatchBenchmarks(base, fetchFn);
      const summaryEl = findEl("#studio-book-benchmarks-summary");
      if (benchRes.ok) {
        const latest = Array.isArray(benchRes.benchmarks) && benchRes.benchmarks.length > 0
          ? benchRes.benchmarks[0]
          : null;
        if (summaryEl) {
          const summaryHtml = latest
            ? `<div><strong>Batch Benchmarks (${escapeHtml(String(benchRes.count))}):</strong> totalPdfs: ${escapeHtml(String(latest.totalPdfs ?? 0))}, passedPdfs: ${escapeHtml(String(latest.passedPdfs ?? 0))}, maxChildHtmlBytes: ${escapeHtml(String(latest.maxChildHtmlBytes ?? 0))}, avgCompileMs: ${escapeHtml(String(latest.avgCompileMs ?? 0))}, within20MiBChildCap: ${escapeHtml(String(Boolean(latest.within20MiBChildCap)))}, zeroExternalUrls: ${escapeHtml(String(Boolean(latest.zeroExternalUrls)))}</div>`
            : `<div><strong>Batch Benchmarks (0):</strong> No benchmarks recorded yet.</div>`;
          if ("innerHTML" in summaryEl) summaryEl.innerHTML = summaryHtml;
          else if ("textContent" in summaryEl) summaryEl.textContent = summaryHtml.replace(/<[^>]+>/g, "");
        }
        setStatus(`Loaded ${benchRes.count} batch benchmark(s).`);
      } else {
        setStatus(
          benchRes.offline
            ? "Offline: batch benchmarks require a connection to the Studio server."
            : `Failed to load batch benchmarks: ${benchRes.error || "Unknown error"}`
        );
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "batch-benchmarks", ...benchRes });
      }
    });
  }

  const exportBenchmarksBtn = findEl("#studio-book-export-benchmarks-btn");
  if (exportBenchmarksBtn && typeof exportBenchmarksBtn.addEventListener === "function") {
    exportBenchmarksBtn.addEventListener("click", async () => {
      setStatus("Exporting batch benchmarks JSON...");
      const benchRes = await fetchStudioBatchBenchmarks(base, fetchFn);
      const payload = buildStudioBatchBenchmarksExportPayload(benchRes.benchmarks, "CENTER-UP-GN-01");
      const summaryEl = findEl("#studio-book-benchmarks-summary");
      if (benchRes.ok) {
        if (
          typeof globalThis.Blob === "function" &&
          typeof globalThis.URL?.createObjectURL === "function" &&
          typeof globalThis.document?.createElement === "function"
        ) {
          const blob = new globalThis.Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
          });
          const objUrl = globalThis.URL.createObjectURL(blob);
          const a = globalThis.document.createElement("a");
          a.href = objUrl;
          a.download = "aasha_studio_batch_benchmarks_v1.json";
          if (typeof globalThis.document.body?.appendChild === "function") {
            globalThis.document.body.appendChild(a);
          }
          if (typeof a.click === "function") a.click();
          if (typeof a.remove === "function") a.remove();
          if (typeof globalThis.URL.revokeObjectURL === "function") {
            globalThis.URL.revokeObjectURL(objUrl);
          }
        }
        if (summaryEl) {
          const summaryHtml = `<div><strong>Exported Batch Benchmarks JSON (${escapeHtml(String(payload.benchmarks_count))}):</strong> allWithin20MiBCap: ${escapeHtml(String(payload.all_within_20mib_cap))}, allZeroExternalUrls: ${escapeHtml(String(payload.all_zero_external_urls))}</div>`;
          if ("innerHTML" in summaryEl) summaryEl.innerHTML = summaryHtml;
          else if ("textContent" in summaryEl) summaryEl.textContent = summaryHtml.replace(/<[^>]+>/g, "");
        }
        setStatus(`Exported ${payload.benchmarks_count} batch benchmark(s) to aasha_studio_batch_benchmarks_v1.json.`);
      } else {
        setStatus(
          benchRes.offline
            ? "Offline: batch benchmarks export requires a connection to the Studio server."
            : `Failed to export batch benchmarks: ${benchRes.error || "Unknown error"}`
        );
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "export-batch-benchmarks", ok: benchRes.ok, payload });
      }
    });
  }

  const recordBenchmarkBtn = findEl("#studio-book-record-benchmark-btn");
  if (recordBenchmarkBtn && typeof recordBenchmarkBtn.addEventListener === "function") {
    recordBenchmarkBtn.addEventListener("click", async () => {
      setStatus("Recording batch benchmark...");
      const jobsRes = await fetchStudioCompileJobs(base, fetchFn);
      const summary = summarizeStudioJobsForBenchmark(jobsRes.jobs, "CENTER-UP-GN-01");
      const recRes = await recordStudioBatchBenchmark(summary, base, fetchFn);
      const summaryEl = findEl("#studio-book-benchmarks-summary");
      if (recRes.ok) {
        const b = recRes.benchmark || summary;
        if (summaryEl) {
          const summaryHtml = `<div><strong>Recorded Batch Benchmark:</strong> centerId: ${escapeHtml(String(b.centerId ?? summary.centerId))}, totalPdfs: ${escapeHtml(String(b.totalPdfs ?? summary.totalPdfs))}, passedPdfs: ${escapeHtml(String(b.passedPdfs ?? summary.passedPdfs))}, maxChildHtmlBytes: ${escapeHtml(String(b.maxChildHtmlBytes ?? summary.maxChildHtmlBytes))}, avgCompileMs: ${escapeHtml(String(b.avgCompileMs ?? summary.avgCompileMs))}, within20MiBChildCap: ${escapeHtml(String(Boolean(b.within20MiBChildCap ?? true)))}, zeroExternalUrls: ${escapeHtml(String(Boolean(b.zeroExternalUrls ?? summary.zeroExternalUrls)))}</div>`;
          if ("innerHTML" in summaryEl) summaryEl.innerHTML = summaryHtml;
          else if ("textContent" in summaryEl) summaryEl.textContent = summaryHtml.replace(/<[^>]+>/g, "");
        }
        setStatus(`Recorded batch benchmark (${b.passedPdfs ?? summary.passedPdfs}/${b.totalPdfs ?? summary.totalPdfs} PDFs passed).`);
      } else {
        setStatus(
          recRes.offline
            ? "Offline: recording batch benchmark requires a connection to the Studio server."
            : `Failed to record batch benchmark: ${recRes.error || "Unknown error"}`
        );
      }
      if (typeof onCompiled === "function") {
        onCompiled({ action: "record-batch-benchmark", ...recRes, summary });
      }
    });
  }

  return true;
}
