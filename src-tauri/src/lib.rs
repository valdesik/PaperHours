use tauri::menu::{MenuBuilder, SubmenuBuilder};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager};

#[derive(serde::Serialize)]
pub struct ActiveWindow {
    app: String,
    title: String,
}

#[cfg(target_os = "macos")]
#[tauri::command]
fn open_screen_recording_settings() -> Result<(), String> {
    std::process::Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
        .spawn()
        .or_else(|_| {
            std::process::Command::new("open")
                .arg("/System/Library/PreferencePanes/Security.prefPane")
                .spawn()
        })
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(not(target_os = "macos"))]
#[tauri::command]
fn open_screen_recording_settings() -> Result<(), String> {
    Ok(())
}

#[cfg(target_os = "macos")]
#[tauri::command]
fn get_active_window() -> Result<ActiveWindow, String> {
    use core_foundation::array::CFArray;
    use core_foundation::base::{CFType, TCFType};
    use core_foundation::dictionary::CFDictionary;
    use core_foundation::number::CFNumber;
    use core_foundation::string::CFString;
    use core_graphics::window::{
        kCGNullWindowID, kCGWindowListExcludeDesktopElements, kCGWindowListOptionOnScreenOnly,
        CGWindowListCopyWindowInfo,
    };

    let key_layer = CFString::new("kCGWindowLayer");
    let key_owner = CFString::new("kCGWindowOwnerName");
    let key_name = CFString::new("kCGWindowName");

    let mut app = String::new();
    let mut title = String::new();

    unsafe {
        let info = CGWindowListCopyWindowInfo(
            kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements,
            kCGNullWindowID,
        );
        if !info.is_null() {
            let arr = CFArray::<CFType>::wrap_under_create_rule(info as *mut _);

            for i in 0..arr.len() {
                let raw = arr.get(i).expect("invalid array index");
                let dict: CFDictionary<CFString, CFType> =
                    CFDictionary::wrap_under_get_rule(raw.as_CFTypeRef() as *const _);

                if let Some(layer_val) = dict.find(&key_layer) {
                    let num: CFNumber =
                        CFNumber::wrap_under_get_rule(layer_val.as_CFTypeRef() as *const _);
                    if let Some(layer) = num.to_i32() {
                        if layer != 0 {
                            continue;
                        }
                    }
                }

                app = dict
                    .find(&key_owner)
                    .map(|v| {
                        let s: CFString =
                            CFString::wrap_under_get_rule(v.as_CFTypeRef() as *const _);
                        s.to_string()
                    })
                    .unwrap_or_default();

                title = dict
                    .find(&key_name)
                    .map(|v| {
                        let s: CFString =
                            CFString::wrap_under_get_rule(v.as_CFTypeRef() as *const _);
                        s.to_string()
                    })
                    .unwrap_or_default();

                if !app.is_empty() {
                    break;
                }
            }
        }
    }

    Ok(ActiveWindow { app, title })
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn get_active_window() -> Result<ActiveWindow, String> {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;

    unsafe {
        use windows::Win32::UI::WindowsAndMessaging::{
            GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
        };
        use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION};
        use windows::Win32::System::ProcessStatus::GetModuleFileNameExW;

        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() {
            return Ok(ActiveWindow { app: String::new(), title: String::new() });
        }

        // Get window title
        let len = GetWindowTextLengthW(hwnd) as usize;
        let mut buf = vec![0u16; len + 1];
        GetWindowTextW(hwnd, &mut buf);
        let title = OsString::from_wide(&buf[..len]).to_string_lossy().to_string();

        // Get process name
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let app = if pid != 0 {
            if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                let mut name_buf = vec![0u16; 260];
                let n = GetModuleFileNameExW(handle, None, &mut name_buf) as usize;
                let path = OsString::from_wide(&name_buf[..n]).to_string_lossy().to_string();
                path.rsplit('\\').next().unwrap_or("").replace(".exe", "").to_string()
            } else {
                String::new()
            }
        } else {
            String::new()
        };

        Ok(ActiveWindow { app, title })
    }
}

#[cfg(target_os = "linux")]
#[tauri::command]
fn get_active_window() -> Result<ActiveWindow, String> {
    // Try xdotool (X11) — most common on Linux desktops
    let wid = std::process::Command::new("xdotool")
        .args(["getactivewindow"])
        .output()
        .map_err(|e| format!("xdotool not found: {e}"))?;

    let wid_str = String::from_utf8_lossy(&wid.stdout).trim().to_string();
    if wid_str.is_empty() {
        return Ok(ActiveWindow { app: String::new(), title: String::new() });
    }

    // Get window title
    let title_out = std::process::Command::new("xdotool")
        .args(["getactivewindow", "getwindowname"])
        .output()
        .unwrap_or_else(|_| wid.clone());
    let title = String::from_utf8_lossy(&title_out.stdout).trim().to_string();

    // Get WM_CLASS for app name
    let class_out = std::process::Command::new("xprop")
        .args(["-id", &wid_str, "WM_CLASS"])
        .output();
    let app = class_out
        .ok()
        .map(|o| {
            let s = String::from_utf8_lossy(&o.stdout).to_string();
            // WM_CLASS(STRING) = "phpstorm", "jetbrains-phpstorm"
            s.split('"')
                .nth(3)
                .or_else(|| s.split('"').nth(1))
                .unwrap_or("")
                .to_string()
        })
        .unwrap_or_default();

    Ok(ActiveWindow { app, title })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_active_window, open_screen_recording_settings])
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let app_menu = SubmenuBuilder::new(app, "PaperHours")
                .about(None)
                .separator()
                .services()
                .separator()
                .hide()
                .hide_others()
                .show_all()
                .separator()
                .quit()
                .build()?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .item(
                    &tauri::menu::MenuItem::with_id(app, "export_db", "Export Database...", true, Some("CmdOrCtrl+E"))?,
                )
                .item(
                    &tauri::menu::MenuItem::with_id(app, "import_db", "Import Database...", true, Some("CmdOrCtrl+I"))?,
                )
                .separator()
                .item(
                    &tauri::menu::MenuItem::with_id(app, "batch_pdf", "Export All as PDF...", true, None::<&str>)?,
                )
                .item(
                    &tauri::menu::MenuItem::with_id(app, "generate_invoice", "Generate Invoice...", true, None::<&str>)?,
                )
                .separator()
                .item(
                    &tauri::menu::MenuItem::with_id(app, "delete_all", "Delete All Timesheets...", true, None::<&str>)?,
                )
                .separator()
                .close_window()
                .build()?;

            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .undo()
                .redo()
                .separator()
                .cut()
                .copy()
                .paste()
                .select_all()
                .build()?;

            let lang_menu = SubmenuBuilder::new(app, "Language")
                .item(
                    &tauri::menu::MenuItem::with_id(app, "lang_en", "English", true, None::<&str>)?,
                )
                .item(
                    &tauri::menu::MenuItem::with_id(app, "lang_no", "Norsk", true, None::<&str>)?,
                )
                .build()?;

            let view_menu = SubmenuBuilder::new(app, "View")
                .fullscreen()
                .separator()
                .item(&lang_menu)
                .build()?;

            let window_menu = SubmenuBuilder::new(app, "Window")
                .minimize()
                .maximize()
                .separator()
                .close_window()
                .build()?;

            let menu = MenuBuilder::new(app)
                .item(&app_menu)
                .item(&file_menu)
                .item(&edit_menu)
                .item(&view_menu)
                .item(&window_menu)
                .build()?;

            app.set_menu(menu)?;

            let window = app.get_webview_window("main").unwrap();
            let window_clone = window.clone();

            app.on_menu_event(move |_app, event| {
                match event.id().as_ref() {
                    "export_db" => {
                        let _ = window_clone.emit("menu-event", "export_db");
                    }
                    "import_db" => {
                        let _ = window_clone.emit("menu-event", "import_db");
                    }
                    "batch_pdf" => {
                        let _ = window_clone.emit("menu-event", "batch_pdf");
                    }
                    "generate_invoice" => {
                        let _ = window_clone.emit("menu-event", "generate_invoice");
                    }
                    "delete_all" => {
                        let _ = window_clone.emit("menu-event", "delete_all");
                    }
                    "lang_en" => {
                        let _ = window_clone.emit("menu-event", "lang_en");
                    }
                    "lang_no" => {
                        let _ = window_clone.emit("menu-event", "lang_no");
                    }
                    _ => {}
                }
            });

            // Tray icon
            let _tray = TrayIconBuilder::new()
                .tooltip("PaperHours")
                .icon(app.default_window_icon().unwrap().clone())
                .on_tray_icon_event(|tray, event| {
                    if let tauri::tray::TrayIconEvent::Click { .. } = event {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
