use std::ffi::OsString;
use std::process::Stdio;

use tokio::process::Command;

use crate::error::LinkError;

/// The command that starts the herrscher service on this machine, or restarts it when it no longer answers.
#[derive(Debug, Clone)]
pub struct ServiceControl {
    program: OsString,
    leading: Vec<OsString>,
}

impl ServiceControl {
    /// The `service restart` verb of the herrscher binary found at `program`, which also starts a stopped service.
    pub fn herrscher(program: impl Into<OsString>) -> Self {
        Self {
            program: program.into(),
            leading: ["service", "restart"].map(OsString::from).to_vec(),
        }
    }

    #[cfg(test)]
    pub(crate) fn shell(script: &str) -> Self {
        Self {
            program: OsString::from("sh"),
            leading: ["-c", script, "sh"].map(OsString::from).to_vec(),
        }
    }

    /// Asks the service manager to start the daemon and waits for its answer.
    ///
    /// # Errors
    ///
    /// Fails when herrscher cannot be run or when the service manager refuses, for instance because the service is not installed.
    pub async fn start(&self) -> Result<(), LinkError> {
        let output = Command::new(&self.program)
            .args(&self.leading)
            .stdin(Stdio::null())
            .kill_on_drop(true)
            .output()
            .await
            .map_err(LinkError::Spawn)?;
        if output.status.success() {
            return Ok(());
        }
        Err(LinkError::ServiceRefused {
            detail: String::from_utf8_lossy(&output.stderr).trim().to_owned(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::FailureCode;

    #[tokio::test]
    async fn a_service_manager_that_accepts_starts_the_daemon() {
        let control = ServiceControl::shell("exit 0");
        control.start().await.unwrap();
    }

    #[tokio::test]
    async fn a_refusal_carries_the_error_output() {
        let control = ServiceControl::shell("echo 'unit not found' >&2; exit 5");
        match control.start().await {
            Err(LinkError::ServiceRefused { detail }) => assert_eq!(detail, "unit not found"),
            other => panic!("unexpected outcome: {other:?}"),
        }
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
