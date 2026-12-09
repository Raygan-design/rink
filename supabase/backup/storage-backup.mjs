// Downloads every file in Rink's Supabase Storage buckets into a folder (run by the nightly backup).
// Usage: node storage-backup.mjs <folder>   needs SUPABASE_URL and SUPABASE_SERVICE_KEY in the environment.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_KEY;
const out = process.argv[2] || "storage-backup";
if (!url || !key) { console.error("SUPABASE_URL and SUPABASE_SERVICE_KEY are needed"); process.exit(1); }
const headers = { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json" };

async function list(bucket, prefix) {
  const names = [];
  for (let offset = 0; ; offset += 100) {
    const r = await fetch(`${url}/storage/v1/object/list/${bucket}`, { method: "POST", headers, body: JSON.stringify({ prefix, limit: 100, offset }) });
    if (!r.ok) throw new Error(`list ${bucket}/${prefix}: ${r.status}`);
    const page = await r.json();
    names.push(...page);
    if (page.length < 100) return names;
  }
}
async function walk(bucket, prefix, files) {
  for (const item of await list(bucket, prefix)) {
    const path = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null || item.id === undefined) await walk(bucket, path, files); // a folder
    else files.push(path);
  }
}

const buckets = await (await fetch(`${url}/storage/v1/bucket`, { headers })).json();
if (!Array.isArray(buckets)) throw new Error("could not list buckets");
let total = 0;
for (const b of buckets) {
  const files = [];
  await walk(b.name, "", files);
  for (const f of files) {
    const r = await fetch(`${url}/storage/v1/object/${b.name}/${f.split("/").map(encodeURIComponent).join("/")}`, { headers });
    if (!r.ok) throw new Error(`download ${b.name}/${f}: ${r.status}`);
    const dest = join(out, b.name, f);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, Buffer.from(await r.arrayBuffer()));
    total++;
  }
  console.log(`${b.name}: ${files.length} files`);
}
console.log(`Storage backup done: ${total} files`);
