// Cloudflare Web Analytics. Public site tokens identify the two studio sites.
window.addEventListener("load", () => {
  const tokens = {
    "piyushjaiswal94.github.io": "8e1461bad77c472189210209f1709312",
    "gloria-iesu-studio-backup.pages.dev": "52a6e1060a5948069cebbf35b79a8873"
  };
  const token = tokens[location.hostname];
  if (!token || document.querySelector('script[src*="cloudflareinsights.com/beacon"]')) return;
  const beacon = document.createElement("script");
  beacon.type = "module";
  beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
  beacon.dataset.cfBeacon = JSON.stringify({token});
  document.head.append(beacon);
});
