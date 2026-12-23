use std::sync::Mutex;
use tauri::{Manager, RunEvent};
use tauri_plugin_shell::{process::CommandChild, ShellExt};

struct BackendProcess(Mutex<Option<CommandChild>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(BackendProcess(Mutex::new(None)))
        .setup(|app| {
            if !cfg!(debug_assertions) {
                let (_events, child) = app
                    .shell()
                    .sidecar("binaries/rkbot-backend")?
                    .spawn()?;
                *app.state::<BackendProcess>().0.lock().unwrap() = Some(child);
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
