#!/usr/bin/env node
"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const binName = process.platform === "win32" ? "devday.exe" : "devday";
const binPath = path.join(__dirname, "native", binName);

if (!fs.existsSync(binPath)) {
  console.error(
    "devday binary not found. Reinstall with 'npm i -g @rizqinrr/devday' or run the OS installer from https://rizqinrr.github.io/devday/docs/"
  );
  process.exit(1);
}

const res = spawnSync(binPath, process.argv.slice(2), { stdio: "inherit" });
if (res.error) {
  console.error(res.error.message);
  process.exit(1);
}
process.exit(res.status ?? 0);
