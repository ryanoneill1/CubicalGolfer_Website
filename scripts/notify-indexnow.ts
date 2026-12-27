// scripts/notify-indexnow.ts
// Pings IndexNow with the latest sitemap URLs after a deploy.
// Notifies Bing, Yandex, Naver, Seznam, Yep — Google does NOT support IndexNow.
import { readFileSync } from 'fs';

const KEY = 'a8f3c9d7e2b14f6e85d3c47a9b6e2f1d';
const HOST = 'www.cubicalgolfer.com';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

// IndexNow endpoint — submitting to api.indexnow.org distributes to all participating engines
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';

async function notifyIndexNow(urls: string[]): Promise<void> {
  if (urls.length === 0) {
    console.log('No URLs to submit.');
    return;
  }

  // IndexNow allows up to 10,000 URLs per request
  const batch = urls.slice(0, 10000);

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: batch,
  };

  console.log(`Notifying IndexNow of ${batch.length} URLs...`);

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  // IndexNow returns 200 OK or 202 Accepted on success
  if (res.status === 200 || res.status === 202) {
    console.log(`✅ IndexNow accepted ${batch.length} URLs.`);
  } else {
    const body = await res.text();
    console.error(`❌ IndexNow returned ${res.status}: ${body}`);
  }
}

// Read URLs by DISCOVERING every sitemap the index declares, then reading each one.
//
// Sprint AP (27 Dec 2026) — THIS USED TO BE A HARDCODED LIST of three sitemap
// filenames: articles, comparisons, core. sitemap-ball-compression.xml was
// added later, is correctly declared in sitemap.xml, and was NEVER read here.
// All 35 per-ball compression pages were therefore never submitted to IndexNow
// and reached Bing by crawl alone, silently, for as long as they have existed.
//
// This is the same defect shape as the email-capture bug in Sprint AL: a
// hardcoded list of things to iterate, which omits anything added afterwards
// and reports success while doing so. The fix is the same — discover the set
// instead of enumerating it. A fifth sitemap added tomorrow is covered with
// no edit to this file.
function readSitemapIndex(): string[] {
  const index = readFileSync('dist/sitemap.xml', 'utf-8');
  const locs = index.match(/<loc>([^<]+)<\/loc>/g) || [];
  const files: string[] = [];
  for (const m of locs) {
    const url = m.replace(/<\/?loc>/g, '');
    const name = url.split('/').pop();
    if (name && name.endsWith('.xml')) files.push(`dist/${name}`);
  }
  if (files.length === 0) {
    throw new Error('sitemap.xml declared no child sitemaps — refusing to submit a partial set.');
  }
  return files;
}

async function getSitemapUrls(): Promise<string[]> {
  const urls: string[] = [];
  const sitemaps = readSitemapIndex();
  console.log(`Index declares ${sitemaps.length} sitemap(s): ${sitemaps.join(', ')}`);

  for (const sitemap of sitemaps) {
    let before = urls.length;
    try {
      const content = readFileSync(sitemap, 'utf-8');
      const matches = content.match(/<loc>([^<]+)<\/loc>/g) || [];
      for (const m of matches) {
        const url = m.replace(/<\/?loc>/g, '');
        if (url.startsWith(`https://${HOST}`)) urls.push(url);
      }
    } catch (e) {
      // A declared sitemap we cannot read is a build defect, not something to
      // shrug at — submitting a partial set is how the ball pages went missing.
      throw new Error(`Declared sitemap ${sitemap} could not be read: ${(e as Error).message}`);
    }
    console.log(`  ${sitemap}: ${urls.length - before} URL(s)`);
  }

  return [...new Set(urls)]; // dedupe
}

(async () => {
  const urls = await getSitemapUrls();
  console.log(`Found ${urls.length} unique URLs across sitemaps.`);
  await notifyIndexNow(urls);
})();
