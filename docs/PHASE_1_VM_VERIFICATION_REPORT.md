# PHASE 1 — VM Baseline Verification Report

**Date:** 2026-12-19  
**Operator:** agent (read-only inspection; no VM/host configuration changes made)  
**Repo:** `C:\Users\Sam\dausos-observatory`  
**VM:** `qg-dausos-test` (VirtualBox 7.2.24r175303)

## 1. Scope and method

Read-only verification only. No host networking/VPN/WSL2/Hyper-V/firewall changes. No VM configuration changes. No package installs. No server/client start. No snapshot created.

Evidence sources:
- **Host-side (independently verified this session):** `VBoxManage --version`, `VBoxManage list runningvms`, `VBoxManage showvminfo --machinereadable`, `VBoxManage showvminfo` (human), `VBoxManage showmediuminfo`, `VBoxManage snapshot list`, `VBoxManage guestproperty enumerate/get`, `VBoxManage list hostinfo`, and a read-only `VBoxManage guestcontrol` probe.
- **Guest-side (user-supplied preliminary evidence, NOT independently re-executed this session):** Ubuntu terminal output pasted by the user in the mission prompt. Some pasted output was reported as possibly interleaved/malformed; ambiguous fields are marked `UNKNOWN`/not independently verified.

## 2. Host / VirtualBox (verified)

| Item | Value | Status |
|---|---|---|
| VirtualBox | 7.2.24r175303 (`E:\Program Files\virtualbox\VBoxManage.exe`) | VERIFIED |
| Host OS | Windows 11 (10.0.26300.10253) | VERIFIED |
| Host CPU | Intel Core i5-8300H @ 2.30GHz (8 logical processors reported) | VERIFIED |
| Host RAM | 16192 MB total, 5298 MB available (at inspection) | VERIFIED |
| VM running | `qg-dausos-test` {1cb32f8f-ca06-465c-8fb4-530afe23d8f4} — `running` since 2026-12-19T19:07:45.767Z | VERIFIED |

## 3. VM configuration (verified, host-side)

| Item | Value | Status |
|---|---|---|
| VM name / UUID | `qg-dausos-test` / `1cb32f8f-ca06-465c-8fb4-530afe23d8f4` | VERIFIED |
| Config file | `E:\Program Files\virtualbox\vm\qg-dausos-test\qg-dausos-test.vbox` | VERIFIED |
| RAM | 6144 MB | VERIFIED |
| CPUs | 4 | VERIFIED |
| VRAM | 128 MB | VERIFIED |
| Graphics controller | VMSVGA | VERIFIED |
| 3D acceleration | disabled | VERIFIED |
| Firmware / chipset | BIOS / PIIX3 | VERIFIED |
| NIC 1 | NAT (82540EM), cable connected, MAC 080027279318, promisc deny | VERIFIED |
| NIC 2/3/4 | disabled/none | VERIFIED |
| Bridged adapter | none | VERIFIED |
| Host-only adapter | none | VERIFIED |
| NAT port forwarding | none observed (`--machinereadable` forwarding/natpf/rule query returned no entries) | VERIFIED (no entries observed) |
| Shared folders | `<none>` | VERIFIED |
| Clipboard mode | **Bidirectional** (Clipboard file transfers: disabled) | VERIFIED — **DRIFT / SAFETY FINDING** |
| Drag-and-drop | disabled | VERIFIED |
| Guest Additions (guestproperty, stale timestamp) | 7.2.24 reported earlier; GA run level reported in prior baseline | PARTIALLY VERIFIED (see note) |
| Snapshots | none (`This machine does not have any snapshots`) | VERIFIED |
| IDE controller | PIIX4, port 0 empty (`emptydrive` / no ISO attached) | VERIFIED |
| SATA controller | IntelAhci, `VM name.vdi` attached (normal, base) | VERIFIED |

### Safety/isolation finding (requires attention)

- **Clipboard is `Bidirectional`** (host-side VM setting). The mission/baseline safety constraint requires clipboard/drag-and-drop integration not be enabled. Drag-and-drop is disabled, and clipboard file transfers are disabled, but clipboard sharing itself is enabled. This is a configuration drift from the prior "disabled" baseline.
- **No change was made.** Disabling clipboard is a VM configuration state change; it should be performed only with explicit user awareness/approval. Recommended action (when approved): set clipboard to `Disabled` and confirm drag-and-drop remains disabled.
- Shared folders remain none; NAT-only remains intact; no port forwarding; no bridged/host-only adapters.

## 4. Virtual disk (verified)

| Item | Value | Status |
|---|---|---|
| File | `E:\Program Files\virtualbox\vm\qg-dausos-test\VM name.vdi` | VERIFIED |
| UUID | 64d07b3c-b561-4575-9281-c17cf9df5b7c (base) | VERIFIED |
| Type | normal (base), VDI, dynamic | VERIFIED |
| Capacity | 51200 MB (50 GB) | VERIFIED |
| Size on disk | 14363 MB (~14.0 GB) | VERIFIED |
| Encryption | disabled | VERIFIED |
| State | locked write (VM running) | VERIFIED |
| In use by | qg-dausos-test (running) | VERIFIED |

No disk deleted/recreated.

## 5. Guest state (user-supplied preliminary evidence; not independently re-executed)

The user supplied the following guest output (Ubuntu terminal). These values are recorded as **user-supplied**; this session could not independently re-run them because `VBoxManage guestcontrol` exec returned "guest execution service is not ready (yet)" and no guest credentials were provided/used.

| Item | User-supplied value | Status |
|---|---|---|
| OS | Ubuntu 24.04.3 LTS (`noble`) | USER-SUPPLIED (not independently re-run) |
| Kernel | `7.0.0-44-generic` | USER-SUPPLIED |
| Architecture | `x86_64` | USER-SUPPLIED |
| `/dev/net/tun` | exists, char device major/minor `10,200` | USER-SUPPLIED |
| NAT interface | `enp0s3` | USER-SUPPLIED |
| IPv4 address | `10.0.2.15/24` | USER-SUPPLIED |
| Default gateway | `10.0.2.2` | USER-SUPPLIED |
| DNS server | `10.20.115.98` (reported) | USER-SUPPLIED (pasted output noted as possibly interleaved/malformed) |
| Internet connectivity | `curl -I https://github.com` returned `HTTP/2 200` | USER-SUPPLIED |
| Memory | ~5.8 GiB total, ~4.7 GiB available | USER-SUPPLIED |
| Root filesystem | ~49 GiB, ~37 GiB available | USER-SUPPLIED |
| Current user | `root` | USER-SUPPLIED |
| `sudo -v` | succeeded | USER-SUPPLIED |

### Guestproperty cross-check (host-side, stale)

`VBoxManage guestproperty enumerate` returned only older values (timestamp 2026-12-19T16:56:53Z, before current run): `OS/Product=Linux`, `OS/Release=6.14.0-27-generic`, `OS/Version=#27~24.04.1-Ubuntu...`. This is **stale** relative to the user-supplied `7.0.0-44-generic` / 24.04.3 evidence and the VM's current running session; guest additions properties were not refreshed for the fields queried. `LoggedInUsers` and `Net/Count` guest properties: `No value set!`.

## 6. In-guest command re-execution attempt (verified limitation)

Attempted (read-only): `VBoxManage guestcontrol "qg-dausos-test" run --exe /usr/bin/id ...`
Result: **ERROR** — "Waiting for guest process failed: The guest execution service is not ready (yet)" (VBOX_E_IPRT_ERROR). No guest credentials were supplied/used; no in-guest commands were executed by the agent.

## 7. Snapshot status

- Existing snapshots: **none** (verified).
- Proposed snapshot name: `qg-clean-ubuntu-24.04`
- Purpose: preserve a known-clean Ubuntu baseline before dependency installation / Dausos build / server-client tests, enabling rollback.
- **Snapshot NOT created.** Creating a snapshot is a state-changing operation and requires explicit approval. It should only be created after the user confirms the guest is in a clean/stable baseline state (and after clipboard drift is addressed, if desired).

## 8. Constraints confirmed

- NAT only; no bridged/host-only/port forwarding/shared folders.
- Drag-and-drop disabled; clipboard file transfers disabled.
- **Clipboard is Bidirectional (drift) — not changed by agent.**
- No Windows host network/DNS/firewall/adapter/route/VPN/Hyper-V/WSL changes made.
- No VM disk deleted/recreated. No snapshots created/deleted.
- No Dausos/VPN tunnel started.
- No secrets printed.

## 9. Blockers / gates

1. **Guest in-guest re-verification** requires an interactive guest session or working guestcontrol credentials/service; agent could not independently re-run guest commands.
2. **Clipboard drift** (`Bidirectional`) should be corrected before sensitive testing (state change; needs approval/awareness).
3. **Snapshot `qg-clean-ubuntu-24.04`** not created (needs explicit approval + confirmation of clean baseline).
4. **Package installation** blocked until `AUTHORIZE VM DEPENDENCY INSTALL`.
5. **Server start** blocked until `AUTHORIZE VM SERVER START`.
6. **Client connect test** blocked until `AUTHORIZE VM CLIENT CONNECT TEST`.

## 10. Phase 1 conclusion

- Host-side VM isolation/baseline is mostly consistent with the prior baseline: NAT-only, no port forwarding, no shared folders, no drag-and-drop, no snapshots, 6GB/4CPU, VMSVGA/3D off, disk intact.
- **One drift found:** clipboard is Bidirectional (was previously reported disabled). Needs user decision.
- Guest baseline is supported by user-supplied evidence (Ubuntu 24.04.3 noble, kernel 7.0.0-44, x86_64, TUN present, NAT enp0s3 10.0.2.15/24, GW 10.0.2.2, DNS 10.20.115.98, GitHub reachable, 5.8GiB RAM / ~37GiB free disk, root). Not independently re-executed by agent.
- Phase 1 is **COMPLETE WITH LIMITATIONS** (guest checks user-supplied; clipboard drift observed; snapshot not created).
