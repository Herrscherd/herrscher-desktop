//! Talks to the herrscher daemon through `herrscher proxy`, one child process per exchange.

mod command;
mod error;
mod events;
mod language;
mod proxy;

pub use command::{CommandReply, CommandRequest};
pub use error::{FailureCode, LinkError};
pub use events::EventCursor;
pub use language::Language;
pub use proxy::ProxyProgram;
