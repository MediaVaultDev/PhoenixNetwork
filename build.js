const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function walkJs(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walkJs(full));
    else if (ent.isFile() && ent.name.endsWith(".js")) out.push(full);
  }
  return out;
}

function assetDataUri(relPath, mime = "image/png") {
  try {
    if (!fs.existsSync(relPath)) return relPath;
    const b64 = fs.readFileSync(relPath).toString("base64");
    return `data:${mime};base64,${b64}`;
  } catch (_) {
    return relPath;
  }
}

const version = (fs.existsSync("VERSION") ? fs.readFileSync("VERSION", "utf8") : "0.5.0").trim();
const htmlRaw = fs.readFileSync("index.html", "utf8");
const cssRaw = fs.readFileSync("src/styles/theme.css", "utf8");
const jsFiles = walkJs("src");

const modulesMap = {};
for (const f of jsFiles) {
  const rel = "./" + f.split(path.sep).join("/");
  let code = fs.readFileSync(f, "utf8");
  code = code.replace(/(from\s+["'])(\.[^"'?]+)(\?v=[^"']+)?(["'])/g, (_, a, p, _q, b) => {
    const resolved = "./" + path.posix.normalize(path.posix.join(path.posix.dirname(rel), p));
    return a + resolved + b;
  });
  code = code.replace(/export\s+default\s+/g, "const __default__ = ");
  code = code.replace(/export\s+async\s+function\s+([a-zA-Z0-9_$]+)/g, "async function $1");
  code = code.replace(/export\s+function\s+([a-zA-Z0-9_$]+)/g, "function $1");
  code = code.replace(/export\s+(const|let|var)\s+([a-zA-Z0-9_$]+)/g, "$1 $2");
  const aliasPairs = [];
  code = code.replace(/export\s*\{([^}]+)\}\s*;?/g, (_, inner) => {
    inner.split(",").map(s => s.trim()).filter(Boolean).forEach(part => {
      const m = part.split(/\s+as\s+/);
      if (m.length === 2) aliasPairs.push(m[1].trim() + ": " + m[0].trim());
    });
    return "";
  });
  if (aliasPairs.length) code += "\nconst __aliases__ = {" + aliasPairs.join(", ") + "};";
  modulesMap[rel] = code;
}

const bundleBoot = `
(function(){
  window.__PHX_STANDALONE__ = true;
  const __mods = ${JSON.stringify(modulesMap)};
  const __cache = {};
  function __req(id) {
    if (__cache[id]) return __cache[id];
    const src = __mods[id];
    if (!src) throw new Error("Module not found: " + id);
    const transformed = src
      .replace(/import\\s+\\{([^}]+)\\}\\s+from\\s+["']([^"']+)["']\\s*;?/g, (_, names, dep) => {
        const mapped = names.split(",").map(s => s.trim()).filter(Boolean).map(part => {
          const m = part.split(/\\s+as\\s+/);
          return m.length === 2 ? m[0].trim() + ": " + m[1].trim() : part;
        }).join(", ");
        return "const {" + mapped + "} = __req(" + JSON.stringify(dep) + ");";
      });
    const exportNames = [...src.matchAll(/^(?:export\\s+)?(?:async\\s+)?function\\s+([a-zA-Z0-9_$]+)|^(?:export\\s+)?(?:const|let|var)\\s+([a-zA-Z0-9_$]+)/gm)]
      .map(m => m[1] || m[2]).filter(Boolean);
    const hasAliases = /const __aliases__ =/.test(src);
    const tail = "\\nreturn Object.assign({" + exportNames.join(",") + "}, " + (hasAliases ? "__aliases__" : "{}") + ");";
    const fn = new Function("__req", transformed + tail);
    __cache[id] = fn(__req);
    return __cache[id];
  }
  __req("./src/ui/app.js");
})();
`;

const logoUri = assetDataUri("assets/icon-192.png");
const iconUri = assetDataUri("assets/icon-192.png");

let singleHtml = htmlRaw
  .replace(/script-src\s+'self';/i, "script-src 'self' 'unsafe-inline' 'unsafe-eval';")
  .replace(/<link[^>]+href=["']src\/styles\/theme\.css[^"']*["'][^>]*>/i, () => `<style>\n${cssRaw}\n</style>`)
  .replace(/<script[^>]*>[\s\S]*?navigator\.serviceWorker[\s\S]*?<\/script>/i, "")
  .replace(/<script[^>]+src=["']src\/ui\/app\.js[^"']*["'][^>]*><\/script>/i, "")
  .replace(/assets\/logo-clean\.png(\?v=[0-9]+)?/g, logoUri)
  .replace(/assets\/apple-touch-icon\.png/g, iconUri)
  .replace("</body>", () => `<script>window.__PHX_LOGO=${JSON.stringify(logoUri)};\n${bundleBoot.replace(/"assets\/logo-clean\.png(\?v=[0-9]+)?"/g, "window.__PHX_LOGO").replace(/"assets\/icon-192\.png(\?v=[0-9]+)?"/g, "window.__PHX_LOGO").replace(/assets\/logo-clean\.png(\?v=[0-9]+)?/g, "\${window.__PHX_LOGO}")}\n</script>\n</body>`);

const forbiddenPatterns = [/PHX_RELEASE_SEED/, /BEGIN PRIVATE KEY/, /seedWords\s*[:=]\s*["'][a-z]+\s+[a-z]+/i];
for (const rx of forbiddenPatterns) {
  if (rx.test(singleHtml)) {
    console.error("SECURITY AUDIT FAILED: forbidden secret pattern in bundle:", rx);
    process.exit(1);
  }
}

fs.mkdirSync("dist", { recursive: true });
const outPath = path.join("dist", "phoenix-standalone.html");
fs.writeFileSync(outPath, singleHtml, "utf8");

const buf = fs.readFileSync(outPath);
const kb = (buf.length / 1024).toFixed(1);
const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
fs.writeFileSync(outPath + ".sha256", `${sha256}  phoenix-standalone.html\n`, "utf8");

const manifest = {
  app: "phoenix-network",
  version,
  file: "phoenix-standalone.html",
  sizeBytes: buf.length,
  sha256,
  builtAt: new Date().toISOString(),
  pubKeyJwk: null,
  sigB64: null
};
(async () => {
  const privFile = require("path").join(require("os").homedir(), ".phoenix-keys", "release-priv.jwk");
  const pubFile = require("path").join(require("os").homedir(), ".phoenix-keys", "release-pub.jwk");
  if (fs.existsSync(privFile) && fs.existsSync(pubFile)) {
    const privJwk = JSON.parse(fs.readFileSync(privFile, "utf8"));
    const pubJwk = JSON.parse(fs.readFileSync(pubFile, "utf8"));
    const key = await crypto.webcrypto.subtle.importKey("jwk", privJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const payload = new TextEncoder().encode(JSON.stringify({ app: manifest.app, version: manifest.version, file: manifest.file, sizeBytes: manifest.sizeBytes, sha256: manifest.sha256, builtAt: manifest.builtAt }));
    const sig = await crypto.webcrypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, payload);
    manifest.pubKeyJwk = pubJwk;
    manifest.sigB64 = Buffer.from(sig).toString("base64");
  }
  fs.writeFileSync(path.join("dist", "release-manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("SIGNED_MANIFEST:", Boolean(manifest.sigB64));
})();

if (buf.length >= 1024 * 1024) {
  console.error(`WARN: Size ${kb} KB exceeds 1 MB limit`);
  process.exit(1);
}
console.log(`OK: dist/phoenix-standalone.html v${version} собран (${kb} КБ < 1 МБ)\nSHA-256: ${sha256}`);
