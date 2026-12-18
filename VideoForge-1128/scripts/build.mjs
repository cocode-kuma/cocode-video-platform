import { createHash } from "node:crypto";
import { build } from "esbuild";
import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
for (const name of [
  "cocode-data-store",
  "cocode-director",
  "cocode-studio-ui",
]) {
  await build({
    entryPoints: [resolve(root, `plugins/${name}/index.ts`)],
    outfile: resolve(root, `plugins/${name}/lib/index.js`),
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    packages: "external",
    sourcemap: true,
  });
}
await mkdir(resolve(root, "dist/client"), { recursive: true });
await build({
  entryPoints: [resolve(root, "plugins/cocode-studio-ui/client/entry.tsx")],
  outfile: resolve(root, "dist/client/app.js"),
  bundle: true,
  platform: "browser",
  format: "esm",
  minify: true,
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
});
for (const f of ["landing.css","landing.js","favicon.svg",...Array.from({length:6},(_,i)=>[`reel${i}.jpg`,`reel${i}.mp4`]).flat()])
  await copyFile(
    resolve(root, `plugins/cocode-studio-ui/client/${f}`),
    resolve(root, `dist/client/${f}`),
  );
const styles = await Promise.all(["app","controls","workbench","gallery"].map(file=>readFile(resolve(root,"plugins/cocode-studio-ui/client/"+file+".css"),"utf8")));
await writeFile(resolve(root,"dist/client/app.css"),styles.join("\n"));
let html = await readFile(resolve(root, "plugins/cocode-studio-ui/client/index.html"), "utf8");
for (const file of ["app.css", "app.js", "favicon.svg"]) {
  const hash = createHash("sha256").update(await readFile(resolve(root, "dist/client", file))).digest("hex").slice(0,12);
  html = html.replace("/"+file, "/"+file+"?v="+hash);
}
await writeFile(resolve(root,"dist/client/index.html"),html);
let landing=await readFile(resolve(root,"plugins/cocode-studio-ui/client/landing.html"),"utf8");
for(const file of ["landing.css","landing.js","favicon.svg"]){
  const hash=createHash("sha256").update(await readFile(resolve(root,"dist/client",file))).digest("hex").slice(0,12);
  landing=landing.replace("/"+file,"/"+file+"?v="+hash);
}
await writeFile(resolve(root,"dist/client/landing.html"),landing);
await build({
  entryPoints: [resolve(root, "plugins/cocode-studio-ui/client/host.tsx")],
  outfile: resolve(root, "plugins/cocode-studio-ui/lib/client.js"),
  bundle: true,
  platform: "browser",
  format: "cjs",
  minify: true,
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  banner: {
    js: 'window.__ModuleLoader__.load({id:"cocode-studio-ui",factory:()=>{const module={exports:{}};const exports=module.exports;',
  },
  footer: { js: ";return module.exports;}});" },
});
console.log("cocode 酷码工作室 · Cocode Studio VideoForge — 构建完成");
