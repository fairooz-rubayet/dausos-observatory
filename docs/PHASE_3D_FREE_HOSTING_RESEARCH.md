# PHASE 3D — Free / Community Hosting Feasibility (Dausos Self-Hosted)

Date: 2026-12-19
Method: static feasibility analysis from official Dausos server requirements + common provider constraints. **No provider accounts created. No deployments. No network probes.**

## 1. Dausos server minimum requirements (official)

- Linux host
- `/dev/net/tun` + ability to create TUN interfaces
- `CAP_NET_ADMIN` / network administration capability (bind UDP sockets to interface, manage TUN)
- Persistent process (long-running listener)
- Inbound TCP for HTTPS control plane (`listen`, e.g. 443/10000)
- Inbound/outbound UDP for session ports (`port_from..port_to`)
- Ability to configure forwarding/NAT/firewall on host (or equivalent) for tunnel egress
- Public/static IP or reachable endpoint for clients (for real remote use)

## 2. Provider assessment (feasibility, not verified by deployment)

| Provider / class | Free tier reality | TUN/CAP_NET_ADMIN | UDP inbound | Persistent Linux process | Public IP | VPN server ToS/workload | Verdict | Notes |
|---|---|---:|---:|---:|---:|---:|---|---|
| Oracle Cloud Always Free (VM) | Always-free limited shapes; account/availability constraints | Possibly on full VM | Yes (VM + security lists) | Yes | Yes | Must verify ToS/AUP | **SUITABLE WITH LIMITATIONS** | Most plausible "free VM" candidate; availability/capacity/verification varies by region/account. Needs manual setup. |
| Google Cloud e2-micro free tier | Limited free VM (region/limits change) | Possibly on full VM | Yes (firewall rules) | Yes | Yes (ephemeral; static costs may apply) | Must verify ToS/AUP | **SUITABLE WITH LIMITATIONS** | Free tier limits/billing account requirements may apply; not guaranteed. |
| AWS free tier EC2 | Time-limited (12 months typical) | Possibly on full VM | Yes (SG/NACL) | Yes | Yes | Must verify ToS/AUP | **SUITABLE WITH LIMITATIONS** | Not permanently free; payment method usually required. |
| Azure free credits/VM | Credits/time-limited | Possibly on full VM | Yes (NSG) | Yes | Yes | Must verify ToS/AUP | **SUITABLE WITH LIMITATIONS** | Not permanently free. |
| Fly.io | Limited free allowances historically; changes often | Usually restricted in containers | Limited/complex | Yes for apps | Yes | Often restricted for VPN | **UNSUITABLE / NOT VERIFIED** | Container platform; TUN/privileged networking typically not supported for this use. |
| Render free web services | Free web service tier | No (no TUN) | No | Sleeps/spins down | HTTP endpoint only | Not VPN hosting | **UNSUITABLE** | Web app platform, not VPN server host. |
| Railway | Trial/limited credits | No/ unlikely | No | Limited | HTTP | Not VPN hosting | **UNSUITABLE** | App platform. |
| Hugging Face Spaces | Free CPU spaces | No | No | Not for VPN | HTTP | Not VPN hosting | **UNSUITABLE** | ML app hosting. |
| Replit | Free dev environment limits | No | No | Not reliable/persistent | No suitable VPN endpoint | Not VPN hosting | **UNSUITABLE** | Dev sandbox. |
| Cloudflare Workers/Pages | Free edge/serverless | No | No | No | N/A | Not VPN hosting | **UNSUITABLE** | Serverless edge, no TUN/UDP VPN server. |
| GitHub Codespaces | Quota-limited dev env | Limited; not for public VPN hosting | No public inbound VPN | Temporary | No stable public endpoint | Not intended | **UNSUITABLE** | Dev environment only. |
| Home Linux box / old PC (user-owned) | "Free" if owned | Yes (user controls kernel) | Depends on ISP/router | Yes | Depends on ISP/NAT/CGNAT | User responsibility | **SUITABLE WITH LIMITATIONS** | Best zero-cost technical fit if user has Linux hardware and network control; CGNAT/ISP blocks may limit inbound reachability. |

## 3. Key findings

- **Free web-app/serverless platforms are unsuitable** for Dausos server (no TUN, no raw UDP control, no privileged net admin, no persistent VPN dataplane).
- **A real Linux VM/VPS** is the practical target. "Free" is possible only in limited cases (Oracle Always Free most plausible), with caveats (account approval, regional capacity, ToS, payment verification, changing quotas).
- **User-owned hardware** (spare Linux machine/Raspberry Pi/home server) is the most reliable no-monthly-cost option, but reachability depends on ISP/CGNAT/router port forwarding.

## 4. Recommendation for QuantumGuard

- Default path: **self-host on user-controlled Linux VM/server** (local or VPS).
- "Free" option label: show as **"Possible with limitations"**, never guaranteed.
- Require a preflight checklist: Linux, /dev/net/tun, CAP_NET_ADMIN, UDP/TCP reachability, persistent process, provider ToS allows VPN server.
- Do not automate provider signup/deployment.

## 5. What was NOT verified

- No live provider tests.
- No ToS legal review.
- No actual Oracle/GCP/AWS account creation.
- No tunnel deployment. 