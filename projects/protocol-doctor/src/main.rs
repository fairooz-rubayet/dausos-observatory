use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone)]
struct CheckResult {
    name: String,
    status: String, // ok | warn | fail
    message: String,
    details: Option<String>,
}

fn ok(name: &str, message: impl Into<String>) -> CheckResult {
    CheckResult {
        name: name.to_string(),
        status: "ok".to_string(),
        message: message.into(),
        details: None,
    }
}
fn warn(name: &str, message: impl Into<String>, details: impl Into<String>) -> CheckResult {
    CheckResult {
        name: name.to_string(),
        status: "warn".to_string(),
        message: message.into(),
        details: Some(details.into()),
    }
}
fn fail(name: &str, message: impl Into<String>, details: impl Into<String>) -> CheckResult {
    CheckResult {
        name: name.to_string(),
        status: "fail".to_string(),
        message: message.into(),
        details: Some(details.into()),
    }
}

fn is_sensitive_env_key(key: &str) -> bool {
    let k = key.to_uppercase();
    [
        "KEY",
        "TOKEN",
        "SECRET",
        "PASSWORD",
        "PASSWD",
        "PWD",
        "PRIVATE",
        "CREDENTIAL",
        "AUTH",
        "COOKIE",
        "SESSION",
    ]
    .iter()
    .any(|pat| k.contains(pat))
}

fn redact_env_snapshot() -> BTreeMap<String, String> {
    let mut out = BTreeMap::new();
    for (k, _) in env::vars() {
        if is_sensitive_env_key(&k) {
            out.insert(k, "[REDACTED]".to_string());
        }
    }
    // include a few safe keys
    for key in [
        "PATH",
        "HOME",
        "USERPROFILE",
        "SHELL",
        "TERM",
        "RUSTUP_HOME",
        "CARGO_HOME",
    ] {
        if let Ok(v) = env::var(key) {
            if is_sensitive_env_key(key) {
                out.insert(key.to_string(), "[REDACTED]".to_string());
            } else if key == "PATH" {
                out.insert(
                    key.to_string(),
                    format!("[set, {} entries]", env::split_paths(&v).count()),
                );
            } else {
                out.insert(key.to_string(), v);
            }
        }
    }
    out
}

fn which(exe: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        let cand = dir.join(exe);
        if cand.is_file() {
            return Some(cand);
        }
        #[cfg(windows)]
        {
            for ext in ["exe", "cmd", "bat"] {
                let cand = dir.join(format!("{}.{}", exe, ext));
                if cand.is_file() {
                    return Some(cand);
                }
            }
        }
    }
    None
}

fn command_version(exe: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(exe).args(args).output().ok()?;
    let mut text = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if text.is_empty() {
        text = String::from_utf8_lossy(&out.stderr).trim().to_string();
    }
    let line = text.lines().next().unwrap_or("").trim();
    if line.is_empty() {
        None
    } else {
        Some(line.chars().take(160).collect())
    }
}

fn check_executable(name: &str, exe: &str, version_args: &[&str], required: bool) -> CheckResult {
    match which(exe) {
        Some(path) => {
            let ver =
                command_version(exe, version_args).unwrap_or_else(|| "version unknown".to_string());
            ok(
                name,
                format!("Found {} at {} ({})", exe, path.display(), ver),
            )
        }
        None => {
            let msg = format!("{} not found in PATH", exe);
            let detail = if required {
                format!("Install {exe} and ensure it is on PATH.")
            } else {
                format!("Optional: install {exe} for full functionality.")
            };
            if required {
                fail(name, msg, detail)
            } else {
                warn(name, msg, detail)
            }
        }
    }
}

fn check_path_readable(name: &str, path: &Path) -> CheckResult {
    if !path.exists() {
        return warn(
            name,
            format!("{} does not exist", path.display()),
            "Create it if this path is needed for your workflow.",
        );
    }
    match fs::metadata(path) {
        Ok(meta) => {
            let kind = if meta.is_dir() {
                "directory"
            } else if meta.is_file() {
                "file"
            } else {
                "other"
            };
            ok(name, format!("{} exists ({kind})", path.display()))
        }
        Err(e) => fail(
            name,
            format!("Cannot read metadata for {}", path.display()),
            e.to_string(),
        ),
    }
}

fn check_file_permissions(name: &str, path: &Path) -> CheckResult {
    if !path.exists() {
        return warn(
            name,
            format!("{} not present", path.display()),
            "No permission check needed (file absent).",
        );
    }
    match fs::metadata(path) {
        Ok(meta) => {
            let readonly = meta.permissions().readonly();
            if readonly {
                warn(
                    name,
                    format!("{} is read-only", path.display()),
                    "This may block updates. Adjust permissions only if intended.",
                )
            } else {
                ok(
                    name,
                    format!("{} is writable/readable (not read-only)", path.display()),
                )
            }
        }
        Err(e) => fail(
            name,
            format!("Cannot inspect permissions for {}", path.display()),
            e.to_string(),
        ),
    }
}

fn gather_checks() -> Vec<CheckResult> {
    let mut checks = Vec::new();
    checks.push(ok(
        "os",
        format!("{} / {}", env::consts::OS, env::consts::ARCH),
    ));
    checks.push(check_executable("git", "git", &["--version"], false));
    checks.push(check_executable("python", "python", &["--version"], false));
    checks.push(check_executable("node", "node", &["--version"], false));
    checks.push(check_executable("cargo", "cargo", &["--version"], false));

    let home = env::var_os("HOME")
        .or_else(|| env::var_os("USERPROFILE"))
        .map(PathBuf::from);
    if let Some(h) = home {
        checks.push(check_path_readable("home_dir", &h));
        let dausos_cfg = h.join(".config").join("dausos").join("config.toml");
        checks.push(check_path_readable("dausos_config_default", &dausos_cfg));
        checks.push(check_file_permissions(
            "dausos_config_default_perms",
            &dausos_cfg,
        ));
    } else {
        checks.push(warn(
            "home_dir",
            "HOME/USERPROFILE not set",
            "Set a home directory environment variable.",
        ));
    }

    match env::current_dir() {
        Ok(cwd) => checks.push(ok("cwd", format!("Current directory: {}", cwd.display()))),
        Err(e) => checks.push(fail(
            "cwd",
            "Cannot determine current working directory",
            e.to_string(),
        )),
    }

    let redacted = redact_env_snapshot();
    let sensitive_count = redacted
        .values()
        .filter(|v| v.as_str() == "[REDACTED]")
        .count();
    checks.push(ok(
        "env_redaction",
        format!(
            "Environment snapshot prepared ({} sensitive keys redacted, values not shown)",
            sensitive_count
        ),
    ));

    match env::var_os("PATH") {
        Some(p) if !p.is_empty() => checks.push(ok(
            "path",
            format!("PATH is set ({} entries)", env::split_paths(&p).count()),
        )),
        _ => checks.push(fail(
            "path",
            "PATH is not set",
            "Set PATH so required tools can be discovered.",
        )),
    }
    checks
}

fn overall_status(checks: &[CheckResult]) -> String {
    if checks.iter().any(|c| c.status == "fail") {
        "fail".to_string()
    } else if checks.iter().any(|c| c.status == "warn") {
        "warn".to_string()
    } else {
        "ok".to_string()
    }
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out
}
fn jstr(s: &str) -> String {
    format!("\"{}\"", json_escape(s))
}

fn checks_to_json(checks: &[CheckResult]) -> String {
    let mut items = Vec::new();
    for c in checks {
        let details = match &c.details {
            Some(d) => jstr(d),
            None => "null".to_string(),
        };
        items.push(format!(
            "    {{\"name\":{},\"status\":{},\"message\":{},\"details\":{}}}",
            jstr(&c.name),
            jstr(&c.status),
            jstr(&c.message),
            details
        ));
    }
    format!("[\n{}\n  ]", items.join(",\n"))
}

fn print_human_report(checks: &[CheckResult], overall: &str) {
    println!("Protocol Doctor  v{}", VERSION);
    println!(
        "OS: {}  Arch: {}  Read-only: true",
        env::consts::OS,
        env::consts::ARCH
    );
    println!("Overall: {}", overall.to_uppercase());
    println!();
    for c in checks {
        let label = match c.status.as_str() {
            "ok" => "OK  ",
            "warn" => "WARN",
            "fail" => "FAIL",
            _ => "INFO",
        };
        println!("[{}] {}: {}", label, c.name, c.message);
        if let Some(d) = &c.details {
            println!("       -> {}", d);
        }
    }
    println!();
    println!("Note: diagnostics are read-only. No system configuration was changed.");
}

fn run_check(json: bool) -> i32 {
    let checks = gather_checks();
    let overall = overall_status(&checks);
    if json {
        println!("{{");
        println!("  \"tool\": \"protocol-doctor\",");
        println!("  \"version\": {},", jstr(VERSION));
        println!("  \"os\": {},", jstr(env::consts::OS));
        println!("  \"arch\": {},", jstr(env::consts::ARCH));
        println!("  \"read_only\": true,");
        println!("  \"overall_status\": {},", jstr(&overall));
        println!("  \"checks\": {}", checks_to_json(&checks));
        println!("}}");
    } else {
        print_human_report(&checks, &overall);
    }
    match overall.as_str() {
        "ok" => 0,
        "warn" => 1,
        "fail" => 2,
        _ => 2,
    }
}

fn run_version(json: bool) -> i32 {
    if json {
        println!(
            "{{\"name\":\"protocol-doctor\",\"version\":{},\"os\":{},\"arch\":{}}}",
            jstr(VERSION),
            jstr(env::consts::OS),
            jstr(env::consts::ARCH)
        );
    } else {
        println!(
            "protocol-doctor {} ({} / {})",
            VERSION,
            env::consts::OS,
            env::consts::ARCH
        );
    }
    0
}

#[derive(Debug)]
struct ConfigValidation {
    path: String,
    valid: bool,
    errors: Vec<String>,
    warnings: Vec<String>,
    keys: Vec<String>,
}

fn parse_toml_basic(content: &str) -> Result<BTreeMap<String, String>, String> {
    // Minimal TOML parser for flat key = "string"/integer/bool/array lines (sufficient for config validate).
    // This is intentionally small and safe; it rejects complex TOML rather than misparsing it.
    let mut map = BTreeMap::new();
    for (i, raw) in content.lines().enumerate() {
        let line = raw.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') {
            return Err(format!(
                "line {}: table sections are not supported by this basic validator",
                i + 1
            ));
        }
        let Some((k, v)) = line.split_once('=') else {
            return Err(format!("line {}: expected key = value", i + 1));
        };
        let key = k.trim().trim_matches('"').to_string();
        if key.is_empty() {
            return Err(format!("line {}: empty key", i + 1));
        }
        let val = v.trim();
        // store raw value; we interpret a few types below
        map.insert(key, val.to_string());
    }
    Ok(map)
}

fn toml_string_value(raw: &str) -> Option<String> {
    let t = raw.trim();
    if t.starts_with('"') && t.ends_with('"') && t.len() >= 2 {
        return Some(t[1..t.len() - 1].to_string());
    }
    None
}
fn toml_int_value(raw: &str) -> Option<i64> {
    raw.trim().parse::<i64>().ok()
}

fn validate_config(path: &Path) -> ConfigValidation {
    let mut errors = Vec::new();
    let mut warnings = Vec::new();
    let mut keys: Vec<String> = Vec::new();

    if !path.exists() {
        errors.push(format!("File not found: {}", path.display()));
        return ConfigValidation {
            path: path.display().to_string(),
            valid: false,
            errors,
            warnings,
            keys,
        };
    }
    if !path.is_file() {
        errors.push(format!("Not a file: {}", path.display()));
        return ConfigValidation {
            path: path.display().to_string(),
            valid: false,
            errors,
            warnings,
            keys,
        };
    }
    let content = match fs::read_to_string(path) {
        Ok(s) => s,
        Err(e) => {
            errors.push(format!("Cannot read file: {}", e));
            return ConfigValidation {
                path: path.display().to_string(),
                valid: false,
                errors,
                warnings,
                keys,
            };
        }
    };

    let map = match parse_toml_basic(&content) {
        Ok(m) => m,
        Err(e) => {
            errors.push(format!("TOML parse error: {}", e));
            return ConfigValidation {
                path: path.display().to_string(),
                valid: false,
                errors,
                warnings,
                keys,
            };
        }
    };

    for k in map.keys() {
        keys.push(k.clone());
    }
    let allowed = [
        "server_hostname",
        "server_port",
        "server_address",
        "alpn",
        "pqs_root_file",
        "shared_aead_label",
        "username",
        "password",
        "tun_name",
        "mtu",
    ];
    for k in map.keys() {
        if !allowed.contains(&k.as_str()) {
            warnings.push(format!(
                "Unknown key '{}' (not validated by protocol-doctor).",
                k
            ));
        }
    }
    if let Some(port_raw) = map.get("server_port") {
        match toml_int_value(port_raw) {
            Some(p) if (1..=65535).contains(&p) => {}
            Some(p) => errors.push(format!("server_port out of range: {}", p)),
            None => errors.push("server_port must be an integer.".to_string()),
        }
    }
    if let Some(host_raw) = map.get("server_hostname") {
        match toml_string_value(host_raw) {
            Some(s) if !s.trim().is_empty() => {}
            Some(_) => errors.push("server_hostname must not be empty.".to_string()),
            None => errors.push("server_hostname must be a string.".to_string()),
        }
    }
    if let Some(root_raw) = map.get("pqs_root_file") {
        match toml_string_value(root_raw) {
            Some(s) => {
                if !PathBuf::from(&s).exists() {
                    warnings.push(format!("pqs_root_file does not exist: {}", s));
                }
            }
            None => errors.push("pqs_root_file must be a string path.".to_string()),
        }
    }
    if let Some(label_raw) = map.get("shared_aead_label") {
        match toml_string_value(label_raw) {
            Some(s) if !s.is_empty() => {}
            Some(_) => errors.push("shared_aead_label must not be empty.".to_string()),
            None => errors.push("shared_aead_label must be a string.".to_string()),
        }
    }
    if map.contains_key("password") {
        warnings.push("Config contains 'password'. Avoid storing secrets in plain files; prefer secure secret handling.".to_string());
    }

    ConfigValidation {
        path: path.display().to_string(),
        valid: errors.is_empty(),
        errors,
        warnings,
        keys,
    }
}

fn run_config_validate(path: &Path, json: bool) -> i32 {
    let r = validate_config(path);
    if json {
        let keys = r.keys.iter().map(|k| jstr(k)).collect::<Vec<_>>().join(",");
        let warnings = r
            .warnings
            .iter()
            .map(|k| jstr(k))
            .collect::<Vec<_>>()
            .join(",");
        let errors = r
            .errors
            .iter()
            .map(|k| jstr(k))
            .collect::<Vec<_>>()
            .join(",");
        println!(
            "{{\"path\":{},\"valid\":{},\"errors\":[{}],\"warnings\":[{}],\"keys\":[{}]}}",
            jstr(&r.path),
            if r.valid { "true" } else { "false" },
            errors,
            warnings,
            keys
        );
    } else {
        println!("Protocol Doctor config validate");
        println!("Path: {}", r.path);
        println!("Valid: {}", if r.valid { "yes" } else { "no" });
        if !r.keys.is_empty() {
            println!("Keys: {}", r.keys.join(", "));
        }
        for w in &r.warnings {
            println!("WARN: {}", w);
        }
        for e in &r.errors {
            println!("ERROR: {}", e);
        }
        if r.valid {
            println!("Note: validation is basic and read-only; it does not prove the config works with any Dausos client/server.");
        }
    }
    if r.valid {
        0
    } else {
        2
    }
}

fn print_help() {
    println!(
        "protocol-doctor {} - read-only diagnostic CLI (QUANTUMGUARD ECOSYSTEM)",
        VERSION
    );
    println!();
    println!("USAGE:");
    println!("  protocol-doctor check [--json]");
    println!("  protocol-doctor version [--json]");
    println!("  protocol-doctor config validate <path> [--json]");
    println!();
    println!("COMMANDS:");
    println!("  check                 Run environment and dependency diagnostics");
    println!("  version               Print version information");
    println!("  config validate PATH  Validate a TOML config file (read-only)");
    println!();
    println!("OPTIONS:");
    println!("  --json                Emit JSON output");
    println!("  -h, --help            Show help");
    println!("  -V, --version         Show version");
}

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() < 2 {
        print_help();
        std::process::exit(1);
    }
    let cmd = args[1].as_str();
    let json = args.iter().any(|a| a == "--json");
    let code = match cmd {
        "check" => run_check(json),
        "version" | "-V" | "--version" => run_version(json),
        "config" => {
            if args.len() >= 4 && args[2] == "validate" {
                let path = PathBuf::from(&args[3]);
                run_config_validate(&path, json)
            } else {
                eprintln!("error: expected 'protocol-doctor config validate <path> [--json]'");
                2
            }
        }
        "-h" | "--help" | "help" => {
            print_help();
            0
        }
        _ => {
            eprintln!("error: unknown command '{}'. Use --help.", cmd);
            2
        }
    };
    std::process::exit(code);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redacts_sensitive_keys() {
        assert!(is_sensitive_env_key("API_TOKEN"));
        assert!(is_sensitive_env_key("my_password"));
        assert!(is_sensitive_env_key("SECRET_VALUE"));
        assert!(!is_sensitive_env_key("PATH"));
        assert!(!is_sensitive_env_key("HOME"));
    }

    #[test]
    fn overall_status_prefers_fail_then_warn() {
        let checks = vec![ok("a", "ok"), warn("b", "w", "d")];
        assert_eq!(overall_status(&checks), "warn");
        let checks2 = vec![ok("a", "ok"), fail("b", "f", "d")];
        assert_eq!(overall_status(&checks2), "fail");
    }

    #[test]
    fn validate_config_accepts_minimal_valid_toml() {
        let path = std::env::temp_dir().join("protocol_doctor_test_valid.toml");
        fs::write(
            &path,
            "server_hostname = \"example.com\"\nserver_port = 443\nshared_aead_label = \"label\"\n",
        )
        .unwrap();
        let res = validate_config(&path);
        let _ = fs::remove_file(&path);
        assert!(res.valid, "errors: {:?}", res.errors);
    }

    #[test]
    fn validate_config_rejects_bad_port() {
        let path = std::env::temp_dir().join("protocol_doctor_test_badport.toml");
        fs::write(
            &path,
            "server_hostname = \"example.com\"\nserver_port = 70000\n",
        )
        .unwrap();
        let res = validate_config(&path);
        let _ = fs::remove_file(&path);
        assert!(!res.valid);
        assert!(res.errors.iter().any(|e| e.contains("server_port")));
    }

    #[test]
    fn validate_config_rejects_empty_label() {
        let path = std::env::temp_dir().join("protocol_doctor_test_emptylabel.toml");
        fs::write(&path, "shared_aead_label = \"\"\n").unwrap();
        let res = validate_config(&path);
        let _ = fs::remove_file(&path);
        assert!(!res.valid);
    }

    #[test]
    fn validate_config_missing_file() {
        let res = validate_config(Path::new(
            "C:/definitely/not/here/protocol-doctor-missing.toml",
        ));
        assert!(!res.valid);
        assert!(res.errors[0].contains("File not found"));
    }
}
