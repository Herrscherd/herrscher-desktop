use std::io;

use serde::Serialize;
use specta::Type;

/// Every way an exchange with the daemon can fail.
#[derive(Debug, thiserror::Error)]
pub enum LinkError {
    /// The proxy process could not be started, usually because herrscher is not installed.
    #[error("cannot start the herrscher proxy")]
    Spawn(#[source] io::Error),
    /// A request could not be encoded as JSON.
    #[error("the request cannot be encoded")]
    Encode(#[source] serde_json::Error),
    /// Writing to or reading from the proxy failed.
    #[error("the herrscher proxy pipe broke")]
    Pipe(#[source] io::Error),
    /// The proxy closed without a reply, which is how it reports an absent daemon.
    #[error("the herrscher daemon did not answer: {detail}")]
    Unreachable {
        /// What the proxy wrote on its error output.
        detail: String,
    },
    /// The daemon replied with a line that is not a command reply.
    #[error("the daemon reply cannot be read")]
    Malformed(#[source] serde_json::Error),
    /// The daemon reply carries neither a result nor a refusal.
    #[error("the daemon reply is empty")]
    EmptyReply,
    /// The event stream closed after it had started.
    #[error("the daemon event stream ended")]
    StreamEnded,
    /// Whoever received the events stopped listening.
    #[error("nobody listens to the event stream any more")]
    ListenerGone,
    /// The service manager refused to start the daemon.
    #[error("the herrscher service did not start: {detail}")]
    ServiceRefused {
        /// What herrscher wrote on its error output.
        detail: String,
    },
    /// The service manager gave no answer within the allowed time.
    #[error("the herrscher service gave no answer within {seconds} s")]
    ServiceSilent {
        /// How long the app waited.
        seconds: u64,
    },
    /// The daemon did not answer the command within the allowed time.
    #[error("the herrscher daemon gave no answer to the command within {seconds} s")]
    CommandSilent {
        /// How long the app waited.
        seconds: u64,
    },
    /// The daemon speaks another protocol version than this app, or declares none.
    #[error("the herrscher daemon speaks protocol {daemon:?}, this app speaks {supported}")]
    ProtocolUnsupported {
        /// The version the daemon declared, if it declared an integer.
        daemon: Option<i64>,
        /// The version this app was built against.
        supported: i64,
    },
}

/// A stable code for each failure, which the interface translates.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum FailureCode {
    /// See [`LinkError::Spawn`].
    ProxyMissing,
    /// See [`LinkError::Encode`].
    RequestInvalid,
    /// See [`LinkError::Pipe`].
    PipeBroken,
    /// See [`LinkError::Unreachable`].
    DaemonUnreachable,
    /// See [`LinkError::Malformed`] and [`LinkError::EmptyReply`].
    ReplyUnreadable,
    /// See [`LinkError::StreamEnded`].
    StreamEnded,
    /// See [`LinkError::ListenerGone`].
    ListenerGone,
    /// See [`LinkError::ServiceRefused`].
    ServiceRefused,
    /// See [`LinkError::ServiceSilent`].
    ServiceSilent,
    /// See [`LinkError::CommandSilent`].
    CommandSilent,
    /// See [`LinkError::ProtocolUnsupported`].
    ProtocolUnsupported,
}

impl LinkError {
    /// The code the interface shows this failure under.
    pub fn code(&self) -> FailureCode {
        match self {
            Self::Spawn(_) => FailureCode::ProxyMissing,
            Self::Encode(_) => FailureCode::RequestInvalid,
            Self::Pipe(_) => FailureCode::PipeBroken,
            Self::Unreachable { .. } => FailureCode::DaemonUnreachable,
            Self::Malformed(_) | Self::EmptyReply => FailureCode::ReplyUnreadable,
            Self::StreamEnded => FailureCode::StreamEnded,
            Self::ListenerGone => FailureCode::ListenerGone,
            Self::ServiceRefused { .. } => FailureCode::ServiceRefused,
            Self::ServiceSilent { .. } => FailureCode::ServiceSilent,
            Self::CommandSilent { .. } => FailureCode::CommandSilent,
            Self::ProtocolUnsupported { .. } => FailureCode::ProtocolUnsupported,
        }
    }
}
