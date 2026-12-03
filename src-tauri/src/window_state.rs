//! Desktop placement belongs to the machine, not the webview's storage origin.
use std::{
    fs,
    sync::{Mutex, mpsc},
    time::Duration,
};
use tauri::{Manager, PhysicalPosition, PhysicalSize};

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize)]
struct Placement {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

struct State {
    placement: Mutex<Option<Placement>>,
    changed: mpsc::Sender<()>,
}

fn path() -> Option<std::path::PathBuf> {
    crate::paths::data_local_dir().map(|base| base.join(crate::paths::APP_DIR).join("window.json"))
}

static WRITE: Mutex<()> = Mutex::new(());
fn save(value: &Placement) {
    let Some(path) = path() else { return };
    let _guard = WRITE.lock().unwrap_or_else(|e| e.into_inner());
    let result = (|| -> Result<(), Box<dyn std::error::Error>> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let temporary = path.with_extension("json.tmp");
        fs::write(&temporary, serde_json::to_vec(value)?)?;
        fs::rename(temporary, path)?;
        Ok(())
    })();
    if let Err(error) = result {
        log::warn!("no se pudo guardar la ventana: {error}");
    }
}

// Keep the whole window reachable when a screen is disconnected or its
// resolution changes. Negative desktop coordinates are valid on a left monitor.
fn fit(value: &Placement, monitors: &[(i32, i32, u32, u32)]) -> Option<Placement> {
    let &(x, y, width, height) = monitors.iter().min_by_key(|&&(x, y, w, h)| {
        let cx = i64::from(value.x) + i64::from(value.width) / 2;
        let cy = i64::from(value.y) + i64::from(value.height) / 2;
        let dx = cx - cx.clamp(i64::from(x), i64::from(x) + i64::from(w));
        let dy = cy - cy.clamp(i64::from(y), i64::from(y) + i64::from(h));
        dx * dx + dy * dy
    })?;
    let w = value.width.max(768).min(width);
    let h = value.height.max(600).min(height);
    Some(Placement {
        x: value.x.clamp(x, x.saturating_add((width - w) as i32)),
        y: value.y.clamp(y, y.saturating_add((height - h) as i32)),
        width: w,
        height: h,
        maximized: value.maximized,
    })
}

pub fn init(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let saved = path()
        .and_then(|p| fs::read(p).ok())
        .and_then(|bytes| serde_json::from_slice::<Placement>(&bytes).ok());
    let restored = window.available_monitors().ok().and_then(|monitors| {
        let areas = monitors
            .iter()
            .map(|m| {
                let area = m.work_area();
                (
                    area.position.x,
                    area.position.y,
                    area.size.width,
                    area.size.height,
                )
            })
            .collect::<Vec<_>>();
        saved.as_ref().and_then(|value| fit(value, &areas))
    });
    if let Some(value) = &restored {
        let _ = window.set_size(PhysicalSize::new(value.width, value.height));
        let _ = window.set_position(PhysicalPosition::new(value.x, value.y));
        if value.maximized {
            let _ = window.maximize();
        }
    }
    let initial = restored.or_else(|| {
        let position = window.outer_position().ok()?;
        let size = window.inner_size().ok()?;
        Some(Placement {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            maximized: false,
        })
    });
    let (changed, receiver) = mpsc::channel::<()>();
    app.manage(State {
        placement: Mutex::new(initial),
        changed,
    });
    let handle = app.clone();
    std::thread::spawn(move || {
        while receiver.recv().is_ok() {
            // Moving/resizing can emit hundreds of events. Disk sees the final
            // placement after an idle gap; closing also flushes synchronously.
            while receiver.recv_timeout(Duration::from_millis(300)).is_ok() {}
            // Read the current cache under its lock, so a delayed worker cannot
            // overwrite a newer placement already flushed by CloseRequested.
            flush(&handle);
        }
    });
}

pub fn event(window: &tauri::Window, event: &tauri::WindowEvent) {
    if window.label() != "main" {
        return;
    }
    if !matches!(
        event,
        tauri::WindowEvent::Moved(_)
            | tauri::WindowEvent::Resized(_)
            | tauri::WindowEvent::CloseRequested { .. }
    ) {
        return;
    }
    let Some(state) = window.app_handle().try_state::<State>() else {
        return;
    };
    if window.is_minimized().unwrap_or(true) {
        return;
    }
    let Ok(maximized) = window.is_maximized() else {
        return;
    };
    let mut saved = state.placement.lock().unwrap_or_else(|e| e.into_inner());
    if maximized {
        // Never replace the restore rectangle with the maximized dimensions.
        if let Some(value) = saved.as_mut() {
            value.maximized = true;
        }
    } else if let (Ok(position), Ok(size)) = (window.outer_position(), window.inner_size()) {
        if size.width == 0 || size.height == 0 {
            return;
        }
        *saved = Some(Placement {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            maximized: false,
        });
    }
    if let Some(value) = saved.as_ref() {
        let _ = state.changed.send(());
        if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
            save(value);
        }
    }
}

pub fn flush(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<State>() {
        let saved = state.placement.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(value) = saved.as_ref() {
            save(value);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restores_a_window_on_a_monitor_left_of_primary() {
        let value = Placement {
            x: -1800,
            y: 80,
            width: 1200,
            height: 800,
            maximized: true,
        };
        let result = fit(&value, &[(-1920, 0, 1920, 1040), (0, 0, 1920, 1040)]).unwrap();
        assert_eq!(
            (result.x, result.y, result.width, result.height),
            (-1800, 80, 1200, 800)
        );
        assert!(result.maximized);
    }
    #[test]
    fn disconnected_monitor_and_smaller_resolution_keep_window_reachable() {
        let value = Placement {
            x: 3000,
            y: -900,
            width: 2400,
            height: 1400,
            maximized: false,
        };
        let result = fit(&value, &[(0, 0, 1280, 720)]).unwrap();
        assert_eq!(
            (result.x, result.y, result.width, result.height),
            (0, 0, 1280, 720)
        );
        assert!(fit(&value, &[]).is_none());
    }
}
