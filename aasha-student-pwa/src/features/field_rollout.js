/**
 * @fileoverview AASHA Student PWA — Field Deployment, Rollout, WAL Recovery & USB Snapshot Cards (G149–G152).
 * Extracted from app.js to provide modular offline-first field sign-off, district rollout certifier,
 * SQLite WAL crash-safe checkpoint, and USB/SD backup snapshot components.
 */

const FIELD_SIGNOFF_QUEUE_KEY = "aasha_field_signoff_queue";

export function buildFieldSignoffSummary(stateOrSummary = {}) {
  const facilitatorId = String(stateOrSummary.facilitatorId || "FAC-19").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-19").trim().toUpperCase();
  const kitId = String(stateOrSummary.kitId || "USB-KIT-19").trim().toUpperCase();
  return {
    ok: true,
    signoffId: `FSO-${centerId}-${kitId}-${facilitatorId}`,
    facilitatorId,
    centerId,
    kitId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderFieldSignoffCard(stateOrSummary = {}) {
  const s = buildFieldSignoffSummary(stateOrSummary);
  return `
    <section id="field-signoff-ledger-card" aria-label="Field-Deployment Readiness Sign-Off"
             style="padding:14px;border-radius:14px;background:#fef2f2;border:1px solid #ef4444;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#7f1d1d;">✍️ फील्ड तैनाती हस्ताक्षर बही / Field-Deployment Sign-Off Ledger (G149)</h3>
      </header>
      <form id="field-signoff-ledger-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="facilitatorId" value="${s.facilitatorId}" aria-label="Facilitator ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="kitId" value="${s.kitId}" aria-label="Kit ID" required />
        <button type="submit">Sign Off Field Deployment</button>
        <button id="field-signoff-ledger-sync-btn" type="button">Sync Offline Sign-Offs</button>
      </form>
      <p id="field-signoff-ledger-status" style="margin:8px 0 0;font-size:0.86rem;color:#991b1b;">
        Sign-Off: <strong>${s.signoffId}</strong> • Chain: G146 → G147 → G148 → G149
      </p>
    </section>
  `.trim();
}

export async function flushOfflineFieldSignoffQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(FIELD_SIGNOFF_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(FIELD_SIGNOFF_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachFieldSignoffHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("field-signoff-ledger-form");
  const statusEl = rootDoc.getElementById("field-signoff-ledger-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        facilitatorId: form.elements.facilitatorId.value,
        centerId: form.elements.centerId.value,
        kitId: form.elements.kitId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/field-deployment-signoff`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Signed Off: ${data.signoffId} (${data.deploymentStatus})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(FIELD_SIGNOFF_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/field-deployment-signoff", payload });
          storageImpl.setItem(FIELD_SIGNOFF_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Field deployment sign-off queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("field-signoff-ledger-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineFieldSignoffQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} sign-offs (${out.remaining} remaining).`;
    });
  }
  return true;
}

const FIELD_ROLLOUT_QUEUE_KEY = "aasha_field_rollout_queue";

export function buildFieldRolloutSummary(stateOrSummary = {}) {
  const districtId = String(stateOrSummary.districtId || "DIST-GBN-20").trim().toUpperCase();
  const releaseTag = String(stateOrSummary.releaseTag || "MVP-2026-12-31-RC1").trim().toUpperCase();
  const centerIds = Array.isArray(stateOrSummary.centerIds)
    ? stateOrSummary.centerIds.map((c) => String(c).trim().toUpperCase()).filter(Boolean)
    : ["CTR-20"];
  return {
    ok: true,
    districtId,
    releaseTag,
    centerIds,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderFieldRolloutCard(stateOrSummary = {}) {
  const s = buildFieldRolloutSummary(stateOrSummary);
  return `
    <section id="field-rollout-cert-card" aria-label="Multi-Centre Field Rollout Certifier"
             style="padding:14px;border-radius:14px;background:#fffbeb;border:2px solid #d97706;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#78350f;">🚀 बहु-केंद्र फील्ड रोलआउट प्रमाणन / Multi-Centre Field Rollout Cert (G150)</h3>
      </header>
      <form id="field-rollout-cert-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="districtId" value="${s.districtId}" aria-label="District ID" required />
        <input name="releaseTag" value="${s.releaseTag}" aria-label="Release Tag" required />
        <input name="centerIds" value="${s.centerIds.join(",")}" aria-label="Center IDs" />
        <button type="submit">Certify District Rollout</button>
        <button id="field-rollout-cert-sync-btn" type="button">Sync Offline Rollout Certs</button>
      </form>
      <p id="field-rollout-cert-status" style="margin:8px 0 0;font-size:0.86rem;color:#92400e;">
        District: <strong>${s.districtId}</strong> • Release: ${s.releaseTag}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineFieldRolloutQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(FIELD_ROLLOUT_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(FIELD_ROLLOUT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachFieldRolloutHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("field-rollout-cert-form");
  const statusEl = rootDoc.getElementById("field-rollout-cert-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const centerIds = String(form.elements.centerIds?.value || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const payload = {
        districtId: form.elements.districtId.value,
        releaseTag: form.elements.releaseTag.value,
        centerIds,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/district/field-rollout-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Rollout Certified: ${data.rolloutId} (${data.centreCount} centres)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(FIELD_ROLLOUT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/district/field-rollout-certify", payload });
          storageImpl.setItem(FIELD_ROLLOUT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "District field rollout cert queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("field-rollout-cert-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineFieldRolloutQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} rollout certs (${out.remaining} remaining).`;
    });
  }
  return true;
}

const WAL_RECOVERY_QUEUE_KEY = "aasha_wal_recovery_queue";

export function buildWalRecoverySummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-21").trim().toUpperCase();
  const replayedQueueItems = Math.max(0, Number(stateOrSummary.replayedQueueItems ?? 4));
  return {
    ok: true,
    centerId,
    replayedQueueItems,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderWalRecoveryCard(stateOrSummary = {}) {
  const s = buildWalRecoverySummary(stateOrSummary);
  return `
    <section id="wal-recovery-checkpoint-card" aria-label="Power-Loss WAL Recovery Checkpoint"
             style="padding:14px;border-radius:14px;background:#f8fafc;border:1px solid #475569;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#0f172a;">🔋 बिजली कटौती WAL रिकवरी चेकपॉइंट / Power-Loss WAL Recovery (G151)</h3>
      </header>
      <form id="wal-recovery-checkpoint-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="replayedQueueItems" type="number" min="0" value="${s.replayedQueueItems}" aria-label="Replayed Queue Items" required />
        <button type="submit">Record WAL Recovery Checkpoint</button>
        <button id="wal-recovery-checkpoint-sync-btn" type="button">Sync Offline Checkpoints</button>
      </form>
      <p id="wal-recovery-checkpoint-status" style="margin:8px 0 0;font-size:0.86rem;color:#334155;">
        Centre: <strong>${s.centerId}</strong> • SQLite WAL Crash-Safe Mode
      </p>
    </section>
  `.trim();
}

export async function flushOfflineWalRecoveryQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(WAL_RECOVERY_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(WAL_RECOVERY_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachWalRecoveryHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("wal-recovery-checkpoint-form");
  const statusEl = rootDoc.getElementById("wal-recovery-checkpoint-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        replayedQueueItems: Number(form.elements.replayedQueueItems.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/wal-recovery-checkpoint`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `WAL Clean: ${data.checkpointId} (${data.walFramesCheckpointed} frames)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(WAL_RECOVERY_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/wal-recovery-checkpoint", payload });
          storageImpl.setItem(WAL_RECOVERY_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "WAL recovery checkpoint queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("wal-recovery-checkpoint-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineWalRecoveryQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} WAL checkpoints (${out.remaining} remaining).`;
    });
  }
  return true;
}

const USB_SNAPSHOT_QUEUE_KEY = "aasha_usb_snapshot_queue";

export function buildUsbSnapshotSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-22").trim().toUpperCase();
  const studentCount = Math.max(0, Number(stateOrSummary.studentCount ?? 42));
  return {
    ok: true,
    centerId,
    studentCount,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderUsbSnapshotCard(stateOrSummary = {}) {
  const s = buildUsbSnapshotSummary(stateOrSummary);
  return `
    <section id="usb-backup-snapshot-card" aria-label="USB/SD-Card Backup Snapshot"
             style="padding:14px;border-radius:14px;background:#eff6ff;border:1px solid #3b82f6;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#1e3a8a;">💽 USB/SD बैकअप स्नैपशॉट / USB/SD Backup Snapshot (G152)</h3>
      </header>
      <form id="usb-backup-snapshot-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="studentCount" type="number" min="0" value="${s.studentCount}" aria-label="Student Count" required />
        <button type="submit">Export Backup Snapshot</button>
        <button id="usb-backup-snapshot-sync-btn" type="button">Sync Offline Snapshots</button>
      </form>
      <p id="usb-backup-snapshot-status" style="margin:8px 0 0;font-size:0.86rem;color:#1e40af;">
        Centre: <strong>${s.centerId}</strong> • Offline Gzip Disaster-Recovery Snapshot
      </p>
    </section>
  `.trim();
}

export async function flushOfflineUsbSnapshotQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(USB_SNAPSHOT_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(USB_SNAPSHOT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachUsbSnapshotHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("usb-backup-snapshot-form");
  const statusEl = rootDoc.getElementById("usb-backup-snapshot-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        studentCount: Number(form.elements.studentCount.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/usb-backup-snapshot`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Snapshot Saved: ${data.snapshotId} (${data.compressedBytes}B)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(USB_SNAPSHOT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/usb-backup-snapshot", payload });
          storageImpl.setItem(USB_SNAPSHOT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "USB backup snapshot queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("usb-backup-snapshot-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineUsbSnapshotQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} snapshots (${out.remaining} remaining).`;
    });
  }
  return true;
}
