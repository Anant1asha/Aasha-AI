// Weekly SW Manifest, Student Cache Verifier & Cache Repair Delta Module (G126-G130)
// Extracted from src/app.js for offline-first PWA modularity.

// Phase G126: Interactive Offline Weekly SW Precache Manifest Signer
const WEEKLY_SW_MANIFEST_QUEUE_KEY = "aasha_weekly_sw_manifest_queue";

export function buildWeeklySwManifestSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const weekId = String(stateOrSummary.weekId || "2026-W48").trim().toUpperCase();
  const assetCount = Math.max(1, Number(stateOrSummary.assetCount ?? 2));
  const totalBytes = Math.max(1, Number(stateOrSummary.totalBytes ?? 2810779));
  return {
    ok: true,
    centerId,
    weekId,
    assetCount,
    totalBytes,
    manifestId: `SWMF-${centerId}-${weekId}`,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderWeeklySwManifestCard(stateOrSummary = {}) {
  const m = buildWeeklySwManifestSummary(stateOrSummary);
  return `
    <section id="weekly-sw-manifest-card" aria-label="Weekly SW Precache Manifest Signer"
             style="padding:14px;border-radius:14px;background:#f8fafc;border:1px solid #94a3b8;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#0f172a;">📦 साप्ताहिक SW प्रीकैश हस्ताक्षर / Weekly SW Manifest Signer (G126)</h3>
      </header>
      <form id="weekly-sw-manifest-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${m.centerId}" aria-label="Center ID" required />
        <input name="weekId" value="${m.weekId}" aria-label="Week ID" required />
        <input name="assetCount" type="number" min="1" value="${m.assetCount}" aria-label="Asset Count" required />
        <input name="totalBytes" type="number" min="1" value="${m.totalBytes}" aria-label="Total Bytes" required />
        <button type="submit">Sign Weekly SW Manifest</button>
        <button id="weekly-sw-manifest-sync-btn" type="button">Sync Offline Manifests</button>
      </form>
      <p id="weekly-sw-manifest-status" style="margin:8px 0 0;font-size:0.86rem;color:#334155;">
        Manifest: <code>${m.manifestId}</code> • Assets: <strong>${m.assetCount}</strong> (${m.totalBytes} B)
      </p>
    </section>
  `.trim();
}

export async function flushOfflineWeeklySwManifestQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(WEEKLY_SW_MANIFEST_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}${item.endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  storageImpl.setItem(WEEKLY_SW_MANIFEST_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachWeeklySwManifestHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("weekly-sw-manifest-form");
  const statusEl = rootDoc.getElementById("weekly-sw-manifest-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        weekId: form.elements.weekId.value,
        assetCount: Number(form.elements.assetCount.value),
        totalBytes: Number(form.elements.totalBytes.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/teacher/sign-weekly-sw-manifest`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Signed: ${data.manifestId} (${data.assetCount} assets)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(WEEKLY_SW_MANIFEST_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/teacher/sign-weekly-sw-manifest", payload });
          storageImpl.setItem(WEEKLY_SW_MANIFEST_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Weekly SW manifest queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("weekly-sw-manifest-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineWeeklySwManifestQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} manifests (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G127: Interactive Offline Student SW Manifest Cache Verifier
const STUDENT_SW_CACHE_QUEUE_KEY = "aasha_student_sw_cache_queue";

export function buildStudentSwCacheSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G127-01").trim().toUpperCase();
  const manifestId = String(stateOrSummary.manifestId || "SWMF-CTR-03-2026-W48").trim().toUpperCase();
  const expectedAssetCount = Math.max(1, Number(stateOrSummary.expectedAssetCount ?? 2));
  const cachedAssetCount = Math.max(0, Number(stateOrSummary.cachedAssetCount ?? 2));
  const cacheReady = cachedAssetCount >= expectedAssetCount;
  return {
    ok: true,
    studentId,
    manifestId,
    expectedAssetCount,
    cachedAssetCount,
    cacheReady,
    cacheStatus: cacheReady ? "CACHE_READY_OFFLINE" : "CACHE_REPAIR_REQUIRED",
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderStudentSwCacheVerifierCard(stateOrSummary = {}) {
  const s = buildStudentSwCacheSummary(stateOrSummary);
  return `
    <section id="student-sw-cache-card" aria-label="Student SW Manifest Cache Verifier"
             style="padding:14px;border-radius:14px;background:#f0f9ff;border:1px solid #38bdf8;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#0c4a6e;">📲 छात्र SW कैश सत्यापन / Student SW Cache Verifier (G127)</h3>
      </header>
      <form id="student-sw-cache-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="manifestId" value="${s.manifestId}" aria-label="Manifest ID" required />
        <input name="expectedAssetCount" type="number" min="1" value="${s.expectedAssetCount}" aria-label="Expected Assets" required />
        <input name="cachedAssetCount" type="number" min="0" value="${s.cachedAssetCount}" aria-label="Cached Assets" required />
        <button type="submit">Verify Student SW Cache</button>
        <button id="student-sw-cache-sync-btn" type="button">Sync Offline Cache Receipts</button>
      </form>
      <p id="student-sw-cache-status" style="margin:8px 0 0;font-size:0.86rem;color:#0369a1;">
        Status: <strong>${s.cacheStatus}</strong> (${s.cachedAssetCount}/${s.expectedAssetCount} assets)
      </p>
    </section>
  `.trim();
}

export async function flushOfflineStudentSwCacheQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(STUDENT_SW_CACHE_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}${item.endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  storageImpl.setItem(STUDENT_SW_CACHE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachStudentSwCacheHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("student-sw-cache-form");
  const statusEl = rootDoc.getElementById("student-sw-cache-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        manifestId: form.elements.manifestId.value,
        expectedAssetCount: Number(form.elements.expectedAssetCount.value),
        cachedAssetCount: Number(form.elements.cachedAssetCount.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/verify-weekly-sw-cache`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Cache: ${data.cacheStatus} (${data.cachedAssetCount}/${data.expectedAssetCount})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(STUDENT_SW_CACHE_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/verify-weekly-sw-cache", payload });
          storageImpl.setItem(STUDENT_SW_CACHE_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Student SW cache receipt queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("student-sw-cache-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineStudentSwCacheQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} cache receipts (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G128: Interactive Offline Centre Cache Repair Delta Dispatch
const CACHE_REPAIR_DELTA_QUEUE_KEY = "aasha_cache_repair_delta_queue";

export function buildCacheRepairDeltaSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G128-01").trim().toUpperCase();
  const manifestId = String(stateOrSummary.manifestId || "SWMF-CTR-03-2026-W48").trim().toUpperCase();
  const expectedAssetCount = Math.max(1, Number(stateOrSummary.expectedAssetCount ?? 5));
  const cachedAssetCount = Math.max(0, Number(stateOrSummary.cachedAssetCount ?? 3));
  const missingAssetCount = Math.max(0, expectedAssetCount - cachedAssetCount);
  return {
    ok: true,
    centerId,
    studentId,
    manifestId,
    expectedAssetCount,
    cachedAssetCount,
    missingAssetCount,
    repairMode: missingAssetCount > 0 ? "OTA_DELTA_REPAIR_DISPATCHED" : "NO_REPAIR_NEEDED",
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderCacheRepairDeltaCard(stateOrSummary = {}) {
  const r = buildCacheRepairDeltaSummary(stateOrSummary);
  return `
    <section id="cache-repair-delta-card" aria-label="Centre Cache Repair Delta Dispatch"
             style="padding:14px;border-radius:14px;background:#fef2f2;border:1px solid #f87171;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#7f1d1d;">🔧 केंद्र कैश मरम्मत डेल्टा / Cache Repair Delta Dispatch (G128)</h3>
      </header>
      <form id="cache-repair-delta-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${r.centerId}" aria-label="Center ID" required />
        <input name="studentId" value="${r.studentId}" aria-label="Student ID" required />
        <input name="manifestId" value="${r.manifestId}" aria-label="Manifest ID" required />
        <input name="expectedAssetCount" type="number" min="1" value="${r.expectedAssetCount}" aria-label="Expected Assets" required />
        <input name="cachedAssetCount" type="number" min="0" value="${r.cachedAssetCount}" aria-label="Cached Assets" required />
        <button type="submit">Dispatch Cache Repair Delta</button>
        <button id="cache-repair-delta-sync-btn" type="button">Sync Offline Repair Deltas</button>
      </form>
      <p id="cache-repair-delta-status" style="margin:8px 0 0;font-size:0.86rem;color:#991b1b;">
        Mode: <strong>${r.repairMode}</strong> • Missing: <strong>${r.missingAssetCount}</strong> assets
      </p>
    </section>
  `.trim();
}

export async function flushOfflineCacheRepairDeltaQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(CACHE_REPAIR_DELTA_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}${item.endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  storageImpl.setItem(CACHE_REPAIR_DELTA_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachCacheRepairDeltaHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("cache-repair-delta-form");
  const statusEl = rootDoc.getElementById("cache-repair-delta-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        studentId: form.elements.studentId.value,
        manifestId: form.elements.manifestId.value,
        expectedAssetCount: Number(form.elements.expectedAssetCount.value),
        cachedAssetCount: Number(form.elements.cachedAssetCount.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/teacher/cache-repair-delta`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Repair: ${data.repairMode} (${data.missingAssetCount} missing)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(CACHE_REPAIR_DELTA_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/teacher/cache-repair-delta", payload });
          storageImpl.setItem(CACHE_REPAIR_DELTA_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Cache repair delta queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("cache-repair-delta-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineCacheRepairDeltaQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} repair deltas (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G129: Interactive Offline Student Cache Repair Confirmation
const CACHE_REPAIR_CONFIRM_QUEUE_KEY = "aasha_cache_repair_confirm_queue";

export function buildCacheRepairConfirmSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G129-01").trim().toUpperCase();
  const dispatchId = String(stateOrSummary.dispatchId || "CRDL-CTR-03-STU-G129-01-SWMF-CTR-03-2026-W48").trim().toUpperCase();
  const expectedAssetCount = Math.max(1, Number(stateOrSummary.expectedAssetCount ?? 5));
  const repairedAssetCount = Math.max(0, Number(stateOrSummary.repairedAssetCount ?? 5));
  const repairVerified = repairedAssetCount >= expectedAssetCount;
  return {
    ok: true,
    studentId,
    dispatchId,
    expectedAssetCount,
    repairedAssetCount,
    repairVerified,
    repairStatus: repairVerified ? "CACHE_REPAIRED_VERIFIED" : "CACHE_REPAIR_INCOMPLETE",
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderCacheRepairConfirmCard(stateOrSummary = {}) {
  const c = buildCacheRepairConfirmSummary(stateOrSummary);
  return `
    <section id="cache-repair-confirm-card" aria-label="Student Cache Repair Confirmation"
             style="padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #22c55e;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#14532d;">✔️ छात्र कैश मरम्मत पुष्टि / Cache Repair Confirmation (G129)</h3>
      </header>
      <form id="cache-repair-confirm-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${c.studentId}" aria-label="Student ID" required />
        <input name="dispatchId" value="${c.dispatchId}" aria-label="Dispatch ID" required />
        <input name="expectedAssetCount" type="number" min="1" value="${c.expectedAssetCount}" aria-label="Expected Assets" required />
        <input name="repairedAssetCount" type="number" min="0" value="${c.repairedAssetCount}" aria-label="Repaired Assets" required />
        <button type="submit">Confirm Cache Repair</button>
        <button id="cache-repair-confirm-sync-btn" type="button">Sync Offline Confirmations</button>
      </form>
      <p id="cache-repair-confirm-status" style="margin:8px 0 0;font-size:0.86rem;color:#166534;">
        Status: <strong>${c.repairStatus}</strong> (${c.repairedAssetCount}/${c.expectedAssetCount} assets)
      </p>
    </section>
  `.trim();
}

export async function flushOfflineCacheRepairConfirmQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(CACHE_REPAIR_CONFIRM_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}${item.endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  storageImpl.setItem(CACHE_REPAIR_CONFIRM_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachCacheRepairConfirmHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("cache-repair-confirm-form");
  const statusEl = rootDoc.getElementById("cache-repair-confirm-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        dispatchId: form.elements.dispatchId.value,
        expectedAssetCount: Number(form.elements.expectedAssetCount.value),
        repairedAssetCount: Number(form.elements.repairedAssetCount.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/confirm-cache-repair`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Confirmed: ${data.repairStatus} (${data.repairedAssetCount}/${data.expectedAssetCount})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(CACHE_REPAIR_CONFIRM_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/confirm-cache-repair", payload });
          storageImpl.setItem(CACHE_REPAIR_CONFIRM_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Cache repair confirmation queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("cache-repair-confirm-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineCacheRepairConfirmQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} confirmations (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G130: Interactive Offline Weekly SW Cache Ecosystem Full E2E Audit
const WEEKLY_SW_E2E_QUEUE_KEY = "aasha_weekly_sw_e2e_queue";

export function buildWeeklySwE2ESummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const weekId = String(stateOrSummary.weekId || "2026-W48").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G130-01").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    weekId,
    studentId,
    stagesVerified: ["G126", "G127", "G128", "G129"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderWeeklySwE2EAuditCard(stateOrSummary = {}) {
  const w = buildWeeklySwE2ESummary(stateOrSummary);
  return `
    <section id="weekly-sw-e2e-card" aria-label="Weekly SW Cache Ecosystem E2E Audit"
             style="padding:14px;border-radius:14px;background:#eef2ff;border:1px solid #6366f1;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#312e81;">🛡️ साप्ताहिक SW कैश पूर्ण E2E ऑडिट / Weekly SW Cache E2E Audit (G130)</h3>
      </header>
      <form id="weekly-sw-e2e-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${w.centerId}" aria-label="Center ID" required />
        <input name="weekId" value="${w.weekId}" aria-label="Week ID" required />
        <input name="studentId" value="${w.studentId}" aria-label="Student ID" required />
        <button type="submit">Run Weekly SW E2E Audit</button>
        <button id="weekly-sw-e2e-sync-btn" type="button">Sync Offline SW Audits</button>
      </form>
      <p id="weekly-sw-e2e-status" style="margin:8px 0 0;font-size:0.86rem;color:#3730a3;">
        Chain: <code>G126→G127→G128→G129</code> • Center: <strong>${w.centerId}</strong>
      </p>
    </section>
  `.trim();
}

export async function flushOfflineWeeklySwE2EQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(WEEKLY_SW_E2E_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}${item.endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  storageImpl.setItem(WEEKLY_SW_E2E_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachWeeklySwE2EHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("weekly-sw-e2e-form");
  const statusEl = rootDoc.getElementById("weekly-sw-e2e-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        weekId: form.elements.weekId.value,
        studentId: form.elements.studentId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/teacher/weekly-sw-e2e-audit`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `SW E2E: ${data.e2eStatus} (sha:${String(data.sw_e2e_sha256 || "").slice(0, 8)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(WEEKLY_SW_E2E_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/teacher/weekly-sw-e2e-audit", payload });
          storageImpl.setItem(WEEKLY_SW_E2E_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Weekly SW E2E audit queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("weekly-sw-e2e-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineWeeklySwE2EQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} SW audits (${out.remaining} remaining).`;
    });
  }
  return true;
}
