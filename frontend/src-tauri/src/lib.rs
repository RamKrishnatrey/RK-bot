use std::net::{SocketAddr, TcpStream};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Manager, RunEvent};
use tauri_plugin_shell::{process::CommandChild, ShellExt};

struct BackendProcess(Mutex<Option<CommandChild>>);

fn backend_is_already_running() -> bool {
    let address: SocketAddr = "127.0.0.1:8765".parse().expect("valid backend address");
    TcpStream::connect_timeout(&address, Duration::from_millis(350)).is_ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(BackendProcess(Mutex::new(None)))
        .setup(|app| {
            if !backend_is_already_running() {
                match app.shell().sidecar("binaries/rkbot-backend").and_then(|command| command.spawn()) {
                    Ok((_events, child)) => {
                        *app.state::<BackendProcess>().0.lock().unwrap() = Some(child);
                        eprintln!("RKbot backend sidecar started.");
                    }
                    Err(error) => {
                        eprintln!("RKbot backend sidecar failed to start: {error}");
                    }
                }
            } else {
                eprintln!("RKbot backend already running; reusing local service.");
            }
            Ok(())
        });

    builder
        .build(tauri::generate_context!())
        .expect("error while building RKbot")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(state) = app.try_state::<BackendProcess>() {
                    if let Some(child) = state.0.lock().unwrap().take() {
                        let _ = child.kill();
                    }
                }
            }
        });
}
