"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const https = require("https");
const os = require("os");
const path = require("path");

const pkg = require("../package.json");
const REPO = "rizqinrr/devday";

function resolveTarget() {
  const { platform, arch } = process;
  if (platform === "win32" && arch === "x64") {
    return { target: "x86_64-pc-windows-msvc", ext: "zip", bin: "devday.exe" };
  }
  if (platform === "linux" && arch === "x64") {
    return { target: "x86_64-unknown-linux-gnu", ext: "tar.gz", bin: "devday" };
  }
  if (platform === "darwin" && arch === "arm64") {
    return { target: "aarch64-apple-darwin", ext: "tar.gz", bin: "devday" };
  }
  if (platform === "darwin" && arch === "x64") {
    return { target: "x86_64-apple-darwin", ext: "tar.gz", bin: "devday" };
  }
  throw new Error(`Unsupported platform: ${platform}/${arch}`);
}

function download(url, dest, redirects = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "@rizqinrr/devday-installer" } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          if (redirects <= 0) return reject(new Error("Too many redirects"));
          res.resume();
          return resolve(download(res.headers.location, dest, redirects - 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} while downloading ${url}`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
        file.on("error", reject);
      })
      .on("error", reject);
  });
}

async function ensureBinary() {
  const { target, ext, bin } = resolveTarget();
  const outDir = path.join(os.homedir(), ".devday", "bin", pkg.version);
  const binPath = path.join(outDir, bin);
  if (fs.existsSync(binPath)) return binPath;

  const archive = `devday-${target}.${ext}`;
  const tag = `v${pkg.version}`;
  const url = `https://github.com/${REPO}/releases/download/${tag}/${archive}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devday-npm-"));
  const archivePath = path.join(tmpDir, archive);

  try {
    await download(url, archivePath);
    fs.mkdirSync(outDir, { recursive: true });

    if (ext === "zip") {
      execFileSync(
        "powershell",
        [
          "-NoProfile",
          "-Command",
          `Expand-Archive -Path '${archivePath}' -DestinationPath '${outDir}' -Force`,
        ],
        { stdio: "inherit" }
      );
    } else {
      execFileSync("tar", ["-xzf", archivePath, "-C", outDir], { stdio: "inherit" });
      fs.chmodSync(binPath, 0o755);
    }
    return binPath;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

module.exports = { ensureBinary };

if (require.main === module) {
  ensureBinary().catch((err) => {
    console.error(`[devday] Failed to download prebuilt binary: ${err.message}`);
    console.error(
      "You can also install directly via https://rizqinrr.github.io/devday/docs/#installation"
    );
    process.exit(1);
  });
}
