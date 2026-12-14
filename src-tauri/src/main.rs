#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex, Weak,
};
type ChildHandle = Mutex<Option<std::process::Child>>;
static SESSIONS: Mutex<Vec<Weak<ChildHandle>>> = Mutex::new(Vec::new());
static CLOSING: AtomicBool = AtomicBool::new(false);

fn stop_local_connections() {
    CLOSING.store(true, Ordering::SeqCst);
    if let Ok(list) = SESSIONS.lock() {
        for s in list.iter().filter_map(Weak::upgrade) {
            if let Ok(mut guard) = s.lock() {
                if let Some(mut proc) = guard.take() {
                    let _ = proc.kill();
                    let _ = proc.wait();
                }
            }
        }
    }
}
use std::{
    io::Write,
    os::windows::process::CommandExt,
    process::{Command, Stdio},
    time::{Duration, Instant},
};
const HIDDEN: u32 = 0x08000000;

fn lab_alias() -> &'static str {
    let wifi = Command::new("netsh.exe")
        .args(["wlan", "show", "interfaces"])
        .creation_flags(HIDDEN)
        .output();
    if let Ok(out) = wifi {
        if let Some(ssid) = String::from_utf8_lossy(&out.stdout)
            .lines()
            .find_map(|line| {
                line.split_once(':')
                    .and_then(|(k, v)| (k.trim() == "SSID").then_some(v.trim()))
            })
        {
            return if ssid == "WiFi_609" {
                "lab-zht-wifi"
            } else {
                "lab-zht"
            };
        }
    }
    // Windows can withhold WLAN details when location permissions are disabled.
    let active=Command::new("powershell.exe")
        .args(["-NoProfile","-NonInteractive","-Command",r#"if (Get-NetConnectionProfile | Where-Object { $_.Name -match '^WiFi_609( [0-9]+)?$' }) { 'wifi' }"#])
        .creation_flags(HIDDEN).output();
    if active.is_ok_and(|o| String::from_utf8_lossy(&o.stdout).trim() == "wifi") {
        "lab-zht-wifi"
    } else {
        "lab-zht"
    }
}

// Only issue a fixed remote command. The household instruction is JSON on stdin.
const REQUEST: &str = r#"test "$(whoami)@$(hostname)" = "zht@dell" && python3 -c 'import json,sys,urllib.request as u
d=sys.stdin.buffer.read()
if not d:
    names=[m["name"] for m in json.load(u.urlopen("http://127.0.0.1:11434/api/tags",timeout=3))["models"]]
    print("ready" if "qwen3.8:latest" in names else "absent")
else:
    r=u.Request("http://127.0.0.1:11434/api/chat",data=d,headers={"Content-Type":"application/json"})
    print(json.load(u.urlopen(r,timeout=13))["message"]["content"])'"#;

fn execute(text: Option<String>) -> Result<String, String> {
    let query = text.is_some();
    let alias = lab_alias();
    if CLOSING.load(Ordering::SeqCst) {
        return Err("正在关闭".into());
    }
    let mut p = Command::new("ssh.exe")
        .creation_flags(HIDDEN)
        .args([
            "-T",
            "-o",
            "BatchMode=yes",
            "-o",
            "ConnectTimeout=5",
            "-o",
            "StrictHostKeyChecking=yes",
            "-o",
            "ClearAllForwardings=yes",
            alias,
            REQUEST,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "本地模式")?;
    if let Some(mut input) = p.stdin.take() {
        if let Some(t) = text {
            let data = json!({
                "model":"qwen3.8:latest","stream":false,"think":false,"keep_alive":"2m",
                "options":{"temperature":0.0,"num_ctx":2048,"num_predict":140},
                "format":{"type":"object","properties":{"tasks":{"type":"array","items":{"type":"string","enum":["water","meal","tidy","remote","book","toy"]},"maxItems":6}},"required":["tasks"]},
                "messages":[{"role":"system","content":"你是住宅仿真任务规划器。仅用 JSON 输出用户肯定要求的任务编号数组 tasks，按先后排序。water 从冰箱取一瓶水送书房，meal 收空盘并擦餐桌，tidy 整理客厅所有遥控器书玩具，remote 只收遥控器，book 只把书放到书房书架，toy 只收玩具。排除否定要求，若要求有例外要改用单项。禁止添加未要求的任务。文件、饮料不会自动移动。不支持的动作或仅聊天则空数组。"},{"role":"user","content":t}]
            });
            let _ = input.write_all(data.to_string().as_bytes());
        }
    }
    let start = Instant::now();
    let holder = Arc::new(Mutex::new(Some(p)));
    {
        let mut list = SESSIONS.lock().map_err(|_| "连接异常")?;
        list.retain(|e| e.strong_count() > 0);
        list.push(Arc::downgrade(&holder));
    }
    let proc = loop {
        let mut lock = holder.lock().map_err(|_| "连接中断")?;
        let p = lock.as_mut().ok_or("连接结束")?;
        if p.try_wait().map_err(|_| "连接中断")?.is_some() {
            break lock.take().ok_or("连接中断")?;
        }
        if CLOSING.load(Ordering::SeqCst)
            || start.elapsed() > Duration::from_secs(if query { 15 } else { 7 })
        {
            let _ = p.kill();
            let _ = p.wait();
            return Err("连接超时".into());
        }
        drop(lock);
        std::thread::sleep(Duration::from_millis(80))
    };
    let result = proc.wait_with_output().map_err(|_| "未连接")?;
    let s = String::from_utf8_lossy(&result.stdout).trim().to_string();
    if !result.status.success() {
        return Err("未连接".into());
    }
    if !query {
        return if s == "ready" {
            Ok(alias.to_string())
        } else {
            Err("未连接".into())
        };
    }
    let plan: Value = serde_json::from_str(&s).map_err(|_| "指令未识别")?;
    Ok(plan["tasks"].to_string())
}

#[tauri::command]
async fn lab(text: Option<String>) -> Result<String, String> {
    if text.as_ref().is_some_and(|t| t.len() > 1024) {
        return Err("指令太长".into());
    }
    tauri::async_runtime::spawn_blocking(move || execute(text))
        .await
        .map_err(|_| "未连接")?
}

fn main() {
    tauri::Builder::default()
        .on_window_event(|_, ev| {
            if matches!(ev, tauri::WindowEvent::CloseRequested { .. }) {
                stop_local_connections()
            }
        })
        .invoke_handler(tauri::generate_handler![lab])
        .run(tauri::generate_context!())
        .expect("desktop");
}
#[cfg(test)]
mod tests {
    #[test]
    #[ignore]
    fn connection() {
        println!("{:?}", super::execute(None).unwrap());
        let plan = super::execute(Some("先清理餐桌，接着去书房送水，不要动客厅。".into())).unwrap();
        assert_eq!(plan, r#"["meal","water"]"#)
    }
}
