# PHASE 8B — Baseline Report (Preserve & Inspect)

**Date:** 2026-12-19  
**Operator:** agent (read-only inspection; no VM/host config changes made in this phase)  
**Repo:** `C:\Users\Sam\dausos-observatory`  
**VM:** `qg-dausos-test` (VirtualBox 7.2.24)

## 1. Git status / preservation

- Branch: `master` (up to date with `origin/master`)
- Latest commits: `837e052` (style: portfolio type system), `cf54186`, `ac40a97`, `16dd41b`, `7dc67ae`
- **Working tree is NOT clean** (pre-existing work preserved; nothing reset/cleaned/rebased):
  - Modified: `.gitignore`, `FINAL_REPORT.md`, `README.md`, `backend/app/main.py`, `docs/INSTALLATION.md`, `frontend/index.html`, `frontend/src/App.tsx`, `frontend/src/pages/Overview.tsx`
  - Untracked (selected): backend API/services (`api/assessment.py`, `api/dausos.py`, `api/diagnostics.py`, `api/events.py`, `api/vpn.py`, `services/dausos_integration.py`, `services/events.py`, `services/security_assessment.py`, `services/server_config.py`, `services/vpn_detection.py`), `backend/tests/`, multiple `docs/PHASE_*` + `docs/DAUSOS_SOURCE_REVIEW.md`, new frontend pages (About/DausosTunnel/NetworkDiagnostics/SecurityAnalysis/SecurityEvents/VpnConnections).
- **Action taken:** none to git state. No reset/clean/rebase/rewrite.

## 2. Docs read (requested)

Read/inspected: `README.md`, `FINAL_REPORT.md`, `docs/PHASE_8A_DEVELOPMENT_REPORT.md`, `docs/PHASE_8B_VM_RUNBOOK.md`, `docs/PHASE_6_CLIENT_TEST_PLAN.md`, `docs/PHASE_7_VM_ISOLATION_PLAN.md`, `docs/VIRTUALBOX_REPAIR_REPORT.md` (plus prior repair/install-fix context in `C:\Users\Sam\docs\`). Key constraints carried forward: VM-only mutations after explicit authorization gates; no Windows host network/VPN/Hyper-V/WSL/security changes; no fake crypto proof.

## 3. VirtualBox / VM state (live inspection)

- VirtualBox: **7.2.24** (`E:\Program Files\virtualbox\VBoxManage.exe`).
- VM: `qg-dausos-test` UUID `1cb32f8f-ca06-465c-8fb4-530afe23d8f4`
- Config: `E:\Program Files\virtualbox\vm\qg-dausos-test\qg-dausos-test.vbox`
- **VMState: running** (at inspection)
- RAM: **6144 MB** (6 GB) — reduced earlier from 8 GB due to host 2 GB max pagefile causing Win32 1455 commit-limit failure; 6 GB booted successfully.
- CPUs: 4. vRAM: 128 MB. Graphics: `vmsvga`. 3D accel: off. Firmware: BIOS. Chipset: PIIX3.
- Network: **nic1 = NAT** (82540EM). nic2-8 none. No bridged adapter. No host-only adapter. No port forwarding entries observed.
- Shared folders: **none**. Clipboard: **disabled**. Drag-and-drop: **disabled**.
- Storage: SATA controller (IntelAhci) — `SATA-0-0` = `E:\Program Files\virtualbox\vm\qg-dausos-test\VM name.vdi` (normal, base). IDE controller (PIIX4) — **`IDE-0-0 = emptydrive`** (no ISO attached).
- Snapshots: none listed (`SnapFldr` set, no snapshots).

## 4. Virtual disk

- `VM name.vdi` UUID `64d07b3c-b561-4575-9281-c17cf9df5b7c`, dynamic VDI, **50 GB capacity**, **~11162 MB on disk**, state `locked write` (VM running), encryption disabled. Not deleted/recreated.

## 5. Ubuntu installation state (verified as far as possible without guest credentials)

Evidence that Ubuntu is installed / booted from virtual disk:
- VBox.log shows: `Booting from CD-ROM...` (earlier manual ISO boot) followed later by **`Booting from Hard Disk...`** (01:43:14 in log) and guest additions active after hard-disk boot.
- Guest properties (VirtualBox guest additions reporting): `OS/Product=Linux`, `OS/Release=6.14.0-27-generic`, `OS/Version=#27~24.04.1-Ubuntu SMP PREEMPT_DYNAMIC ...` — **Ubuntu 24.04.1 kernel**.
- GuestAdditions: Version 7.2.24 running (properties), `GuestAdditionsRunLevel=1`.
- VM has rebooted (ResetCounter=2). Current IDE is empty (no install media attached).

**Not fully verified (blocker for in-guest checks):** cannot run commands inside guest — `VBoxManage guestcontrol` exec returned "guest execution service is not ready (yet)"; no guest credentials known (manual install). Desktop/login state unknown (screenshot captured to temp for operator reference: `C:\Users\Sam\AppData\Local\Temp\opencode\qg-vm-backup-20261219-165957\screen-phase0.png`).  
**Conclusion:** Ubuntu 24.04 appears installed and bootable from VDI; Phase 1 in-guest verification (version, /dev/net/tun, networking, disk/mem, shared folders/clipboard/dragdrop, snapshot) requires an interactive login or provided guest credentials.

## 6. Temporary auxiliary ISO reference

- Earlier repaired aux ISO copy exists at: `C:\Users\Sam\AppData\Local\Temp\opencode\qg-vm-backup-20261219-165957\Unattended-aux-iso-fixed.viso` (831 bytes). **It is NOT currently attached** (IDE is `emptydrive`).
- Risk if temp dir cleaned: **none for current boot** (no attachment). If someone re-attaches that temp path later, it would break. Permanent-safe media is the original ISO on E: (`E:\03_Program_Files\ubuntu\ubuntu-24.04.3-desktop-amd64.iso`, SHA256 verified against official 24.04.3 SHA256SUMS in prior step) — not attached now.
- No other stale temp ISO attachment observed in VM config.

## 7. Safety / constraints confirmed

- NAT only; no bridged/host-only/port forwarding/shared folders. Clipboard/dragdrop disabled.
- No Windows host network/DNS/firewall/adapter/route/VPN/Hyper-V/WSL changes made.
- No VM disk deleted/recreated. No snapshots deleted. No Dausos/VPN tunnel started.
- Proton VPN / WSL2 untouched.

## 8. Blockers / gates before proceeding

1. **Phase 1 in-guest verification requires guest access** (login at VM console, or provide username/password for guestcontrol; GA exec service must be ready). I cannot guess credentials.
2. **Phase 1 snapshot** (`qg-clean-ubuntu-24.04`) should be taken only after confirming clean Ubuntu baseline inside guest.
3. **Package installation** requires explicit approval (Phase 2 gate) — not requested yet.
4. **Server start** requires `AUTHORIZE VM SERVER START` (Phase 4 gate).
5. **Client connect test** requires `AUTHORIZE VM CLIENT CONNECT TEST` (Phase 6 gate) — HIGH RISK.
6. Windows host has small pagefile (max 2 GB); VM is at 6 GB RAM (stable). Raising to 8 GB would need host admin/pagefile change (separate approval) — not required now.

## 9. Next safe actions (pending user input/approval)

- User: log into Ubuntu VM desktop/terminal (or provide credentials) so Phase 1 verification commands can be run. Confirm any disk erase actions during any future install refer ONLY to VM virtual disk (N/A now; Ubuntu appears installed).
- Agent (after access): complete Phase 1 checks, create `qg-clean-ubuntu-24.04` snapshot (after confirming baseline), then proceed to Phase 2 prep and stop for package-install approval.
