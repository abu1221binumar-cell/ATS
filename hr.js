/* ===================== SUPABASE CONFIG ===================== */
// PASTE YOUR OWN VALUES HERE — Settings > API in your Supabase project
const SUPABASE_URL = "https://mnstpppkwmxdyjrrwezn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_oiHWqiZenPMw_1MtW5AlRg_K0oZWDs6";

async function sbSelect(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
  });
  if (!res.ok) throw new Error(`select ${table} failed: ${res.status}`);
  return res.json();
}
async function sbInsert(table, row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(row)
  });
  if (!res.ok) throw new Error(`insert ${table} failed: ${res.status}`);
  return res.json();
}
async function sbUpdate(table, idValue, patch) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(idValue)}`, {
    method: "PATCH",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(patch)
  });
  if (!res.ok) throw new Error(`update ${table} failed: ${res.status}`);
  return res.json();
}
async function sbDelete(table, idValue) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(idValue)}`, {
    method: "DELETE",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
  });
  if (!res.ok) throw new Error(`delete ${table} failed: ${res.status}`);
}

const STATUS_FLOW = ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"];
const STATUS_STYLES = {
  Applied:     { bg: "#EDE3D6", text: "#5C4630", dot: "#A98B63" },
  Shortlisted: { bg: "#E3D3B8", text: "#5C4630", dot: "#C08552" },
  Interview:   { bg: "#D8C4A0", text: "#4A3620", dot: "#8B5E34" },
  Hired:       { bg: "#DCE8D2", text: "#3A5A2C", dot: "#6B8E5A" },
  Rejected:    { bg: "#EBD6D2", text: "#7A342A", dot: "#B5564A" },
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let jobs = [];
let applications = [];
let currentUser = null;
let selectedJobId = null;
let schedulingAppId = null;
let filters = { q: "", skill: "", education: "", minScore: 0 };

async function loadAll() {
  try {
    const [j, a] = await Promise.all([sbSelect("jobs"), sbSelect("applications")]);
    jobs = j; applications = a;
    document.getElementById("syncStatus").textContent = "☁️ Synced";
  } catch (e) {
    console.error(e);
    document.getElementById("syncStatus").textContent = "⚠️ Sync error — check console / Supabase config";
  }
}

function rerenderActiveTab() {
  if (!currentUser) return;
  const activeBtn = document.querySelector(".nav-btn.active");
  const tab = activeBtn ? activeBtn.dataset.tab : "jobs";
  if (tab === "jobs") renderJobs();
  if (tab === "applications") renderApplications();
  if (tab === "analytics") renderAnalytics();
}

/* ---------------- login ---------------- */
document.getElementById("loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;
  const errEl = document.getElementById("loginError");
  if (username === "felis" && password === "felis") {
    currentUser = { username: "felis", name: "Felis" };
    enterDashboard();
    return;
  }
  errEl.textContent = "Invalid username or password. Try felis / felis.";
  errEl.classList.remove("hidden");
});

async function enterDashboard() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("dashScreen").classList.remove("hidden");
  document.getElementById("signedInName").textContent = currentUser.name;
  await loadAll();
  renderJobs(); renderApplications(); renderAnalytics();
  setInterval(async () => { await loadAll(); rerenderActiveTab(); }, 4000);
}

document.getElementById("logoutBtn").addEventListener("click", () => {
  currentUser = null;
  document.getElementById("dashScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("loginUsername").value = "";
  document.getElementById("loginPassword").value = "";
  document.getElementById("loginError").classList.add("hidden");
});

/* ---------------- tabs ---------------- */
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    ["jobs", "applications", "analytics"].forEach(t => document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== tab));
    await loadAll();
    rerenderActiveTab();
  });
});
function goToApplicationsForJob(jobId) {
  selectedJobId = jobId;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.querySelector('.nav-btn[data-tab="applications"]').classList.add("active");
  ["jobs", "applications", "analytics"].forEach(t => document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== "applications"));
  renderApplications();
}

/* ---------------- jobs ---------------- */
document.getElementById("showJobFormBtn").addEventListener("click", () => document.getElementById("jobFormWrap").classList.remove("hidden"));
document.getElementById("cancelJobBtn").addEventListener("click", () => document.getElementById("jobFormWrap").classList.add("hidden"));

document.getElementById("saveJobBtn").addEventListener("click", async () => {
  const title = document.getElementById("jobTitle").value.trim();
  if (!title) return alert("Please enter a job title.");
  const job = {
    id: uid(), title,
    description: document.getElementById("jobDesc").value.trim(),
    skills: document.getElementById("jobSkills").value.split(",").map(s => s.trim().toLowerCase()).filter(Boolean),
    experience: document.getElementById("jobExperience").value.trim(),
    status: "Open", posted_at: new Date().toISOString(),
  };
  try {
    await sbInsert("jobs", job);
    document.getElementById("jobFormWrap").classList.add("hidden");
    ["jobTitle","jobDesc","jobSkills","jobExperience"].forEach(id => document.getElementById(id).value = "");
    await loadAll(); renderJobs();
  } catch (e) { alert("Couldn't save job — check your Supabase config. " + e.message); }
});

async function closeJob(id) {
  const job = jobs.find(j => j.id === id);
  const newStatus = job.status === "Open" ? "Closed" : "Open";
  try { await sbUpdate("jobs", id, { status: newStatus }); await loadAll(); renderJobs(); }
  catch (e) { alert("Couldn't update job: " + e.message); }
}
async function deleteJob(id) {
  if (!confirm("Delete this job posting?")) return;
  try { await sbDelete("jobs", id); await loadAll(); renderJobs(); }
  catch (e) { alert("Couldn't delete job: " + e.message); }
}

function renderJobs() {
  const grid = document.getElementById("jobsGrid");
  grid.innerHTML = "";
  if (jobs.length === 0) { grid.innerHTML = `<div class="empty-text">No jobs posted yet. Click "Post a job" to add your first opening.</div>`; return; }
  jobs.forEach(job => {
    const count = applications.filter(a => a.job_id === job.id).length;
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="job-card-top">
        <div><p class="job-title">${escapeHtml(job.title)}</p><span class="${job.status === "Open" ? "job-status-open" : "job-status-closed"}">${job.status}</span></div>
        <button class="icon-btn" data-action="delete" data-id="${job.id}">🗑</button>
      </div>
      <p class="job-desc">${escapeHtml(job.description || "")}</p>
      <div class="chip-row">${(job.skills||[]).slice(0,5).map(s => `<span class="chip">${escapeHtml(s)}</span>`).join("")}</div>
      <div class="job-card-footer">
        <span>${count} applicant${count === 1 ? "" : "s"} · ${escapeHtml(job.experience || "")}</span>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-ghost btn-sm" data-action="toggle" data-id="${job.id}">${job.status === "Open" ? "Close" : "Reopen"}</button>
          <button class="btn btn-outline btn-sm" data-action="view" data-id="${job.id}">View applicants →</button>
        </div>
      </div>`;
    grid.appendChild(card);
  });
  grid.querySelectorAll('[data-action="delete"]').forEach(b => b.addEventListener("click", () => deleteJob(b.dataset.id)));
  grid.querySelectorAll('[data-action="toggle"]').forEach(b => b.addEventListener("click", () => closeJob(b.dataset.id)));
  grid.querySelectorAll('[data-action="view"]').forEach(b => b.addEventListener("click", () => goToApplicationsForJob(b.dataset.id)));
}

/* ---------------- applications ---------------- */
document.getElementById("showAllJobsBtn").addEventListener("click", () => { selectedJobId = null; renderApplications(); });
["filterName","filterSkill","filterEducation"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    filters.q = document.getElementById("filterName").value;
    filters.skill = document.getElementById("filterSkill").value.toLowerCase();
    filters.education = document.getElementById("filterEducation").value.toLowerCase();
    renderApplications();
  });
});
document.getElementById("filterMinScore").addEventListener("input", (e) => {
  filters.minScore = +e.target.value;
  document.getElementById("minScoreVal").textContent = filters.minScore;
  renderApplications();
});

async function updateStatus(appId, status) {
  if (status === "Interview") { openScheduleModal(appId); return; }
  const app = applications.find(a => a.id === appId);
  try {
    await sbUpdate("applications", appId, { status });
    const job = jobs.find(j => j.id === app.job_id);
    await sbInsert("notifications", {
      id: uid(), to_phone: app.candidate_phone, subject: `Your application status: ${status}`,
      body: `Hi ${app.candidate_name}, your application for "${job?.title || "the role"}" is now marked as ${status}.`,
      sent_at: new Date().toISOString(),
    });
    await loadAll(); renderApplications(); renderAnalytics();
  } catch (e) { alert("Couldn't update status: " + e.message); }
}

function openScheduleModal(appId) {
  schedulingAppId = appId;
  const app = applications.find(a => a.id === appId);
  document.getElementById("scheduleForName").textContent = `for ${app.candidate_name}`;
  document.getElementById("schedDate").value = "";
  document.getElementById("schedTime").value = "";
  document.getElementById("schedNotes").value = "";
  document.getElementById("scheduleModal").classList.remove("hidden");
}
document.getElementById("closeScheduleModal").addEventListener("click", () => {
  document.getElementById("scheduleModal").classList.add("hidden");
  renderApplications();
});
document.getElementById("confirmScheduleBtn").addEventListener("click", async () => {
  const date = document.getElementById("schedDate").value;
  const time = document.getElementById("schedTime").value;
  if (!date || !time) return alert("Please select a date and time.");
  const notes = document.getElementById("schedNotes").value;
  const app = applications.find(a => a.id === schedulingAppId);
  try {
    await sbUpdate("applications", schedulingAppId, { status: "Interview", interview: { date, time, notes } });
    const job = jobs.find(j => j.id === app.job_id);
    await sbInsert("notifications", {
      id: uid(), to_phone: app.candidate_phone, subject: `Interview scheduled for ${job?.title || "your role"}`,
      body: `Hi ${app.candidate_name}, your interview is scheduled on ${date} at ${time}. ${notes ? "Notes: " + notes : ""}`,
      sent_at: new Date().toISOString(),
    });
    document.getElementById("scheduleModal").classList.add("hidden");
    await loadAll(); renderApplications(); renderAnalytics();
  } catch (e) { alert("Couldn't schedule interview: " + e.message); }
});

function scoreColor(score) { return score >= 75 ? "#6B8E5A" : score >= 45 ? "#C08552" : "#B5564A"; }
function scoreRingSVG(score) {
  const c = 2 * Math.PI * 15.5;
  const dash = (score / 100) * c;
  return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#E8DCC8" stroke-width="3.5" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="${scoreColor(score)}" stroke-width="3.5" stroke-dasharray="${dash} ${c}" stroke-linecap="round" /></svg><div class="val">${score}</div>`;
}

function renderApplications() {
  document.getElementById("showAllJobsBtn").classList.toggle("hidden", !selectedJobId);
  document.getElementById("appsJobFilterLabel").textContent = selectedJobId ? `— ${jobs.find(j => j.id === selectedJobId)?.title || ""}` : "";

  const list = document.getElementById("appsList");
  const filtered = applications
    .filter(a => !selectedJobId || a.job_id === selectedJobId)
    .filter(a => !filters.q || (a.candidate_name || "").toLowerCase().includes(filters.q.toLowerCase()))
    .filter(a => !filters.skill || (a.parsed?.skills || []).some(s => s.includes(filters.skill)))
    .filter(a => !filters.education || (a.parsed?.education || "").toLowerCase().includes(filters.education))
    .filter(a => (a.score || 0) >= filters.minScore)
    .sort((x, y) => (y.score || 0) - (x.score || 0));

  list.innerHTML = "";
  if (filtered.length === 0) { list.innerHTML = `<div class="empty-text">No applications match your filters yet.</div>`; return; }

  filtered.forEach(app => {
    const job = jobs.find(j => j.id === app.job_id);
    const s = STATUS_STYLES[app.status] || STATUS_STYLES.Applied;
    const card = document.createElement("div");
    card.className = "card app-card";
    card.innerHTML = `
      <div class="score-ring">${scoreRingSVG(app.score || 0)}</div>
      <div style="flex:1; min-width:200px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong>${escapeHtml(app.candidate_name || "")}</strong>
          <span class="badge" style="background:${s.bg}; color:${s.text};"><span class="dot" style="background:${s.dot};"></span>${app.status}</span>
          ${!selectedJobId ? `<span style="font-size:12px; color:#8B7355;">applied to ${escapeHtml(job?.title || "")}</span>` : ""}
        </div>
        <div style="font-size:12px; color:#8B7355; margin-top:4px;">${escapeHtml(app.parsed?.email || "")} · ${escapeHtml(app.parsed?.phone || app.candidate_phone || "")}</div>
        <div class="chip-row">${(app.parsed?.skills || []).slice(0,8).map(s2 => `<span class="chip">${escapeHtml(s2)}</span>`).join("")}</div>
        <div style="display:flex; gap:14px; font-size:12px; color:#8B7355; margin-top:6px;">
          <span>🎓 ${escapeHtml((app.parsed?.education || "N/A").slice(0,40))}</span>
          <span>🏅 ${escapeHtml(app.parsed?.experience || "")}</span>
        </div>
        ${app.score_summary ? `<p style="font-size:12px; color:#8B7355; margin-top:6px;">${escapeHtml(app.score_summary)}</p>` : ""}
        ${app.interview ? `<div style="font-size:12px; color:#6D4C41; margin-top:6px;">📅 Interview: ${app.interview.date} at ${app.interview.time}</div>` : ""}
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; width:170px; flex-shrink:0;">
        <select class="status-select" data-id="${app.id}">
          ${STATUS_FLOW.map(st => `<option value="${st}" ${st === app.status ? "selected" : ""}>${st}</option>`).join("")}
        </select>
        ${app.resume_pdf_base64 ? `<button class="btn btn-outline btn-sm" data-view-pdf="${app.id}">📄 View resume PDF</button>` : ""}
      </div>`;
    list.appendChild(card);
  });

  list.querySelectorAll(".status-select").forEach(sel => sel.addEventListener("change", (e) => updateStatus(sel.dataset.id, e.target.value)));
  list.querySelectorAll("[data-view-pdf]").forEach(btn => btn.addEventListener("click", () => openPdfModal(btn.dataset.viewPdf)));
}

function openPdfModal(appId) {
  const app = applications.find(a => a.id === appId);
  if (!app || !app.resume_pdf_base64) return;
  document.getElementById("pdfModalTitle").textContent = `Resume — ${app.candidate_name}`;
  document.getElementById("pdfFrame").src = `data:application/pdf;base64,${app.resume_pdf_base64}`;
  document.getElementById("pdfModal").classList.remove("hidden");
}
document.getElementById("closePdfModal").addEventListener("click", () => {
  document.getElementById("pdfFrame").src = "";
  document.getElementById("pdfModal").classList.add("hidden");
});

/* ---------------- analytics ---------------- */
function renderAnalytics() {
  const total = applications.length;
  const byStatus = {};
  STATUS_FLOW.forEach(s => byStatus[s] = applications.filter(a => a.status === s).length);
  const shortlistRate = total ? Math.round(((byStatus.Shortlisted + byStatus.Interview + byStatus.Hired) / total) * 100) : 0;
  const hireRate = total ? Math.round((byStatus.Hired / total) * 100) : 0;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statShortlist").textContent = `${shortlistRate}%`;
  document.getElementById("statHire").textContent = `${hireRate}%`;
  document.getElementById("statOpenRoles").textContent = jobs.filter(j => j.status === "Open").length;

  document.getElementById("pipelineWrap").innerHTML = STATUS_FLOW.map(s => {
    const val = byStatus[s] || 0;
    const pct = total ? (val / total) * 100 : 0;
    return `<div class="pipeline-row"><span class="pipeline-label">${s}</span><div class="pipeline-track"><div class="pipeline-fill" style="width:${pct}%; background:${STATUS_STYLES[s].dot};"></div></div><span class="pipeline-val">${val}</span></div>`;
  }).join("");
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
