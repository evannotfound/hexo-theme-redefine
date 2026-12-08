import fs from "node:fs";

// The read-only cache travels with the artifact, not a remote storage binding.
fs.cpSync(".open-next/cache", ".open-next/assets/cdn-cgi/_next_cache", {
  recursive: true,
});
