# Owner to-do list

These are the steps only you can do, because they need your accounts, money or signature. Everything in the code and CI is already done.
Do them in this order. Prices were checked 25 Nov 2026 and may change; see [GO_LIVE_PLAN.md](docs/GO_LIVE_PLAN.md).

## 🔴 Required to go live (≈ 1 day, ≈ $15–20 once + ≈ $5–7/month)

- [ ] **1. Make the container images pullable** (5 min, free)
  - GitHub → your profile → Packages → `pinpoint/server` and `pinpoint/dashboard` → Package settings → Change visibility → **Public**.
  - Alternatively, run `docker login ghcr.io` on the server with a `read:packages` token.

- [ ] **2. Buy a domain** (15 min, ≈ $10–15/year)
  - At-cost registrar: Cloudflare Registrar or Porkbun.

- [ ] **3. Rent a server** (15 min, ≈ $5–6/month)
  - **OVH VPS-1** (2 vCPU / 4 GB, from $4.54/mo, daily backup included), or **Hetzner CX23** (≈ €5.99/mo) for EU hosting.
  - Ubuntu 24.04.
  - Point the domain's **A record** (and AAAA if you have IPv6) at the server's IP.

- [ ] **4. Install Pinpoint** (30–60 min) — [DEPLOYMENT.md](docs/DEPLOYMENT.md)
  ```bash
  git clone https://github.com/rk-senne/Pinpoint.git /opt/pinpoint
  sudo /opt/pinpoint/deploy/install.sh        # asks for DOMAIN + admin email, generates every secret
  ```
  - Open `https://<your-domain>`, register, and confirm you can log in.
  - Keep a copy of `/opt/pinpoint/deploy/.env.production` in a password manager. It holds every secret, and backups can't be restored without it.

- [ ] **5. Transactional email** (1–2 h, free)
  - Sign up for **Brevo** (300/day) or **Resend** (3,000/month).
  - Add their **SPF, DKIM and DMARC** DNS records.
  - Put the SMTP settings in `deploy/.env.production`, then run `sudo /opt/pinpoint/deploy/upgrade.sh`.
  - Test: register a second account. The verification email must arrive and not land in spam.

- [ ] **6. Backups that actually count** (1 h, free)
  - Add the daily cron job: `30 2 * * * /opt/pinpoint/deploy/backup.sh >> /var/log/pinpoint-backup.log 2>&1`.
  - Copy `/opt/pinpoint/backups` to **somewhere other than this server** every night, for example a Cloudflare R2 free bucket with `rclone`.
  - **Do one restore test** with `deploy/restore.sh` on a throwaway server. An untested backup doesn't count.

- [ ] **7. Monitoring** (15 min, free) — [MONITORING.md](docs/MONITORING.md) §4
  - UptimeRobot: create a check on `https://<your-domain>/api/v1/health`.
  - Healthchecks.io: create a check for the backup and put its URL in `HEALTHCHECKS_URL`.
  - Optional: run `PINPOINT_MONITORING=1` to start the self-hosted Prometheus/Grafana stack.

- [ ] **8. Legal** (a few days, lawyer fee) — [docs/legal/README.md](docs/legal/README.md)
  - Fill in every `{{…}}` placeholder (company name, address, contact) and answer the 8 open questions.
  - **Register an Information Officer** with South Africa's Information Regulator (POPIA). This is free and required.
  - Have a lawyer review the Terms, Privacy Policy and DPA before the first customer. These are templates, not legal advice.

## 🟠 Needed before customers rely on it

- [ ] **9. Integrations your users need** (≈ 10 min each, free) — [INTEGRATIONS_SETUP.md](docs/INTEGRATIONS_SETUP.md)
  - For each one (GitHub, Jira, Linear, Slack, ClickUp, Asana, Google/GitHub sign-in): register an OAuth app, set its env vars, then run `upgrade.sh`.
  - Then do **one real connect and one real "Send to…"**. These have only been tested against fake providers.

- [ ] **10. Browser stores** — [STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md)
  - **Chrome Web Store**: $5 one-time fee. Upload the `extension/dist/` zip. Review takes days.
  - **Firefox (AMO)**: free. Upload with `npm run package:firefox --workspace extension`, including the source zip.
  - **Safari**: only if users ask. First do one manual test (Safari → Develop → Allow Unsigned Extensions), then join the Apple Developer Program ($99/year).

- [ ] **11. Weekly maintenance** (15–30 min every Monday)
  - Merge Dependabot PRs that pass all checks. Fix any that are red: a new advisory or a breaking update.
  - Check the Security tab for new alerts.

## 🟢 Later / when needed

- [ ] **12. Second maintainer:** when someone joins, set **Required approvals = 1** under Settings → Branches → `main`.
- [ ] **13. TypeScript 7:** upgrade once typescript-eslint supports it. Dependabot is holding it back.
- [ ] **14. Penetration test (≈ $4–15k) and SOC 2:** only when a customer asks. The policy templates are ready in [docs/compliance/](docs/compliance/README.md).
- [ ] **15. OpenSSF best-practices badge:** optional, free, improves the Scorecard score.
