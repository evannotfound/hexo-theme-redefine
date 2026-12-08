/**
 * Theme Redefine
 * welcome.js
 */
"use strict";

const { version } = require("../../package.json");
const http = require("http");
const https = require("https");
const semver = require("semver");
const { ensurePrefix } = require("../utils/log-prefix");
const cdnUrl = require("../utils/cdn-url");

hexo.on("ready", async () => {
  try {
    const response = await request("https://registry.npmjs.org/hexo-theme-redefine/latest");
    if (response.statusCode < 200 || response.statusCode > 299) {
      throw new Error(`HTTP ${response.statusCode}`);
    }
    const latest = JSON.parse(response.body)?.version;
    if (typeof latest !== "string" || !semver.valid(latest)) {
      throw new Error("npm returned an invalid version");
    }
    logInfo(latest);
    if (semver.gt(latest, version)) {
      hexo.log.warn(
        `\x1b[33m%s\x1b[0m`,
        ensurePrefix(`v${version} is outdated, please update to v${latest}!`),
      );
    }
  } catch (error) {
    logFailedInfo();
    hexo.log.warn(ensurePrefix(`Check latest version failed: ${error}`));
  }

  const cdn = hexo.theme.config.cdn;
  if (!cdn?.enable) return;

  await Promise.all(["js/build/main.js", "css/build/theme.css"].map(async (path) => {
    const label = `Configured CDN entry ${path} (v${version})`;
    try {
      const { statusCode } = await request(cdnUrl(cdn, path), "HEAD");
      if (statusCode >= 200 && statusCode <= 299) {
        hexo.log.info(ensurePrefix(`${label}: available from this build machine.`));
      } else if (statusCode === 404 || statusCode === 410) {
        hexo.log.warn(ensurePrefix(`${label}: missing (HTTP ${statusCode}).`));
      } else {
        hexo.log.warn(ensurePrefix(`${label}: unknown (HTTP ${statusCode}).`));
      }
    } catch (error) {
      hexo.log.warn(ensurePrefix(`${label}: unknown (${error.message}).`));
    }
  }));
});

function request(url, method = "GET") {
  let timer;
  return new Promise((resolve, reject) => {
    const transport = new URL(url).protocol === "http:" ? http : https;
    const req = transport.request(url, { method }, (response) => {
      response.on("error", reject);
      if (method === "HEAD" || response.statusCode < 200 || response.statusCode > 299) {
        resolve({ statusCode: response.statusCode });
        req.destroy();
        return;
      }
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => resolve({ statusCode: response.statusCode, body }));
    });
    req.on("error", reject);
    timer = setTimeout(() => req.destroy(new Error("Request timed out")), 3000);
    req.end();
  }).finally(() => clearTimeout(timer));
}

function logInfo(latest) {
  hexo.log.info(
    `
      +======================================================================================+
      |                                                                                      |
      |    _____ _   _ _____ __  __ _____   ____  _____ ____  _____ _____ ___ _   _ _____    |
      |   |_   _| | | | ____|  \\/  | ____| |  _ \\| ____|  _ \\| ____|  ___|_ _| \\ | | ____|   |
      |     | | | |_| |  _| | |\\/| |  _|   | |_) |  _| | | | |  _| | |_   | ||  \\| |  _|     |
      |     | | |  _  | |___| |  | | |___  |  _ <| |___| |_| | |___|  _|  | || |\\  | |___    |
      |     |_| |_| |_|_____|_|  |_|_____| |_| \\_\\_____|____/|_____|_|   |___|_| \\_|_____|   |
      |                                                                                      |
      |                            current v${version}  latest v${latest}                             |
      |                  https://github.com/EvanNotFound/hexo-theme-redefine                 |
      +======================================================================================+
                      `,
  );
}

function logFailedInfo() {
  hexo.log.info(
    `
      +======================================================================================+
      |                                                                                      |
      |    _____ _   _ _____ __  __ _____   ____  _____ ____  _____ _____ ___ _   _ _____    |
      |   |_   _| | | | ____|  \\/  | ____| |  _ \\| ____|  _ \\| ____|  ___|_ _| \\ | | ____|   |
      |     | | | |_| |  _| | |\\/| |  _|   | |_) |  _| | | | |  _| | |_   | ||  \\| |  _|     |
      |     | | |  _  | |___| |  | | |___  |  _ <| |___| |_| | |___|  _|  | || |\\  | |___    |
      |     |_| |_| |_|_____|_|  |_|_____| |_| \\_\\_____|____/|_____|_|   |___|_| \\_|_____|   |
      |                                                                                      |
      |                        current v${version}  fetch latest failed                           |
      |                  https://github.com/EvanNotFound/hexo-theme-redefine                 |
      +======================================================================================+
       `,
  );
}
