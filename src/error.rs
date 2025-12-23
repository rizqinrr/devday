use thiserror::Error;

#[derive(Debug, Error)]
pub enum DevdayError {
    #[error("invalid date '{raw}': {reason}")]
    InvalidDate { raw: String, reason: String },

    #[error("invalid month '{0}' (expected YYYY-MM)")]
    InvalidMonth(String),

    #[error("unsupported range '{0}' (expected: today, month, year, all)")]
    InvalidRange(String),

    #[error("{0}")]
    InvalidInput(String),

    #[error("I/O error at {path}: {source}")]
    Io {
        path: String,
        #[source]
        source: std::io::Error,
    },

    #[error("{0}")]
    Message(String),
}

impl DevdayError {
    pub fn exit_code(&self) -> i32 {
        match self {
            DevdayError::InvalidDate { .. }
            | DevdayError::InvalidMonth(_)
            | DevdayError::InvalidRange(_)
            | DevdayError::InvalidInput(_) => 2,
            DevdayError::Io { .. } | DevdayError::Message(_) => 1,
        }
    }
}
