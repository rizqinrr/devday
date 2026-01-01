#!/usr/bin/env node
"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const pkg = require("../package.json");
const { ensureBinary } = require("../scripts/install");

const binName = process.platform === "win32" ? "devday.exe" : "devday";
const binPath = path.join(os.homedir(), ".devday", "bin", pkg.version, binName);

async function run() {
  if (!fs.existsSync(binPath)) {
    await ensureBinary();
  }
  const res = spawnSync(binPath, process.argv.slice(2), { stdio: "inherit" });
  if (res.error) {
    console.error(res.error.message);
    process.exit(1);
  }
  process.exit(res.status ?? 0);
}

run().catch((err) => {
  console.error(
    `devday binary unavailable (${err.message}). Install directly via https://rizqinrr.github.io/devday/docs/#installation`
  );
  process.exit(1);
});
