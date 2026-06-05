use std::path::PathBuf;
use std::process::Command;

// ─── Find Python executable ──────────────────────────────────────────────────
fn find_python() -> Option<String> {
    for candidate in &["python", "python3", "py"] {
        if Command::new(candidate)
            .arg("--version")
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
        {
            return Some(candidate.to_string());
        }
    }
    None
}

// ─── Find save_outputs.py ────────────────────────────────────────────────────
fn find_script(app: &tauri::AppHandle) -> Option<PathBuf> {
    use tauri::Manager;
    let resource_dir = app.path().resource_dir().ok()?;

    for candidate in [
        resource_dir.join("python").join("save_outputs.py"),
        resource_dir.join("_up_").join("python").join("save_outputs.py"),
        std::env::current_exe().ok()
            .and_then(|p| p.parent().map(|d| d.join("python").join("save_outputs.py")))
            .unwrap_or_default(),
    ] {
        if candidate.exists() {
            return Some(candidate);
        }
    }
    None
}

// ─── Commands ────────────────────────────────────────────────────────────────

#[tauri::command]
fn ping_python() -> Result<String, String> {
    let python = find_python().ok_or("Python not found on PATH")?;
    let out = Command::new(&python)
        .arg("--version")
        .output()
        .map_err(|e| e.to_string())?;
    let version = format!(
        "{}{}",
        String::from_utf8_lossy(&out.stdout).trim(),
        String::from_utf8_lossy(&out.stderr).trim()
    );
    Ok(version.trim().to_string())
}

/// Native folder picker using Windows Shell dialog
#[tauri::command]
fn pick_output_folder() -> Result<String, String> {
    let script = "Add-Type -AssemblyName System.Windows.Forms; \
        $d = New-Object System.Windows.Forms.FolderBrowserDialog; \
        $d.Description = 'Choose output folder for redacted files'; \
        $d.ShowNewFolderButton = $true; \
        if ($d.ShowDialog() -eq 'OK') { $d.SelectedPath } else { '' }";

    let out = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script])
        .output()
        .map_err(|e| format!("PowerShell error: {}", e))?;

    let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if path.is_empty() {
        Err("No folder selected".to_string())
    } else {
        Ok(path)
    }
}

/// Open a folder in Windows Explorer
#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    Command::new("explorer")
        .arg(&path)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Invoke Python to save redacted outputs
#[tauri::command]
fn save_outputs(
    app: tauri::AppHandle,
    payload_json: String,
    output_dir: String,
) -> Result<String, String> {
    let python = find_python()
        .ok_or("Python not found. Install Python 3.8+ and add it to PATH.")?;

    let script = find_script(&app)
        .ok_or("save_outputs.py not found — ensure the python/ folder is alongside the app.")?;

    let tmp_dir      = std::env::temp_dir();
    let payload_file = tmp_dir.join("redaction_payload.json");
    let result_file  = tmp_dir.join("redaction_result.json");

    std::fs::write(&payload_file, &payload_json).map_err(|e| e.to_string())?;

    let output = Command::new(&python)
        .arg(&script)
        .arg("--payload")    .arg(&payload_file)
        .arg("--output-dir") .arg(&output_dir)
        .arg("--result")     .arg(&result_file)
        .output()
        .map_err(|e| format!("Failed to launch Python: {}", e))?;

    let _ = std::fs::remove_file(&payload_file);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        return Err(format!("Python error:\n{}{}", stderr, stdout));
    }

    let result = std::fs::read_to_string(&result_file)
        .unwrap_or_else(|_| r#"{"status":"ok","message":"Done"}"#.to_string());
    let _ = std::fs::remove_file(&result_file);
    Ok(result)
}

#[tauri::command]
fn install_python_deps() -> Result<String, String> {
    let python = find_python().ok_or("Python not found")?;
    let out = Command::new(&python)
        .args(["-m", "pip", "install", "Pillow", "openpyxl", "-q"])
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok("Dependencies installed".to_string())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

// ─── Entry point ─────────────────────────────────────────────────────────────
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            ping_python,
            pick_output_folder,
            open_folder,
            save_outputs,
            install_python_deps,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Redaction Studio");
}
