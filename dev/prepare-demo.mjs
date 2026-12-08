import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function prepareDemo(
  source = path.join(root, "dev/site/public"),
  destination = path.join(root, "dev/site/.cloudflare/static"),
) {
  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(destination, { recursive: true });
  fs.cpSync(source, destination, {
    recursive: true,
    filter(file) {
      const stat = fs.lstatSync(file);
      if (!stat.isDirectory() && !stat.isFile()) {
        throw new Error(`Demo artifacts must contain only regular files: ${file}`);
      }
      return !["_headers", "_redirects", ".assetsignore", ".wrangler", "_worker.js"]
        .includes(path.basename(file));
    },
  });
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  prepareDemo(process.argv[2]);
}
