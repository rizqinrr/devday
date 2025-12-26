use crate::config::DevdayPaths;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;

pub const DEFAULT_SYNC_ENDPOINT: &str = "http://127.0.0.1:8787/api/v1/sync";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncCredentials {
    pub handle: String,
    pub display_name: Option<String>,
    pub sync_key: String,
    pub endpoint: String,
}

pub fn validate_handle(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_start_matches('@').to_ascii_lowercase();
    let len = trimmed.len();
    if !(3..=24).contains(&len) {
        return Err("handle must be 3 to 24 characters long".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
    {
        return Err("handle may only contain lowercase letters, digits, '-' or '_'".to_string());
    }
    Ok(trimmed)
}

pub fn generate_sync_key() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|e| format!("CSPRNG failed: {e}"))?;
    let mut hex = String::with_capacity(64);
    for b in bytes {
        hex.push_str(&format!("{b:02x}"));
    }
    Ok(hex)
}

pub fn save_credentials(paths: &DevdayPaths, creds: &SyncCredentials) -> io::Result<()> {
    fs::create_dir_all(&paths.config_dir)?;
    let path = paths.sync_file();
    let raw =
        toml::to_string_pretty(creds).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    fs::write(&path, raw)?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let perms = fs::Permissions::from_mode(0o600);
        let _ = fs::set_permissions(&path, perms);
    }
    Ok(())
}

pub fn load_credentials(paths: &DevdayPaths) -> Option<SyncCredentials> {
    let raw = fs::read_to_string(paths.sync_file()).ok()?;
    toml::from_str(&raw).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_handles_strictly() {
        assert_eq!(validate_handle("@Rizqi_01").unwrap(), "rizqi_01");
        assert!(validate_handle("ab").is_err());
        assert!(validate_handle("bad handle!").is_err());
        assert!(validate_handle("a".repeat(25).as_str()).is_err());
    }

    #[test]
    fn generates_64_char_hex_unique_keys() {
        let k1 = generate_sync_key().unwrap();
        let k2 = generate_sync_key().unwrap();
        assert_eq!(k1.len(), 64);
        assert_ne!(k1, k2);
        assert!(k1.chars().all(|c| c.is_ascii_hexdigit()));
    }
}
