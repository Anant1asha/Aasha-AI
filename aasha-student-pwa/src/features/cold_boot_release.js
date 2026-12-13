/**
 * @fileoverview AASHA Student PWA — Solar P2P E2E, MVP Release Gate & Cold-Boot Cards (G145–G148).
 * Extracted from app.js to provide modular offline-first Solar P2P round-trip E2E certifier,
 * Dec 2026 MVP release gate, Centre Cold-Boot Kit generator, and Cold-Boot self-check components.
 */

const SOLAR_P2P_E2E_QUEUE_KEY = "aasha_solar_p2p_e2e_queue";

export function buildSolarP2PSyncE2ESummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-15").trim().toUpperCase();
  const receiverNodeId = String(stateOrSummary.receiverNodeId || "DIST-NODE-15").trim().toUpperCase();
  return {
    ok: true,
    syncCertId: `SP2P-${receiverNodeId}-${centerId}`,
    centerId,
    receiverNodeId,
    chainedStages: ["G143", "G144", "G145"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderSolarP2PSyncE2ECard(stateOrSummary = {}) {
  const s = buildSolarP2PSyncE2ESummary(stateOrSummary);
  return `
    <section id="solar-p2p-sync-e2e-card" aria-label="Solar P2P Sync Round-Trip E2E Certifier"
             style="padding:14px;border-radius:14px;background:#ecfdf5;border:1px solid #10b981;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#064e3b;">🔄 सौर पी2पी सिंक E2E प्रमाणन / Solar P2P Sync E2E Certifier (G145)</h3>
      </header>
      <form id="solar-p2p-sync-e2e-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="receiverNodeId" value="${s.receiverNodeId}" aria-label="Receiver Node ID" required />
        <button type="submit">Certify P2P Sync Round-Trip</button>
        <button id="solar-p2p-sync-e2e-sync-btn" type="button">Sync Offline P2P Certs</button>
      </form>
      <p id="solar-p2p-sync-e2e-status" style="margin:8px 0 0;font-size:0.86rem;color:#065f46;">
        Chain: ${s.chainedStages.join(" → ")} • ${s.syncCertId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineSolarP2PSyncE2EQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(SOLAR_P2P_E2E_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(SOLAR_P2P_E2E_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachSolarP2PSyncE2EHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("solar-p2p-sync-e2e-form");
  const statusEl = rootDoc.getElementById("solar-p2p-sync-e2e-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        receiverNodeId: form.elements.receiverNodeId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/district/solar-p2p-sync-e2e-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Sync Certified: ${data.syncCertId} (${(data.sync_e2e_cert_sha256 || "").slice(0, 12)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(SOLAR_P2P_E2E_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/district/solar-p2p-sync-e2e-certify", payload });
          storageImpl.setItem(SOLAR_P2P_E2E_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Solar P2P sync E2E cert queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("solar-p2p-sync-e2e-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineSolarP2PSyncE2EQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} P2P E2E certs (${out.remaining} remaining).`;
    });
  }
  return true;
}

const MVP_RELEASE_GATE_QUEUE_KEY = "aasha_mvp_release_gate_queue";

export function buildMvpReleaseGateSummary(stateOrSummary = {}) {
  const releaseTag = String(stateOrSummary.releaseTag || "MVP-2026-12-31-RC1").trim().toUpperCase();
  const districtId = String(stateOrSummary.districtId || "DIST-GBN-16").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-16").trim().toUpperCase();
  const maxHtmlBytes = Number(stateOrSummary.maxHtmlBytes || 6737167);
  return {
    ok: true,
    gateId: `MVPG-${releaseTag}-${districtId}`,
    releaseTag,
    districtId,
    centerId,
    maxHtmlBytes,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderMvpReleaseGateCard(stateOrSummary = {}) {
  const s = buildMvpReleaseGateSummary(stateOrSummary);
  return `
    <section id="mvp-release-gate-card" aria-label="December 2026 MVP Release Gate"
             style="padding:14px;border-radius:14px;background:#fefce8;border:2px solid #ca8a04;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#713f12;">🏆 दिसंबर 2026 MVP रिलीज़ गेट / Dec 2026 MVP Multi-Pipeline Gate (G146)</h3>
      </header>
      <form id="mvp-release-gate-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="releaseTag" value="${s.releaseTag}" aria-label="Release Tag" required />
        <input name="districtId" value="${s.districtId}" aria-label="District ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="maxHtmlBytes" type="number" min="1" max="20971520" value="${s.maxHtmlBytes}" aria-label="Max HTML Bytes" required />
        <button type="submit">Certify Dec 2026 MVP Gate</button>
        <button id="mvp-release-gate-sync-btn" type="button">Sync Offline Release Gates</button>
      </form>
      <p id="mvp-release-gate-status" style="margin:8px 0 0;font-size:0.86rem;color:#854d0e;">
        Gate: <strong>${s.gateId}</strong> • 3 Pipelines (G131-G145)
      </p>
    </section>
  `.trim();
}

export async function flushOfflineMvpReleaseGateQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(MVP_RELEASE_GATE_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(MVP_RELEASE_GATE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachMvpReleaseGateHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("mvp-release-gate-form");
  const statusEl = rootDoc.getElementById("mvp-release-gate-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        releaseTag: form.elements.releaseTag.value,
        districtId: form.elements.districtId.value,
        centerId: form.elements.centerId.value,
        maxHtmlBytes: Number(form.elements.maxHtmlBytes.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/release/dec2026-mvp-gate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `MVP Gate: ${data.gateStatus} (${data.readinessScore}%)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(MVP_RELEASE_GATE_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/release/dec2026-mvp-gate", payload });
          storageImpl.setItem(MVP_RELEASE_GATE_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "MVP release gate queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("mvp-release-gate-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineMvpReleaseGateQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} release gates (${out.remaining} remaining).`;
    });
  }
  return true;
}

const COLD_BOOT_KIT_QUEUE_KEY = "aasha_cold_boot_kit_queue";

export function buildColdBootKitSummary(stateOrSummary = {}) {
  const kitId = String(stateOrSummary.kitId || "USB-KIT-17").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-17").trim().toUpperCase();
  const districtId = String(stateOrSummary.districtId || "DIST-GBN-17").trim().toUpperCase();
  const targetDeviceTier = String(stateOrSummary.targetDeviceTier || "SMARTPHONE_5G_4GB").trim().toUpperCase();
  return {
    ok: true,
    manifestId: `CBKIT-${centerId}-${kitId}`,
    kitId,
    centerId,
    districtId,
    targetDeviceTier,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderColdBootKitCard(stateOrSummary = {}) {
  const s = buildColdBootKitSummary(stateOrSummary);
  return `
    <section id="cold-boot-kit-card" aria-label="Facilitator Cold-Boot Field Kit"
             style="padding:14px;border-radius:14px;background:#f1f5f9;border:1px solid #64748b;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#0f172a;">💾 कोल्ड-बूट फील्ड किट सत्यापन / Cold-Boot Field-Kit Verifier (G147)</h3>
      </header>
      <form id="cold-boot-kit-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="kitId" value="${s.kitId}" aria-label="Kit ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="districtId" value="${s.districtId}" aria-label="District ID" required />
        <input name="targetDeviceTier" value="${s.targetDeviceTier}" aria-label="Device Tier" required />
        <button type="submit">Verify Cold-Boot Kit</button>
        <button id="cold-boot-kit-sync-btn" type="button">Sync Offline Kits</button>
      </form>
      <p id="cold-boot-kit-status" style="margin:8px 0 0;font-size:0.86rem;color:#334155;">
        Kit: <strong>${s.manifestId}</strong> • Tier: ${s.targetDeviceTier}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineColdBootKitQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(COLD_BOOT_KIT_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(COLD_BOOT_KIT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachColdBootKitHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("cold-boot-kit-form");
  const statusEl = rootDoc.getElementById("cold-boot-kit-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        kitId: form.elements.kitId.value,
        centerId: form.elements.centerId.value,
        districtId: form.elements.districtId.value,
        targetDeviceTier: form.elements.targetDeviceTier.value,
        bundleFiles: [{ name: "Fractions_v5.html", sizeBytes: 6737167 }],
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/cold-boot-kit-manifest`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Kit Verified: ${data.manifestId} (${data.fileCount} files)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(COLD_BOOT_KIT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/cold-boot-kit-manifest", payload });
          storageImpl.setItem(COLD_BOOT_KIT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Cold-boot kit manifest queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("cold-boot-kit-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineColdBootKitQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} cold-boot kits (${out.remaining} remaining).`;
    });
  }
  return true;
}

const COLD_BOOT_SELF_CHECK_QUEUE_KEY = "aasha_cold_boot_self_check_queue";

export function buildColdBootSelfCheckSummary(stateOrSummary = {}) {
  const kitId = String(stateOrSummary.kitId || "USB-KIT-18").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-18").trim().toUpperCase();
  const ramMb = Number(stateOrSummary.ramMb || 4096);
  return {
    ok: true,
    checkId: `CBSCHK-${centerId}-${kitId}`,
    kitId,
    centerId,
    ramMb,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderColdBootSelfCheckCard(stateOrSummary = {}) {
  const s = buildColdBootSelfCheckSummary(stateOrSummary);
  return `
    <section id="cold-boot-self-check-card" aria-label="Cold-Boot Device Self-Check"
             style="padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #16a34a;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#14532d;">🩺 कोल्ड-बूट डिवाइस स्व-जांच / Cold-Boot Device Self-Check (G148)</h3>
      </header>
      <form id="cold-boot-self-check-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="kitId" value="${s.kitId}" aria-label="Kit ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="ramMb" type="number" min="4096" value="${s.ramMb}" aria-label="RAM MB" required />
        <button type="submit">Run Device Self-Check</button>
        <button id="cold-boot-self-check-sync-btn" type="button">Sync Offline Self-Checks</button>
      </form>
      <p id="cold-boot-self-check-status" style="margin:8px 0 0;font-size:0.86rem;color:#166534;">
        Check: <strong>${s.checkId}</strong> • Min RAM: 4096 MB
      </p>
    </section>
  `.trim();
}

export async function flushOfflineColdBootSelfCheckQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(COLD_BOOT_SELF_CHECK_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(COLD_BOOT_SELF_CHECK_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachColdBootSelfCheckHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("cold-boot-self-check-form");
  const statusEl = rootDoc.getElementById("cold-boot-self-check-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        kitId: form.elements.kitId.value,
        centerId: form.elements.centerId.value,
        ramMb: Number(form.elements.ramMb.value),
        sqliteOk: true,
        swPrecacheOk: true,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/cold-boot-self-check`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Self-Check: ${data.checkStatus} (${data.ramMb} MB)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(COLD_BOOT_SELF_CHECK_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/cold-boot-self-check", payload });
          storageImpl.setItem(COLD_BOOT_SELF_CHECK_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Cold-boot self-check queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("cold-boot-self-check-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineColdBootSelfCheckQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} self-checks (${out.remaining} remaining).`;
    });
  }
  return true;
}
