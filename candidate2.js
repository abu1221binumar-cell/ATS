if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  pdfjsLib.GlobalWorkerOptions.disableWorker = true;
}

/* ===================== SUPABASE CONFIG ===================== */
// PASTE YOUR OWN VALUES HERE — same project as the HR portal, Settings > API Keys
const SUPABASE_URL = "https://mnstpppkwmxdyjrrwezn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_oiHWqiZenPMw_1MtW5AlRg_K0oZWDs6";

async function sbSelect(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
  });
  if (!res.ok) throw new Error(`select ${table} failed: ${res.status}`);
  return res.json();
}
async function sbSelectFiltered(table, column, value) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${column}=eq.${encodeURIComponent(value)}&select=*`, {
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

const SKILL_BANK = [
  "javascript","typescript","react","angular","vue","node.js","node","express",
  "python","django","flask","java","spring","spring boot","c","c++","c#",
  "sql","mysql","postgresql","mongodb","firebase","html","css","tailwind",
  "bootstrap","git","github","docker","kubernetes","aws","azure","gcp",
  "linux","rest api","graphql","redux","next.js","php","laravel","android",
  "kotlin","swift","flutter","dart","machine learning","deep learning",
  "data structures","algorithms","dbms","operating systems","computer networks",
  "verilog","vhdl","embedded c","microcontrollers","matlab","arduino","iot",
  "vlsi","signal processing","communication systems","pcb design","excel",
  "power bi","tableau","numpy","pandas","tensorflow","pytorch","opencv",
  "cybersecurity","testing","selenium","jira","agile","scrum"
].sort((a, b) => b.length - a.length);

const STATUS_STYLES = {
  Applied:     { bg: "#EDE3D6", text: "#5C4630", dot: "#A98B63" },
  Shortlisted: { bg: "#E3D3B8", text: "#5C4630", dot: "#C08552" },
  Interview:   { bg: "#D8C4A0", text: "#4A3620", dot: "#8B5E34" },
  Hired:       { bg: "#DCE8D2", text: "#3A5A2C", dot: "#6B8E5A" },
  Rejected:    { bg: "#EBD6D2", text: "#7A342A", dot: "#B5564A" },
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

/* ---------------- resume parsing ---------------- */
function parseResumeText(text) {
  const clean = text.replace(/\r/g, "").replace(/[ \t]+/g, " ");
  const lines = clean.split("\n").map(l => l.trim()).filter(Boolean);
  const emailMatch = clean.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const phoneMatch = clean.match(/(\+?\d[\d\s-]{8,14}\d)/);
  let name = "Unknown";
  for (const line of lines.slice(0, 6)) {
    if (line.length > 2 && line.length < 50 && !/[@\d]/.test(line) && /^[A-Za-z][A-Za-z .'-]+$/.test(line)) { name = line; break; }
  }
  const lower = clean.toLowerCase();
  const foundSkills = [];
  for (const skill of SKILL_BANK) {
    const hasSymbol = /[^a-z0-9 .]/.test(skill);
    const matched = hasSymbol ? lower.includes(skill) : new RegExp("\\b" + escapeRegex(skill) + "\\b", "i").test(lower);
    if (matched && !foundSkills.includes(skill)) foundSkills.push(skill);
  }
  const eduKeywords = ["b.e", "b.tech", "m.tech", "m.e", "bachelor", "master", "b.sc", "m.sc", "university", "college", "diploma", "phd"];
  const eduLines = lines.filter(l => eduKeywords.some(k => l.toLowerCase().includes(k)));
  let experience = "Fresher / Not specified";
  const expMatch = lower.match(/(\d+(\.\d+)?)\s*\+?\s*years?/);
  if (expMatch) experience = `${expMatch[1]} years`;
  else if (/\bfresher\b|\bno experience\b|\bentry.level\b/.test(lower)) experience = "Fresher";
  return {
    name: name || "Unknown", email: emailMatch ? emailMatch[0] : "Not found", phone: phoneMatch ? phoneMatch[0].trim() : "Not found",
    skills: foundSkills, education: eduLines.slice(0, 3).join(" | ") || "Not detected", experience,
  };
}

/* ---------------- scoring ---------------- */
const SKILL_ALIASES = {
  "js": ["javascript"], "javascript": ["js"], "ts": ["typescript"], "typescript": ["ts"],
  "py": ["python"], "python": ["py"], "postgres": ["postgresql"], "postgresql": ["postgres"],
  "aws": ["amazon web services"], "amazon web services": ["aws"], "gcp": ["google cloud", "google cloud platform"],
  "k8s": ["kubernetes"], "kubernetes": ["k8s"], "rest api": ["restful api", "rest", "api"], "rest": ["rest api", "restful"],
  "oop": ["object oriented programming", "object-oriented programming"], "dbms": ["database management", "database management system"],
  "ci/cd": ["cicd", "continuous integration"],
};
function skillPresentInText(skill, lowerText) {
  const s = skill.toLowerCase().trim();
  if (!s) return false;
  const words = s.split(/[\s.\-\/]+/).filter(Boolean).map(escapeRegex);
  if (words.length === 0) return false;
  const pattern = new RegExp("\\b" + words.join("[\\s.\\-\\/]*") + "\\b", "i");
  if (pattern.test(lowerText)) return true;
  if (words.length === 1) {
    const w = words[0];
    const alt = /js$/i.test(w) ? w.slice(0, -2) : w + "js";
    if (new RegExp("\\b" + alt + "\\b", "i").test(lowerText)) return true;
  }
  const aliases = SKILL_ALIASES[s] || [];
  for (const alias of aliases) {
    const aliasWords = alias.split(/[\s.\-\/]+/).filter(Boolean).map(escapeRegex);
    if (new RegExp("\\b" + aliasWords.join("[\\s.\\-\\/]*") + "\\b", "i").test(lowerText)) return true;
  }
  return false;
}
function scoreResume(parsed, job, resumeText) {
  const lowerText = resumeText.toLowerCase();
  const req = (job.skills || []).map(s => s.trim()).filter(Boolean);
  const matched = req.filter(s => skillPresentInText(s, lowerText));
  const missing = req.filter(s => !skillPresentInText(s, lowerText));
  let skillScore = req.length ? (matched.length / req.length) * 90 : 45;
  const reqExpNum = parseFloat((job.experience || "").match(/(\d+(\.\d+)?)/)?.[1] || "0");
  const candExpNum = parseFloat((parsed.experience || "").match(/(\d+(\.\d+)?)/)?.[1] || "0");
  let expBonus;
  if (!reqExpNum) expBonus = 10;
  else if (candExpNum >= reqExpNum) expBonus = 10;
  else expBonus = Math.round((candExpNum / reqExpNum) * 10);
  const score = Math.max(0, Math.min(100, Math.round(skillScore + expBonus)));
  let summary;
  if (req.length) {
    summary = `Matched ${matched.length} of ${req.length} required skills (${matched.join(", ") || "none"}).`;
    if (missing.length) summary += ` Missing: ${missing.join(", ")}.`;
    summary += reqExpNum && candExpNum < reqExpNum ? " Experience is below the stated requirement." : " Experience requirement met.";
  } else {
    summary = "No specific skills were required for this role; score reflects experience match only.";
  }
  return { score, matched, missing, summary };
}

/* ---------------- PDF handling ---------------- */
function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
async function extractPdfText(arrayBuffer) {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer, disableWorker: true, isEvalSupported: false }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map(it => it.str).join(" ") + "\n";
  }
  return text;
}

/* ---------------- state ---------------- */
let jobs = [];
let applications = [];
let notifications = [];
let currentUser = null;
let authMode = "login";
let applyingToJob = null;
let uploadedPdfBase64 = null;

async function loadAll() {
  try {
    const [j, a, n] = await Promise.all([
      sbSelect("jobs"),
      currentUser ? sbSelectFiltered("applications", "candidate_phone", currentUser.phone) : Promise.resolve([]),
      currentUser ? sbSelectFiltered("notifications", "to_phone", currentUser.phone) : Promise.resolve([]),
    ]);
    jobs = j; applications = a; notifications = n;
    const tag = document.getElementById("syncStatus");
    if (tag) tag.textContent = "☁️ Synced";
  } catch (e) {
    console.error(e);
    const tag = document.getElementById("syncStatus");
    if (tag) tag.textContent = "⚠️ Sync error — check Supabase config";
  }
}
function rerenderActiveTab() {
  if (!currentUser) return;
  const activeBtn = document.querySelector(".nav-btn.active");
  const tab = activeBtn ? activeBtn.dataset.tab : "browse";
  if (tab === "browse") renderBrowse();
  if (tab === "applications") renderMyApplications();
  if (tab === "notifications") renderNotifications();
}

/* ---------------- auth ---------------- */
document.getElementById("switchModeBtn").addEventListener("click", () => {
  authMode = authMode === "login" ? "register" : "login";
  document.getElementById("authTitle").textContent = authMode === "login" ? "Welcome back" : "Create your account";
  document.getElementById("nameFieldWrap").classList.toggle("hidden", authMode === "login");
  document.getElementById("authSubmitBtn").textContent = authMode === "login" ? "Log in" : "Create account";
  document.getElementById("switchModeText").textContent = authMode === "login" ? "New here?" : "Already have an account?";
  document.getElementById("switchModeBtn").textContent = authMode === "login" ? "Register" : "Log in";
  document.getElementById("authError").classList.add("hidden");
});

document.getElementById("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  document.getElementById("authError").classList.add("hidden");
  const name = document.getElementById("authName").value.trim();
  const phone = document.getElementById("authPhone").value.trim();
  const password = document.getElementById("authPassword").value;
  if (!phone || !password) return showAuthError("Fill in all fields.");

  try {
    if (authMode === "register") {
      if (!name) return showAuthError("Fill in all fields.");
      const existing = await sbSelectFiltered("candidates", "phone", phone);
      if (existing.length) return showAuthError("Phone number already registered.");
      await sbInsert("candidates", { phone, name, password });
      currentUser = { phone, name };
      enterDashboard();
    } else {
      const found = await sbSelectFiltered("candidates", "phone", phone);
      const match = found.find(c => c.password === password);
      if (!match) return showAuthError("Invalid phone number or password. New here? Tap Register below.");
      currentUser = { phone: match.phone, name: match.name };
      enterDashboard();
    }
  } catch (err) {
    console.error(err);
    showAuthError("Couldn't reach the server — check the Supabase config in the code.");
  }
});
function showAuthError(msg) {
  const el = document.getElementById("authError");
  el.textContent = msg;
  el.classList.remove("hidden");
}
async function enterDashboard() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("dashScreen").classList.remove("hidden");
  document.getElementById("signedInName").textContent = currentUser.name;
  await loadAll();
  renderBrowse(); renderMyApplications(); renderNotifications();
  setInterval(async () => { await loadAll(); rerenderActiveTab(); }, 4000);
}
document.getElementById("logoutBtn").addEventListener("click", () => {
  currentUser = null;
  document.getElementById("dashScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("authForm").reset();
  document.getElementById("authError").classList.add("hidden");
});

/* ---------------- tabs ---------------- */
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    ["browse", "applications", "notifications"].forEach(t => document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== tab));
    await loadAll();
    rerenderActiveTab();
  });
});

/* ---------------- browse jobs ---------------- */
function renderBrowse() {
  const openJobs = jobs.filter(j => j.status === "Open");
  const appliedIds = new Set(applications.map(a => a.job_id));
  const grid = document.getElementById("jobsGrid");
  grid.innerHTML = "";
  if (openJobs.length === 0) { grid.innerHTML = `<div class="empty-text">No open roles right now — check back soon.</div>`; return; }
  openJobs.forEach(job => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <p class="job-title">${escapeHtml(job.title)}</p>
      <p class="job-desc">${escapeHtml(job.description || "")}</p>
      <div class="chip-row">${(job.skills || []).slice(0,6).map(s => `<span class="chip">${escapeHtml(s)}</span>`).join("")}</div>
      <div class="job-card-footer">
        <span>🔧 ${escapeHtml(job.experience || "")}</span>
        ${appliedIds.has(job.id) ? `<span class="applied-tag">✅ Applied</span>` : `<button class="btn btn-primary btn-sm" data-apply="${job.id}">Apply now</button>`}
      </div>`;
    grid.appendChild(card);
  });
  grid.querySelectorAll("[data-apply]").forEach(btn => btn.addEventListener("click", () => openApplyModal(btn.dataset.apply)));
}

/* ---------------- apply modal ---------------- */
function openApplyModal(jobId) {
  applyingToJob = jobs.find(j => j.id === jobId);
  uploadedPdfBase64 = null;
  document.getElementById("applyModalTitle").textContent = `Apply — ${applyingToJob.title}`;
  document.getElementById("fileNameLabel").textContent = "Choose a .pdf or .txt file";
  document.getElementById("resumeTextArea").value = "";
  document.getElementById("pdfExtractStatus").classList.add("hidden");
  document.getElementById("applyError").classList.add("hidden");
  document.getElementById("applyInputStage").classList.remove("hidden");
  document.getElementById("applyScoringStage").classList.add("hidden");
  document.getElementById("applyDoneStage").classList.add("hidden");
  document.getElementById("applyResultBox").classList.add("hidden");
  document.getElementById("applyModal").classList.remove("hidden");
  showUploadTab();
}
document.getElementById("closeApplyModal").addEventListener("click", () => document.getElementById("applyModal").classList.add("hidden"));
function showUploadTab() {
  document.getElementById("fileUploadPane").classList.remove("hidden");
  document.getElementById("textPastePane").classList.add("hidden");
  document.getElementById("tabFileBtn").className = "btn btn-outline btn-sm";
  document.getElementById("tabTextBtn").className = "btn btn-ghost btn-sm";
}
function showTextTab() {
  document.getElementById("fileUploadPane").classList.add("hidden");
  document.getElementById("textPastePane").classList.remove("hidden");
  document.getElementById("tabTextBtn").className = "btn btn-outline btn-sm";
  document.getElementById("tabFileBtn").className = "btn btn-ghost btn-sm";
}
document.getElementById("tabFileBtn").addEventListener("click", showUploadTab);
document.getElementById("tabTextBtn").addEventListener("click", showTextTab);

document.getElementById("resumeFileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const errEl = document.getElementById("applyError");
  errEl.classList.add("hidden");
  document.getElementById("fileNameLabel").textContent = file.name;

  if (file.name.toLowerCase().endsWith(".txt")) {
    uploadedPdfBase64 = null;
    document.getElementById("resumeTextArea").value = await file.text();
    return;
  }
  if (file.name.toLowerCase().endsWith(".pdf")) {
    const statusEl = document.getElementById("pdfExtractStatus");
    statusEl.textContent = "Extracting text from PDF…";
    statusEl.classList.remove("hidden");
    try {
      const originalBuffer = await file.arrayBuffer();
      uploadedPdfBase64 = arrayBufferToBase64(originalBuffer);
      const text = await extractPdfText(originalBuffer.slice(0));
      if (!text.trim()) {
        statusEl.textContent = "PDF attached, but no text could be extracted (scanned/image PDF?). Please also paste your resume text in the other tab so it can be scored.";
      } else {
        document.getElementById("resumeTextArea").value = text.trim();
        statusEl.textContent = `✓ PDF attached and text extracted from ${file.name}`;
      }
    } catch (err) {
      console.error(err);
      statusEl.textContent = "PDF attached, but couldn't auto-read its text (" + (err.message || "unknown error") + "). It will still be viewable by HR — please also paste your resume text in the other tab so it can be scored.";
    }
    return;
  }
  errEl.textContent = "Please upload a .pdf or .txt file, or paste your resume text below.";
  errEl.classList.remove("hidden");
});

document.getElementById("submitApplicationBtn").addEventListener("click", () => {
  const resumeText = document.getElementById("resumeTextArea").value.trim();
  const errEl = document.getElementById("applyError");
  if (!resumeText) { errEl.textContent = "Add your resume text or upload a file first."; errEl.classList.remove("hidden"); return; }
  errEl.classList.add("hidden");
  document.getElementById("applyInputStage").classList.add("hidden");
  document.getElementById("applyScoringStage").classList.remove("hidden");

  setTimeout(async () => {
    const parsed = parseResumeText(resumeText);
    const scoring = scoreResume(parsed, applyingToJob, resumeText);

    const newApp = {
      id: uid(), job_id: applyingToJob.id, candidate_phone: currentUser.phone, candidate_name: currentUser.name,
      resume_text: resumeText, resume_pdf_base64: uploadedPdfBase64,
      parsed, score: scoring.score, matched_skills: scoring.matched, missing_skills: scoring.missing,
      score_summary: scoring.summary, status: "Applied", applied_at: new Date().toISOString(), interview: null,
    };

    const resultBox = document.getElementById("applyResultBox");
    try {
      await sbInsert("applications", newApp);
      await sbInsert("notifications", {
        id: uid(), to_phone: currentUser.phone, subject: `Application received: ${applyingToJob.title}`,
        body: `Hi ${currentUser.name}, we've received your application for ${applyingToJob.title}.`,
        sent_at: new Date().toISOString(),
      });
      resultBox.innerHTML = `<div class="rscore">Match score: ${scoring.score}/100</div><div class="rsummary">${escapeHtml(scoring.summary)}</div>`;
    } catch (err) {
      console.error(err);
      resultBox.innerHTML = `<div style="color:#B5564A; font-size:12px;">Something went wrong saving your application — check the Supabase config. Error: ${escapeHtml(err.message)}</div>`;
    }

    document.getElementById("applyScoringStage").classList.add("hidden");
    document.getElementById("applyDoneStage").classList.remove("hidden");
    resultBox.classList.remove("hidden");

    setTimeout(async () => {
      document.getElementById("applyModal").classList.add("hidden");
      await loadAll(); renderBrowse(); renderMyApplications();
    }, 2200);
  }, 700);
});

/* ---------------- my applications ---------------- */
function scoreColor(score) { return score >= 75 ? "#6B8E5A" : score >= 45 ? "#C08552" : "#B5564A"; }
function scoreRingSVG(score) {
  const c = 2 * Math.PI * 15.5;
  const dash = (score / 100) * c;
  return `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#E8DCC8" stroke-width="3.5" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="${scoreColor(score)}" stroke-width="3.5" stroke-dasharray="${dash} ${c}" stroke-linecap="round" /></svg><div class="val">${score}</div>`;
}
function renderMyApplications() {
  const list = document.getElementById("myAppsList");
  list.innerHTML = "";
  if (applications.length === 0) { list.innerHTML = `<div class="empty-text">You haven't applied to anything yet.</div>`; return; }
  applications.forEach(app => {
    const job = jobs.find(j => j.id === app.job_id) || {};
    const s = STATUS_STYLES[app.status] || STATUS_STYLES.Applied;
    const card = document.createElement("div");
    card.className = "card app-card";
    card.innerHTML = `
      <div class="score-ring">${scoreRingSVG(app.score || 0)}</div>
      <div style="flex:1;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong>${escapeHtml(job.title || "Job")}</strong>
          <span class="badge" style="background:${s.bg}; color:${s.text};"><span class="dot" style="background:${s.dot};"></span>${app.status}</span>
          ${app.resume_pdf_base64 ? `<span class="pdf-tag">📄 PDF on file</span>` : ""}
        </div>
        ${app.score_summary ? `<p style="font-size:12px; color:#8B7355; margin-top:6px;">${escapeHtml(app.score_summary)}</p>` : ""}
        ${app.interview ? `<div style="font-size:12px; color:#6D4C41; margin-top:6px;">📅 Interview on ${app.interview.date} at ${app.interview.time}</div>` : ""}
      </div>`;
    list.appendChild(card);
  });
}

/* ---------------- notifications ---------------- */
function renderNotifications() {
  const sorted = [...notifications].sort((a, b) => new Date(b.sent_at) - new Date(a.sent_at));
  const list = document.getElementById("notifList");
  list.innerHTML = "";
  if (sorted.length === 0) { list.innerHTML = `<div class="empty-text">No notifications yet.</div>`; return; }
  sorted.forEach(n => {
    const card = document.createElement("div");
    card.className = "notif-card";
    card.innerHTML = `<div class="notif-subject">✉️ ${escapeHtml(n.subject)}</div><p class="notif-body">${escapeHtml(n.body)}</p><span class="notif-time">${new Date(n.sent_at).toLocaleString()}</span>`;
    list.appendChild(card);
  });
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
