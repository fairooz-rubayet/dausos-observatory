# Security / Responsible Use

This is an independent defensive research tool. It must only be used on systems and networks you own or have explicit written authorization to test.

## Rules enforced by design (and to preserve in future changes)

- No attacks against public VPN infrastructure.
- No decryption of encrypted VPN traffic without legitimate access to the relevant keys.
- No collection of private browsing contents, credentials, or unrelated payload data.
- No silent system changes: routing/firewall/DNS/driver actions require explicit user confirmation.
- Least privilege for capture/monitoring.
- Demo mode is the default; live capture is opt-in.
- Reports must distinguish observed data from documentation and from simulated demo data.

## Reporting issues in this project

If you find a security issue in this observatory code, do not publish exploit details before a fix. Document reproduction steps privately to the maintainer/owner of this workspace.
