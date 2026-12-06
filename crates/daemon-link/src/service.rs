use std::ffi::OsString;
use std::process::Stdio;
use std::time::Duration;

use tokio::process::Command;
use tokio::time;

use crate::error::LinkError;

const DEFAULT_PATIENCE: Duration = Duration::from_secs(60);

/// The command that starts the herrscher service on this machine, or restarts it when it no longer answers.
#[derive(Debug, Clone)]
pub struct ServiceControl {
    program: OsString,
    patience: Duration,
}

impl ServiceControl {
    /// The `service restart` verb of the herrscher binary found at `program`, which also starts a stopped service.
    pub fn herrscher(program: impl Into<OsString>) -> Self {
        Self {
            program: program.into(),
            patience: DEFAULT_PATIENCE,
        }
    }

    /// The same command, given up on when the service manager has not answered after `patience`.
    #[must_use]
    pub fn with_patience(self, patience: Duration) -> Self {
        Self { patience, ..self }
    }

    /// Asks the service manager to start the daemon and waits for its answer.
    ///
    /// # Errors
    ///
    /// Fails when herrscher cannot be run, when the service manager refuses, for instance because the service is not installed, or when it does not answer in time.
    pub async fn start(&self) -> Result<(), LinkError> {
        let run = Command::new(&self.program)
            .args(["service", "restart"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .kill_on_drop(true)
            .output();
        let output = time::timeout(self.patience, run)
            .await
            .map_err(|_elapsed| LinkError::ServiceSilent {
                seconds: self.patience.as_secs(),
            })?
            .map_err(LinkError::Spawn)?;
        if output.status.success() {
            return Ok(());
        }
        Err(LinkError::ServiceRefused {
            detail: String::from_utf8_lossy(&output.stderr).trim().to_owned(),
        })
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use crate::error::FailureCode;
    use crate::scratch::Scratch;

    fn fake_herrscher(scratch: &Scratch, on_restart: &str) -> ServiceControl {
        let script = format!(
            "#!/bin/sh\n[ \"$*\" = \"service restart\" ] || {{ echo \"unexpected verb: $*\" >&2; exit 64; }}\n{on_restart}\n"
        );
        ServiceControl::herrscher(scratch.write("herrscher", &script, true))
    }

    #[tokio::test]
    async fn the_restart_verb_starts_the_daemon() {
        let scratch = Scratch::new("service-accepts");
        fake_herrscher(&scratch, "exit 0").start().await.unwrap();
    }

    #[tokio::test]
    async fn a_refusal_carries_the_error_output() {
        let scratch = Scratch::new("service-refuses");
        let control = fake_herrscher(&scratch, "echo 'unit not found' >&2; exit 5");
        match control.start().await {
            Err(LinkError::ServiceRefused { detail }) => assert_eq!(detail, "unit not found"),
            other => panic!("unexpected outcome: {other:?}"),
        }
    }

    #[tokio::test]
    async fn a_service_manager_that_never_answers_is_given_up_on() {
        let scratch = Scratch::new("service-silent");
        let control =
            fake_herrscher(&scratch, "exec sleep 30").with_patience(Duration::from_millis(200));
        let error = control.start().await.err();
        assert_eq!(
            error.map(|error| error.code()),
            Some(FailureCode::ServiceSilent)
        );
    }

    #[tokio::test]
    async fn a_missing_binary_is_reported_as_such() {
        let control = ServiceControl::herrscher("/nonexistent/herrscher");
        let error = control.start().await.err();
        assert_eq!(
            error.map(|error| error.code()),
            Some(FailureCode::ProxyMissing)
        );
    }
}
