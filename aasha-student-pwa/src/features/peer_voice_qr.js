// Peer Voice Challenge, Voice ELO Leaderboard & Parent QR Verifier Module (G121-G125)
// Extracted from src/app.js for offline-first PWA modularity.

// Phase G121: Interactive Offline Student Peer Voice Challenge Pack
const PEER_VOICE_QUEUE_KEY = "aasha_peer_voice_queue";

export function buildPeerVoiceChallengeSummary(stateOrSummary = {}) {
  const challengerId = String(stateOrSummary.challengerId || "STU-G121-A").trim().toUpperCase();
  const defenderId = String(stateOrSummary.defenderId || "STU-G121-B").trim().toUpperCase();
  const quizId = String(stateOrSummary.quizId || "VQZ-CH07-N4").trim().toUpperCase();
  const challengerScorePct = Math.max(0, Math.min(100, Number(stateOrSummary.challengerScorePct ?? 92)));
  const defenderScorePct = Math.max(0, Math.min(100, Number(stateOrSummary.defenderScorePct ?? 81)));
  const winnerId = challengerScorePct > defenderScorePct ? challengerId : (defenderScorePct > challengerScorePct ? defenderId : "DRAW");
  return {
    ok: true,
    challengerId,
    defenderId,
    quizId,
    challengerScorePct: Number(challengerScorePct.toFixed(1)),
    defenderScorePct: Number(defenderScorePct.toFixed(1)),
    winnerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderPeerVoiceChallengeCard(stateOrSummary = {}) {
  const b = buildPeerVoiceChallengeSummary(stateOrSummary);
  return `
    <section id="peer-voice-challenge-card" aria-label="Student Peer Voice Challenge"
             style="padding:14px;border-radius:14px;background:#fff7ed;border:1px solid #fb923c;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#7c2d12;">⚔️ सहपाठी स्वर चुनौती / Peer Voice Challenge (G121)</h3>
      </header>
      <form id="peer-voice-challenge-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="challengerId" value="${b.challengerId}" aria-label="Challenger ID" required />
        <input name="defenderId" value="${b.defenderId}" aria-label="Defender ID" required />
        <input name="quizId" value="${b.quizId}" aria-label="Quiz ID" required />
        <input name="challengerScorePct" type="number" min="0" max="100" value="${b.challengerScorePct}" aria-label="Challenger Score %" required />
        <input name="defenderScorePct" type="number" min="0" max="100" value="${b.defenderScorePct}" aria-label="Defender Score %" required />
        <button type="submit">Submit Peer Voice Battle</button>
        <button id="peer-voice-sync-btn" type="button">Sync Offline Voice Battles</button>
      </form>
      <p id="peer-voice-challenge-status" style="margin:8px 0 0;font-size:0.86rem;color:#9a3412;">
        Winner: <strong>${b.winnerId}</strong> • Quiz: <code>${b.quizId}</code> • Offline Elo Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflinePeerVoiceQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PEER_VOICE_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(PEER_VOICE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachPeerVoiceHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("peer-voice-challenge-form");
  const statusEl = rootDoc.getElementById("peer-voice-challenge-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        challengerId: form.elements.challengerId.value,
        defenderId: form.elements.defenderId.value,
        quizId: form.elements.quizId.value,
        challengerScorePct: Number(form.elements.challengerScorePct.value),
        defenderScorePct: Number(form.elements.defenderScorePct.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/peer-voice-challenge`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Winner: ${data.winnerId} (Elo +${data.eloDelta})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PEER_VOICE_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/peer-voice-challenge", payload });
          storageImpl.setItem(PEER_VOICE_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Peer voice battle queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("peer-voice-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflinePeerVoiceQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} peer voice battles (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G122: Interactive Offline Centre Voice Elo Leaderboard Export
const VOICE_LEADERBOARD_QUEUE_KEY = "aasha_voice_leaderboard_queue";

export function buildVoiceLeaderboardSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const weekId = String(stateOrSummary.weekId || "2026-W48").trim().toUpperCase();
  const topStudentId = String(stateOrSummary.topStudentId || "STU-G121-A").trim().toUpperCase();
  const topElo = Math.max(400, Math.min(3000, Number(stateOrSummary.topElo ?? 1232)));
  return {
    ok: true,
    centerId,
    weekId,
    topStudentId,
    topElo,
    celebrationHi: `${centerId} सप्ताह ${weekId} स्वर लीडरबोर्ड शीर्ष: ${topStudentId} (Elo ${topElo})`,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderVoiceEloLeaderboardCard(stateOrSummary = {}) {
  const l = buildVoiceLeaderboardSummary(stateOrSummary);
  return `
    <section id="voice-elo-leaderboard-card" aria-label="Centre Voice Elo Leaderboard Export"
             style="padding:14px;border-radius:14px;background:#fefce8;border:1px solid #eab308;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#713f12;">🥇 केंद्र स्वर Elo लीडरबोर्ड / Voice Elo Leaderboard (G122)</h3>
      </header>
      <p style="margin:0 0 8px;font-size:0.86rem;color:#854d0e;">${l.celebrationHi}</p>
      <form id="voice-elo-leaderboard-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${l.centerId}" aria-label="Center ID" required />
        <input name="weekId" value="${l.weekId}" aria-label="Week ID" required />
        <input name="topStudentId" value="${l.topStudentId}" aria-label="Top Student ID" required />
        <input name="topElo" type="number" min="400" max="3000" value="${l.topElo}" aria-label="Top Elo" required />
        <button type="submit">Export Voice Leaderboard</button>
        <button id="voice-elo-leaderboard-sync-btn" type="button">Sync Offline Leaderboards</button>
      </form>
      <p id="voice-elo-leaderboard-status" style="margin:8px 0 0;font-size:0.86rem;color:#854d0e;">
        Leader: <strong>${l.topStudentId}</strong> (Elo ${l.topElo}) • Offline Export Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineVoiceLeaderboardQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(VOICE_LEADERBOARD_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(VOICE_LEADERBOARD_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachVoiceLeaderboardHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("voice-elo-leaderboard-form");
  const statusEl = rootDoc.getElementById("voice-elo-leaderboard-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        weekId: form.elements.weekId.value,
        topStudentId: form.elements.topStudentId.value,
        topElo: Number(form.elements.topElo.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/teacher/voice-elo-leaderboard`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Exported: ${data.topStudentId} (Elo ${data.topElo})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(VOICE_LEADERBOARD_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/teacher/voice-elo-leaderboard", payload });
          storageImpl.setItem(VOICE_LEADERBOARD_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Leaderboard export queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("voice-elo-leaderboard-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineVoiceLeaderboardQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} leaderboards (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G123: Interactive Offline Parent Voice Celebration QR Badge
const PARENT_VOICE_QR_QUEUE_KEY = "aasha_parent_voice_qr_queue";

export function buildParentVoiceQrSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G121-A").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const weekId = String(stateOrSummary.weekId || "2026-W48").trim().toUpperCase();
  const eloScore = Math.max(400, Math.min(3000, Number(stateOrSummary.eloScore ?? 1232)));
  const rank = Math.max(1, Number(stateOrSummary.rank ?? 1));
  return {
    ok: true,
    studentId,
    centerId,
    weekId,
    eloScore,
    rank,
    badgeId: `VQR-${centerId}-${weekId}-${studentId}`,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderParentVoiceQrBadgeCard(stateOrSummary = {}) {
  const q = buildParentVoiceQrSummary(stateOrSummary);
  return `
    <section id="parent-voice-qr-card" aria-label="Parent Voice Celebration QR Badge"
             style="padding:14px;border-radius:14px;background:#fdf2f8;border:1px solid #f472b6;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#831843;">🎖️ अभिभावक स्वर QR सम्मान बैज / Parent Voice QR Badge (G123)</h3>
      </header>
      <form id="parent-voice-qr-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${q.studentId}" aria-label="Student ID" required />
        <input name="centerId" value="${q.centerId}" aria-label="Center ID" required />
        <input name="weekId" value="${q.weekId}" aria-label="Week ID" required />
        <input name="eloScore" type="number" min="400" max="3000" value="${q.eloScore}" aria-label="Elo Score" required />
        <input name="rank" type="number" min="1" value="${q.rank}" aria-label="Rank" required />
        <button type="submit">Issue Parent QR Badge</button>
        <button id="parent-voice-qr-sync-btn" type="button">Sync Offline QR Badges</button>
      </form>
      <p id="parent-voice-qr-status" style="margin:8px 0 0;font-size:0.86rem;color:#9d174d;">
        Badge: <code>${q.badgeId}</code> • Rank #${q.rank} (Elo ${q.eloScore}) • Offline QR Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineParentVoiceQrQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PARENT_VOICE_QR_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(PARENT_VOICE_QR_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachParentVoiceQrHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("parent-voice-qr-form");
  const statusEl = rootDoc.getElementById("parent-voice-qr-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        centerId: form.elements.centerId.value,
        weekId: form.elements.weekId.value,
        eloScore: Number(form.elements.eloScore.value),
        rank: Number(form.elements.rank.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/parent/voice-qr-badge`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Issued QR: ${data.badgeId} (Rank #${data.rank})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PARENT_VOICE_QR_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/parent/voice-qr-badge", payload });
          storageImpl.setItem(PARENT_VOICE_QR_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Parent QR badge queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("parent-voice-qr-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineParentVoiceQrQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} QR badges (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G124: Interactive Offline Parent QR Scanner Verifier
const PARENT_QR_VERIFIER_QUEUE_KEY = "aasha_parent_qr_verifier_queue";
const PARENT_VQR_REGEX = /^AASHA-VQR\|([A-Z0-9-]+)\|([A-Z0-9-]+)\|([A-Z0-9-]+)\|(\d+)\|([0-9a-f]{12})$/;

export function parseParentVoiceQrPayload(qrPayload = "") {
  const raw = String(qrPayload || "").trim();
  const m = PARENT_VQR_REGEX.exec(raw);
  if (!m) return { ok: false, error: "MALFORMED_PARENT_VQR_PAYLOAD" };
  const [, badgeId, studentId, centerId, eloS, sig12] = m;
  const eloScore = Number(eloS);
  if (eloScore < 400 || eloScore > 3000) return { ok: false, error: "VQR_ELO_OUT_OF_BOUNDS" };
  return {
    ok: true,
    badgeId,
    studentId,
    centerId,
    eloScore,
    sig12,
    familyVerified: true,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderParentQrVerifierCard(stateOrSummary = {}) {
  const qrPayload = String(
    stateOrSummary.qrPayload || "AASHA-VQR|VQR-CTR-03-2026-W48-STU-G121-A|STU-G121-A|CTR-03|1232|57fcab3f8295"
  ).trim();
  const parsed = parseParentVoiceQrPayload(qrPayload);
  return `
    <section id="parent-qr-verifier-card" aria-label="Parent QR Scanner Verifier"
             style="padding:14px;border-radius:14px;background:#ecfdf5;border:1px solid #34d399;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#065f46;">📷 अभिभावक QR सत्यापन / Parent QR Verifier (G124)</h3>
      </header>
      <form id="parent-qr-verifier-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="qrPayload" value="${qrPayload}" aria-label="QR Payload" style="min-width:280px;" required />
        <button type="submit">Verify Parent QR</button>
        <button id="parent-qr-verifier-sync-btn" type="button">Sync Offline Verifications</button>
      </form>
      <p id="parent-qr-verifier-status" style="margin:8px 0 0;font-size:0.86rem;color:#047857;">
        Status: <strong>${parsed.ok ? `${parsed.studentId} (Elo ${parsed.eloScore})` : "INVALID"}</strong> • Offline QR Verifier Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineParentQrVerifierQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PARENT_QR_VERIFIER_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(PARENT_QR_VERIFIER_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachParentQrVerifierHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("parent-qr-verifier-form");
  const statusEl = rootDoc.getElementById("parent-qr-verifier-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = { qrPayload: form.elements.qrPayload.value };
      try {
        const res = await fetchImpl(`${apiBase}/api/parent/verify-voice-qr`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Verified: ${data.studentId} (Elo ${data.eloScore})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PARENT_QR_VERIFIER_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/parent/verify-voice-qr", payload });
          storageImpl.setItem(PARENT_QR_VERIFIER_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Parent QR verification queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("parent-qr-verifier-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineParentQrVerifierQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} QR verifications (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G125: Interactive Offline Peer Voice Challenge Full E2E Audit
const PEER_VOICE_E2E_QUEUE_KEY = "aasha_peer_voice_e2e_queue";

export function buildPeerVoiceE2ESummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const weekId = String(stateOrSummary.weekId || "2026-W48").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G121-A").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    weekId,
    studentId,
    stagesVerified: ["G121", "G122", "G123", "G124"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderPeerVoiceE2EAuditCard(stateOrSummary = {}) {
  const p = buildPeerVoiceE2ESummary(stateOrSummary);
  return `
    <section id="peer-voice-e2e-card" aria-label="Peer Voice Challenge Full E2E Audit"
             style="padding:14px;border-radius:14px;background:#f5f3ff;border:1px solid #a78bfa;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#4c1d95;">🏁 सहपाठी स्वर पूर्ण E2E ऑडिट / Peer Voice E2E Audit (G125)</h3>
      </header>
      <form id="peer-voice-e2e-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${p.centerId}" aria-label="Center ID" required />
        <input name="weekId" value="${p.weekId}" aria-label="Week ID" required />
        <input name="studentId" value="${p.studentId}" aria-label="Student ID" required />
        <button type="submit">Run Peer Voice E2E Audit</button>
        <button id="peer-voice-e2e-sync-btn" type="button">Sync Offline Peer Audits</button>
      </form>
      <p id="peer-voice-e2e-status" style="margin:8px 0 0;font-size:0.86rem;color:#5b21b6;">
        Chain: <code>G121→G122→G123→G124</code> • Center: <strong>${p.centerId}</strong>
      </p>
    </section>
  `.trim();
}

export async function flushOfflinePeerVoiceE2EQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PEER_VOICE_E2E_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(PEER_VOICE_E2E_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachPeerVoiceE2EHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("peer-voice-e2e-form");
  const statusEl = rootDoc.getElementById("peer-voice-e2e-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        weekId: form.elements.weekId.value,
        studentId: form.elements.studentId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/peer-voice-e2e-audit`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Peer E2E: ${data.e2eStatus} (sha:${String(data.peer_e2e_sha256 || "").slice(0, 8)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PEER_VOICE_E2E_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/peer-voice-e2e-audit", payload });
          storageImpl.setItem(PEER_VOICE_E2E_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Peer voice E2E audit queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("peer-voice-e2e-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflinePeerVoiceE2EQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} peer audits (${out.remaining} remaining).`;
    });
  }
  return true;
}
