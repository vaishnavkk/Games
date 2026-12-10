import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  PUZZLE_TYPES,
  generatePuzzle,
  solvePuzzle,
  wouldCreateCycle,
  getWorlds,
} from '../engine/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ARENA_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ARENA_DIR, '..');
const LOGS_DIR = path.join(ARENA_DIR, 'logs');
const VERIFY_LOG_PATH = path.join(LOGS_DIR, 'verify.txt');
const FRAMES_LOG_PATH = path.join(LOGS_DIR, 'frames.txt');
const REGRESSION_LOG_PATH = path.join(LOGS_DIR, 'regression.txt');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function getChromeExecutablePath() {
  const envPath =
    process.env.CHROME_PATH ||
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    process.env.CHROME_BIN;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          process.env.LOCALAPPDATA &&
            path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe'),
        ]
      : process.platform === 'darwin'
        ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
          ];

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  throw new Error('Google Chrome executable not found. Set CHROME_PATH.');
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const tempBase = process.env.TEMP || process.env.TMP || os.tmpdir();
    const fallback = path.join(tempBase, 'pw-verifier', 'node_modules', 'playwright', 'index.mjs');
    if (fs.existsSync(fallback)) {
      return await import(pathToFileURL(fallback).href);
    }
    throw new Error(`Playwright not found globally or at ${fallback}`);
  }
}

function startStaticServer(rootDir, onNotFound) {
  return new Promise((resolve, reject) => {
    const server = http.createServer({ maxHeaderSize: 131072 }, (req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath.endsWith('/')) relPath += 'index.html';
      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      let absPath = path.join(rootDir, safePath);

      if (!absPath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(absPath) && fs.statSync(absPath).isDirectory()) {
        absPath = path.join(absPath, 'index.html');
      }

      fs.readFile(absPath, (err, data) => {
        if (err) {
          if (err.code === 'ENOENT' && typeof onNotFound === 'function') {
            onNotFound(reqUrl.pathname);
          }
          res.writeHead(err.code === 'ENOENT' ? 404 : 500);
          res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
          return;
        }
        const ext = path.extname(absPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function checkViewportLayout(page, label) {
  const layout = await page.evaluate(() => {
    const docEl = document.documentElement;
    const svg = document.getElementById('graph-svg');
    const svgRect = svg ? svg.getBoundingClientRect() : null;
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docScrollWidth: docEl.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      svgWidth: svgRect ? svgRect.width : 0,
      svgHeight: svgRect ? svgRect.height : 0,
    };
  });

  assert(
    layout.docScrollWidth <= layout.innerWidth,
    `${label}: horizontal overflow detected (docScrollWidth=${layout.docScrollWidth} > innerWidth=${layout.innerWidth})`
  );
  assert(
    layout.bodyScrollWidth <= layout.innerWidth,
    `${label}: body overflow detected (bodyScrollWidth=${layout.bodyScrollWidth} > innerWidth=${layout.innerWidth})`
  );
  assert(
    layout.svgWidth > 0 && layout.svgWidth <= layout.innerWidth,
    `${label}: SVG width out of bounds (svgWidth=${layout.svgWidth}, innerWidth=${layout.innerWidth})`
  );
  return layout;
}

async function clickSvgNode(page, nodeId) {
  const circle = page.locator(`.graph-node[data-node-id="${nodeId}"] .node-circle`);
  await circle.scrollIntoViewIfNeeded();
  await circle.click();
}

async function clickSvgEdge(page, edgeId) {
  const pt = await page.evaluate((id) => {
    const edgeG = document.querySelector(`.graph-edge[data-edge-id="${CSS.escape(id)}"]`);
    if (!edgeG) return null;
    const line = edgeG.querySelector('.edge-hit') || edgeG.querySelector('.edge-line');
    const svg = document.getElementById('graph-svg');
    if (!line || !svg) return null;

    edgeG.scrollIntoView({ block: 'center', inline: 'nearest' });
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;

    const x1 = Number(line.getAttribute('x1'));
    const y1 = Number(line.getAttribute('y1'));
    const x2 = Number(line.getAttribute('x2'));
    const y2 = Number(line.getAttribute('y2'));

    const candidates = [0.5, 0.35, 0.65, 0.25, 0.75, 0.2, 0.8, 0.42, 0.58];
    for (const t of candidates) {
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      const p = svg.createSVGPoint();
      p.x = sx;
      p.y = sy;
      const screenPt = p.matrixTransform(ctm);
      const hitEl = document.elementFromPoint(screenPt.x, screenPt.y);
      if (hitEl && edgeG.contains(hitEl)) {
        return { x: screenPt.x, y: screenPt.y, matched: true };
      }
    }
    const tag = edgeG.querySelector('.edge-tag');
    if (tag) {
      const r = tag.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, matched: false };
      }
    }
    return null;
  }, edgeId);

  assert(pt !== null, `Could not locate clickable point for edge ${edgeId}`);
  await page.mouse.click(pt.x, pt.y);
}

async function reorderTopoToTarget(page, targetOrder, useDragOnFirstMove = false) {
  let didDrag = false;
  for (let targetIdx = 0; targetIdx < targetOrder.length; targetIdx++) {
    const wantId = targetOrder[targetIdx];
    const currentOrder = await page
      .locator('#topo-list .aa-topo-card')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-node-id')));
    const curIdx = currentOrder.indexOf(wantId);
    assert(curIdx !== -1, `Topo node ${wantId} missing from #topo-list`);
    if (curIdx === targetIdx) continue;

    const targetIdAtSlot = currentOrder[targetIdx];
    const sourceCard = page.locator(`#topo-list .aa-topo-card[data-node-id="${wantId}"]`);
    const targetCard = page.locator(`#topo-list .aa-topo-card[data-node-id="${targetIdAtSlot}"]`);

    if (useDragOnFirstMove && !didDrag) {
      didDrag = true;
      await sourceCard.scrollIntoViewIfNeeded();
      await sourceCard.dragTo(targetCard);
    } else {
      await sourceCard.locator('.aa-topo-card-main').click();
      await targetCard.locator('.aa-topo-card-main').click();
    }
  }
}

async function verifyReplayControls(page, label) {
  const initialCounter = (await page.locator('#replay-counter').textContent())?.trim() || '';
  const match = initialCounter.match(/^0\s*\/\s*(\d+)$/);
  assert(match && Number(match[1]) > 0, `${label}: expected replay counter 0 / N, got "${initialCounter}"`);
  const totalSteps = Number(match[1]);

  await page.locator('#replay-next-btn').click();
  const afterNextCounter = (await page.locator('#replay-counter').textContent())?.trim() || '';
  assert(
    afterNextCounter === `1 / ${totalSteps}`,
    `${label}: expected 1 / ${totalSteps} after Next, got "${afterNextCounter}"`
  );
  const captionAfterNext = (await page.locator('#replay-caption').textContent())?.trim() || '';
  assert(captionAfterNext.length > 0, `${label}: replay caption is empty after Next`);

  await page.locator('#replay-speed-select').selectOption('2');
  await page.locator('#replay-play-btn').click();
  const playBtnText = (await page.locator('#replay-play-btn').textContent())?.trim();
  assert(playBtnText === 'Pause', `${label}: expected Play button to show "Pause", got "${playBtnText}"`);

  if (totalSteps > 1) {
    await page.waitForFunction(
      () => {
        const txt = document.getElementById('replay-counter')?.textContent?.trim() || '';
        const m = txt.match(/^(\d+)\s*\/\s*(\d+)$/);
        return m && Number(m[1]) >= 2;
      },
      { timeout: 3000 }
    );
  }

  const curPlayText = (await page.locator('#replay-play-btn').textContent())?.trim();
  if (curPlayText === 'Pause') {
    await page.locator('#replay-play-btn').click();
  }
  await page.locator('#replay-reset-btn').click();
  const resetCounter = (await page.locator('#replay-counter').textContent())?.trim() || '';
  assert(
    resetCounter === `0 / ${totalSteps}`,
    `${label}: expected 0 / ${totalSteps} after replay reset, got "${resetCounter}"`
  );

  return { totalSteps, captionAfterNext };
}

/**
 * 1. Independent Hardcoded Checks (NO engine solver / validator / generator used!)
 * Each puzzle has hand-verified ground-truth optimal moves, suboptimal moves (<3 stars), and invalid moves.
 */
async function runIndependentHardcodedChecks(page, appUrl, log) {
  log('=== Independent Hardcoded Puzzle Checks via ?puzzle=<json> (Zero Engine Calls) ===');

  const hardcodedCases = [
    {
      name: 'shortest-path',
      puzzle: {
        type: 'shortest-path',
        title: 'Hardcoded Diamond Path',
        difficulty: 2,
        width: 800,
        height: 520,
        start: 'A',
        target: 'D',
        nodes: [
          { id: 'A', label: 'A', x: 140, y: 260 },
          { id: 'B', label: 'B', x: 380, y: 120 },
          { id: 'C', label: 'C', x: 380, y: 400 },
          { id: 'D', label: 'D', x: 660, y: 260 },
        ],
        edges: [
          { id: 'eAB', from: 'A', to: 'B', weight: 2, directed: false },
          { id: 'eBD', from: 'B', to: 'D', weight: 3, directed: false },
          { id: 'eAC', from: 'A', to: 'C', weight: 4, directed: false },
          { id: 'eCD', from: 'C', to: 'D', weight: 6, directed: false },
        ],
      },
      async verify(p) {
        // Invalid non-adjacent click (A -> D)
        await clickSvgNode(p, 'D');
        await p.locator('#feedback-banner.is-warn').waitFor({ state: 'visible', timeout: 2000 });

        // Invalid incomplete path submit ([A]) -> 0 stars
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
        assert(((await p.locator('#feedback-stars').textContent())?.trim() || '') === '', 'SP incomplete should have 0 stars');

        // Suboptimal valid path: A -> C -> D (cost 10 vs optimal 5) -> <3 stars
        await clickSvgNode(p, 'C');
        await clickSvgNode(p, 'D');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const subStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(subStars !== '★★★' && subStars.includes('★'), `SP suboptimal A->C->D expected <3 stars, got "${subStars}"`);

        // Reset, then optimal path: A -> B -> D (cost 5) -> 3 stars
        await p.locator('#reset-btn').click();
        await clickSvgNode(p, 'B');
        await clickSvgNode(p, 'D');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const optStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(optStars === '★★★', `SP optimal A->B->D expected ★★★, got "${optStars}"`);
        return `optimal=A->B->D(5)=3★, suboptimal=A->C->D(10)=${subStars}, invalid rejected`;
      },
    },
    {
      name: 'mst',
      puzzle: {
        type: 'mst',
        title: 'Hardcoded Quad MST',
        difficulty: 2,
        width: 800,
        height: 520,
        nodes: [
          { id: 'A', label: 'A', x: 160, y: 130 },
          { id: 'B', label: 'B', x: 620, y: 130 },
          { id: 'C', label: 'C', x: 620, y: 390 },
          { id: 'D', label: 'D', x: 160, y: 390 },
        ],
        edges: [
          { id: 'eAB', from: 'A', to: 'B', weight: 1, directed: false },
          { id: 'eBC', from: 'B', to: 'C', weight: 2, directed: false },
          { id: 'eCD', from: 'C', to: 'D', weight: 3, directed: false },
          { id: 'eDA', from: 'D', to: 'A', weight: 10, directed: false },
          { id: 'eAC', from: 'A', to: 'C', weight: 8, directed: false },
        ],
      },
      async verify(p) {
        // Incomplete tree ({eAB}) -> rejected
        await clickSvgEdge(p, 'eAB');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

        // Suboptimal spanning tree ({eAB, eBC, eDA}, weight 13 vs optimal 6) -> <3 stars
        await clickSvgEdge(p, 'eBC');
        await clickSvgEdge(p, 'eDA');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const subStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(subStars !== '★★★' && subStars.includes('★'), `MST suboptimal expected <3 stars, got "${subStars}"`);

        // Cycle rejection: click eAC (closes A-B-C-A) -> .is-shaking + invalid banner
        await clickSvgEdge(p, 'eAC');
        await p.waitForFunction(
          () => document.querySelector('.graph-edge[data-edge-id="eAC"]')?.classList.contains('is-shaking'),
          { timeout: 1000 }
        );
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

        // Swap eDA out for eCD -> optimal {eAB, eBC, eCD} (weight 6) -> 3 stars
        await clickSvgEdge(p, 'eDA');
        await clickSvgEdge(p, 'eCD');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const optStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(optStars === '★★★', `MST optimal expected ★★★, got "${optStars}"`);
        return `optimal={eAB,eBC,eCD}(6)=3★, suboptimal=(13)=${subStars}, cycle eAC rejected (.is-shaking)`;
      },
    },
    {
      name: 'topo-sort',
      puzzle: {
        type: 'topo-sort',
        title: 'Hardcoded Diamond DAG',
        difficulty: 2,
        width: 800,
        height: 520,
        // Initial order deliberately reversed & invalid
        nodes: [
          { id: 'nE', label: 'E', x: 660, y: 260 },
          { id: 'nD', label: 'D', x: 490, y: 380 },
          { id: 'nC', label: 'C', x: 330, y: 140 },
          { id: 'nB', label: 'B', x: 490, y: 140 },
          { id: 'nA', label: 'A', x: 150, y: 260 },
        ],
        edges: [
          { id: 'eAC', from: 'nA', to: 'nC', weight: 1, directed: true },
          { id: 'eAB', from: 'nA', to: 'nB', weight: 1, directed: true },
          { id: 'eBE', from: 'nB', to: 'nE', weight: 1, directed: true },
          { id: 'eCD', from: 'nC', to: 'nD', weight: 1, directed: true },
          { id: 'eDE', from: 'nD', to: 'nE', weight: 1, directed: true },
        ],
      },
      async verify(p) {
        // Verify alphabetical tie-break cue is shown in UI
        const cueText = (await p.locator('#topo-priority-cue').textContent())?.trim() || '';
        assert(
          cueText.includes('Break ties alphabetically'),
          `Expected alphabetical priority cue, got "${cueText}"`
        );

        // Initial reversed order [E,D,C,B,A] -> invalid 0 stars
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
        assert(((await p.locator('#feedback-stars').textContent())?.trim() || '') === '', 'Topo invalid order should earn 0 stars');

        // Valid but suboptimal order: [A, C, B, D, E] (breaks alphabetical tie C before B -> <3 stars)
        await reorderTopoToTarget(p, ['nA', 'nC', 'nB', 'nD', 'nE'], false);
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const subStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(
          subStars !== '★★★' && subStars.includes('★'),
          `Topo suboptimal [A,C,B,D,E] expected <3 stars, got "${subStars}"`
        );

        // Optimal alphabetical-tie order: [A, B, C, D, E] -> 3 stars
        await reorderTopoToTarget(p, ['nA', 'nB', 'nC', 'nD', 'nE'], false);
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const optStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(optStars === '★★★', `Topo optimal [A,B,C,D,E] expected ★★★, got "${optStars}"`);
        return `optimal=[A,B,C,D,E]=3★, suboptimal=[A,C,B,D,E]=${subStars}, invalid=[E,D,C,B,A] rejected`;
      },
    },
    {
      name: 'max-flow',
      puzzle: {
        type: 'max-flow',
        title: 'Hardcoded Augmentation Flow',
        difficulty: 2,
        width: 800,
        height: 520,
        source: 'S',
        sink: 'T',
        nodes: [
          { id: 'S', label: 'S', x: 140, y: 260 },
          { id: 'U', label: 'U', x: 400, y: 120 },
          { id: 'V', label: 'V', x: 400, y: 400 },
          { id: 'T', label: 'T', x: 660, y: 260 },
        ],
        edges: [
          { id: 'f1', from: 'S', to: 'U', capacity: 4, directed: true },
          { id: 'f2', from: 'U', to: 'T', capacity: 3, directed: true },
          { id: 'f3', from: 'S', to: 'V', capacity: 3, directed: true },
          { id: 'f4', from: 'V', to: 'T', capacity: 5, directed: true },
          { id: 'f5', from: 'U', to: 'V', capacity: 2, directed: true },
        ],
      },
      async verify(p) {
        const setFlow = async (edgeId, val) => {
          const input = p.locator(`#flow-controls .aa-flow-row[data-edge-id="${edgeId}"] input.aa-flow-input`);
          await input.fill(String(val));
          await input.press('Tab');
        };

        // Invalid over-capacity: f1 = 6 (> cap 4) -> .is-overcap + rejected
        await setFlow('f1', 6);
        const overcap = await p.locator('#flow-controls .aa-flow-row[data-edge-id="f1"]').evaluate((el) => el.classList.contains('is-overcap'));
        assert(overcap, 'MF over-capacity should set .is-overcap');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

        // Invalid unbalanced intermediate node: f1 = 2, others 0 -> .is-unbalanced + rejected
        await p.locator('#reset-btn').click();
        await setFlow('f1', 2);
        const unbalancedCount = await p.locator('.aa-node-balance-pill.is-unbalanced').count();
        assert(unbalancedCount > 0, 'MF unbalanced intermediate node should render .is-unbalanced');
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

        // Suboptimal conserved flow: f1=3, f2=3 (totalFlow=3 vs optimal 7) -> <3 stars
        await p.locator('#reset-btn').click();
        await setFlow('f1', 3);
        await setFlow('f2', 3);
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const subStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(subStars !== '★★★' && subStars.includes('★'), `MF suboptimal flow=3 expected <3 stars, got "${subStars}"`);

        // Optimal conserved max flow: f1=4, f2=3, f3=3, f4=4, f5=1 (totalFlow=7) -> 3 stars
        await setFlow('f1', 4);
        await setFlow('f2', 3);
        await setFlow('f3', 3);
        await setFlow('f4', 4);
        await setFlow('f5', 1);
        await p.locator('#submit-btn').click();
        await p.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
        const optStars = (await p.locator('#feedback-stars').textContent())?.trim() || '';
        assert(optStars === '★★★', `MF optimal flow=7 expected ★★★, got "${optStars}"`);
        return `optimal=flow(7)=3★, suboptimal=flow(3)=${subStars}, overcap+unbalanced rejected`;
      },
    },
  ];

  for (const hc of hardcodedCases) {
    const encoded = encodeURIComponent(JSON.stringify(hc.puzzle));
    await page.goto(`${appUrl}?puzzle=${encoded}`, { waitUntil: 'networkidle' });
    await page.locator('#graph-svg .graph-node').first().waitFor({ state: 'visible', timeout: 3000 });
    const summary = await hc.verify(page);
    log(`PASS [hardcoded][${hc.name}] ${summary}`);
  }
}

/**
 * 1B. Adversarial & Bad-Input ?puzzle= Checks
 * Verifies malformed JSON, oversized inputs (>35KB string & >20 nodes), and XSS script payloads
 * fail gracefully with friendly errors and zero JS execution, while valid <script> labels render as literal text.
 */
async function runAdversarialPuzzleChecks(page, appUrl, log) {
  log('=== Adversarial & Bad-Input ?puzzle= Checks ===');

  async function assertBadFallback(label, rawParam, expectedErrorFragment) {
    await page.evaluate(() => {
      delete window.__arenaXss;
      delete window.__x;
    });
    await page.goto(`${appUrl}?puzzle=${encodeURIComponent(rawParam)}`, { waitUntil: 'networkidle' });
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('#graph-svg .graph-node').first().waitFor({ state: 'visible', timeout: 3000 });

    const state = await page.evaluate(() => ({
      title: document.getElementById('puzzle-title')?.textContent?.trim() || '',
      feedback: document.getElementById('feedback-text')?.textContent?.trim() || '',
      stars: document.getElementById('feedback-stars')?.textContent?.trim() || '',
      hasPuzzleQuery: new URL(window.location.href).searchParams.has('puzzle'),
      xssFlag: window.__arenaXss,
      xssFlagShort: window.__x,
      inlineScripts: document.querySelectorAll('script:not([src])').length,
      nodeCount: document.querySelectorAll('#graph-svg .graph-node').length,
    }));

    assert(state.xssFlag === undefined && state.xssFlagShort === undefined, `${label}: XSS payload executed!`);
    assert(state.inlineScripts === 0, `${label}: unexpected inline <script> tag injected (${state.inlineScripts})`);
    assert(
      state.title.includes('1.1 Trailhead Crossing'),
      `${label}: expected fallback to campaign 1.1 Trailhead Crossing, got "${state.title}"`
    );
    assert(state.nodeCount >= 4, `${label}: expected fallback campaign nodes rendered, got ${state.nodeCount}`);
    assert(!state.hasPuzzleQuery, `${label}: expected bad ?puzzle= param stripped from URL`);
    assert(state.stars === '', `${label}: expected empty feedback stars on bad ?puzzle=`);
    assert(
      state.feedback.toLowerCase().includes(expectedErrorFragment.toLowerCase()),
      `${label}: expected feedback containing "${expectedErrorFragment}", got "${state.feedback}"`
    );
    await checkViewportLayout(page, `[adversarial][${label}]`);
    log(`PASS [adversarial][${label}] fallback="${state.title}", error="${state.feedback}", xss=undefined`);
  }

  // (a) Malformed JSON
  await assertBadFallback('malformed-json', '{broken', 'Invalid puzzle JSON');

  // (b1) Oversized raw string (>35KB, >32768 char limit)
  const oversizedRaw = JSON.stringify({
    type: 'mst',
    pad: 'A'.repeat(36000),
  });
  assert(oversizedRaw.length > 35000, 'Expected oversized raw payload > 35KB');
  await assertBadFallback('oversized-36kb', oversizedRaw, '32768 character limit');

  // (b2) Oversized node count (>20 nodes)
  const tooManyNodes = {
    type: 'mst',
    title: 'Too Many Nodes',
    nodes: Array.from({ length: 21 }, (_, i) => ({
      id: `N${i}`,
      label: `N${i}`,
      x: 60 + ((i * 34) % 680),
      y: 80 + Math.floor((i * 34) / 680) * 140,
    })),
    edges: Array.from({ length: 20 }, (_, i) => ({
      id: `e${i}`,
      from: `N${i}`,
      to: `N${i + 1}`,
      weight: 1,
      directed: false,
    })),
  };
  await assertBadFallback('oversized-21-nodes', JSON.stringify(tooManyNodes), 'between 2 and 20 nodes');

  // (c1) Malformed XSS object containing <script>window.__arenaXss=1</script>
  const malformedXss = {
    type: 'shortest-path',
    title: '<script>window.__arenaXss=1</script>',
    start: 'A',
    // Missing target -> schema invalid AND label > 32 chars with script tag
    nodes: [
      { id: 'A', label: '<script>window.__arenaXss=1</script>', x: 150, y: 260 },
      { id: 'B', label: 'B', x: 650, y: 260 },
    ],
    edges: [{ id: 'eAB', from: 'A', to: 'B', weight: 3, directed: false }],
  };
  await assertBadFallback('malformed-xss-object', JSON.stringify(malformedXss), 'at most 32 characters');

  // (c2) Valid graph with <script> payload in title (<=64) and node labels (<=32) renders harmlessly via textContent
  const validXssLabel = '<script>window.__x=1</script>';
  const validXssTitle = '<script>window.__arenaXss=1</script>';
  const validImgLabel = '<img src=x onerror=__x=2>';
  const validXssPuzzle = {
    type: 'shortest-path',
    title: validXssTitle,
    difficulty: 2,
    start: 'A',
    target: 'B',
    nodes: [
      { id: 'A', label: validXssLabel, x: 180, y: 260 },
      { id: 'B', label: validImgLabel, x: 620, y: 260 },
    ],
    edges: [{ id: 'eAB', from: 'A', to: 'B', weight: 4, directed: false }],
  };
  await page.evaluate(() => {
    delete window.__arenaXss;
    delete window.__x;
  });
  await page.goto(`${appUrl}?puzzle=${encodeURIComponent(JSON.stringify(validXssPuzzle))}`, {
    waitUntil: 'networkidle',
  });
  await page.locator('#graph-svg .graph-node').first().waitFor({ state: 'visible', timeout: 3000 });
  const xssSafeState = await page.evaluate(() => ({
    xssFlag: window.__arenaXss,
    xssFlagShort: window.__x,
    titleText: document.getElementById('puzzle-title')?.textContent || '',
    nodeAText: document.querySelector('#graph-svg .graph-node[data-node-id="A"] .node-label')?.textContent || '',
    nodeBText: document.querySelector('#graph-svg .graph-node[data-node-id="B"] .node-label')?.textContent || '',
    injectedScripts: document.querySelectorAll('script:not([src]), #graph-svg script, #puzzle-title script').length,
    injectedImgs: document.querySelectorAll('#graph-svg img, #puzzle-title img').length,
  }));
  assert(
    xssSafeState.xssFlag === undefined && xssSafeState.xssFlagShort === undefined,
    'Valid graph with <script> label executed JS!'
  );
  assert(
    xssSafeState.injectedScripts === 0 && xssSafeState.injectedImgs === 0,
    `Expected 0 injected script/img elements, got scripts=${xssSafeState.injectedScripts}, imgs=${xssSafeState.injectedImgs}`
  );
  assert(
    xssSafeState.titleText === validXssTitle,
    `Expected literal title text "${validXssTitle}", got "${xssSafeState.titleText}"`
  );
  assert(
    xssSafeState.nodeAText === validXssLabel,
    `Expected literal node A textContent "${validXssLabel}", got "${xssSafeState.nodeAText}"`
  );
  assert(
    xssSafeState.nodeBText === validImgLabel,
    `Expected literal node B textContent "${validImgLabel}", got "${xssSafeState.nodeBText}"`
  );
  log(
    `PASS [adversarial][valid-xss-label] rendered literal textContent for title & node labels, 0 scripts executed, xss=undefined`
  );
}

async function loadPuzzleViaUi(page, run) {
  if (run.via === 'campaign') {
    await page.locator(`.aa-world-tab[data-world-type="${run.type}"]`).click();
    await page.locator(`.aa-level-pill[data-level-id="${run.levelId}"]`).click();
  } else {
    const isOpen = await page.locator('#seed-drawer').evaluate((d) => d.open);
    if (!isOpen) {
      await page.locator('#seed-drawer summary').click();
    }
    await page.locator('#custom-type').selectOption(run.type);
    await page.locator('#custom-seed').fill(String(run.seed));
    await page.locator('#custom-difficulty').selectOption(String(run.difficulty));
    await page.locator('#load-custom-btn').click();
  }
  await page.waitForFunction(
    ({ expectedSeed }) =>
      document.getElementById('puzzle-seed-badge')?.textContent?.includes(String(expectedSeed)),
    { expectedSeed: run.seed }
  );
}

async function verifyRun({ page, run, runIdx, viewportName, screenshotsDir, log }) {
  const tag = `[${viewportName}][${run.type}][seed=${run.seed},diff=${run.difficulty}]`;
  await loadPuzzleViaUi(page, run);

  const layout = await checkViewportLayout(page, tag);
  const graph = generatePuzzle(run.type, run.seed, run.difficulty);
  const solved = solvePuzzle(graph);
  assert(solved.valid, `${tag}: engine solver returned invalid`);

  if (run.type === 'shortest-path') {
    const pathIds = solved.solution.path;
    assert(pathIds.length >= 2, `${tag}: solved path too short`);
    for (let i = 1; i < pathIds.length; i++) {
      await clickSvgNode(page, pathIds[i]);
    }
    if (runIdx === 0) {
      await page.locator('#path-undo-btn').click();
      await clickSvgNode(page, pathIds[pathIds.length - 1]);
    }
  } else if (run.type === 'mst') {
    for (const edgeId of solved.solution.selectedEdgeIds) {
      await clickSvgEdge(page, edgeId);
    }
  } else if (run.type === 'topo-sort') {
    await reorderTopoToTarget(page, solved.solution.order, runIdx === 0);
  } else if (run.type === 'max-flow') {
    for (const [idx, edge] of graph.edges.entries()) {
      const targetFlow = Number(solved.solution.flows[edge.id] ?? 0);
      const row = page.locator(`#flow-controls .aa-flow-row[data-edge-id="${edge.id}"]`);
      const input = row.locator('input.aa-flow-input');
      if (idx === 0 && targetFlow >= 1) {
        await input.fill(String(targetFlow - 1));
        await input.press('Tab');
        await row.locator('button[data-action="inc"]').click();
      } else {
        await input.fill(String(targetFlow));
        await input.press('Tab');
      }
    }
  }

  await page.locator('#submit-btn').click();
  await page.locator('#feedback-banner.is-valid').waitFor({ state: 'visible', timeout: 2000 });
  const starsText = (await page.locator('#feedback-stars').textContent())?.trim() || '';
  const validMsg = (await page.locator('#feedback-text').textContent())?.trim() || '';
  assert(starsText === '★★★', `${tag}: expected 3 stars (★★★), got "${starsText}" (${validMsg})`);

  if (run.via === 'campaign') {
    const levelStars = (await page.locator('#level-stars-display').textContent())?.trim() || '';
    assert(levelStars === '★★★', `${tag}: level stars display expected ★★★, got "${levelStars}"`);
  }

  if (run.captureOptimalShot) {
    const shotPath = path.join(screenshotsDir, run.captureOptimalShot);
    await page.screenshot({ path: shotPath, fullPage: true });
    log(`  Screenshot saved: ${shotPath}`);
  }

  const replayInfo = await verifyReplayControls(page, tag);
  if (run.captureReplayShot) {
    await page.locator('#replay-next-btn').click();
    if (replayInfo.totalSteps > 1) {
      await page.locator('#replay-next-btn').click();
    }
    const shotPath = path.join(screenshotsDir, run.captureReplayShot);
    await page.screenshot({ path: shotPath, fullPage: true });
    log(`  Screenshot saved: ${shotPath}`);
    await page.locator('#replay-reset-btn').click();
  }

  if (run.type === 'shortest-path') {
    await page.locator('#reset-btn').click();
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    const wrongStars = (await page.locator('#feedback-stars').textContent())?.trim() || '';
    assert(wrongStars === '', `${tag}: broken path should earn 0 stars, got "${wrongStars}"`);
  } else if (run.type === 'mst') {
    const selectedSet = new Set(solved.solution.selectedEdgeIds);
    const cycleEdge = graph.edges.find(
      (e) => !selectedSet.has(e.id) && wouldCreateCycle(graph, solved.solution.selectedEdgeIds, e.id)
    );
    assert(cycleEdge, `${tag}: expected a cycle-forming edge in MST graph`);
    await clickSvgEdge(page, cycleEdge.id);
    await page.waitForFunction(
      (eid) =>
        document
          .querySelector(`.graph-edge[data-edge-id="${CSS.escape(eid)}"]`)
          ?.classList.contains('is-shaking'),
      cycleEdge.id,
      { timeout: 1000 }
    );
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    if (run.captureRejectShot) {
      const shotPath = path.join(screenshotsDir, run.captureRejectShot);
      await page.screenshot({ path: shotPath, fullPage: true });
      log(`  Screenshot saved: ${shotPath}`);
    }

    await page.locator('#reset-btn').click();
    await clickSvgEdge(page, graph.edges[0].id);
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
  } else if (run.type === 'topo-sort') {
    await page.locator('#reset-btn').click();
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    const wrongStars = (await page.locator('#feedback-stars').textContent())?.trim() || '';
    assert(wrongStars === '', `${tag}: invalid topo order should earn 0 stars, got "${wrongStars}"`);
  } else if (run.type === 'max-flow') {
    await page.locator('#reset-btn').click();
    const firstEdge = graph.edges[0];
    const row = page.locator(`#flow-controls .aa-flow-row[data-edge-id="${firstEdge.id}"]`);
    const input = row.locator('input.aa-flow-input');
    await input.fill(String(firstEdge.capacity + 2));
    await input.press('Tab');
    const isOvercap = await row.evaluate((el) => el.classList.contains('is-overcap'));
    assert(isOvercap, `${tag}: expected .is-overcap on edge row ${firstEdge.id}`);
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

    await page.locator('#reset-btn').click();
    const interEdge = graph.edges.find(
      (e) =>
        (e.from !== graph.source && e.from !== graph.sink) ||
        (e.to !== graph.source && e.to !== graph.sink)
    );
    if (interEdge) {
      const interRow = page.locator(`#flow-controls .aa-flow-row[data-edge-id="${interEdge.id}"]`);
      const interInput = interRow.locator('input.aa-flow-input');
      await interInput.fill('1');
      await interInput.press('Tab');
      const hasUnbalanced = await page.locator('.aa-node-balance-pill.is-unbalanced').count();
      assert(hasUnbalanced > 0, `${tag}: expected .aa-node-balance-pill.is-unbalanced`);
      await page.locator('#submit-btn').click();
      await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    }
  }

  log(
    `PASS ${tag}: optimal=3★, replay=${replayInfo.totalSteps} steps ("${replayInfo.captionAfterNext.slice(0, 48)}..."), wrong-solution rejected, layout=${layout.docScrollWidth}/${layout.innerWidth}px`
  );
}

function computeFrameStats(deltas) {
  const sorted = [...deltas].sort((a, b) => a - b);
  const n = sorted.length;
  const pct = (p) => sorted[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const sum = deltas.reduce((acc, v) => acc + v, 0);
  return {
    count: n,
    min: sorted[0],
    mean: sum / n,
    p50: pct(50),
    p95: pct(95),
    p99: pct(99),
    max: sorted[n - 1],
    over33ms: deltas.filter((d) => d > 33.4).length,
    over50ms: deltas.filter((d) => d > 50).length,
  };
}

async function sampleRafDeltas(page, frameCount = 120, driverFn = null) {
  const samplerPromise = page.evaluate((count) => {
    return new Promise((resolve) => {
      const deltas = [];
      let prev = null;
      function step(ts) {
        if (prev !== null) {
          deltas.push(ts - prev);
        }
        prev = ts;
        if (deltas.length >= count) {
          resolve(deltas);
          return;
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }, frameCount);

  if (driverFn) {
    await driverFn();
  }
  const deltas = await samplerPromise;
  return computeFrameStats(deltas);
}

/**
 * 2. Frame Timing Suite (logs/frames.txt)
 * Samples ~120 rAF deltas at 1280x800 desktop, 390x844 mobile (1x), and 390x844 mobile under 4x CPU throttling during:
 * - Beat the Machine replay (Play)
 * - Active edge/node animations (MST .is-shaking cycle reject + shortest-path node clicks)
 */
function formatFrameLine(label, stats, extra = '') {
  const prefix = extra ? `${label} ${extra}` : label;
  return (
    `  [${prefix}] frames=${stats.count} | ` +
    `min=${stats.min.toFixed(2)}ms mean=${stats.mean.toFixed(2)}ms ` +
    `p50=${stats.p50.toFixed(2)}ms p95=${stats.p95.toFixed(2)}ms ` +
    `p99=${stats.p99.toFixed(2)}ms max=${stats.max.toFixed(2)}ms | ` +
    `>33.4ms=${stats.over33ms} >50ms=${stats.over50ms}`
  );
}

async function runViewportFrameTiming(browser, appUrl, vp, fLog, consoleErrors, pageErrors) {
  const cpuRate = vp.cpuThrottlingRate ?? 1;
  fLog(`=== Viewport: ${vp.name} (CPU ${cpuRate}x) ===`);
  const ctx = await browser.newContext(vp.contextOpts);
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[frames ${vp.name} console.error] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    pageErrors.push(`[frames ${vp.name} pageerror] ${err.message}`);
  });

  let cdp = null;
  if (cpuRate !== 1) {
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  }

  try {
    // A) Beat the Machine Replay (Play) on Shortest Path Diff 3 (seed 303)
    await page.goto(`${appUrl}?type=shortest-path&seed=303&difficulty=3`, { waitUntil: 'networkidle' });
    await page.locator('#replay-speed-select').selectOption('2');
    const replayStats = await sampleRafDeltas(page, 120, async () => {
      await page.locator('#replay-play-btn').click();
    });
    const replayCounterAfter = (await page.locator('#replay-counter').textContent())?.trim() || '';
    const replayCurPlay = (await page.locator('#replay-play-btn').textContent())?.trim();
    if (replayCurPlay === 'Pause') {
      await page.locator('#replay-play-btn').click();
    }
    fLog(formatFrameLine('Beat the Machine Replay Play', replayStats, `counter="${replayCounterAfter}"`));

    // B) Active MST .is-shaking animation + edge clicks
    const mstPuzzle = {
      type: 'mst',
      title: 'Frame Timing MST',
      difficulty: 2,
      width: 800,
      height: 520,
      nodes: [
        { id: 'A', label: 'A', x: 160, y: 130 },
        { id: 'B', label: 'B', x: 620, y: 130 },
        { id: 'C', label: 'C', x: 620, y: 390 },
        { id: 'D', label: 'D', x: 160, y: 390 },
      ],
      edges: [
        { id: 'eAB', from: 'A', to: 'B', weight: 1, directed: false },
        { id: 'eBC', from: 'B', to: 'C', weight: 2, directed: false },
        { id: 'eCD', from: 'C', to: 'D', weight: 3, directed: false },
        { id: 'eAC', from: 'A', to: 'C', weight: 8, directed: false },
      ],
    };
    await page.goto(`${appUrl}?puzzle=${encodeURIComponent(JSON.stringify(mstPuzzle))}`, {
      waitUntil: 'networkidle',
    });
    await clickSvgEdge(page, 'eAB');
    await clickSvgEdge(page, 'eBC');
    const mstStats = await sampleRafDeltas(page, 120, async () => {
      for (let i = 0; i < 3; i++) {
        await clickSvgEdge(page, 'eAC');
        await page.waitForTimeout(430);
      }
    });
    fLog(formatFrameLine('Active MST .is-shaking', mstStats));

    // C) Active Path Node Clicks & Step-Back
    const spPuzzle = {
      type: 'shortest-path',
      title: 'Frame Timing Path',
      difficulty: 2,
      width: 800,
      height: 520,
      start: 'A',
      target: 'E',
      nodes: [
        { id: 'A', label: 'A', x: 120, y: 260 },
        { id: 'B', label: 'B', x: 280, y: 150 },
        { id: 'C', label: 'C', x: 440, y: 340 },
        { id: 'D', label: 'D', x: 580, y: 160 },
        { id: 'E', label: 'E', x: 700, y: 260 },
      ],
      edges: [
        { id: 'p1', from: 'A', to: 'B', weight: 2, directed: false },
        { id: 'p2', from: 'B', to: 'C', weight: 3, directed: false },
        { id: 'p3', from: 'C', to: 'D', weight: 2, directed: false },
        { id: 'p4', from: 'D', to: 'E', weight: 2, directed: false },
      ],
    };
    await page.goto(`${appUrl}?puzzle=${encodeURIComponent(JSON.stringify(spPuzzle))}`, {
      waitUntil: 'networkidle',
    });
    const pathStats = await sampleRafDeltas(page, 120, async () => {
      await clickSvgNode(page, 'B');
      await page.waitForTimeout(160);
      await clickSvgNode(page, 'C');
      await page.waitForTimeout(160);
      await clickSvgNode(page, 'D');
      await page.waitForTimeout(160);
      await clickSvgNode(page, 'E');
      await page.waitForTimeout(160);
      await page.locator('#path-undo-btn').click();
      await page.waitForTimeout(160);
      await clickSvgNode(page, 'E');
    });
    fLog(formatFrameLine('Active Path Node Clicks', pathStats));

    const maxP50 = cpuRate > 1 ? 45 : 25;
    const maxMean = cpuRate > 1 ? 55 : 30;
    const maxP95 = cpuRate > 1 ? 100 : 50;
    for (const item of [replayStats, mstStats, pathStats]) {
      assert(
        item.p50 <= maxP50 && item.mean <= maxMean && item.p95 <= maxP95,
        `${vp.name} frame cadence degraded (mean=${item.mean.toFixed(2)}ms, p50=${item.p50.toFixed(2)}ms, p95=${item.p95.toFixed(2)}ms)`
      );
    }

    fLog('');
    return [
      { vp: vp.name, scenario: 'replay-play', stats: replayStats },
      { vp: vp.name, scenario: 'mst-shaking', stats: mstStats },
      { vp: vp.name, scenario: 'path-node-clicks', stats: pathStats },
    ];
  } finally {
    if (cdp) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
      await cdp.detach().catch(() => {});
    }
    await ctx.close();
  }
}

async function runFrameTimingSuite(browser, appUrl, consoleErrors, pageErrors) {
  const frameLines = [];
  const fLog = (msg) => {
    console.log(msg);
    frameLines.push(msg);
  };

  fLog('Algorithm Arena Frame Timing Verification (requestAnimationFrame ~120 frames)');
  fLog(`Timestamp: ${new Date().toISOString()}`);
  fLog('');

  const viewports = [
    { name: 'desktop-1280x800', cpuThrottlingRate: 1, contextOpts: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'mobile-390x844',
      cpuThrottlingRate: 1,
      contextOpts: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'mobile-390x844-cpu4x',
      cpuThrottlingRate: 4,
      contextOpts: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ];

  const allStats = [];
  for (const vp of viewports) {
    const vpStats = await runViewportFrameTiming(browser, appUrl, vp, fLog, consoleErrors, pageErrors);
    allStats.push(...vpStats);
  }

  fLog('SUMMARY: Frame timing verified across desktop (1280x800), mobile (390x844), and mobile 4x CPU throttle (390x844).');
  fs.writeFileSync(FRAMES_LOG_PATH, frameLines.join('\n') + '\n', 'utf8');
  return allStats;
}

/**
 * 3. Hub Regression + Stale Service Worker Test (logs/regression.txt)
 */
async function runHubRegressionAndSwTest(browser, baseUrl, server404s) {
  const regLines = [];
  const rLog = (msg) => {
    console.log(msg);
    regLines.push(msg);
  };

  rLog('Games Hub Regression & Stale Service Worker Verification');
  rLog(`Hub URL: ${baseUrl}/`);
  rLog(`Timestamp: ${new Date().toISOString()}`);
  rLog('');

  const failures = [];

  // --- Part A: Navigate from root hub UI through every game ---
  rLog('=== Part A: Root Hub Navigation & Sibling Game Console/Pageerror Regression ===');
  const hubCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await hubCtx.newPage();

  let currentConsoleErrors = [];
  let currentPageErrors = [];
  let currentHttpErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const loc = msg.location()?.url ? ` (${msg.location().url})` : '';
      currentConsoleErrors.push(`${msg.text()}${loc}`);
    }
  });
  page.on('pageerror', (err) => {
    currentPageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      currentHttpErrors.push(`HTTP ${res.status()} ${res.url()}`);
    }
  });

  const resetCollectors = () => {
    currentConsoleErrors = [];
    currentPageErrors = [];
    currentHttpErrors = [];
    server404s.length = 0;
  };

  resetCollectors();
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const hubTitle = await page.title();
  const tiles = await page.locator('.game-tile').evaluateAll((els) =>
    els.map((el) => ({
      title: el.querySelector('.tile-title')?.textContent?.trim() || '',
      href: el.querySelector('a.play-link')?.getAttribute('href') || '',
    }))
  );
  rLog(
    `HUB "/" (title="${hubTitle}", tiles=${tiles.length}): console.error=${currentConsoleErrors.length}, pageerror=${currentPageErrors.length}, http>=400=${currentHttpErrors.length}`
  );
  if (currentConsoleErrors.length || currentPageErrors.length || currentHttpErrors.length) {
    failures.push({
      target: 'Hub /',
      consoleErrors: [...currentConsoleErrors],
      pageErrors: [...currentPageErrors],
      httpErrors: [...currentHttpErrors],
      server404s: [...server404s],
    });
  }

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    resetCollectors();

    const playLink = page.locator('.game-tile').nth(i).locator('a.play-link');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 15000 }),
      playLink.click(),
    ]);
    await page.waitForTimeout(800);
    const loadedUrl = page.url();
    const pageTitle = await page.title();

    rLog(
      `GAME [${tile.title}] (${tile.href} -> ${loadedUrl}, title="${pageTitle}"): ` +
        `console.error=${currentConsoleErrors.length}, pageerror=${currentPageErrors.length}, http>=400=${currentHttpErrors.length}`
    );
    if (currentConsoleErrors.length || currentPageErrors.length || currentHttpErrors.length || server404s.length) {
      for (const e of currentConsoleErrors) rLog(`  [console.error] ${e}`);
      for (const e of currentPageErrors) rLog(`  [pageerror] ${e}`);
      for (const e of currentHttpErrors) rLog(`  [http] ${e}`);
      for (const p of server404s) rLog(`  [server 404] ${p}`);
      failures.push({
        target: `${tile.title} (${tile.href})`,
        consoleErrors: [...currentConsoleErrors],
        pageErrors: [...currentPageErrors],
        httpErrors: [...currentHttpErrors],
        server404s: [...server404s],
      });
    }
  }

  await hubCtx.close();
  rLog('');

  // --- Part B: Stale Service Worker Eviction Test ---
  rLog('=== Part B: Stale Service Worker Cache Eviction Test (games-hub-v1/v2/v3 -> games-hub-v4) ===');
  const swCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const swPage = await swCtx.newPage();
  const swConsoleErrors = [];
  const swPageErrors = [];
  const swHttpErrors = [];
  const interceptedArenaResponses = [];
  swPage.on('console', (msg) => {
    if (msg.type() === 'error') swConsoleErrors.push(msg.text());
  });
  swPage.on('pageerror', (err) => {
    swPageErrors.push(err.message);
  });
  swPage.on('response', async (res) => {
    if (res.status() >= 400) swHttpErrors.push(`HTTP ${res.status()} ${res.url()}`);
    const urlPath = new URL(res.url()).pathname;
    if (urlPath.startsWith('/algorithm-arena/')) {
      try {
        const body = await res.text();
        interceptedArenaResponses.push({
          path: urlPath,
          status: res.status(),
          fromSW: res.fromServiceWorker(),
          hasStaleMarker: body.includes('STALE_V3'),
          length: body.length,
        });
      } catch {
        // Ignore non-text or cancelled bodies
      }
    }
  });

  // 1. Load a same-origin static non-SW page to pre-seed stale caches (v1/v2/v3) before sw.js registers
  await swPage.goto(`${baseUrl}/manifest.json`, { waitUntil: 'networkidle' });
  const seededKeys = await swPage.evaluate(async () => {
    const staleHtmlV1 = '<!DOCTYPE html><html><body><!-- STALE_CACHE_V1 -->Stale V1</body></html>';
    const staleHtmlV2 = '<!DOCTYPE html><html><body><!-- STALE_CACHE_V2 -->Stale V2</body></html>';
    const staleHtmlV3 = '<!DOCTYPE html><html><head><title>STALE_V3</title></head><body><!-- STALE_V3 -->Stale V3</body></html>';
    const staleValidatorsV3 = '/* STALE_V3 */ export const STALE_V3 = true;';
    const staleAppV3 = '/* STALE_V3 */ window.__STALE_V3 = true;';

    const c1 = await caches.open('games-hub-v1');
    await c1.put('./index.html', new Response(staleHtmlV1, { headers: { 'Content-Type': 'text/html' } }));
    const c2 = await caches.open('games-hub-v2');
    await c2.put('./index.html', new Response(staleHtmlV2, { headers: { 'Content-Type': 'text/html' } }));
    const c3 = await caches.open('games-hub-v3');
    await c3.put('./index.html', new Response(staleHtmlV3, { headers: { 'Content-Type': 'text/html' } }));
    await c3.put('./algorithm-arena/index.html', new Response(staleHtmlV3, { headers: { 'Content-Type': 'text/html' } }));
    await c3.put(
      './algorithm-arena/engine/validators.js',
      new Response(staleValidatorsV3, { headers: { 'Content-Type': 'application/javascript' } })
    );
    await c3.put(
      './algorithm-arena/ui/app.js',
      new Response(staleAppV3, { headers: { 'Content-Type': 'application/javascript' } })
    );
    return await caches.keys();
  });
  rLog(`Seeded stale caches before SW activation: [${seededKeys.join(', ')}]`);
  assert(
    seededKeys.includes('games-hub-v1') && seededKeys.includes('games-hub-v2') && seededKeys.includes('games-hub-v3'),
    `Failed to seed stale caches: ${JSON.stringify(seededKeys)}`
  );

  // 2. Navigate to / so sw.js installs & activates, then reload
  await swPage.waitForTimeout(100);
  swConsoleErrors.length = 0;
  swPageErrors.length = 0;
  swHttpErrors.length = 0;
  await swPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await swPage.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (reg.active && reg.active.state !== 'activated') {
      await new Promise((resolve) => {
        reg.active.addEventListener('statechange', () => {
          if (reg.active.state === 'activated') resolve();
        });
      });
    }
  });
  await swPage.reload({ waitUntil: 'networkidle' });

  const swState = await swPage.evaluate(async () => {
    const keys = await caches.keys();
    const hasController = Boolean(navigator.serviceWorker.controller);
    const controllerScript = navigator.serviceWorker.controller?.scriptURL || '';
    const hubCache = keys.includes('games-hub-v4') ? await caches.open('games-hub-v4') : null;
    const readCachedText = async (path) => {
      if (!hubCache) return '';
      const res = await hubCache.match(path);
      return res ? await res.text() : '';
    };
    const cachedRootText = await readCachedText('./index.html');
    const cachedArenaText = await readCachedText('./algorithm-arena/index.html');
    const cachedValidatorsText = await readCachedText('./algorithm-arena/engine/validators.js');
    const cachedAppText = await readCachedText('./algorithm-arena/ui/app.js');
    return {
      keys,
      hasController,
      controllerScript,
      bodyHtml: document.documentElement.outerHTML.slice(0, 800),
      cachedRootHasFreshTitle: cachedRootText.includes('VAISHNAV / GAMES'),
      cachedRootHasStale: cachedRootText.includes('STALE_V3') || cachedRootText.includes('STALE_CACHE_'),
      cachedArenaHasFreshTitle: cachedArenaText.includes('Algorithm Arena'),
      cachedArenaHasStale: cachedArenaText.includes('STALE_V3') || cachedArenaText.includes('STALE_CACHE_'),
      cachedValidatorsLive:
        cachedValidatorsText.includes('computeTopoStars') && !cachedValidatorsText.includes('STALE_V3'),
      cachedAppLive: cachedAppText.includes('parsePuzzleParam') && !cachedAppText.includes('STALE_V3'),
    };
  });

  rLog(
    `After SW activation + reload: caches=[${swState.keys.join(', ')}], controller=${swState.hasController} (${swState.controllerScript})`
  );
  assert(!swState.keys.includes('games-hub-v1'), `Stale cache games-hub-v1 was NOT evicted: ${swState.keys}`);
  assert(!swState.keys.includes('games-hub-v2'), `Stale cache games-hub-v2 was NOT evicted: ${swState.keys}`);
  assert(!swState.keys.includes('games-hub-v3'), `Stale cache games-hub-v3 was NOT evicted: ${swState.keys}`);
  assert(swState.keys.includes('games-hub-v4'), `Expected games-hub-v4 to be active: ${swState.keys}`);
  assert(swState.hasController, 'Expected active navigator.serviceWorker.controller after reload');
  assert(
    swState.cachedRootHasFreshTitle && !swState.cachedRootHasStale,
    'Expected games-hub-v4 cached ./index.html to be fresh'
  );
  assert(
    swState.cachedArenaHasFreshTitle && !swState.cachedArenaHasStale,
    'Expected games-hub-v4 cached ./algorithm-arena/index.html to be fresh'
  );
  assert(swState.cachedValidatorsLive, 'Expected games-hub-v4 cached ./algorithm-arena/engine/validators.js to be live');
  assert(swState.cachedAppLive, 'Expected games-hub-v4 cached ./algorithm-arena/ui/app.js to be live');
  assert(
    swState.bodyHtml.includes('VAISHNAV') && !swState.bodyHtml.includes('STALE_V3'),
    'Expected live / DOM to serve fresh hub content'
  );

  // 3. Navigate to /algorithm-arena/ under active SW controller and verify live network/SW-intercepted modules
  interceptedArenaResponses.length = 0;
  await swPage.goto(`${baseUrl}/algorithm-arena/`, { waitUntil: 'networkidle' });
  await swPage.locator('#graph-svg .graph-node').first().waitFor({ state: 'visible', timeout: 3000 });
  const arenaLiveCheck = await swPage.evaluate(async () => {
    const html = document.documentElement.outerHTML;
    const engineMod = await import('/algorithm-arena/engine/index.js');
    const [valText, appText] = await Promise.all([
      fetch('/algorithm-arena/engine/validators.js').then((r) => r.text()),
      fetch('/algorithm-arena/ui/app.js').then((r) => r.text()),
    ]);
    return {
      htmlOk: html.includes('Algorithm Arena') && !html.includes('STALE_V3'),
      nodeCount: document.querySelectorAll('#graph-svg .graph-node').length,
      staleGlobal: window.__STALE_V3,
      hasComputeTopoStars: typeof engineMod.computeTopoStars === 'function',
      hasValidatePuzzleSchema: typeof engineMod.validatePuzzleSchema === 'function',
      valFetchOk: !valText.includes('STALE_V3') && valText.includes('computeTopoStars'),
      appFetchOk: !appText.includes('STALE_V3') && appText.includes('parsePuzzleParam'),
    };
  });
  assert(arenaLiveCheck.htmlOk && arenaLiveCheck.nodeCount >= 4, 'Expected fresh /algorithm-arena/ DOM under active SW');
  assert(arenaLiveCheck.staleGlobal === undefined, 'Stale V3 UI sentinel executed!');
  assert(
    arenaLiveCheck.hasComputeTopoStars && arenaLiveCheck.hasValidatePuzzleSchema,
    'Expected active JS engine module to expose computeTopoStars & validatePuzzleSchema'
  );
  assert(arenaLiveCheck.valFetchOk && arenaLiveCheck.appFetchOk, 'Expected live engine/validators.js & ui/app.js via SW');

  const requiredIntercepts = [
    '/algorithm-arena/',
    '/algorithm-arena/ui/app.js',
    '/algorithm-arena/engine/validators.js',
  ];
  for (const reqPath of requiredIntercepts) {
    const hit = interceptedArenaResponses.find((r) => r.path === reqPath);
    assert(hit, `Missing SW-intercepted response for ${reqPath}`);
    assert(hit.status === 200 && hit.fromSW && !hit.hasStaleMarker, `Stale or non-SW response for ${reqPath}: ${JSON.stringify(hit)}`);
  }

  rLog(
    `SW Verification PASS: evicted [games-hub-v1, games-hub-v2, games-hub-v3], active [games-hub-v4], ` +
      `SW-served live /algorithm-arena/ (${interceptedArenaResponses.length} clean responses, !STALE_V3), ` +
      `console.error=${swConsoleErrors.length}, pageerror=${swPageErrors.length}, http>=400=${swHttpErrors.length}`
  );

  if (swConsoleErrors.length || swPageErrors.length || swHttpErrors.length) {
    failures.push({
      target: 'Service Worker / + /algorithm-arena/',
      consoleErrors: swConsoleErrors,
      pageErrors: swPageErrors,
      httpErrors: swHttpErrors,
    });
  }

  await swCtx.close();

  rLog('');
  if (failures.length === 0) {
    rLog(`SUMMARY: HUB REGRESSION & STALE SW PASSED (Hub + ${tiles.length} games + Stale SW eviction: 0 console errors, 0 pageerrors)`);
  } else {
    rLog(`SUMMARY: REGRESSION DETECTED ${failures.length} TARGET(S) WITH ERRORS`);
  }

  fs.writeFileSync(REGRESSION_LOG_PATH, regLines.join('\n') + '\n', 'utf8');
  return { tiles, failures };
}

async function main() {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  const lines = [];
  const log = (msg) => {
    console.log(msg);
    lines.push(msg);
  };

  const worlds = getWorlds();
  const runs = [];
  const extraSeeds = [
    { seed: 202, difficulty: 2 },
    { seed: 303, difficulty: 3 },
  ];

  for (const type of PUZZLE_TYPES) {
    const world = worlds.find((w) => w.type === type);
    const lvl1 = world.levels[0];
    runs.push({
      via: 'campaign',
      type,
      levelId: lvl1.id,
      seed: lvl1.seed,
      difficulty: lvl1.difficulty,
      captureOptimalShot: `desktop-${type}-optimal.png`,
      captureReplayShot: type === 'shortest-path' ? 'desktop-replay.png' : null,
      captureRejectShot: type === 'mst' ? 'desktop-mst-cycle-reject.png' : null,
    });
    for (const extra of extraSeeds) {
      runs.push({
        via: 'custom',
        type,
        seed: extra.seed,
        difficulty: extra.difficulty,
      });
    }
  }

  const { chromium } = await loadPlaywright();
  const executablePath = getChromeExecutablePath();
  const server404s = [];
  const { server, baseUrl } = await startStaticServer(REPO_ROOT, (missingPath) => {
    server404s.push(missingPath);
  });
  const appUrl = `${baseUrl}/algorithm-arena/`;

  log(`Algorithm Arena Playwright Verification`);
  log(`URL: ${appUrl}`);
  log(`Chrome: ${executablePath}`);
  log(`Timestamp: ${new Date().toISOString()}`);
  log('');

  let browser;
  const consoleErrors = [];
  const pageErrors = [];

  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // --- 1A. INDEPENDENT HARDCODED CHECKS (NO ENGINE SOLVER) ---
    const hcCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const hcPage = await hcCtx.newPage();
    hcPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[hardcoded console.error] ${msg.text()}`);
    });
    hcPage.on('response', (res) => {
      if (res.status() >= 400) consoleErrors.push(`[hardcoded HTTP ${res.status()}] ${res.url()}`);
    });
    hcPage.on('pageerror', (err) => {
      pageErrors.push(`[hardcoded pageerror] ${err.message}`);
    });
    await runIndependentHardcodedChecks(hcPage, appUrl, log);
    log('');
    await runAdversarialPuzzleChecks(hcPage, appUrl, log);
    await hcCtx.close();
    log('');

    // --- 1B. DESKTOP 1280x800 (12 multi-seed runs + Hint + Daily Challenge + localStorage check) ---
    log('=== Desktop 1280x800 Suite (4 types x 3 seeds = 12 runs) ===');
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[desktop console.error] ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        consoleErrors.push(`[desktop HTTP ${res.status()}] ${res.url()}`);
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(`[desktop pageerror] ${err.message}`);
    });

    await page.goto(appUrl, { waitUntil: 'networkidle' });

    for (let i = 0; i < runs.length; i++) {
      await verifyRun({
        page,
        run: runs[i],
        runIdx: i,
        viewportName: 'desktop',
        screenshotsDir: LOGS_DIR,
        log,
      });
    }

    await page.locator('#hint-btn').click();
    await page.locator('#feedback-banner.is-hint').waitFor({ state: 'visible', timeout: 2000 });
    const hintsLeft = (await page.locator('#hints-left').textContent())?.trim();
    assert(hintsLeft === '2', `Expected hintsLeft=2 after 1 hint, got "${hintsLeft}"`);

    await page.locator('#daily-challenge-btn').click();
    const dailyBadge = (await page.locator('#puzzle-diff-badge').textContent())?.trim() || '';
    const expectedLocalDate = await page.evaluate(() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    });
    assert(
      dailyBadge.includes(`Daily (Local Date: ${expectedLocalDate})`),
      `Expected Daily badge with Local Date ${expectedLocalDate}, got "${dailyBadge}"`
    );
    await checkViewportLayout(page, '[desktop][daily]');

    const stored = await page.evaluate(() => localStorage.getItem('algo-arena:progress'));
    const parsed = stored ? JSON.parse(stored) : null;
    assert(
      parsed && Object.keys(parsed.levels || {}).length >= 4,
      `Expected >=4 campaign levels stored in algo-arena:progress, got ${stored}`
    );
    const totalStarsText = (await page.locator('#total-stars-value').textContent())?.trim() || '';
    assert(totalStarsText.startsWith('12 /'), `Expected 12 / 60 total stars, got "${totalStarsText}"`);
    log(`PASS [desktop] Hint (3->2), Daily Challenge (${dailyBadge}), localStorage stars (${totalStarsText})`);
    await desktopCtx.close();

    // --- 1C. MOBILE 390x844 (all 4 puzzle types interactive + zero overflow) ---
    log('');
    log('=== Mobile 390x844 Suite (all 4 puzzle types) ===');
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[mobile console.error] ${msg.text()}`);
    });
    mPage.on('response', (res) => {
      if (res.status() >= 400) {
        consoleErrors.push(`[mobile HTTP ${res.status()}] ${res.url()}`);
      }
    });
    mPage.on('pageerror', (err) => {
      pageErrors.push(`[mobile pageerror] ${err.message}`);
    });

    await mPage.goto(appUrl, { waitUntil: 'networkidle' });
    const mobileRuns = runs
      .filter((r) => r.via === 'campaign')
      .map((r) => ({
        ...r,
        captureOptimalShot: `mobile-${r.type}-optimal.png`,
        captureReplayShot: null,
        captureRejectShot: null,
      }));

    for (let i = 0; i < mobileRuns.length; i++) {
      await verifyRun({
        page: mPage,
        run: mobileRuns[i],
        runIdx: i,
        viewportName: 'mobile',
        screenshotsDir: LOGS_DIR,
        log,
      });
    }
    await mobileCtx.close();

    // --- 2. FRAME TIMING SUITE (logs/frames.txt) ---
    log('');
    log('=== Running Frame Timing Suite -> logs/frames.txt ===');
    await runFrameTimingSuite(browser, appUrl, consoleErrors, pageErrors);
    log(`PASS Frame timing log written: ${FRAMES_LOG_PATH}`);

    // --- 3. HUB REGRESSION + STALE SW TEST (logs/regression.txt) ---
    log('');
    log('=== Running Hub Regression + Stale SW Test -> logs/regression.txt ===');
    const regResult = await runHubRegressionAndSwTest(browser, baseUrl, server404s);
    log(`Regression log written: ${REGRESSION_LOG_PATH} (tiles=${regResult.tiles.length}, targets_with_errors=${regResult.failures.length})`);

    assert(consoleErrors.length === 0, `Console errors detected:\n${consoleErrors.join('\n')}`);
    assert(pageErrors.length === 0, `Page errors detected:\n${pageErrors.join('\n')}`);
    assert(
      regResult.failures.length === 0,
      `Hub regression errors detected:\n${JSON.stringify(regResult.failures, null, 2)}`
    );

    log('');
    log(
      'SUMMARY: ALL CHECKS PASSED (4 hardcoded ?puzzle checks + 5 adversarial ?puzzle checks + 12 desktop runs + 4 mobile runs + Hint/Daily/Storage + 9 frame-timing runs incl. 390px 4x CPU + Hub/9-game regression + Stale games-hub-v3->v4 SW eviction, 0 console.error, 0 pageerror, 0 horizontal overflow)'
    );
  } catch (err) {
    log('');
    log(`FAIL: ${err.stack || err.message}`);
    if (consoleErrors.length > 0) log(`Console errors:\n${consoleErrors.join('\n')}`);
    if (pageErrors.length > 0) log(`Page errors:\n${pageErrors.join('\n')}`);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(VERIFY_LOG_PATH, lines.join('\n') + '\n', 'utf8');
    if (browser) await browser.close();
    server.close();
  }
}

main();
