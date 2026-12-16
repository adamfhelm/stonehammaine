#!/usr/bin/env node
/*
 * Upload the local media/ folder to the site's Linode Object Storage bucket.
 *
 *   npm run media:upload            upload new and changed files
 *   npm run media:upload -- --dry-run   list what would be uploaded, send nothing
 *   npm run media:upload -- --force     re-upload everything
 *   npm run media:upload -- pictures/towns/fryeburg   only files under that folder (or that one file)
 *   npm run media:public-policy         one-time: let anyone view files in the bucket
 *
 * media/photos/hero.webp is uploaded as photos/hero.webp and is referenced in
 * content files as "media/photos/hero.webp". Nothing is ever deleted from the bucket.
 *
 * Public access: the bucket is on an E3 endpoint, which does not support
 * per-object ACLs. Files become viewable through a bucket policy that allows
 * anyone to read (s3:GetObject) but not list or write. Apply it once with
 * `npm run media:public-policy`. For older E0/E1 buckets you can instead set
 * LINODE_S3_OBJECT_ACL=public-read to mark each uploaded file public.
 *
 * Credentials come from .env (never commit it):
 *   LINODE_S3_ACCESS_KEY=...
 *   LINODE_S3_SECRET_KEY=...
 * Optional overrides (defaults come from mediaBaseUrl in content/site.json):
 *   LINODE_S3_BUCKET=stonehammaine-images
 *   LINODE_S3_ENDPOINT=us-iad-18.linodeobjects.com
 *   LINODE_S3_REGION=us-iad-18       signing region; try us-east-1 if you get SignatureDoesNotMatch
 *   LINODE_S3_OBJECT_ACL=public-read   E0/E1 buckets only
 *
 * Uses only Node built-ins (AWS Signature V4 is implemented below), so it runs
 * on any Node version from 16 up without extra packages.
 */
const fs = require("fs");
const path = require("path");
const https = require("https");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(ROOT, ".env") });
const site = require(path.join(ROOT, "content", "site.json"));

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const FORCE = args.has("--force");
const PUBLIC_POLICY = args.has("--public-policy");
// Optional paths (relative to media/) limit the upload to those folders or files, so a stray
// file elsewhere in media/ isn't published by accident.
const ONLY = [...args].filter((a) => !a.startsWith("--")).map((a) => a.replace(/^media\//, "").replace(/\/+$/, ""));
const MEDIA_DIR = path.join(ROOT, "media");

// Defaults from mediaBaseUrl, e.g. https://stonehammaine-images.us-iad-18.linodeobjects.com
const baseHost = new URL(site.mediaBaseUrl).host;
const [defaultBucket, ...endpointParts] = baseHost.split(".");
const BUCKET = process.env.LINODE_S3_BUCKET || defaultBucket;
const ENDPOINT = process.env.LINODE_S3_ENDPOINT || endpointParts.join(".");
const REGION = process.env.LINODE_S3_REGION || ENDPOINT.split(".")[0];
const ACCESS_KEY = process.env.LINODE_S3_ACCESS_KEY;
const SECRET_KEY = process.env.LINODE_S3_SECRET_KEY;
const HOST = `${BUCKET}.${ENDPOINT}`;
const OBJECT_ACL = process.env.LINODE_S3_OBJECT_ACL || "";

const CONTENT_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".vtt": "text/vtt",
  ".pdf": "application/pdf",
};
// Re-uploading a file under the same name shows up within a day.
const CACHE_CONTROL = "public, max-age=86400";

// ---------------------------------------------------------------- signing
const sha256Hex = (data) => crypto.createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

function encodeKey(key) {
  // RFC 3986 encoding of each path segment, as SigV4 requires
  return key
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()))
    .join("/");
}

function signedHeaders(method, key, payloadHash, extra = {}, query = "") {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); // YYYYMMDDTHHMMSSZ
  const date = amzDate.slice(0, 8);
  const headers = { host: HOST, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  for (const [k, v] of Object.entries(extra)) headers[k.toLowerCase()] = String(v);

  // Sign every header except the ones a proxy may legitimately rewrite.
  const toSign = Object.keys(headers)
    .filter((h) => h !== "content-length" && h !== "cache-control")
    .sort();
  const canonicalHeaders = toSign.map((h) => `${h}:${headers[h].trim()}\n`).join("");
  const signedList = toSign.join(";");
  const canonicalRequest = [method, "/" + encodeKey(key), query, canonicalHeaders, signedList, payloadHash].join("\n");
  const scope = `${date}/${REGION}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac("AWS4" + SECRET_KEY, date), REGION), "s3"), "aws4_request");
  const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${ACCESS_KEY}/${scope}, SignedHeaders=${signedList}, Signature=${signature}`;
  return headers;
}

function request(method, key, { headers, body, query = "" } = {}) {
  return new Promise((resolve, reject) => {
    const reqPath = "/" + encodeKey(key) + (query ? "?" + query : "");
    const req = https.request({ host: HOST, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on("error", reject);
    if (body && typeof body.pipe === "function") body.pipe(req);
    else req.end(body);
  });
}

// ---------------------------------------------------------------- files
function walk(dir, prefix = "") {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || (prefix === "" && entry.name === "README.md")) return [];
    const full = path.join(dir, entry.name);
    const key = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(full, key) : [{ full, key }];
  });
}

function hashFile(file) {
  return new Promise((resolve, reject) => {
    const md5 = crypto.createHash("md5");
    const sha = crypto.createHash("sha256");
    fs.createReadStream(file)
      .on("data", (c) => {
        md5.update(c);
        sha.update(c);
      })
      .on("end", () => resolve({ md5: md5.digest("hex"), sha256: sha.digest("hex") }))
      .on("error", reject);
  });
}

const formatSize = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`);

// Bucket policy: anyone may read objects; listing and writing stay private.
async function applyPublicPolicy() {
  const policy = JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Sid: "PublicReadForSiteMedia",
        Effect: "Allow",
        Principal: "*",
        Action: ["s3:GetObject"],
        Resource: [`arn:aws:s3:::${BUCKET}/*`],
      },
    ],
  });
  console.log(`Applying public-read bucket policy to ${BUCKET} (${ENDPOINT})${DRY_RUN ? "  [dry run]" : ""}`);
  if (DRY_RUN) {
    console.log(policy);
    return;
  }
  if (!ACCESS_KEY || !SECRET_KEY) {
    console.error("Missing LINODE_S3_ACCESS_KEY or LINODE_S3_SECRET_KEY in .env.");
    process.exit(1);
  }
  const headers = signedHeaders("PUT", "", sha256Hex(policy), { "content-type": "application/json", "content-length": Buffer.byteLength(policy) }, "policy=");
  const res = await request("PUT", "", { headers, body: policy, query: "policy" });
  if (res.status >= 200 && res.status < 300) {
    console.log("Done. Files in the bucket can now be viewed by anyone with the link; the file list stays private.");
  } else {
    console.error(`Failed: HTTP ${res.status} ${res.body.slice(0, 400)}`);
    if (res.status === 403) console.error("This key may not be allowed to change bucket policies. See content/README.md.");
    process.exit(1);
  }
}

async function main() {
  if (PUBLIC_POLICY) return applyPublicPolicy();
  const files = walk(MEDIA_DIR).filter((f) => !ONLY.length || ONLY.some((o) => f.key === o || f.key.startsWith(o + "/")));
  if (ONLY.length) console.log(`Only: ${ONLY.join(", ")}`);
  console.log(`Bucket: ${BUCKET} (${ENDPOINT})${DRY_RUN ? "  [dry run]" : ""}`);
  if (!files.length) {
    console.log("Nothing to upload: put images and videos in the media/ folder first.");
    return;
  }
  if (!ACCESS_KEY || !SECRET_KEY) {
    if (!DRY_RUN) {
      console.error("Missing LINODE_S3_ACCESS_KEY or LINODE_S3_SECRET_KEY in .env.");
      process.exit(1);
    }
  }

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  for (const { full, key } of files) {
    const size = fs.statSync(full).size;
    const type = CONTENT_TYPES[path.extname(key).toLowerCase()] || "application/octet-stream";

    if (DRY_RUN && (!ACCESS_KEY || !SECRET_KEY)) {
      console.log(`  would check  ${key}  (${formatSize(size)}, ${type})`);
      continue;
    }

    const { md5, sha256 } = await hashFile(full);

    if (!FORCE) {
      const head = await request("HEAD", key, { headers: signedHeaders("HEAD", key, sha256Hex("")) });
      if (head.status === 403) {
        console.error(`Access denied checking ${key}. Check the keys in .env and that they can access ${BUCKET}.`);
        process.exit(1);
      }
      // A single-part upload's ETag is the file's MD5
      if (head.status === 200 && String(head.headers.etag || "").replace(/"/g, "") === md5) {
        skipped++;
        continue;
      }
    }

    if (DRY_RUN) {
      console.log(`  would upload ${key}  (${formatSize(size)})`);
      continue;
    }

    const extra = { "content-type": type, "content-length": size, "cache-control": CACHE_CONTROL };
    if (OBJECT_ACL) extra["x-amz-acl"] = OBJECT_ACL;
    const headers = signedHeaders("PUT", key, sha256, extra);
    const res = await request("PUT", key, { headers, body: fs.createReadStream(full) });
    if (res.status >= 200 && res.status < 300) {
      uploaded++;
      console.log(`  uploaded ${key}  (${formatSize(size)})`);
    } else {
      failed++;
      console.error(`  FAILED   ${key}: HTTP ${res.status} ${res.body.slice(0, 300)}`);
    }
  }

  if (!DRY_RUN) {
    console.log(`Done: ${uploaded} uploaded, ${skipped} unchanged, ${failed} failed.`);
    console.log(`Use them in content files as "media/<path>", e.g. "media/${files[0].key}".`);
  }
  if (failed) process.exit(1);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { signedHeaders, encodeKey };
