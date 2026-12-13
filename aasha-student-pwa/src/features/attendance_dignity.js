/**
 * @fileoverview AASHA Student PWA — Daily Attendance QR, Streak Seva, Dignity Board & Rollup Cards (G131–G138).
 * Extracted from app.js to provide modular offline-first attendance check-in, streak Seva rewards,
 * parent attendance digest, attendance E2E cert, centre export, dignity board brief, district rollup,
 * and attendance-to-board certification components.
 */

// Phase G131: Interactive Offline Teacher Daily Attendance QR Check-In
const ATTENDANCE_QR_QUEUE_KEY = "aasha_attendance_qr_queue";

export function buildAttendanceCheckinSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G131-01").trim().toUpperCase();
  const sessionDate = String(stateOrSummary.sessionDate || "2026-11-28").trim();
  const attendanceStatus = String(stateOrSummary.attendanceStatus || "PRESENT").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    studentId,
    sessionDate,
    attendanceStatus,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderAttendanceQrCheckinCard(stateOrSummary = {}) {
  const a = buildAttendanceCheckinSummary(stateOrSummary);
  return `
    <section id="attendance-qr-checkin-card" aria-label="Teacher Daily Attendance QR Check-In"
             style="padding:14px;border-radius:14px;background:#ecfeff;border:1px solid #22d3ee;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#164e63;">📋 दैनिक QR उपस्थिति / Daily Attendance QR Check-In (G131)</h3>
      </header>
      <form id="attendance-qr-checkin-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${a.centerId}" aria-label="Center ID" required />
        <input name="studentId" value="${a.studentId}" aria-label="Student ID" required />
        <input name="sessionDate" value="${a.sessionDate}" aria-label="Session Date" required />
        <input name="attendanceStatus" value="${a.attendanceStatus}" aria-label="Attendance Status" required />
        <button type="submit">Record QR Attendance</button>
        <button id="attendance-qr-checkin-sync-btn" type="button">Sync Offline Attendance</button>
      </form>
      <p id="attendance-qr-checkin-status" style="margin:8px 0 0;font-size:0.86rem;color:#155e75;">
        Student: <code>${a.studentId}</code> • Status: <strong>${a.attendanceStatus}</strong> (${a.sessionDate})
      </p>
    </section>
  `.trim();
}

export async function flushOfflineAttendanceCheckinQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(ATTENDANCE_QR_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(ATTENDANCE_QR_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachAttendanceCheckinHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("attendance-qr-checkin-form");
  const statusEl = rootDoc.getElementById("attendance-qr-checkin-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        studentId: form.elements.studentId.value,
        sessionDate: form.elements.sessionDate.value,
        attendanceStatus: form.elements.attendanceStatus.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/teacher/attendance-qr-checkin`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Attendance: ${data.studentId} (${data.attendanceStatus})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(ATTENDANCE_QR_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/teacher/attendance-qr-checkin", payload });
          storageImpl.setItem(ATTENDANCE_QR_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Attendance check-in queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("attendance-qr-checkin-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineAttendanceCheckinQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} attendance check-ins (${out.remaining} remaining).`;
    });
  }
  return true;
}

// Phase G132: Interactive Offline Student Attendance Streak Seva XP
const ATTENDANCE_STREAK_QUEUE_KEY = "aasha_attendance_streak_queue";

export function buildAttendanceStreakSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G132-01").trim().toUpperCase();
  const streakDays = Math.max(1, Math.min(365, Number(stateOrSummary.streakDays ?? 7)));
  const sevaXpAwarded = Math.min(150, streakDays * 15);
  return {
    ok: true,
    centerId,
    studentId,
    streakDays,
    sevaXpAwarded,
    streakTier: streakDays >= 7 ? "ATTENDANCE_STREAK_GOLD" : "ATTENDANCE_STREAK_ACTIVE",
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderAttendanceStreakSevaCard(stateOrSummary = {}) {
  const s = buildAttendanceStreakSummary(stateOrSummary);
  return `
    <section id="attendance-streak-seva-card" aria-label="Attendance Streak Seva XP"
             style="padding:14px;border-radius:14px;background:#fefce8;border:1px solid #facc15;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#713f12;">🔥 उपस्थिति स्ट्रीक सेवा XP / Attendance Streak Seva XP (G132)</h3>
      </header>
      <form id="attendance-streak-seva-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="streakDays" type="number" min="1" max="365" value="${s.streakDays}" aria-label="Streak Days" required />
        <button type="submit">Award Streak Seva XP</button>
        <button id="attendance-streak-sync-btn" type="button">Sync Offline Streak XP</button>
      </form>
      <p id="attendance-streak-status" style="margin:8px 0 0;font-size:0.86rem;color:#854d0e;">
        Tier: <strong>${s.streakTier}</strong> • Bonus: <strong>+${s.sevaXpAwarded} XP</strong> (${s.streakDays} days)
      </p>
    </section>
  `.trim();
}

export async function flushOfflineAttendanceStreakQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(ATTENDANCE_STREAK_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(ATTENDANCE_STREAK_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachAttendanceStreakHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("attendance-streak-seva-form");
  const statusEl = rootDoc.getElementById("attendance-streak-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        centerId: form.elements.centerId.value,
        studentId: form.elements.studentId.value,
        streakDays: Number(form.elements.streakDays.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/student/attendance-streak-seva-xp`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Awarded: +${data.sevaXpAwarded} XP (${data.streakTier})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(ATTENDANCE_STREAK_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/student/attendance-streak-seva-xp", payload });
          storageImpl.setItem(ATTENDANCE_STREAK_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Streak Seva XP award queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("attendance-streak-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineAttendanceStreakQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} streak awards (${out.remaining} remaining).`;
    });
  }
  return true;
}

const PARENT_ATTENDANCE_QUEUE_KEY = "aasha_parent_attendance_queue";

export function buildParentAttendanceDigestSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G133-01").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-03").trim().toUpperCase();
  const streakDays = Math.max(1, Number(stateOrSummary.streakDays || 7));
  const sevaXpAwarded = Math.max(0, Number(stateOrSummary.sevaXpAwarded ?? Math.min(150, streakDays * 15)));
  return {
    ok: true,
    digestId: `PATD-${centerId}-${studentId}-${streakDays}D`,
    studentId,
    centerId,
    streakDays,
    sevaXpAwarded,
    messageHi: `शाबाश! ${studentId} ने ${centerId} में लगातार ${streakDays} दिन उपस्थिति दर्ज की और ${sevaXpAwarded} सेवा XP अर्जित किए।`,
    messageEn: `Well done! ${studentId} achieved a ${streakDays}-day attendance streak at ${centerId} (+${sevaXpAwarded} Seva XP).`,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderParentAttendanceDigestCard(stateOrSummary = {}) {
  const s = buildParentAttendanceDigestSummary(stateOrSummary);
  return `
    <section id="parent-attendance-digest-card" aria-label="Parent Attendance Streak Digest"
             style="padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #4ade80;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#14532d;">👪 अभिभावक उपस्थिति स्ट्रीक कार्ड / Parent Attendance Streak Digest (G133)</h3>
      </header>
      <form id="parent-attendance-digest-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="streakDays" type="number" min="1" max="365" value="${s.streakDays}" aria-label="Streak Days" required />
        <input name="sevaXpAwarded" type="number" min="0" max="150" value="${s.sevaXpAwarded}" aria-label="Seva XP Awarded" required />
        <button type="submit">Generate Parent Digest</button>
        <button id="parent-attendance-digest-sync-btn" type="button">Sync Offline Digests</button>
      </form>
      <p id="parent-attendance-digest-status" style="margin:8px 0 0;font-size:0.86rem;color:#166534;">
        ${s.messageHi} • ${s.messageEn}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineParentAttendanceQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(PARENT_ATTENDANCE_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(PARENT_ATTENDANCE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachParentAttendanceHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("parent-attendance-digest-form");
  const statusEl = rootDoc.getElementById("parent-attendance-digest-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        centerId: form.elements.centerId.value,
        streakDays: Number(form.elements.streakDays.value),
        sevaXpAwarded: Number(form.elements.sevaXpAwarded.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/parent/attendance-streak-digest`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Digest Saved: ${data.digestId} (${data.streakDays}d / +${data.sevaXpAwarded} XP)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(PARENT_ATTENDANCE_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/parent/attendance-streak-digest", payload });
          storageImpl.setItem(PARENT_ATTENDANCE_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Parent attendance digest queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("parent-attendance-digest-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineParentAttendanceQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} parent digests (${out.remaining} remaining).`;
    });
  }
  return true;
}

const ATTENDANCE_E2E_QUEUE_KEY = "aasha_attendance_e2e_queue";

export function buildAttendanceE2ECertSummary(stateOrSummary = {}) {
  const studentId = String(stateOrSummary.studentId || "STU-G134-01").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-04").trim().toUpperCase();
  const streakDays = Math.max(1, Number(stateOrSummary.streakDays || 7));
  const sevaXpAwarded = Math.max(0, Number(stateOrSummary.sevaXpAwarded ?? Math.min(150, streakDays * 15)));
  return {
    ok: true,
    certId: `AE2E-${centerId}-${studentId}-${streakDays}D`,
    studentId,
    centerId,
    streakDays,
    sevaXpAwarded,
    chainedStages: ["G131", "G132", "G133", "G134"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderAttendanceE2ECertCard(stateOrSummary = {}) {
  const s = buildAttendanceE2ECertSummary(stateOrSummary);
  return `
    <section id="attendance-e2e-cert-card" aria-label="Attendance E2E Audit Certification"
             style="padding:14px;border-radius:14px;background:#eff6ff;border:1px solid #60a5fa;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#1e3a8a;">🛡️ उपस्थिति-सेवा-अभिभावक E2E प्रमाणन / Attendance E2E Audit (G134)</h3>
      </header>
      <form id="attendance-e2e-cert-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="streakDays" type="number" min="1" max="365" value="${s.streakDays}" aria-label="Streak Days" required />
        <input name="sevaXpAwarded" type="number" min="0" max="150" value="${s.sevaXpAwarded}" aria-label="Seva XP Awarded" required />
        <button type="submit">Certify E2E Chain</button>
        <button id="attendance-e2e-cert-sync-btn" type="button">Sync Offline E2E Audits</button>
      </form>
      <p id="attendance-e2e-cert-status" style="margin:8px 0 0;font-size:0.86rem;color:#1e40af;">
        Chain: ${s.chainedStages.join(" → ")} • ${s.certId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineAttendanceE2EQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(ATTENDANCE_E2E_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(ATTENDANCE_E2E_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachAttendanceE2EHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("attendance-e2e-cert-form");
  const statusEl = rootDoc.getElementById("attendance-e2e-cert-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        studentId: form.elements.studentId.value,
        centerId: form.elements.centerId.value,
        streakDays: Number(form.elements.streakDays.value),
        sevaXpAwarded: Number(form.elements.sevaXpAwarded.value),
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/attendance-e2e-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Certified: ${data.certId} (${(data.e2e_attendance_audit_sha256 || "").slice(0, 12)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(ATTENDANCE_E2E_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/attendance-e2e-certify", payload });
          storageImpl.setItem(ATTENDANCE_E2E_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Attendance E2E audit queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("attendance-e2e-cert-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineAttendanceE2EQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} E2E audits (${out.remaining} remaining).`;
    });
  }
  return true;
}

const CENTRE_EXPORT_QUEUE_KEY = "aasha_centre_export_queue";

export function buildCentreAttendanceExportSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-05").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderCentreAttendanceExportCard(stateOrSummary = {}) {
  const s = buildCentreAttendanceExportSummary(stateOrSummary);
  return `
    <section id="centre-attendance-export-card" aria-label="Centre Attendance Cohort Export"
             style="padding:14px;border-radius:14px;background:#f8fafc;border:1px solid #94a3b8;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#0f172a;">📦 केंद्र उपस्थिति-सेवा निर्यात / Centre Cohort Export (G135)</h3>
      </header>
      <form id="centre-attendance-export-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <button type="submit">Export Certified Cohort CSV</button>
        <button id="centre-attendance-export-sync-btn" type="button">Sync Offline Exports</button>
      </form>
      <p id="centre-attendance-export-status" style="margin:8px 0 0;font-size:0.86rem;color:#334155;">
        Centre: <strong>${s.centerId}</strong> • Offline CSV/JSON Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineCentreExportQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(CENTRE_EXPORT_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(CENTRE_EXPORT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachCentreExportHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("centre-attendance-export-form");
  const statusEl = rootDoc.getElementById("centre-attendance-export-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = { centerId: form.elements.centerId.value };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/attendance-cohort-export`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Exported: ${data.exportId} (${data.recordCount} records, ${data.totalSevaXp} XP)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(CENTRE_EXPORT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/attendance-cohort-export", payload });
          storageImpl.setItem(CENTRE_EXPORT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Centre cohort export queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("centre-attendance-export-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineCentreExportQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} cohort exports (${out.remaining} remaining).`;
    });
  }
  return true;
}

const DIGNITY_BRIEF_QUEUE_KEY = "aasha_dignity_brief_queue";

export function buildDignityBoardBriefSummary(stateOrSummary = {}) {
  const centerId = String(stateOrSummary.centerId || "CTR-06").trim().toUpperCase();
  return {
    ok: true,
    centerId,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderDignityBoardBriefCard(stateOrSummary = {}) {
  const s = buildDignityBoardBriefSummary(stateOrSummary);
  return `
    <section id="dignity-board-brief-card" aria-label="Dignity Impact Board Brief"
             style="padding:14px;border-radius:14px;background:#faf5ff;border:1px solid #c084fc;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#581c87;">🌟 गरिमा प्रभाव बोर्ड संक्षिप्त / Dignity Impact Board Brief (G136)</h3>
      </header>
      <form id="dignity-board-brief-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <button type="submit">Generate Dignity Board Brief</button>
        <button id="dignity-board-brief-sync-btn" type="button">Sync Offline Briefs</button>
      </form>
      <p id="dignity-board-brief-status" style="margin:8px 0 0;font-size:0.86rem;color:#6b21a8;">
        Centre: <strong>${s.centerId}</strong> • Dignity vs. Charity Story Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineDignityBriefQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(DIGNITY_BRIEF_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(DIGNITY_BRIEF_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachDignityBriefHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("dignity-board-brief-form");
  const statusEl = rootDoc.getElementById("dignity-board-brief-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = { centerId: form.elements.centerId.value };
      try {
        const res = await fetchImpl(`${apiBase}/api/center/dignity-board-brief`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Brief Ready: ${data.briefId} (${data.recordCount} learners, ${data.totalSevaXp} XP)`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(DIGNITY_BRIEF_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/center/dignity-board-brief", payload });
          storageImpl.setItem(DIGNITY_BRIEF_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Dignity board brief queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("dignity-board-brief-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineDignityBriefQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} board briefs (${out.remaining} remaining).`;
    });
  }
  return true;
}

const DISTRICT_ROLLUP_QUEUE_KEY = "aasha_district_rollup_queue";

export function buildDistrictDignityRollupSummary(stateOrSummary = {}) {
  const districtId = String(stateOrSummary.districtId || "DIST-GBN-01").trim().toUpperCase();
  const centerIds = String(stateOrSummary.centerIds || "CTR-07A,CTR-07B").trim().toUpperCase();
  return {
    ok: true,
    districtId,
    centerIds,
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderDistrictDignityRollupCard(stateOrSummary = {}) {
  const s = buildDistrictDignityRollupSummary(stateOrSummary);
  return `
    <section id="district-dignity-rollup-card" aria-label="District Dignity Equity Rollup"
             style="padding:14px;border-radius:14px;background:#ecfeff;border:1px solid #22d3ee;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#155e75;">🗺️ जिला गरिमा समता रोलअप / District Dignity Equity Rollup (G137)</h3>
      </header>
      <form id="district-dignity-rollup-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="districtId" value="${s.districtId}" aria-label="District ID" required />
        <input name="centerIds" value="${s.centerIds}" aria-label="Center IDs" />
        <button type="submit">Compute District Equity Rollup</button>
        <button id="district-dignity-rollup-sync-btn" type="button">Sync Offline Rollups</button>
      </form>
      <p id="district-dignity-rollup-status" style="margin:8px 0 0;font-size:0.86rem;color:#0e7490;">
        District: <strong>${s.districtId}</strong> • Peer Equity Parity Ready
      </p>
    </section>
  `.trim();
}

export async function flushOfflineDistrictRollupQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(DISTRICT_ROLLUP_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(DISTRICT_ROLLUP_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachDistrictRollupHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("district-dignity-rollup-form");
  const statusEl = rootDoc.getElementById("district-dignity-rollup-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const rawCenters = String(form.elements.centerIds?.value || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const payload = {
        districtId: form.elements.districtId.value,
        centerIds: rawCenters,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/district/dignity-equity-rollup`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Rollup Ready: ${data.rollupId} (${data.centreCount} centres, parity ${data.equityParityScore})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(DISTRICT_ROLLUP_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/district/dignity-equity-rollup", payload });
          storageImpl.setItem(DISTRICT_ROLLUP_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "District dignity rollup queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("district-dignity-rollup-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineDistrictRollupQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} district rollups (${out.remaining} remaining).`;
    });
  }
  return true;
}

const FULL_CHAIN_CERT_QUEUE_KEY = "aasha_full_chain_cert_queue";

export function buildAttendanceToBoardCertSummary(stateOrSummary = {}) {
  const districtId = String(stateOrSummary.districtId || "DIST-GBN-08").trim().toUpperCase();
  const centerId = String(stateOrSummary.centerId || "CTR-08").trim().toUpperCase();
  const studentId = String(stateOrSummary.studentId || "STU-G138-01").trim().toUpperCase();
  return {
    ok: true,
    fullCertId: `ATOB-${districtId}-${centerId}-${studentId}`,
    districtId,
    centerId,
    studentId,
    chainedStages: ["G131", "G132", "G133", "G134", "G135", "G136", "G137", "G138"],
    offlineOnly: true,
    zeroExternalUrls: true,
  };
}

export function renderAttendanceToBoardCertCard(stateOrSummary = {}) {
  const s = buildAttendanceToBoardCertSummary(stateOrSummary);
  return `
    <section id="attendance-to-board-cert-card" aria-label="Attendance-to-Board Full-Chain Certifier"
             style="padding:14px;border-radius:14px;background:#f0fdfa;border:1px solid #2dd4bf;margin-top:14px;">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:1rem;color:#115e59;">🏛️ उपस्थिति-से-बोर्ड पूर्ण श्रृंखला प्रमाणन / Attendance-to-Board Full-Chain Cert (G138)</h3>
      </header>
      <form id="attendance-to-board-cert-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input name="districtId" value="${s.districtId}" aria-label="District ID" required />
        <input name="centerId" value="${s.centerId}" aria-label="Center ID" required />
        <input name="studentId" value="${s.studentId}" aria-label="Student ID" required />
        <button type="submit">Certify Full G131-G138 Chain</button>
        <button id="attendance-to-board-cert-sync-btn" type="button">Sync Offline Full Certs</button>
      </form>
      <p id="attendance-to-board-cert-status" style="margin:8px 0 0;font-size:0.86rem;color:#0f766e;">
        Chain: ${s.chainedStages.join(" → ")} • ${s.fullCertId}
      </p>
    </section>
  `.trim();
}

export async function flushOfflineFullChainCertQueue(fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!storageImpl || !fetchImpl) return { synced: 0, remaining: 0 };
  const queue = JSON.parse(storageImpl.getItem(FULL_CHAIN_CERT_QUEUE_KEY) || "[]");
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
  storageImpl.setItem(FULL_CHAIN_CERT_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export function attachFullChainCertHandlers(rootDoc = globalThis.document, fetchImpl = globalThis.fetch, storageImpl = globalThis.localStorage, apiBase = "") {
  if (!rootDoc) return false;
  const form = rootDoc.getElementById("attendance-to-board-cert-form");
  const statusEl = rootDoc.getElementById("attendance-to-board-cert-status");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        districtId: form.elements.districtId.value,
        centerId: form.elements.centerId.value,
        studentId: form.elements.studentId.value,
      };
      try {
        const res = await fetchImpl(`${apiBase}/api/district/attendance-to-board-certify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (statusEl) statusEl.textContent = `Full Chain Certified: ${data.fullCertId} (${(data.full_chain_cert_sha256 || "").slice(0, 12)})`;
      } catch {
        if (storageImpl) {
          const q = JSON.parse(storageImpl.getItem(FULL_CHAIN_CERT_QUEUE_KEY) || "[]");
          q.push({ endpoint: "/api/district/attendance-to-board-certify", payload });
          storageImpl.setItem(FULL_CHAIN_CERT_QUEUE_KEY, JSON.stringify(q));
        }
        if (statusEl) statusEl.textContent = "Full-chain attendance-to-board cert queued offline.";
      }
    });
  }
  const syncBtn = rootDoc.getElementById("attendance-to-board-cert-sync-btn");
  if (syncBtn) {
    syncBtn.addEventListener("click", async () => {
      const out = await flushOfflineFullChainCertQueue(fetchImpl, storageImpl, apiBase);
      if (statusEl) statusEl.textContent = `Synced ${out.synced} full-chain certs (${out.remaining} remaining).`;
    });
  }
  return true;
}
