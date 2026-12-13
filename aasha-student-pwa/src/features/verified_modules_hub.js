function escapeVmHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function fetchVerifiedModulesCatalog(
  apiBase = "",
  fetchFn = typeof fetch === "function" ? fetch : null
) {
  if (typeof fetchFn !== "function") {
    return { status: "offline", verified_count: 0, hitl_pending_count: 0, verified_modules: [], hitl_pending: [] };
  }
  try {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const res = await fetchFn(`${base}/api/verified-modules`);
    if (!res || !res.ok) {
      return { status: "error", verified_count: 0, hitl_pending_count: 0, verified_modules: [], hitl_pending: [] };
    }
    return await res.json();
  } catch (_err) {
    return { status: "offline", verified_count: 0, hitl_pending_count: 0, verified_modules: [], hitl_pending: [] };
  }
}

export async function fetchThreePlaneLoopStatus(
  apiBase = "",
  fetchFn = typeof fetch === "function" ? fetch : null
) {
  if (typeof fetchFn !== "function") {
    return {
      status: "offline",
      live_counts: { colab_queue: 0, kaggle_queue: 0, hitl_review_queue: 0, approved_releases: 0, verified_offline_modules: 0 },
    };
  }
  try {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const res = await fetchFn(`${base}/api/platform/3plane-status`);
    if (!res || !res.ok) {
      return {
        status: "error",
        live_counts: { colab_queue: 0, kaggle_queue: 0, hitl_review_queue: 0, approved_releases: 0, verified_offline_modules: 0 },
      };
    }
    return await res.json();
  } catch (_err) {
    return {
      status: "offline",
      live_counts: { colab_queue: 0, kaggle_queue: 0, hitl_review_queue: 0, approved_releases: 0, verified_offline_modules: 0 },
    };
  }
}

export async function promoteHitlModule(
  filename,
  action = "promote",
  apiBase = "",
  fetchFn = typeof fetch === "function" ? fetch : null
) {
  if (typeof fetchFn !== "function") {
    return { status: "offline", error: "FETCH_UNAVAILABLE" };
  }
  try {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const res = await fetchFn(`${base}/api/verified-modules/promote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, action }),
    });
    const data = await res.json();
    return { ok: Boolean(res.ok), httpStatus: res.status, ...data };
  } catch (_err) {
    return { ok: false, status: "offline", error: "NETWORK_ERROR" };
  }
}

export async function promoteAllValidHitlModules(
  apiBase = "",
  fetchFn = typeof fetch === "function" ? fetch : null
) {
  if (typeof fetchFn !== "function") {
    return { ok: false, status: "offline", promoted_count: 0, blocked_count: 0 };
  }
  try {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const res = await fetchFn(`${base}/api/verified-modules/promote-batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    const data = await res.json();
    return { ok: Boolean(res.ok), httpStatus: res.status, ...data };
  } catch (_err) {
    return { ok: false, status: "offline", promoted_count: 0, blocked_count: 0 };
  }
}

export async function enqueueThreePlaneJob(
  payload = {},
  apiBase = "",
  fetchFn = typeof fetch === "function" ? fetch : null
) {
  if (typeof fetchFn !== "function") {
    return { ok: false, status: "offline", error: "FETCH_UNAVAILABLE" };
  }
  try {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const res = await fetchFn(`${base}/api/platform/enqueue-job`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ok: Boolean(res.ok), httpStatus: res.status, ...data };
  } catch (_err) {
    return { ok: false, status: "offline", error: "NETWORK_ERROR" };
  }
}

export function renderVerifiedModulesCatalogCard(catalog = {}, apiBase = "") {
  const base = String(apiBase || "").replace(/\/+$/, "");
  const modules = Array.isArray(catalog.verified_modules) ? catalog.verified_modules : [];
  const pendingList = Array.isArray(catalog.hitl_pending) ? catalog.hitl_pending : [];
  const pendingCount = Number(catalog.hitl_pending_count ?? pendingList.length ?? 0);
  const rows = modules.length
    ? modules
        .map((mod) => {
          const fname = escapeVmHtml(mod.filename || "module.html");
          const shaShort = escapeVmHtml(String(mod.sha256 || "").slice(0, 12));
          const kb = Math.max(1, Math.round(Number(mod.size_bytes || 0) / 1024));
          const launchPath = String(mod.launch_url || `/verified-modules/${encodeURIComponent(mod.filename || "")}`);
          const href = escapeVmHtml(`${base}${launchPath}`);
          return `<li style="margin:8px 0;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span><strong>${fname}</strong> (${kb} KiB | sha256:${shaShort})</span>
            <a class="aasha-verified-launch" href="${href}" style="display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:8px 14px;border-radius:10px;background:#0f766e;color:#fff;text-decoration:none;font-weight:700;">Launch</a>
          </li>`;
        })
        .join("")
    : `<li style="color:#475569;">No promoted offline modules yet. Queue a /harvest or /gpubuild job or promote from HITL below.</li>`;

  const pendingRows = pendingList
    .slice(0, 8)
    .map((fname) => {
      const safeName = escapeVmHtml(fname);
      return `<li style="margin:6px 0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="font-size:0.9rem;">${safeName}</span>
        <button type="button" data-action="promote-hitl-module" data-filename="${safeName}" style="min-height:44px;min-width:44px;padding:6px 12px;border-radius:8px;border:none;background:#0369a1;color:#fff;font-weight:700;cursor:pointer;">Verify & Promote</button>
      </li>`;
    })
    .join("");

  return `<section class="aasha-card verified-modules-hub" data-testid="verified-modules-hub" style="padding:14px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <h3 style="margin:0;">Verified Offline Modules (${modules.length})</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${pendingCount > 0 ? `<button type="button" data-action="promote-all-hitl-modules" style="min-height:44px;min-width:44px;padding:8px 14px;border-radius:10px;border:none;background:#0369a1;color:#fff;font-weight:700;cursor:pointer;">Promote All Valid</button>` : ""}
        <button type="button" data-action="refresh-verified-modules" style="min-height:44px;min-width:44px;padding:8px 14px;border-radius:10px;border:1px solid #0f766e;background:#f0fdfa;color:#0f766e;font-weight:700;cursor:pointer;">Refresh</button>
      </div>
    </div>
    <p style="margin:6px 0;color:#334155;">HITL Review Pending: <strong>${pendingCount}</strong></p>
    <ul style="list-style:none;padding:0;margin:8px 0 0 0;">${rows}</ul>
    ${pendingRows ? `<details style="margin-top:10px;"><summary style="cursor:pointer;font-weight:700;color:#0f172a;">HITL Queue (${pendingList.length} pending)</summary><ul style="list-style:none;padding:0;margin:8px 0 0 0;">${pendingRows}</ul></details>` : ""}
  </section>`;
}

export function renderThreePlaneLoopStatusCard(statusData = {}) {
  const counts = statusData.live_counts || {};
  const statusLabel = escapeVmHtml(String(statusData.status || "offline").toUpperCase());
  return `<section class="aasha-card three-plane-status" data-testid="three-plane-status" style="padding:14px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;">
    <h3 style="margin:0 0 8px 0;">3-Plane Autonomous Loop Status (${statusLabel})</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;">
      <div><strong>Colab Queue:</strong> ${Number(counts.colab_queue || 0)}</div>
      <div><strong>Kaggle Queue:</strong> ${Number(counts.kaggle_queue || 0)}</div>
      <div><strong>HITL Pending:</strong> ${Number(counts.hitl_review_queue || 0)}</div>
      <div><strong>Approved:</strong> ${Number(counts.approved_releases || 0)}</div>
      <div><strong>Verified Dist:</strong> ${Number(counts.verified_offline_modules || 0)}</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">
      <input type="text" name="jobTopic" placeholder="Chapter topic (e.g. Friction Class 8)" aria-label="Chapter topic" style="min-height:44px;padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;flex:1 1 180px;" />
      <select name="jobTarget" aria-label="Target plane" style="min-height:44px;padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;">
        <option value="colab">Colab Harvest</option>
        <option value="kaggle">Kaggle GPU</option>
      </select>
      <button type="button" data-action="enqueue-3plane-job" style="min-height:44px;min-width:44px;padding:8px 14px;border-radius:8px;border:none;background:#0f766e;color:#fff;font-weight:700;cursor:pointer;">Queue Job</button>
    </div>
  </section>`;
}

export function attachVerifiedModulesHubHandlers(rootEl, { apiBase = "", fetchFn } = {}) {
  if (!rootEl || typeof rootEl.addEventListener !== "function") return () => {};
  const refreshHub = async () => {
    const [catalog, statusData] = await Promise.all([
      fetchVerifiedModulesCatalog(apiBase, fetchFn),
      fetchThreePlaneLoopStatus(apiBase, fetchFn),
    ]);
    rootEl.innerHTML =
      renderThreePlaneLoopStatusCard(statusData) +
      renderVerifiedModulesCatalogCard(catalog, apiBase);
  };
  const onClick = async (evt) => {
    const target = evt.target && typeof evt.target.closest === "function" ? evt.target : null;
    if (!target) return;
    const enqueueBtn = target.closest('[data-action="enqueue-3plane-job"]');
    if (enqueueBtn) {
      const card = enqueueBtn.closest('[data-testid="three-plane-status"]') || rootEl;
      const topicEl = card.querySelector ? card.querySelector('input[name="jobTopic"]') : null;
      const targetEl = card.querySelector ? card.querySelector('select[name="jobTarget"]') : null;
      const topic = topicEl ? String(topicEl.value || "").trim() : "";
      const jobTarget = targetEl ? String(targetEl.value || "colab") : "colab";
      if (topic) {
        await enqueueThreePlaneJob({ target: jobTarget, topic }, apiBase, fetchFn);
        await refreshHub();
      }
      return;
    }
    const promoteAllBtn = target.closest('[data-action="promote-all-hitl-modules"]');
    if (promoteAllBtn) {
      await promoteAllValidHitlModules(apiBase, fetchFn);
      await refreshHub();
      return;
    }
    const promoteBtn = target.closest('[data-action="promote-hitl-module"]');
    if (promoteBtn) {
      const fname = promoteBtn.getAttribute("data-filename") || "";
      if (fname) {
        await promoteHitlModule(fname, "promote", apiBase, fetchFn);
      }
      await refreshHub();
      return;
    }
    const refreshBtn = target.closest('[data-action="refresh-verified-modules"]');
    if (!refreshBtn) return;
    await refreshHub();
  };
  rootEl.addEventListener("click", onClick);
  return () => {
    if (typeof rootEl.removeEventListener === "function") {
      rootEl.removeEventListener("click", onClick);
    }
  };
}
