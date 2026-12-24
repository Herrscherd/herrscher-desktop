//! Talks to the herrscher daemon through `herrscher proxy`, one child process per exchange, and can start its service on request.

mod command;
mod error;
mod events;
#[cfg(test)]
mod fixtures;
mod language;
mod locate;
mod protocol;
mod proxy;
#[cfg(test)]
mod scratch;
mod service;

pub use command::{CommandReply, CommandRequest};
pub use error::{FailureCode, LinkError};
pub use herrscher_protocol::EventCursor;
pub use language::Language;
pub use locate::locate_herrscher;
pub use proxy::ProxyProgram;
pub use service::ServiceControl;
