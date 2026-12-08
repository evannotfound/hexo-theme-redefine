"use strict";

const { version } = require("../../package.json");

module.exports = function cdnUrl(cdn, path) {
  const providers = {
    zstatic: "https://s4.zstatic.net/ajax/libs/hexo-theme-redefine/:version/:path",
    cdnjs: "https://cdnjs.cloudflare.com/ajax/libs/hexo-theme-redefine/:version/:path",
    unpkg: "https://unpkg.com/hexo-theme-redefine@:version/source/:path",
    jsdelivr: "https://cdn.jsdelivr.net/npm/hexo-theme-redefine@:version/source/:path",
    aliyun: "https://evan.beee.top/projects/hexo-theme-redefine@:version/source/:path",
    npmmirror: "https://registry.npmmirror.com/hexo-theme-redefine/:version/files/source/:path",
    custom: cdn.custom_url,
  };
  const base = providers[cdn.provider] || providers.npmmirror;
  return base.replace(":version", version).replace(":path", path);
};
