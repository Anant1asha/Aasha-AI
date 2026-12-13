/**
 * @fileoverview AASHA Student PWA — Hachi ObjectGraph Skill Tree, OG Curriculum E2E & Solar OG Delta Cards (G139–G144).
 * Extracted from app.js to provide modular offline-first ObjectGraph skill tree, mastery trace,
 * OG remediation worksheet, OG curriculum E2E, Solar OG delta export, and delta receipt components.
 */

const HACHI_OG_QUEUE_KEY = "aasha_hachi_og_queue";

export function buildHachiSkillTreeSummary(stateOrSummary = {}) {
  const graphId = String(stateOrSummary.graphId || "OG-FRACTIONS-01").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-09").trim().toUpperCase();
  const nodeIds = Array.isArray(stateOrSummary.nodeIds)
    ? stateOrSummary.nodeIds.map((n) => String(n).trim()).filter(Boolean)
    : ["N1_PARTS", "N2_EQUIV", "N3_ADD"];
  return {
    ok: true,
    graphId,
    centerId,
    nodeIds,
    nodeCount: nodeIds.length,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderHachiSkillTreeCard(stateOrSummary = {}) {
  const s = buildHachiSkillTreeSummary(stateOrSummary);
  return `
    <section id="hachi-og-skill-card" aria-label="Hachi ObjectGraph Skill Tree Explorer"
             style="padding:14px;border-radius:14px;background:#fef2f2;border:1px solid #f87171;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#7f1d1d;">🌳 हाची कौशल वृक्ष अन्वेषक / Hachi .og Skill-Tree Indexer (G139)</h3>
      </header>
      <form id="hachi-og-skill-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="graphId" value="${s.graphId}" aria-label="Graph ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="nodeIds" value="${s.nodeIds.join(",")}" aria-label="Node IDs" required />
        <button type="submit">Index .og Skill Tree</button>
        <button id="hachi-og-skill-sync-btn" type="button">Sync Offline Skill Trees</button>
      </form>
      <p id="hachi-og-skill-status" style="margin:8px 0 0;font-size:0.86rem;color:#991b1b;">
        Graph: <strong>${s.graphId}</strong> • ${s.nodeCount} ObjectGraph nodes ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineHachiSkillTreeQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(HACHI_OG_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(HACHI_OG_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachHachiSkillTreeHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("hachi-og-skill-form");
  const statusEl = rootDoc.getElementById("hachi-og-skill-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nodeIds = String(form.elements.nodeIds?.value || "")
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean);
      const payload = {
        graphId: form.elements.graphId.value,
        centerId: form.elements.centerId.value,
        nodeIds,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/curriculum/hachi-og-index`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Indexed: ${data.indexId} (${data.nodeCount} nodes)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(HACHI_OG_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/curriculum/hachi-og-index", payload });
          storageImpl.setItem(HACHI_OG_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Hachi .og skill tree queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("hachi-og-skill-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineHachiSkillTreeQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} skill trees (${out.remaining} remaining).`;
    });
  }
  return true;
}

const HACHI_MASTERY_QUEUE_KEY = "aasha_hachi_mastery_queue";

export function buildHachiMasteryTraceSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G140-01").trim().toUpperCase();
  const graphId = String(stateOrSummary.graphId || "OG-FRACTIONS-10").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-10").trim().toUpperCase();
  const masteredNodes = Array.isArray(stateOrSummary.masteredNodes)
    ? stateOrSummary.masteredNodes.map((n) => String(n).trim()).filter(Boolean)
    : ["N1_PARTS"];
  return {
    ok: true,
    studentId,
    graphId,
    centerId,
    masteredNodes,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderHachiMasteryTraceCard(stateOrSummary = {}) {
  const s = buildHachiMasteryTraceSummary(stateOrSummary);
  return `
    <section id="hachi-og-mastery-card" aria-label="Hachi ObjectGraph Mastery Tracer"
             style="padding:14px;border-radius:14px;background:#fff7ed;border:1px solid #fb923c;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#7c2d12;">🧭 हाची दक्षता अनुरेखक / Hachi .og Mastery Tracer (G140)</h3>
      </header>
      <form id="hachi-og-mastery-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="graphId" value="${s.graphId}" aria-label="Graph ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="masteredNodes" value="${s.masteredNodes.join(",")}" aria-label="Mastered Nodes" />
        <button type="submit">Trace .og Mastery</button>
        <button id="hachi-og-mastery-sync-btn" type="button">Sync Offline Mastery Traces</button>
      </form>
      <p id="hachi-og-mastery-status" style="margin:8px 0 0;font-size:0.86rem;color:#9a3412;">
        Student: <strong>${s.studentId}</strong> • Graph: ${s.graphId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineHachiMasteryQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(HACHI_MASTERY_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(HACHI_MASTERY_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachHachiMasteryHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("hachi-og-mastery-form");
  const statusEl = rootDoc.getElementById("hachi-og-mastery-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const masteredNodes = String(form.elements.masteredNodes?.value || "")
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean);
      const payload = {
        studentId: form.elements.studentId.value,
        graphId: form.elements.graphId.value,
        centerId: form.elements.centerId.value,
        masteredNodes,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/hachi-og-mastery-trace`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Traced: ${data.masteryPct}% (next: ${data.nextNode})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(HACHI_MASTERY_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/hachi-og-mastery-trace", payload });
          storageImpl.setItem(HACHI_MASTERY_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Hachi .og mastery trace queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("hachi-og-mastery-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineHachiMasteryQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} mastery traces (${out.remaining} remaining).`;
    });
  }
  return true;
}

const OG_WORKSHEET_QUEUE_KEY = "aasha_og_worksheet_queue";

export function buildOgRemediationWorksheetSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G141-01").trim().toUpperCase();
  const graphId = String(stateOrSummary.graphId || "OG-FRACTIONS-11").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-11").trim().toUpperCase();
  return {
    ok: true,
    studentId,
    graphId,
    centerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderOgRemediationWorksheetCard(stateOrSummary = {}) {
  const s = buildOgRemediationWorksheetSummary(stateOrSummary);
  return `
    <section id="og-remediation-worksheet-card" aria-label="Adaptive .og Remediation Worksheet"
             style="padding:14px;border-radius:14px;background:#f5f3ff;border:1px solid #a78bfa;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#4c1d95;">📝 अनुकूली अभ्यास पत्रक / Adaptive .og Remediation Worksheet (G141)</h3>
      </header>
      <form id="og-remediation-worksheet-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="graphId" value="${s.graphId}" aria-label="Graph ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <button type="submit">Generate Remediation Worksheet</button>
        <button id="og-remediation-worksheet-sync-btn" type="button">Sync Offline Worksheets</button>
      </form>
      <p id="og-remediation-worksheet-status" style="margin:8px 0 0;font-size:0.86rem;color:#5b21b6;">
        Student: <strong>${s.studentId}</strong> • Graph: ${s.graphId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineOgWorksheetQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(OG_WORKSHEET_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(OG_WORKSHEET_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachOgWorksheetHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("og-remediation-worksheet-form");
  const statusEl = rootDoc.getElementById("og-remediation-worksheet-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        graphId: form.elements.graphId.value,
        centerId: form.elements.centerId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/og-remediation-worksheet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Worksheet Ready: ${data.worksheetId} (target ${data.targetNode})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(OG_WORKSHEET_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/og-remediation-worksheet", payload });
          storageImpl.setItem(OG_WORKSHEET_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Remediation worksheet queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("og-remediation-worksheet-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineOgWorksheetQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} worksheets (${out.remaining} remaining).`;
    });
  }
  return true;
}

const OG_E2E_QUEUE_KEY = "aasha_og_e2e_queue";

export function buildOgCurriculumE2ESummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G142-01").trim().toUpperCase();
  const graphId = String(stateOrSummary.graphId || "OG-FRACTIONS-12").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-12").trim().toUpperCase();
  return {
    ok: true,
    auditId: `OGE2E-${centerId}-${graphId}-${studentId}`,
    studentId,
    graphId,
    centerId,
    chainedStages: ["G139", "G140", "G141", "G142"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderOgCurriculumE2ECard(stateOrSummary = {}) {
  const s = buildOgCurriculumE2ESummary(stateOrSummary);
  return `
    <section id="og-curriculum-e2e-card" aria-label="Hachi .og Curriculum-to-Remediation E2E Audit"
             style="padding:14px;border-radius:14px;background:#eef2ff;border:1px solid #818cf8;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#312e81;">🔐 हाची पाठ्यक्रम-से-उपचार E2E प्रमाणन / .og Curriculum-to-Remediation E2E Audit (G142)</h3>
      </header>
      <form id="og-curriculum-e2e-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="graphId" value="${s.graphId}" aria-label="Graph ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <button type="submit">Certify .og E2E Chain</button>
        <button id="og-curriculum-e2e-sync-btn" type="button">Sync Offline .og Audits</button>
      </form>
      <p id="og-curriculum-e2e-status" style="margin:8px 0 0;font-size:0.86rem;color:#3730a3;">
        Chain: ${s.chainedStages.join(" → ")} • ${s.auditId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineOgE2EQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(OG_E2E_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(OG_E2E_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachOgE2EHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("og-curriculum-e2e-form");
  const statusEl = rootDoc.getElementById("og-curriculum-e2e-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        graphId: form.elements.graphId.value,
        centerId: form.elements.centerId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/og-curriculum-e2e-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Certified: ${data.auditId} (${(data.og_e2e_audit_sha256 || "").slice(0, 12)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(OG_E2E_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/og-curriculum-e2e-certify", payload });
          storageImpl.setItem(OG_E2E_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = ".og curriculum E2E audit queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("og-curriculum-e2e-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineOgE2EQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} .og E2E audits (${out.remaining} remaining).`;
    });
  }
  return true;
}

const SOLAR_OG_DELTA_QUEUE_KEY = "aasha_solar_og_delta_queue";

export function buildSolarOgDeltaSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-13").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderSolarOgDeltaCard(stateOrSummary = {}) {
  const s = buildSolarOgDeltaSummary(stateOrSummary);
  return `
    <section id="solar-og-delta-card" aria-label="Solar P2P .og Delta Bundler"
             style="padding:14px;border-radius:14px;background:#fefce8;border:1px solid #eab308;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#713f12;">☀️ सौर पी2पी .og डेल्टा पैकेट / Solar P2P .og Delta Bundler (G143)</h3>
      </header>
      <form id="solar-og-delta-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <button type="submit">Bundle Gzip .og Delta Packet</button>
        <button id="solar-og-delta-sync-btn" type="button">Sync Offline Delta Packets</button>
      </form>
      <p id="solar-og-delta-status" style="margin:8px 0 0;font-size:0.86rem;color:#854d0e;">
        Centre: <strong>${s.centerId}</strong> • Offline Solar Gzip Bundle Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineSolarOgDeltaQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(SOLAR_OG_DELTA_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(SOLAR_OG_DELTA_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachSolarOgDeltaHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("solar-og-delta-form");
  const statusEl = rootDoc.getElementById("solar-og-delta-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = { centerId: form.elements.centerId.value };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/solar-og-delta-packet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Bundled: ${data.packetId} (${data.compressedBytes}B gzip)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(SOLAR_OG_DELTA_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/solar-og-delta-packet", payload });
          storageImpl.setItem(SOLAR_OG_DELTA_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Solar .og delta packet queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("solar-og-delta-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineSolarOgDeltaQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} delta packets (${out.remaining} remaining).`;
    });
  }
  return true;
}

const SOLAR_OG_RECEIVE_QUEUE_KEY = "aasha_solar_og_receive_queue";

export function buildSolarOgDeltaReceiptSummary(stateOrSummary = {}) {
  const receiverNodeId = String(stateOrSummary.receiverNodeId || "DIST-NODE-14").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-14").trim().toUpperCase();
  return {
    ok: true,
    receiverNodeId,
    centerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderSolarOgDeltaReceiptCard(stateOrSummary = {}) {
  const s = buildSolarOgDeltaReceiptSummary(stateOrSummary);
  return `
    <section id="solar-og-receive-card" aria-label="Solar P2P .og Delta Receiver"
             style="padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #22c55e;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#14532d;">📥 सौर पी2पी .og डेल्टा प्राप्तकर्ता / Solar P2P .og Delta Receiver (G144)</h3>
      </header>
      <form id="solar-og-receive-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="receiverNodeId" value="${s.receiverNodeId}" aria-label="Receiver Node ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="payloadGzipB64" value="" aria-label="Payload Gzip Base64" required />
        <input name="expectedDeltaSha256" value="" aria-label="Expected Delta SHA256" required />
        <button type="submit">Verify &amp; Import .og Delta</button>
        <button id="solar-og-receive-sync-btn" type="button">Sync Offline Delta Imports</button>
      </form>
      <p id="solar-og-receive-status" style="margin:8px 0 0;font-size:0.86rem;color:#166534;">
        Node: <strong>${s.receiverNodeId}</strong> • Ready for Peer Delta Verification
      </p>
    </section>
  `.trim();
}

export async function flushOfflineSolarOgReceiveQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(SOLAR_OG_RECEIVE_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(SOLAR_OG_RECEIVE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachSolarOgReceiveHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("solar-og-receive-form");
  const statusEl = rootDoc.getElementById("solar-og-receive-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        receiverNodeId: form.elements.receiverNodeId.value,
        centerId: form.elements.centerId.value,
        payloadGzipB64: form.elements.payloadGzipB64.value,
        expectedDeltaSha256: form.elements.expectedDeltaSha256.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/district/solar-og-delta-receive`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Imported: ${data.receiptId} (${data.importedAuditCount} audits)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(SOLAR_OG_RECEIVE_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/district/solar-og-delta-receive", payload });
          storageImpl.setItem(SOLAR_OG_RECEIVE_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Solar .og delta import queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("solar-og-receive-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineSolarOgReceiveQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} delta imports (${out.remaining} remaining).`;
    });
  }
  return true;
}
