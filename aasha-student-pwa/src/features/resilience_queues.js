/**
 * @fileoverview AASHA Student PWA — Offline Resilience & Sync Queue Cards (G153–G156).
 * Extracted from app.js to provide modular Disaster-Recovery Snapshot Replay,
 * Peer-Mesh Classroom Ledger Merger, Resilience E2E Certifier, and Multilingual
 * TTS Audio Pack Verifier components with localStorage offline outbox support.
 */

export const DR_REPLAY_QUEUE_KEY = "aasha_dr_replay_queue_v1";

export function buildDisasterRecoveryReplaySummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-RURAL-01").trim().toUpperCase();
  const snapshotId = String(stateOrSummary.snapshotId || "USBSNP-CTR-RURAL-01").trim();
  const replayStatus = String(stateOrSummary.lastReplayStatus || "READY_FOR_REPLAY").trim();
  return { centerId, snapshotId, replayStatus };
}

export function renderDisasterRecoveryReplayCard(stateOrSummary = {}) {
  const s = buildDisasterRecoveryReplaySummary(stateOrSummary);
  return `
    <section id="dr-snapshot-replay-card" aria-label="Disaster-Recovery Snapshot Replay"
      style="margin-top:12px;padding:12px;border:1px solid #1e3a8a;border-radius:10px;background:#eff6ff;">
      <h3 style="margin:0 0 6px 0;font-size:15px;">Disaster-Recovery Snapshot Replay (G153)</h3>
      <p style="margin:0 0 8px 0;font-size:13px;">Status: <strong>${s.replayStatus}</strong></p>
      <form id="dr-snapshot-replay-form" style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="dr-replay-center-id" name="centerId" value="${s.centerId}" aria-label="Centre ID" />
        <input id="dr-replay-snapshot-id" name="snapshotId" value="${s.snapshotId}" aria-label="Snapshot ID" />
        <button id="dr-snapshot-replay-btn" type="submit">Verify &amp; Replay Snapshot</button>
        <button id="dr-snapshot-replay-sync-btn" type="button">Sync Queued Replays</button>
      </form>
      <div id="dr-snapshot-replay-status" style="margin-top:6px;font-size:12px;"></div>
    </section>
  `.trim();
}

export async function flushOfflineDisasterRecoveryReplayQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(DR_REPLAY_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}/api/center/disaster-recovery-replay`, {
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
  storageImpl.setItem(DR_REPLAY_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachDisasterRecoveryReplayHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("dr-snapshot-replay-form");
  const statusEl = rootDoc.getElementById("dr-snapshot-replay-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        snapshotId: form.elements.snapshotId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/disaster-recovery-replay`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Replay Verified: ${data.replayId} (${data.replayStatus})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(DR_REPLAY_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/disaster-recovery-replay", payload });
          storageImpl.setItem(DR_REPLAY_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Disaster-recovery replay queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("dr-snapshot-replay-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineDisasterRecoveryReplayQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} replays (${out.remaining} remaining).`;
    });
  }
  return true;
}

export const PEER_MESH_QUEUE_KEY = "aasha_peer_mesh_merge_queue_v1";

export function buildPeerMeshMergeSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-RURAL-01").trim().toUpperCase();
  const replayId = String(stateOrSummary.replayId || "DRRPL-CTR-RURAL-01").trim();
  const mergeStatus = String(stateOrSummary.lastMergeStatus || "READY_TO_MERGE").trim();
  return { centerId, replayId, mergeStatus };
}

export function renderPeerMeshMergeCard(stateOrSummary = {}) {
  const s = buildPeerMeshMergeSummary(stateOrSummary);
  return `
    <section id="peer-mesh-merge-card" aria-label="Peer-Mesh Ledger Merger"
      style="margin-top:12px;padding:12px;border:1px solid #065f46;border-radius:10px;background:#ecfdf5;">
      <h3 style="margin:0 0 6px 0;font-size:15px;">Peer-Mesh Classroom Ledger Merger (G154)</h3>
      <p style="margin:0 0 8px 0;font-size:13px;">Status: <strong>${s.mergeStatus}</strong></p>
      <form id="peer-mesh-merge-form" style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="peer-mesh-center-id" name="centerId" value="${s.centerId}" aria-label="Centre ID" />
        <input id="peer-mesh-replay-id" name="replayId" value="${s.replayId}" aria-label="Replay ID" />
        <input id="peer-mesh-device-id" name="deviceId" value="TAB-01" aria-label="Peer Device ID" />
        <input id="peer-mesh-lamport-clock" name="lamportClock" type="number" value="1" aria-label="Lamport Clock" />
        <button id="peer-mesh-merge-btn" type="submit">Merge Peer Ledger</button>
        <button id="peer-mesh-merge-sync-btn" type="button">Sync Queued Merges</button>
      </form>
      <div id="peer-mesh-merge-status" style="margin-top:6px;font-size:12px;"></div>
    </section>
  `.trim();
}

export async function flushOfflinePeerMeshMergeQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PEER_MESH_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}/api/center/peer-mesh-merge`, {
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
  storageImpl.setItem(PEER_MESH_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachPeerMeshMergeHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("peer-mesh-merge-form");
  const statusEl = rootDoc.getElementById("peer-mesh-merge-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        replayId: form.elements.replayId.value,
        peerDevices: [
          {
            deviceId: form.elements.deviceId.value,
            lamportClock: Number(form.elements.lamportClock.value || 1),
            completedModules: 1,
            masteryScore: 80,
          },
        ],
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/peer-mesh-merge`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Merged: ${data.mergeId} (${data.mergedDeviceCount} devices)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PEER_MESH_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/peer-mesh-merge", payload });
          storageImpl.setItem(PEER_MESH_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Peer-mesh merge queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("peer-mesh-merge-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflinePeerMeshMergeQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} merges (${out.remaining} remaining).`;
    });
  }
  return true;
}

export const RESILIENCE_CERT_QUEUE_KEY = "aasha_resilience_e2e_cert_queue_v1";

export function buildResilienceE2ECertSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-RURAL-01").trim().toUpperCase();
  const certStatus = String(stateOrSummary.lastResilienceCertStatus || "READY_TO_CERTIFY").trim();
  return { centerId, certStatus };
}

export function renderResilienceE2ECertCard(stateOrSummary = {}) {
  const s = buildResilienceE2ECertSummary(stateOrSummary);
  return `
    <section id="resilience-e2e-cert-card" aria-label="Resilience & Peer-Mesh Continuity Certifier"
      style="margin-top:12px;padding:12px;border:1px solid #4c1d95;border-radius:10px;background:#f5f3ff;">
      <h3 style="margin:0 0 6px 0;font-size:15px;">Resilience &amp; Peer-Mesh Continuity E2E Certifier (G155)</h3>
      <p style="margin:0 0 8px 0;font-size:13px;">Status: <strong>${s.certStatus}</strong></p>
      <form id="resilience-e2e-cert-form" style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="resilience-e2e-center-id" name="centerId" value="${s.centerId}" aria-label="Centre ID" />
        <button id="resilience-e2e-cert-btn" type="submit">Certify E2E Resilience</button>
        <button id="resilience-e2e-cert-sync-btn" type="button">Sync Queued Certs</button>
      </form>
      <div id="resilience-e2e-cert-status" style="margin-top:6px;font-size:12px;"></div>
    </section>
  `.trim();
}

export async function flushOfflineResilienceE2ECertQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(RESILIENCE_CERT_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}/api/center/resilience-e2e-certify`, {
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
  storageImpl.setItem(RESILIENCE_CERT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachResilienceE2ECertHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("resilience-e2e-cert-form");
  const statusEl = rootDoc.getElementById("resilience-e2e-cert-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = { centerId: form.elements.centerId.value };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/resilience-e2e-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Certified: ${data.certId} (${data.chainContinuityScore}%)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(RESILIENCE_CERT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/resilience-e2e-certify", payload });
          storageImpl.setItem(RESILIENCE_CERT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Resilience E2E certification queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("resilience-e2e-cert-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineResilienceE2ECertQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} certs (${out.remaining} remaining).`;
    });
  }
  return true;
}

export const AUDIO_PACK_QUEUE_KEY = "aasha_audio_pack_verify_queue_v1";

export function buildAudioPackVerifySummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-RURAL-01").trim().toUpperCase();
  const packStatus = String(stateOrSummary.lastAudioPackStatus || "READY_TO_VERIFY").trim();
  return { centerId, packStatus };
}

export function renderAudioPackVerifyCard(stateOrSummary = {}) {
  const s = buildAudioPackVerifySummary(stateOrSummary);
  return `
    <section id="audio-pack-verify-card" aria-label="Multilingual TTS Audio Pack Verifier"
      style="margin-top:12px;padding:12px;border:1px solid #9a3412;border-radius:10px;background:#fff7ed;">
      <h3 style="margin:0 0 6px 0;font-size:15px;">Multilingual TTS Audio Pack Verifier (G156)</h3>
      <p style="margin:0 0 8px 0;font-size:13px;">Status: <strong>${s.packStatus}</strong></p>
      <form id="audio-pack-verify-form" style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="audio-pack-center-id" name="centerId" value="${s.centerId}" aria-label="Centre ID" />
        <input id="audio-pack-locale" name="locale" value="hi-IN" aria-label="Audio Locale" />
        <button id="audio-pack-verify-btn" type="submit">Verify Audio Pack</button>
        <button id="audio-pack-verify-sync-btn" type="button">Sync Queued Audio Packs</button>
      </form>
      <div id="audio-pack-verify-status" style="margin-top:6px;font-size:12px;"></div>
    </section>
  `.trim();
}

export async function flushOfflineAudioPackQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(AUDIO_PACK_QUEUE_KEY) || "[]");
  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetchImpl(`${apiBase}/api/center/audio-pack-verify`, {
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
  storageImpl.setItem(AUDIO_PACK_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachAudioPackVerifyHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("audio-pack-verify-form");
  const statusEl = rootDoc.getElementById("audio-pack-verify-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        audioTracks: [
          {
            trackId: `TTS-${form.elements.locale.value}-01`,
            locale: form.elements.locale.value,
            byteSize: 65536,
            trackSha256: "a".repeat(64),
          },
        ],
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/audio-pack-verify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Audio Pack Verified: ${data.packId} (${data.totalBytes}B)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(AUDIO_PACK_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/audio-pack-verify", payload });
          storageImpl.setItem(AUDIO_PACK_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Audio pack verification queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("audio-pack-verify-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineAudioPackQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} audio packs (${out.remaining} remaining).`;
    });
  }
  return true;
}
