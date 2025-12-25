use serde_json::{Value, json};
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};

fn send_json(stdin: &mut impl Write, msg: &Value) {
    let line = serde_json::to_string(msg).expect("serialize json-rpc");
    writeln!(stdin, "{line}").expect("write stdin");
    stdin.flush().expect("flush stdin");
}

fn read_json_line(reader: &mut BufReader<impl std::io::Read>) -> Value {
    let mut line = String::new();
    let n = reader.read_line(&mut line).expect("read stdout");
    assert!(n > 0, "unexpected EOF on mcp stdout");
    serde_json::from_str(line.trim())
        .unwrap_or_else(|e| panic!("non-JSON output leaked to stdout: {line:?} ({e})"))
}

#[test]
fn mcp_stdio_protocol_and_confirmation_guard() {
    let bin = env!("CARGO_BIN_EXE_devday");
    let mut child = Command::new(bin)
        .arg("mcp")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("spawn devday mcp");

    let mut stdin = child.stdin.take().expect("stdin pipe");
    let stdout = child.stdout.take().expect("stdout pipe");
    let mut reader = BufReader::new(stdout);

    // 1. Initialize handshake
    send_json(
        &mut stdin,
        &json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-03-26",
                "capabilities": {},
                "clientInfo": { "name": "devday-test", "version": "0.1.0" }
            }
        }),
    );
    let init_resp = read_json_line(&mut reader);
    assert_eq!(init_resp["id"], 1);
    assert!(
        init_resp["result"]["capabilities"]["tools"].is_object(),
        "expected tools capability in initialize response: {init_resp}"
    );

    // 2. Initialized notification
    send_json(
        &mut stdin,
        &json!({
            "jsonrpc": "2.0",
            "method": "notifications/initialized"
        }),
    );

    // 3. List tools
    send_json(
        &mut stdin,
        &json!({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/list",
            "params": {}
        }),
    );
    let list_resp = read_json_line(&mut reader);
    assert_eq!(list_resp["id"], 2);
    let tools = list_resp["result"]["tools"]
        .as_array()
        .expect("tools array");
    let names: Vec<&str> = tools.iter().filter_map(|t| t["name"].as_str()).collect();
    assert_eq!(names.len(), 3, "expected 3 MCP tools, got {names:?}");
    assert!(names.contains(&"get_daily_summary"));
    assert!(names.contains(&"get_usage_stats"));
    assert!(names.contains(&"save_daily_reflection"));

    // 4. Confirmation guard must reject saving when user_confirmed=false
    send_json(
        &mut stdin,
        &json!({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "save_daily_reflection",
                "arguments": {
                    "date": "2027-01-01",
                    "content": "should not be written",
                    "user_confirmed": false
                }
            }
        }),
    );
    let call_resp = read_json_line(&mut reader);
    assert_eq!(call_resp["id"], 3);
    let text = call_resp["result"]["content"][0]["text"]
        .as_str()
        .expect("tool response text");
    let payload: Value = serde_json::from_str(text).expect("tool JSON text");
    assert_eq!(payload["saved"], false);
    assert_eq!(payload["reason"], "confirmation_required");

    // 5. Clean EOF shutdown
    drop(stdin);
    let status = child.wait().expect("wait devday mcp");
    assert!(status.success(), "devday mcp exited with {status}");
}
