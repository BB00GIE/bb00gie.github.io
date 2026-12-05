# Cloudflare Setup and Deployment Guide

This guide details how to configure Cloudflare Pages, D1 database, R2 storage bucket, and OAuth secrets according to the migration plan.

---

## 1. Prerequisites

- A [Cloudflare](https://dash.cloudflare.com/) account.
- Node.js & npm installed on your machine.
- Install Wrangler (Cloudflare CLI):
  ```bash
  npm install -g wrangler
  ```
- Authenticate Wrangler:
  ```bash
  wrangler login
  ```

---

## 2. Create the D1 Database

1. Create a D1 database named `portfolio-db`:
   ```bash
   wrangler d1 create portfolio-db
   ```
2. Wrangler will output your `database_id` and binding configuration. Open `wrangler.toml` and update `database_id`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "portfolio-db"
   database_id = "<YOUR_ACTUAL_DATABASE_ID>"
   ```
3. Apply the initial schema migration to both local (preview) and remote (production) environments:
   ```bash
   # Local development DB
   wrangler d1 execute portfolio-db --local --file=./migrations/0001_initial_schema.sql

   # Remote production DB
   wrangler d1 execute portfolio-db --remote --file=./migrations/0001_initial_schema.sql
   ```

---

## 3. Create the R2 Storage Bucket

1. Create an R2 bucket for project update images:
   ```bash
   wrangler r2 bucket create portfolio-project-updates
   ```
2. Verify that `wrangler.toml` references this bucket:
   ```toml
   [[r2_buckets]]
   binding = "BUCKET"
   bucket_name = "portfolio-project-updates"
   ```

---

## 4. Configure GitHub OAuth App

1. Go to **GitHub Settings** -> **Developer settings** -> **OAuth Apps** -> **New OAuth App**:
   - **Application name**: `Brandon Elmore Portfolio`
   - **Homepage URL**: `https://<your-project>.pages.dev` (or your custom domain)
   - **Authorization callback URL**: `https://<your-project>.pages.dev/api/auth/callback`
   *(For local testing with `wrangler pages dev`, set the callback URL to `http://localhost:8788/api/auth/callback` or create a separate OAuth App for development).*
2. Generate a Client Secret and keep the **Client ID** and **Client Secret**.

---

## 5. Set Cloudflare Secrets & Environment Variables

### Production (via Wrangler CLI or Cloudflare Dashboard)
Run the following commands in the project directory:
```bash
wrangler pages secret put GITHUB_CLIENT_ID
wrangler pages secret put GITHUB_CLIENT_SECRET
wrangler pages secret put GEMINI_API_KEY
```
*(Enter the respective secret values when prompted).*

### Local Development
Copy `.dev.vars.example` to `.dev.vars` and fill in your keys:
```bash
cp .dev.vars.example .dev.vars
```
Edit `.dev.vars` with your local or test credentials.

---

## 6. Local Development & Testing

Start the local Pages development server with D1 and R2 emulators:
```bash
npx wrangler pages dev .
```
- Visit `http://localhost:8788`
- Test `/resume.html`, `/experience.html`, and `/blog.html`
- Sign in with your GitHub account (`BB00GIE`) to verify author permissions, role editor, and project update posting.

---

## 7. Production Deployment to Cloudflare Pages

### Option A: Deploy with Git Integration (Recommended)
1. In Cloudflare Dashboard, navigate to **Compute (Workers & Pages)** -> **Create application** -> **Pages** -> **Connect to Git**.
2. Select your repository `Portfolio`.
3. Build configuration:
   - **Framework preset**: `None`
   - **Build command**: (leave empty)
   - **Build output directory**: `.`
4. In Project Settings:
   - Attach D1 Database: **Settings** -> **Functions** -> **D1 database bindings** -> Bind `DB` to `portfolio-db`.
   - Attach R2 Bucket: **Settings** -> **Functions** -> **R2 bucket bindings** -> Bind `BUCKET` to `portfolio-project-updates`.
   - Add Environment Variables: Add `ALLOWED_GITHUB_USERNAME = BB00GIE` and secret variables (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GEMINI_API_KEY`).

### Option B: Deploy with Wrangler CLI
```bash
wrangler pages deploy . --project-name=portfolio
```
