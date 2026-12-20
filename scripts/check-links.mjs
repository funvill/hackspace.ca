// Checks every link in the space listings (src/content/spaces/**/*.md).
// Originally written for the old index.html; now reads the markdown files.
//
//   node scripts/check-links.mjs                       # check all listings
//   node scripts/check-links.mjs --report=report.md    # also write a markdown table of bad links
//   options: --concurrency=8 --timeout=15000 --retries=2 --retryDelay=250
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_CONCURRENCY = 8;
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 250;

const args = process.argv.slice(2);
const dirArg = args.find((a) => !a.startsWith('--')) ?? 'src/content/spaces';
const reportArg = args.find((a) => a.startsWith('--report='));
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const timeoutArg = args.find((a) => a.startsWith('--timeout='));
const retriesArg = args.find((a) => a.startsWith('--retries='));
const retryDelayArg = args.find((a) => a.startsWith('--retryDelay='));

const concurrency = concurrencyArg ? Number(concurrencyArg.split('=')[1]) : DEFAULT_CONCURRENCY;
const timeoutMs = timeoutArg ? Number(timeoutArg.split('=')[1]) : DEFAULT_TIMEOUT_MS;
const retries = retriesArg ? Number(retriesArg.split('=')[1]) : DEFAULT_RETRIES;
const retryDelayMs = retryDelayArg ? Number(retryDelayArg.split('=')[1]) : DEFAULT_RETRY_DELAY_MS;

if (!Number.isFinite(concurrency) || concurrency < 1) {
  console.error('Invalid --concurrency');
  process.exit(2);
}
if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) {
  console.error('Invalid --timeout');
  process.exit(2);
}
if (!Number.isFinite(retries) || retries < 0 || retries > 10) {
  console.error('Invalid --retries (0-10)');
  process.exit(2);
}
if (!Number.isFinite(retryDelayMs) || retryDelayMs < 0 || retryDelayMs > 60000) {
  console.error('Invalid --retryDelay (0-60000)');
  process.exit(2);
}

const workspaceRoot = process.cwd();
const spacesDir = path.isAbsolute(dirArg) ? dirArg : path.join(workspaceRoot, dirArg);

async function listMarkdown(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listMarkdown(p)));
    else if (entry.name.endsWith('.md')) out.push(p);
  }
  return out;
}

// url -> listing files that use it
const urls = new Map();
for (const file of await listMarkdown(spacesDir)) {
  const text = await fs.readFile(file, 'utf8');
  for (const match of text.matchAll(/https?:\/\/[^\s"'<>\])]+/gi)) {
    const href = match[0].replace(/[.,;:]+$/, '');
    const rel = path.relative(workspaceRoot, file).replaceAll('\\', '/');
    if (!urls.has(href)) urls.set(href, new Set());
    urls.get(href).add(rel);
  }
}

const urlList = Array.from(urls.keys()).sort();


function jitter(ms) {
  if (ms <= 0) return 0;
  const spread = Math.min(250, Math.max(10, Math.floor(ms * 0.2)));
  return Math.floor(Math.random() * spread);
}

function isRetryableResult(result) {
  if (!result) return true;

  // Retry common transient HTTP statuses.
  if ([408, 425, 429, 500, 502, 503, 504].includes(result.status)) return true;

  // Cloudflare transient/origin errors.
  if ([520, 521, 522, 523, 524, 525, 526].includes(result.status)) return true;

  // Retry network/timeout/abort style errors.
  if (result.status === 0) {
    const msg = String(result.error ?? '').toLowerCase();
    if (result.errorName === 'AbortError') return true;
    if (msg.includes('aborted')) return true;
    if (msg.includes('timeout')) return true;
    if (msg.includes('timed out')) return true;
    if (msg.includes('socket')) return true;
    if (msg.includes('reset')) return true;
    if (msg.includes('econnreset')) return true;
    if (msg.includes('etimedout')) return true;
    if (msg.includes('enotfound')) return true;
    if (msg.includes('dns')) return true;
  }

  return false;
}

async function fetchOnce(url, { method }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      redirect: 'manual',
      headers: {
        'user-agent': 'hackspace.ca link checker (+https://github.com/funvill/hackspace.ca)',
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        // Some servers dislike HEAD; GET with minimal bytes is nicer, but keep HEAD first.
        ...(method === 'GET' ? { range: 'bytes=0-2048' } : {}),
      },
      signal: controller.signal,
    });

    const location = res.headers.get('location');
    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      location,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: String(err?.message ?? err),
      errorName: err?.name,
      errorCode: err?.code,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWithRetries(url, { method }) {
  const maxAttempts = 1 + retries;
  let last;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    last = await fetchOnce(url, { method });

    if (last.ok) return last;
    if (!isRetryableResult(last)) return last;
    if (attempt >= maxAttempts) return last;

    const backoff = retryDelayMs * Math.pow(2, attempt - 1) + jitter(retryDelayMs);
    if (backoff > 0) await delay(backoff);
  }

  return last;
}

async function checkUrl(url) {
  // Try HEAD, then fallback to GET.
  const head = await fetchWithRetries(url, { method: 'HEAD' });
  if (head.ok) return { url, method: 'HEAD', ...head };

  // Some sites return 403/405 for HEAD but work fine for GET.
  const shouldTryGet = head.status === 0 || head.status === 403 || head.status === 405 || head.status === 406 || head.status === 429;
  if (!shouldTryGet) return { url, method: 'HEAD', ...head };

  // Small delay to avoid tripping rate limits.
  await delay(50);
  const get = await fetchWithRetries(url, { method: 'GET' });
  return { url, method: 'GET', ...get };
}

async function runPool(items, worker, limit) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runner() {
    while (true) {
      const current = nextIndex++;
      if (current >= items.length) return;
      results[current] = await worker(items[current]);
      // Print as we go for visibility
      const r = results[current];
      const status = r.status ? String(r.status) : 'ERR';
      const redirect = r.location ? ` -> ${r.location}` : '';
      const ok = r.ok ? 'OK' : 'BAD';
      console.log(`${ok}\t${status}\t${r.method}\t${r.url}${redirect}`);
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(runners);
  return results;
}

console.log(`Checking ${urlList.length} links from ${path.relative(workspaceRoot, spacesDir)} ...`);
const results = await runPool(urlList, checkUrl, concurrency);

const bad = results.filter((r) => !r.ok);
const redirected = results.filter((r) => r.ok && r.status >= 300 && r.status < 400);

console.log('\nSummary');
console.log(`OK: ${results.length - bad.length}`);
console.log(`Redirects: ${redirected.length}`);
console.log(`Bad: ${bad.length}`);

if (reportArg) {
  const reportPath = reportArg.split('=')[1];
  const lines = bad.length
    ? [
        `${bad.length} of ${results.length} links failed on ${new Date().toISOString().slice(0, 10)}.`,
        '',
        '| Listing | URL | Result |',
        '| --- | --- | --- |',
        ...bad.map((r) => `| ${[...urls.get(r.url)].join('<br>')} | ${r.url} | ${r.status || 'ERR'}${r.error ? ` ${r.error}` : ''} |`),
      ]
    : ['All links OK.'];
  await fs.writeFile(reportPath, lines.join('\n') + '\n');
}

if (bad.length) {
  console.log('\nBad links');
  for (const r of bad) {
    console.log(`- ${r.url} (${r.status || 'ERR'})${r.error ? `: ${r.error}` : ''}`);
  }
  process.exit(1);
}
