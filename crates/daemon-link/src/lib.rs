//! Talks to the herrscher daemon through `herrscher proxy`, one child process per exchange, and starts its service when it is down.

mod command;
mod error;
mod events;
mod language;
mod locate;
mod proxy;
mod service;

pub use command::{CommandReply, CommandRequest};
pub use error::{FailureCode, LinkError};
pub use events::EventCursor;
pub use language::Language;
pub use locate::locate_herrscher;
pub use proxy::ProxyProgram;
pub use service::ServiceControl;
