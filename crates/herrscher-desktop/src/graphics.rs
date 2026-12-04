use std::process::ExitCode;

#[cfg(target_os = "linux")]
pub(crate) fn relaunch_with_safe_renderer() -> Option<ExitCode> {
    use std::env;
    use std::path::Path;
    use std::process::Command;

    const DMABUF_SWITCH: &str = "WEBKIT_DISABLE_DMABUF_RENDERER";
    const NVIDIA_DRIVER: &str = "/proc/driver/nvidia/version";

    if env::var_os(DMABUF_SWITCH).is_some() || !Path::new(NVIDIA_DRIVER).exists() {
        return None;
    }
    let executable = env::current_exe().ok()?;
    let status = Command::new(executable)
        .args(env::args_os().skip(1))
        .env(DMABUF_SWITCH, "1")
        .status()
        .ok()?;
    let code = status
        .code()
        .and_then(|code| u8::try_from(code).ok())
        .map_or(ExitCode::FAILURE, ExitCode::from);
    Some(code)
}

#[cfg(not(target_os = "linux"))]
pub(crate) fn relaunch_with_safe_renderer() -> Option<ExitCode> {
    None
}
