# ATS

A lightweight Applicant Tracking System with two portals:
- **HR portal** (`hr.html`) — post jobs, review applications, view resumes, schedule interviews, track analytics
- **Candidate portal** (`candidate.html`) — browse open roles, apply with a resume (PDF or text), track application status, receive notifications

Both portals sync in real time through a shared **Supabase** (Postgres) database, so they work across any device — laptop, phone, tablet — as long as both are connected to the internet.

---

## 🧱 Tech stack

- Plain **HTML / CSS / JavaScript** — no build step, no framework, no npm install
- **Supabase** (Postgres + auto-generated REST API) for cloud data storage
- **PDF.js** (via CDN) for extracting text from uploaded PDF resumes
- Client-side resume scoring — no external AI calls, works fully offline once loaded (aside from Supabase sync)

---

## 📁 Files

| File | Purpose |
|---|---|
| `hr.html` | HR dashboard — jobs, applications, analytics |
| `candidate.html` | Candidate dashboard — browse jobs, apply, track status |
| `README.md` | This file |

---

## ⚙️ Setup

### 1. Create a Supabase project
1. Go to [supabase.com](https://supabase.com) → sign in → **New project**
2. Name it, set a database password, choose a region → **Create project**

### 2. Create the database tables
Open **SQL Editor** in your Supabase project → **New query** → paste and run:

```sql
create table jobs (
  id text primary key,
  title text not null,
  description text,
  skills jsonb default '[]'::jsonb,
  experience text,
  status text default 'Open',
  posted_at timestamptz default now()
);

create table applications (
  id text primary key,
  job_id text references jobs(id) on delete cascade,
  candidate_phone text,
  candidate_name text,
  resume_text text,
  resume_pdf_base64 text,
  parsed jsonb,
  score integer,
  matched_skills jsonb,
  missing_skills jsonb,
  score_summary text,
  status text default 'Applied',
  applied_at timestamptz default now(),
  interview jsonb
);

create table notifications (
  id text primary key,
  to_phone text,
  subject text,
  body text,
  sent_at timestamptz default now()
);

create table candidates (
  phone text primary key,
  name text,
  password text
);

alter table jobs enable row level security;
alter table applications enable row level security;
alter table notifications enable row level security;
alter table candidates enable row level security;

create policy "public access jobs" on jobs for all using (true) with check (true);
create policy "public access applications" on applications for all using (true) with check (true);
create policy "public access notifications" on notifications for all using (true) with check (true);
create policy "public access candidates" on candidates for all using (true) with check (true);
```

> ⚠️ These policies leave the tables fully open (anyone with your API key can read/write). Fine for testing — see [Security](#-security-before-going-public) before sharing widely.

### 3. Get your API credentials
**Settings (⚙️) → API Keys** → copy:
- **Project URL** (`https://xxxxx.supabase.co`)
- **Publishable key** (starts with `sb_publishable_...` — do **not** use the Secret key)

### 4. Configure both HTML files
In **both** `hr.html` and `candidate.html`, find this block near the top of the `<script>` section and fill in your values:

```js
const SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_...";
```

Both files must use the **same** project so they share data.

---

## 🚀 Deploying (GitHub Pages)

1. Create a free [GitHub](https://github.com) account
2. **New repository** → name it (e.g. `oakline-ats`) → Public → Add a README → Create
3. **Add file → Upload files** → drag in `hr.html` and `candidate.html` → Commit
4. **Settings → Pages → Source: Deploy from a branch → Branch: `main` / root → Save**
5. Wait 1–2 minutes, then your pages are live at:
   ```
   https://yourusername.github.io/oakline-ats/hr.html
   https://yourusername.github.io/oakline-ats/candidate.html
   ```

> Opening the raw `.html` files directly on a phone (e.g. via file share) will **not** work — mobile browsers block network requests from local files. You must access them through the hosted GitHub Pages URL.

---

## 🔑 Login

**HR portal** — built-in demo account:
- Username: `felis`
- Password: `felis`

**Candidate portal** — no default account; register with a name, phone number, and password from the login screen.

---

## ✨ Features

**HR portal**
- Post / close / delete job listings
- Filter applications by name, skill, education, minimum score
- View each candidate's uploaded resume PDF inline
- Update application status (Applied → Shortlisted → Interview → Hired / Rejected)
- Schedule interviews (triggers a notification to the candidate)
- Analytics dashboard: total applicants, shortlist rate, hire rate, pipeline breakdown

**Candidate portal**
- Browse open roles
- Apply with a PDF or `.txt` resume, or paste text directly
- Automatic resume parsing (name, email, phone, skills, education, experience)
- Client-side ATS match scoring against the job's required skills
- Track application status and view notifications

---

## 🔒 Security (before going public)

The SQL above uses fully open policies (`using (true)`) so the app works immediately without authentication setup. Before sharing this beyond testing:

- Replace open policies with rules scoped to authenticated users (Supabase Auth), or
- At minimum, restrict `insert`/`update`/`delete` on sensitive tables and keep `select` scoped per-user
- Avoid storing plaintext passwords in the `candidates` table — use Supabase Auth instead of the custom phone/password table for production use

---

## 🛠️ Known limitations

- Resume text extraction from scanned/image-based PDFs will fail (no OCR) — candidates can paste text manually as a fallback
- Data sync uses polling (every 4 seconds), not true real-time push — small delay is expected
- No email/SMS delivery — "notifications" are in-app only, not sent externally
- Passwords are stored in plain text in the `candidates` table (fine for a demo, not for real hiring data)
