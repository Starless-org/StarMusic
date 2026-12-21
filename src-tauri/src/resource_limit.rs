//! Development only: run the app as if the machine were a weaker one.
//!
//! A profile limits two things, because neither alone looks like a slow PC. The
//! **throttle** is DevTools' own CPU slowdown, asked of the webview: it makes the
//! interface's thread slow, which is where a lag shows. The **cores** are the
//! process affinity of the app and of every process under it (WebView2 draws in
//! its own), which makes rendering, Rust and the audio share what is left.
//!
//! **The slowdown is not free of cost to the rest of the machine.** DevTools makes
//! the webview slow by keeping a thread of its renderer busy: measured, a blank
//! page burns a whole core under the throttle and 0% without it. On two cores
//! that leaves one for everything else, and the audio —which a real slow PC would
//! not have starved— started to stutter. So while a profile is on, the app runs a
//! step above normal priority and its audio wins against that thread.
//!
//! What it does not do is take the graphics card away: that is a launch argument
//! of the webview (`--disable-gpu`) and cannot change while it runs.

use std::collections::HashSet;

use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{
    ABOVE_NORMAL_PRIORITY_CLASS, GetCurrentProcess, GetProcessAffinityMask, NORMAL_PRIORITY_CLASS,
    OpenProcess, PROCESS_SET_INFORMATION, SetPriorityClass, SetProcessAffinityMask,
};
use windows::core::{HSTRING, w};

/// The slowdown and how many logical processors are left, `None` for all.
fn limits(profile: &str) -> Option<(u32, Option<u32>)> {
    match profile {
        "normal" => Some((1, None)),
        "low" => Some((4, Some(4))),
        "very_low" => Some((6, Some(2))),
        _ => None,
    }
}

/// The first `cores` processors of `system`, or all of them.
fn mask_of(system: usize, cores: Option<u32>) -> usize {
    let Some(cores) = cores else { return system };
    let mut left = system;
    let mut mask = 0;
    for _ in 0..cores {
        let lowest = left & left.wrapping_neg();
        mask |= lowest;
        left ^= lowest;
    }
    mask
}

pub fn apply(window: &tauri::WebviewWindow, profile: &str) -> Result<(), String> {
    let (rate, cores) = limits(profile).ok_or_else(|| format!("perfil desconocido: {profile}"))?;
    set_affinity(cores)?;
    set_priority(rate > 1)?;
    throttle(window, rate)?;
    log::info!("recursos: perfil {profile}, CPU {rate}x más lenta");
    Ok(())
}

/// Above normal while the throttle spins a renderer thread, normal again without it.
fn set_priority(limited: bool) -> Result<(), String> {
    let class = if limited { ABOVE_NORMAL_PRIORITY_CLASS } else { NORMAL_PRIORITY_CLASS };
    // SAFETY: the pseudo-handle of the current process needs no closing.
    unsafe { SetPriorityClass(GetCurrentProcess(), class) }.map_err(|error| error.to_string())
}

fn throttle(window: &tauri::WebviewWindow, rate: u32) -> Result<(), String> {
    window
        .with_webview(move |webview| {
            // SAFETY: `with_webview` runs this on the thread that owns the
            // webview, which is where its COM interfaces have to be called.
            let asked = unsafe {
                webview.controller().CoreWebView2().and_then(|core| {
                    let done = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                        |result, _| {
                            if let Err(error) = result {
                                log::warn!("recursos: el webview rechazó el freno: {error}");
                            }
                            Ok(())
                        },
                    ));
                    core.CallDevToolsProtocolMethod(
                        w!("Emulation.setCPUThrottlingRate"),
                        &HSTRING::from(format!("{{\"rate\":{rate}}}")),
                        &done,
                    )
                })
            };
            if let Err(error) = asked {
                log::warn!("recursos: no se pudo frenar el webview: {error}");
            }
        })
        .map_err(|error| error.to_string())
}

fn set_affinity(cores: Option<u32>) -> Result<(), String> {
    let (mut process, mut system) = (0usize, 0usize);
    // SAFETY: both pointers are to locals, and the pseudo-handle needs no close.
    unsafe { GetProcessAffinityMask(GetCurrentProcess(), &mut process, &mut system) }
        .map_err(|error| error.to_string())?;
    let mask = mask_of(system, cores);

    // The app first, so a process born in the middle of this inherits the mask.
    // SAFETY: as above.
    unsafe { SetProcessAffinityMask(GetCurrentProcess(), mask) }
        .map_err(|error| error.to_string())?;
    for id in descendants(std::process::id())? {
        // A child may have exited since the snapshot: that is not a failure.
        // SAFETY: the handle is closed right after its only use.
        unsafe {
            if let Ok(child) = OpenProcess(PROCESS_SET_INFORMATION, false, id) {
                if let Err(error) = SetProcessAffinityMask(child, mask) {
                    log::warn!("recursos: el proceso {id} no aceptó el límite: {error}");
                }
                close(child);
            }
        }
    }
    Ok(())
}

fn close(handle: HANDLE) {
    // SAFETY: only called with a handle this module opened and no longer uses.
    let _ = unsafe { CloseHandle(handle) };
}

/// Every process under `root`: WebView2's browser, renderer and GPU processes.
fn descendants(root: u32) -> Result<Vec<u32>, String> {
    // SAFETY: the snapshot is closed below, and `entry` declares its own size.
    let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) }
        .map_err(|error| error.to_string())?;
    let mut entry = PROCESSENTRY32W {
        dwSize: size_of::<PROCESSENTRY32W>() as u32,
        ..Default::default()
    };
    let mut pairs = Vec::new();
    // SAFETY: `snapshot` is open and `entry` is a valid, sized buffer.
    let mut more = unsafe { Process32FirstW(snapshot, &mut entry) }.is_ok();
    while more {
        pairs.push((entry.th32ProcessID, entry.th32ParentProcessID));
        // SAFETY: as above.
        more = unsafe { Process32NextW(snapshot, &mut entry) }.is_ok();
    }
    close(snapshot);
    Ok(under(root, &pairs))
}

/// `pairs` are `(process, parent)`.
fn under(root: u32, pairs: &[(u32, u32)]) -> Vec<u32> {
    let mut seen = HashSet::from([root]);
    let mut found = Vec::new();
    let mut parents = vec![root];
    while let Some(parent) = parents.pop() {
        for &(id, of) in pairs {
            if of == parent && seen.insert(id) {
                found.push(id);
                parents.push(id);
            }
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::{mask_of, under};

    #[test]
    fn a_limit_takes_the_first_processors_there_are() {
        assert_eq!(mask_of(0b1111_1111, Some(2)), 0b11);
        assert_eq!(mask_of(0b1010_1000, Some(2)), 0b0010_1000);
        assert_eq!(mask_of(0b11, Some(4)), 0b11);
        assert_eq!(mask_of(0b1111, None), 0b1111);
    }

    #[test]
    fn grandchildren_count_and_strangers_do_not() {
        let mut found = under(1, &[(2, 1), (3, 2), (4, 9), (1, 3)]);
        found.sort_unstable();
        assert_eq!(found, vec![2, 3]);
    }
}
