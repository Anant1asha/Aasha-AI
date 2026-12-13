export function enqueueSyncEvent(state, event) {
  state.syncOutbox = Array.isArray(state.syncOutbox) ? state.syncOutbox : [];
  state.syncOutbox.push({
    id: event.id || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...event,
    queuedAt: new Date().toISOString()
  });
  return state.syncOutbox.length;
}

export async function syncNowWithServer(state, baseUrl = 'http://localhost:3001') {
  const outbox = Array.isArray(state.syncOutbox) ? state.syncOutbox : [];
  if (outbox.length === 0) {
    return { ok: true, synced: 0, remaining: 0 };
  }
  try {
    const res = await fetch(`${baseUrl}/api/sync/quiz-results`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: state.studentId || 'student_local_01',
        events: outbox
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.syncOutbox = [];
    if (typeof data.balance === 'number') {
      state.coins = Math.max(Number(state.coins || 0), data.balance);
    }
    state.lastSyncAt = new Date().toISOString();
    return { ok: true, synced: data.synced || outbox.length, remaining: 0, serverBalance: data.balance };
  } catch (err) {
    return { ok: false, synced: 0, remaining: outbox.length, error: err.message };
  }
}

export function fnv1aHashHex(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function exportSignedCohortOrderPack(cohortSummary = {}, redemptions = [], centerId = "CENTER-UP-GN-01") {
  const canonicalPayload = {
    schema_version: "1.0.0",
    center_id: String(centerId || "CENTER-UP-GN-01"),
    exported_at_utc: new Date().toISOString(),
    cohort_metrics: {
      total_students: Number(cohortSummary.totalStudents || 0),
      avg_mastery_pct: Number(cohortSummary.avgMasteryPct || 0),
      total_tokens_minted: Number(cohortSummary.totalTokensMinted || 0),
      pending_redemptions: Number(cohortSummary.pendingRedemptions || 0)
    },
    fulfilled_redemptions: Array.isArray(redemptions)
      ? redemptions.map((r) => ({
          order_id: r.orderId || r.id || "ORD-UNKNOWN",
          item_id: r.itemId,
          cost: Number(r.cost || 0),
          status: r.status || "FULFILLED_BY_STAFF"
        }))
      : []
  };
  const serialized = JSON.stringify(canonicalPayload);
  const digest = fnv1aHashHex(serialized + "::AASHA-OFFLINE-ORDER-PACK-V1");
  return {
    ...canonicalPayload,
    integrity_hash: `fnv1a32:${digest}`,
    byte_length: serialized.length
  };
}


export function buildCohortSummary(students = [], redemptions = [], catalogue = []) { const totalStudents = students.length; const avgMasteryPct = totalStudents ? students.reduce((a, s) => a + Number(s.masteryPct || 0), 0) / totalStudents : 0; const totalTokensMinted = students.reduce((a, s) => a + Number(s.tokenBalance || 0), 0); const pendingRedemptions = redemptions.filter(r => r.status === "PENDING_STAFF_PIN").length; const lowStockAlerts = catalogue.filter(i => Number(i.stock ?? 5) <= 3); return { totalStudents, avgMasteryPct, totalTokensMinted, pendingRedemptions, lowStockAlerts, students }; }

export function verifySignedCohortOrderPack(pack = {}) {
  if (!pack || typeof pack !== "object" || typeof pack.integrity_hash !== "string") {
    return { valid: false, reason: "MISSING_INTEGRITY_HASH" };
  }
  const canonicalPayload = {
    schema_version: pack.schema_version || "1.0.0",
    center_id: String(pack.center_id || "CENTER-UP-GN-01"),
    exported_at_utc: pack.exported_at_utc,
    cohort_metrics: {
      total_students: Number(pack.cohort_metrics?.total_students || 0),
      avg_mastery_pct: Number(pack.cohort_metrics?.avg_mastery_pct || 0),
      total_tokens_minted: Number(pack.cohort_metrics?.total_tokens_minted || 0),
      pending_redemptions: Number(pack.cohort_metrics?.pending_redemptions || 0)
    },
    fulfilled_redemptions: Array.isArray(pack.fulfilled_redemptions)
      ? pack.fulfilled_redemptions.map((r) => ({
          order_id: r.order_id || r.orderId || r.id || "ORD-UNKNOWN",
          item_id: r.item_id || r.itemId,
          cost: Number(r.cost || 0),
          status: r.status || "FULFILLED_BY_STAFF"
        }))
      : []
  };
  const serialized = JSON.stringify(canonicalPayload);
  const expectedHash = `fnv1a32:${fnv1aHashHex(serialized + "::AASHA-OFFLINE-ORDER-PACK-V1")}`;
  if (pack.integrity_hash !== expectedHash) {
    return { valid: false, reason: "TAMPERED_INTEGRITY_HASH", expectedHash, actualHash: pack.integrity_hash };
  }
  return { valid: true, integrityHash: expectedHash, canonicalPayload };
}

export function getTeasSqliteCatalogueManifest() {
  return {
    schema_version: "2.0.0",
    artifact: "teas_content.db.gz",
    gzip_bytes: 30874,
    raw_db_bytes: 204800,
    sha256_prefix: "91c89c73e8031707",
    chapters_count: 26,
    tln_nodes_count: 78,
    vocabulary_rows_count: 544,
    under_20mib: true,
    zero_external_urls: true
  };
}

export function aggregateCohortMisconceptions(events = []) {
  const counts = {};
  for (const ev of events) {
    if (!ev || ev.passed || Number(ev.score ?? 100) >= 60) continue;
    const key = `${ev.chapterId || "unknown"}::${ev.conceptCode || ev.nodeId || "general"}`;
    if (!counts[key]) {
      counts[key] = {
        chapterId: ev.chapterId || "unknown",
        conceptCode: ev.conceptCode || ev.nodeId || "general",
        strugglingCount: 0,
        sampleWrongOptions: []
      };
    }
    counts[key].strugglingCount += 1;
    if (ev.selectedOption && !counts[key].sampleWrongOptions.includes(ev.selectedOption)) {
      counts[key].sampleWrongOptions.push(ev.selectedOption);
    }
  }
  return Object.values(counts).sort((a, b) => b.strugglingCount - a.strugglingCount);
}

export function verifySignedStudentSnapshot(snapshot = {}) {
  if (!snapshot || typeof snapshot !== "object" || snapshot.schemaVersion !== "aasha.student.snapshot.v1") {
    return { valid: false, reason: "INVALID_SNAPSHOT_SCHEMA" };
  }
  const canonical = JSON.stringify({
    studentId: String(snapshot.studentId || "student_default"),
    coinsBalance: Number(snapshot.coinsBalance || 0),
    completedChapters: Array.isArray(snapshot.completedChapters) ? [...snapshot.completedChapters].sort() : [],
    streakDays: Number(snapshot.streakDays || 0),
  });
  const expectedChecksum = `fnv1a32:${fnv1aHashHex(canonical)}`;
  if (snapshot.checksum !== expectedChecksum) {
    return { valid: false, reason: "SNAPSHOT_CHECKSUM_MISMATCH", expectedChecksum, actualChecksum: snapshot.checksum };
  }
  return { valid: true, checksum: expectedChecksum };
}

export function enqueueHitlReview(state, reviewPayload = {}) {
  if (!state || typeof state !== "object") return 0;
  state.hitlReviewOutbox = Array.isArray(state.hitlReviewOutbox) ? state.hitlReviewOutbox : [];
  const chapterId = String(reviewPayload?.chapterId || reviewPayload?.chapter_id || "").trim();
  if (!chapterId) return state.hitlReviewOutbox.length;

  const entry = {
    ...reviewPayload,
    chapterId,
    reviewerId: String(reviewPayload?.reviewerId ?? reviewPayload?.reviewer_id ?? "").trim(),
    decision: String(reviewPayload?.decision || reviewPayload?.hitlStatus || "PENDING").trim().toUpperCase(),
    notes: String(reviewPayload?.notes ?? "").trim(),
    queuedAt: reviewPayload?.queuedAt || new Date().toISOString()
  };

  const existingIndex = state.hitlReviewOutbox.findIndex(
    (item) => String(item?.chapterId || item?.chapter_id || "").trim() === chapterId
  );
  if (existingIndex >= 0) {
    state.hitlReviewOutbox[existingIndex] = entry;
  } else {
    state.hitlReviewOutbox.push(entry);
  }
  return state.hitlReviewOutbox.length;
}

export async function syncPendingHitlReviewsWithServer(state, baseUrl = "", fetchFn = globalThis.fetch) {
  const outbox = Array.isArray(state?.hitlReviewOutbox) ? [...state.hitlReviewOutbox] : [];
  if (outbox.length === 0) {
    return { ok: true, synced: 0, failed: 0, remaining: 0, results: [] };
  }

  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  const remaining = [];
  const results = [];
  let synced = 0;
  let failed = 0;

  for (const item of outbox) {
    const chapterId = String(item?.chapterId || item?.chapter_id || "").trim();
    const reviewerId = String(item?.reviewerId ?? item?.reviewer_id ?? "").trim();
    const decision = String(item?.decision || item?.hitlStatus || "PENDING").trim().toUpperCase();
    const notes = String(item?.notes ?? "").trim();

    try {
      if (!chapterId) throw new Error("MISSING_CHAPTER_ID");
      if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
      const res = await fetchFn(`${base}/api/hitl-arena/${encodeURIComponent(chapterId)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewerId, decision, notes })
      });
      if (!res || !res.ok) {
        throw new Error(`HTTP_${res ? res.status : "ERROR"}`);
      }
      const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
      synced += 1;
      results.push({ chapterId, ok: true, decision, ...data });
    } catch (err) {
      remaining.push(item);
      failed += 1;
      results.push({ chapterId, ok: false, error: err?.message || "SYNC_FAILED" });
    }
  }

  if (state && typeof state === "object") {
    state.hitlReviewOutbox = remaining;
    if (synced > 0) {
      state.lastHitlSyncAt = new Date().toISOString();
    }
  }

  return {
    ok: remaining.length === 0,
    synced,
    failed,
    remaining: remaining.length,
    results
  };
}
export async function syncHitlReviewsBatchWithServer(state, baseUrl = "", fetchFn = globalThis.fetch) {
  const outbox = Array.isArray(state?.hitlReviewOutbox) ? [...state.hitlReviewOutbox] : [];
  if (outbox.length === 0) {
    return { ok: true, synced: 0, failed: 0, remaining: 0, results: [] };
  }

  const base = String(baseUrl || "").trim().replace(/\/+$/, "");

  try {
    if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
    const res = await fetchFn(`${base}/api/hitl-arena/reviews/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviews: outbox })
    });
    if (!res || !res.ok) {
      const err = new Error(`HTTP_${res ? res.status : "ERROR"}`);
      err.status = res ? res.status : undefined;
      throw err;
    }

    const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
    const rawResults = Array.isArray(data?.results) ? data.results : null;

    const remaining = [];
    const results = [];
    let synced = 0;
    let failed = 0;

    if (rawResults) {
      const byChapter = new Map();
      for (const r of rawResults) {
        const rcid = String(r?.chapterId || r?.chapter_id || "").trim().toUpperCase();
        if (rcid) byChapter.set(rcid, r);
      }

      outbox.forEach((item, idx) => {
        const cid = String(item?.chapterId || item?.chapter_id || "").trim();
        const match = (cid && byChapter.get(cid.toUpperCase())) || (rawResults.length === outbox.length ? rawResults[idx] : null);
        if (match && (match.ok === true || match.status === "ok" || match.status === "synced")) {
          synced += 1;
          results.push(match);
        } else {
          remaining.push(item);
          failed += 1;
          results.push(match || { chapterId: cid, ok: false, error: "SYNC_FAILED" });
        }
      });
    } else if (data?.ok !== false) {
      for (const item of outbox) {
        const cid = String(item?.chapterId || item?.chapter_id || "").trim();
        synced += 1;
        results.push({ chapterId: cid, ok: true });
      }
    } else {
      throw new Error(data?.error || "BATCH_SYNC_FAILED");
    }

    if (state && typeof state === "object") {
      state.hitlReviewOutbox = remaining;
      if (synced > 0) {
        state.lastHitlSyncAt = new Date().toISOString();
      }
    }

    return {
      ok: remaining.length === 0,
      synced,
      failed,
      remaining: remaining.length,
      results
    };
  } catch (err) {
    const results = outbox.map((item) => ({
      chapterId: String(item?.chapterId || item?.chapter_id || "").trim(),
      ok: false,
      error: err?.message || "SYNC_FAILED"
    }));
    return {
      ok: false,
      synced: 0,
      failed: outbox.length,
      remaining: outbox.length,
      results,
      ...(err?.status !== undefined ? { status: err.status } : {}),
      error: err?.message || "SYNC_FAILED"
    };
  }
}

export function verifySignedHitlReviewPack(pack) {
  const totalReviews = Array.isArray(pack?.reviews) ? pack.reviews.length : 0;
  if (!pack || typeof pack !== "object" || pack.schema_version !== "aasha.hitl.review.pack.v1") {
    return { valid: false, reason: "INVALID_SCHEMA_VERSION", totalReviews };
  }
  if (typeof pack.pack_sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(pack.pack_sha256)) {
    return { valid: false, reason: "INVALID_OR_MISSING_PACK_SHA256", totalReviews };
  }
  if (!Array.isArray(pack.reviews)) {
    return { valid: false, reason: "INVALID_REVIEWS_ARRAY", totalReviews: 0 };
  }
  return { valid: true, totalReviews: pack.reviews.length };
}

export async function exportHitlReviewPackFromServer(baseUrl = "", fetchFn = globalThis.fetch, options = {}) {
  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  const params = new URLSearchParams();
  if (options && typeof options === "object") {
    if (options.centerId !== undefined && options.centerId !== null && String(options.centerId).trim() !== "") {
      params.set("centerId", String(options.centerId).trim());
    }
    if (options.decision !== undefined && options.decision !== null && String(options.decision).trim() !== "") {
      params.set("decision", String(options.decision).trim().toUpperCase());
    }
  }
  const qs = params.toString();
  const url = `${base}/api/hitl-arena/reviews/export-pack${qs ? `?${qs}` : ""}`;

  try {
    if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
    const res = await fetchFn(url, { method: "GET" });
    if (!res || !res.ok) {
      const err = new Error(`HTTP_${res ? res.status : "ERROR"}`);
      err.status = res ? res.status : undefined;
      throw err;
    }
    const pack = typeof res.json === "function" ? await res.json() : null;
    const verification = verifySignedHitlReviewPack(pack);
    return {
      ok: Boolean(verification.valid),
      pack,
      verification
    };
  } catch (err) {
    return {
      ok: false,
      pack: null,
      verification: {
        valid: false,
        reason: err?.message || "EXPORT_FAILED",
        totalReviews: 0
      },
      ...(err?.status !== undefined ? { status: err.status } : {}),
      error: err?.message || "EXPORT_FAILED"
    };
  }
}
export async function importHitlReviewPackToServer(pack, baseUrl = "", fetchFn = globalThis.fetch) {
  const verification = verifySignedHitlReviewPack(pack);
  if (!verification.valid) {
    return { ok: false, reason: verification.reason, imported: 0 };
  }

  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  try {
    if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
    const res = await fetchFn(`${base}/api/hitl-arena/reviews/import-pack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pack)
    });
    if (!res) {
      return {
        ok: false,
        status: undefined,
        imported: 0,
        verified_sha256: null,
        error: "NO_RESPONSE"
      };
    }
    const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
    return {
      ok: Boolean(res.ok),
      status: res.status,
      imported: data?.imported || 0,
      verified_sha256: data?.verified_sha256 || null,
      error: data?.error
    };
  } catch (err) {
    return {
      ok: false,
      status: err?.status,
      imported: 0,
      verified_sha256: null,
      error: err?.message || "IMPORT_FAILED"
    };
  }
}

export function enqueueK12TeasTelemetry(state, event = {}) {
  if (!state || typeof state !== "object") return 0;
  state.k12TeasOutbox = Array.isArray(state.k12TeasOutbox) ? state.k12TeasOutbox : [];

  const toNum = (val, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const entry = {
    eventId: String(
      event?.eventId ||
        event?.event_id ||
        event?.id ||
        `teas_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    ).trim(),
    chapterId: String(event?.chapterId || event?.chapter_id || "").trim(),
    studentId: String(event?.studentId || event?.student_id || state?.studentId || "student_local_01").trim(),
    scorePct: toNum(event?.scorePct ?? event?.score_pct ?? event?.score, 0),
    perseusCorrect: toNum(event?.perseusCorrect ?? event?.perseus_correct, 0),
    perseusTotal: toNum(event?.perseusTotal ?? event?.perseus_total, 0),
    hintsUsed: toNum(event?.hintsUsed ?? event?.hints_used, 0),
    elapsedSec: toNum(event?.elapsedSec ?? event?.elapsed_sec, 0),
    queuedAt: String(event?.queuedAt || event?.queued_at || new Date().toISOString())
  };

  state.k12TeasOutbox.push(entry);
  return state.k12TeasOutbox.length;
}

export async function syncK12TeasTelemetryWithServer(state, baseUrl = "", fetchFn = globalThis.fetch) {
  const outbox = Array.isArray(state?.k12TeasOutbox) ? [...state.k12TeasOutbox] : [];
  if (outbox.length === 0) {
    return { ok: true, synced: 0, failed: 0, remaining: 0, results: [] };
  }

  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  const remaining = [];
  const results = [];
  let synced = 0;
  let failed = 0;

  for (const item of outbox) {
    const chapterId = String(item?.chapterId || item?.chapter_id || "").trim();
    const eventId = String(item?.eventId || item?.event_id || item?.id || "").trim();

    try {
      if (!chapterId) throw new Error("MISSING_CHAPTER_ID");
      if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");

      const res = await fetchFn(`${base}/api/k12-curriculum/${encodeURIComponent(chapterId)}/teas-telemetry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          chapterId,
          studentId: item?.studentId,
          scorePct: item?.scorePct,
          perseusCorrect: item?.perseusCorrect,
          perseusTotal: item?.perseusTotal,
          hintsUsed: item?.hintsUsed,
          elapsedSec: item?.elapsedSec,
          queuedAt: item?.queuedAt
        })
      });
      if (!res || !res.ok) {
        throw new Error(`HTTP_${res ? res.status : "ERROR"}`);
      }
      const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
      synced += 1;
      results.push({ eventId, chapterId, ok: true, ...data });
    } catch (err) {
      remaining.push(item);
      failed += 1;
      results.push({ eventId, chapterId, ok: false, error: err?.message || "SYNC_FAILED" });
    }
  }

  if (state && typeof state === "object") {
    state.k12TeasOutbox = remaining;
    if (synced > 0) {
      state.lastTeasSyncAt = new Date().toISOString();
    }
  }

  return {
    ok: remaining.length === 0,
    synced,
    failed,
    remaining: remaining.length,
    results
  };
}

export function verifySignedK12TeasPack(pack) {
  const totalEvents = Array.isArray(pack?.events) ? pack.events.length : 0;
  if (!pack || typeof pack !== "object" || pack.schema_version !== "aasha.k12.teas.pack.v1") {
    return { valid: false, reason: "INVALID_SCHEMA_VERSION", totalEvents };
  }
  if (typeof pack.pack_sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(pack.pack_sha256)) {
    return { valid: false, reason: "INVALID_OR_MISSING_PACK_SHA256", totalEvents };
  }
  if (!Array.isArray(pack.events)) {
    return { valid: false, reason: "INVALID_EVENTS_ARRAY", totalEvents: 0 };
  }
  return { valid: true, totalEvents: pack.events.length };
}

export async function exportK12TeasPackFromServer(baseUrl = "", fetchFn = globalThis.fetch, options = {}) {
  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  const params = new URLSearchParams();
  if (options && typeof options === "object") {
    if (options.centerId !== undefined && options.centerId !== null && String(options.centerId).trim() !== "") {
      params.set("centerId", String(options.centerId).trim());
    }
    if (options.chapterId !== undefined && options.chapterId !== null && String(options.chapterId).trim() !== "") {
      params.set("chapterId", String(options.chapterId).trim());
    }
  }
  const qs = params.toString();
  const url = `${base}/api/k12-curriculum/teas-telemetry/export-pack${qs ? `?${qs}` : ""}`;

  try {
    if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
    const res = await fetchFn(url, { method: "GET" });
    if (!res || !res.ok) {
      const err = new Error(`HTTP_${res ? res.status : "ERROR"}`);
      err.status = res ? res.status : undefined;
      throw err;
    }
    const pack = typeof res.json === "function" ? await res.json() : null;
    const verification = verifySignedK12TeasPack(pack);
    return {
      ok: Boolean(verification.valid),
      pack,
      verification
    };
  } catch (err) {
    return {
      ok: false,
      pack: null,
      verification: {
        valid: false,
        reason: err?.message || "EXPORT_FAILED",
        totalEvents: 0
      },
      ...(err?.status !== undefined ? { status: err.status } : {}),
      error: err?.message || "EXPORT_FAILED"
    };
  }
}

export async function importK12TeasPackToServer(pack, baseUrl = "", fetchFn = globalThis.fetch) {
  const verification = verifySignedK12TeasPack(pack);
  if (!verification.valid) {
    return { ok: false, reason: verification.reason, imported: 0 };
  }

  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  try {
    if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");
    const res = await fetchFn(`${base}/api/k12-curriculum/teas-telemetry/import-pack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pack)
    });
    if (!res) {
      return {
        ok: false,
        status: undefined,
        imported: 0,
        verified_sha256: null,
        error: "NO_RESPONSE"
      };
    }
    const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
    return {
      ok: Boolean(res.ok),
      status: res.status,
      imported: data?.imported || 0,
      verified_sha256: data?.verified_sha256 || null,
      error: data?.error
    };
  } catch (err) {
    return {
      ok: false,
      status: err?.status,
      imported: 0,
      verified_sha256: null,
      error: err?.message || "IMPORT_FAILED"
    };
  }
}

export function enqueueRemediationCompletion(syncState, payload = {}) {
  if (!syncState || typeof syncState !== "object") return 0;
  syncState.remediationOutbox = Array.isArray(syncState.remediationOutbox) ? syncState.remediationOutbox : [];

  const toNum = (val, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const studentId = String(payload?.studentId || payload?.student_id || syncState?.studentId || "").trim();
  const exportId = String(payload?.exportId || payload?.export_id || "").trim();
  const nodeId = String(payload?.nodeId || payload?.node_id || "").trim();
  const postScorePct = toNum(payload?.postScorePct ?? payload?.post_score_pct, 0);
  const attempts = toNum(payload?.attempts, 1);
  const queuedAt = String(payload?.queuedAt || payload?.queued_at || new Date().toISOString());

  const entry = {
    studentId,
    exportId,
    nodeId,
    postScorePct,
    attempts,
    queuedAt
  };

  const dedupeKey = `${studentId}|${exportId}|${nodeId}`;
  const existingIndex = syncState.remediationOutbox.findIndex(
    (item) =>
      `${String(item?.studentId || item?.student_id || "").trim()}|${String(item?.exportId || item?.export_id || "").trim()}|${String(item?.nodeId || item?.node_id || "").trim()}` ===
      dedupeKey
  );

  if (existingIndex >= 0) {
    syncState.remediationOutbox[existingIndex] = entry;
  } else {
    syncState.remediationOutbox.push(entry);
  }
  return syncState.remediationOutbox.length;
}

export async function syncRemediationCompletionsWithServer(syncState, apiBase = "", fetchFn = globalThis.fetch) {
  const outbox = Array.isArray(syncState?.remediationOutbox) ? [...syncState.remediationOutbox] : [];
  if (syncState && typeof syncState === "object") {
    syncState.remediationOutbox = Array.isArray(syncState.remediationOutbox) ? syncState.remediationOutbox : [];
    syncState.syncedRemediations = Array.isArray(syncState.syncedRemediations) ? syncState.syncedRemediations : [];
  }
  if (outbox.length === 0) {
    return { ok: true, syncedCount: 0, remainingCount: 0 };
  }

  const base = String(apiBase || "").trim().replace(/\/+$/, "");
  const remaining = [];
  let syncedCount = 0;

  for (const item of outbox) {
    const studentId = String(item?.studentId || item?.student_id || "").trim();
    const exportId = String(item?.exportId || item?.export_id || "").trim();
    const nodeId = String(item?.nodeId || item?.node_id || "").trim();

    try {
      if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");

      const res = await fetchFn(`${base}/api/student/remediation-completion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          exportId,
          nodeId,
          postScorePct: item?.postScorePct,
          attempts: item?.attempts,
          queuedAt: item?.queuedAt
        })
      });

      if (!res) {
        throw new Error("HTTP_ERROR");
      }

      const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
      const isDuplicate409 =
        res.status === 409 && (!data?.error || data.error === "DUPLICATE_REMEDIATION_COMPLETION");

      if (!res.ok && !isDuplicate409) {
        throw new Error(`HTTP_${res.status}`);
      }

      syncedCount += 1;
      if (syncState && typeof syncState === "object") {
        syncState.syncedRemediations.push({
          ...item,
          studentId,
          exportId,
          nodeId,
          ...(data && typeof data === "object" ? data : {}),
          status: isDuplicate409 ? "DUPLICATE_REMEDIATION_COMPLETION" : (data?.status || "ok"),
          syncedAt: new Date().toISOString()
        });
      }
    } catch (_err) {
      remaining.push(item);
    }
  }

  if (syncState && typeof syncState === "object") {
    syncState.remediationOutbox = remaining;
    if (syncedCount > 0) {
      syncState.lastRemediationSyncAt = new Date().toISOString();
    }
  }

  return {
    ok: remaining.length === 0,
    syncedCount,
    remainingCount: remaining.length
  };
}

export function enqueueCustomPdfMastery(syncState, payload = {}) {
  if (!syncState || typeof syncState !== "object") return 0;
  syncState.customPdfOutbox = Array.isArray(syncState.customPdfOutbox) ? syncState.customPdfOutbox : [];

  const toNum = (val, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const studentId = String(payload?.studentId || payload?.student_id || syncState?.studentId || "").trim();
  const jobId = String(payload?.jobId || payload?.job_id || "").trim();
  const chapterId = String(payload?.chapterId || payload?.chapter_id || "").trim();
  const scorePct = toNum(payload?.scorePct ?? payload?.score_pct, 0);
  const wmTapHits = toNum(payload?.wmTapHits ?? payload?.wm_tap_hits, 0);
  const queuedAt = String(payload?.queuedAt || payload?.queued_at || new Date().toISOString());

  const entry = {
    studentId,
    jobId,
    chapterId,
    scorePct,
    wmTapHits,
    queuedAt
  };

  const dedupeKey = `${studentId}|${jobId}|${chapterId}`;
  const existingIndex = syncState.customPdfOutbox.findIndex(
    (item) =>
      `${String(item?.studentId || item?.student_id || "").trim()}|${String(item?.jobId || item?.job_id || "").trim()}|${String(item?.chapterId || item?.chapter_id || "").trim()}` ===
      dedupeKey
  );

  if (existingIndex >= 0) {
    syncState.customPdfOutbox[existingIndex] = entry;
  } else {
    syncState.customPdfOutbox.push(entry);
  }
  return syncState.customPdfOutbox.length;
}

export async function syncCustomPdfMasteryWithServer(syncState, apiBase = "", fetchFn = globalThis.fetch) {
  const outbox = Array.isArray(syncState?.customPdfOutbox) ? [...syncState.customPdfOutbox] : [];
  if (syncState && typeof syncState === "object") {
    syncState.customPdfOutbox = Array.isArray(syncState.customPdfOutbox) ? syncState.customPdfOutbox : [];
    syncState.syncedCustomPdfMastery = Array.isArray(syncState.syncedCustomPdfMastery)
      ? syncState.syncedCustomPdfMastery
      : [];
  }
  if (outbox.length === 0) {
    return { ok: true, syncedCount: 0, remainingCount: 0 };
  }

  const base = String(apiBase || "").trim().replace(/\/+$/, "");
  const remaining = [];
  let syncedCount = 0;

  for (const item of outbox) {
    const studentId = String(item?.studentId || item?.student_id || "").trim();
    const jobId = String(item?.jobId || item?.job_id || "").trim();
    const chapterId = String(item?.chapterId || item?.chapter_id || "").trim();

    try {
      if (typeof fetchFn !== "function") throw new Error("OFFLINE_NO_FETCH");

      const res = await fetchFn(`${base}/api/student/custom-pdf-mastery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          jobId,
          chapterId,
          scorePct: item?.scorePct,
          wmTapHits: item?.wmTapHits,
          queuedAt: item?.queuedAt
        })
      });

      if (!res) {
        throw new Error("HTTP_ERROR");
      }

      const data = typeof res.json === "function" ? await res.json().catch(() => ({})) : {};
      const isConflict409 = res.status === 409;

      if (!res.ok && !isConflict409) {
        throw new Error(`HTTP_${res.status}`);
      }

      syncedCount += 1;
      if (syncState && typeof syncState === "object") {
        syncState.syncedCustomPdfMastery.push({
          ...item,
          studentId,
          jobId,
          chapterId,
          ...(data && typeof data === "object" ? data : {}),
          status: isConflict409 ? (data?.status || data?.error || "DUPLICATE_CUSTOM_PDF_MASTERY") : (data?.status || "ok"),
          syncedAt: new Date().toISOString()
        });
      }
    } catch (_err) {
      remaining.push(item);
    }
  }

  if (syncState && typeof syncState === "object") {
    syncState.customPdfOutbox = remaining;
    if (syncedCount > 0) {
      syncState.lastCustomPdfSyncAt = new Date().toISOString();
    }
  }

  return {
    ok: remaining.length === 0,
    syncedCount,
    remainingCount: remaining.length
  };
}
