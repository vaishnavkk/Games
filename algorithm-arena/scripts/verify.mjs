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

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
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

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath.endsWith('/')) relPath += 'index.html';
      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      const absPath = path.join(rootDir, safePath);

      if (!absPath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      fs.readFile(absPath, (err, data) => {
        if (err) {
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
  // Find an unobstructed point along the edge segment in client coordinates
  // so real page.mouse.click hits the <g class="graph-edge"> cleanly even when
  // edge labels or crossing lines share the midpoint.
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

  // Step via Next button
  await page.locator('#replay-next-btn').click();
  const afterNextCounter = (await page.locator('#replay-counter').textContent())?.trim() || '';
  assert(
    afterNextCounter === `1 / ${totalSteps}`,
    `${label}: expected 1 / ${totalSteps} after Next, got "${afterNextCounter}"`
  );
  const captionAfterNext = (await page.locator('#replay-caption').textContent())?.trim() || '';
  assert(captionAfterNext.length > 0, `${label}: replay caption is empty after Next`);

  // Switch to 2x speed and press Play, verify auto-advance, then Pause and Reset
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

  // Pause if still playing, then Reset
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

  // 1. Optimal submission via real UI interactions
  if (run.type === 'shortest-path') {
    const pathIds = solved.solution.path;
    assert(pathIds.length >= 2, `${tag}: solved path too short`);
    for (let i = 1; i < pathIds.length; i++) {
      await clickSvgNode(page, pathIds[i]);
    }
    // Exercise step-back once then step forward again on first seed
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
        // Exercise + button on first positive edge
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

  // 2. Beat the Machine Replay check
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

  // 3. Deliberately wrong solution checks
  if (run.type === 'shortest-path') {
    await page.locator('#reset-btn').click();
    // Broken / incomplete path (only start node)
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    const wrongStars = (await page.locator('#feedback-stars').textContent())?.trim() || '';
    assert(wrongStars === '', `${tag}: broken path should earn 0 stars, got "${wrongStars}"`);
  } else if (run.type === 'mst') {
    // Currently optimal MST is selected; pick any remaining edge to force a cycle rejection
    const selectedSet = new Set(solved.solution.selectedEdgeIds);
    const cycleEdge = graph.edges.find(
      (e) => !selectedSet.has(e.id) && wouldCreateCycle(graph, solved.solution.selectedEdgeIds, e.id)
    );
    assert(cycleEdge, `${tag}: expected a cycle-forming edge in MST graph`);
    await clickSvgEdge(page, cycleEdge.id);
    // Verify .is-shaking appears on the rejected edge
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

    // Also reset, select 1 edge (incomplete tree), and submit -> rejected
    await page.locator('#reset-btn').click();
    await clickSvgEdge(page, graph.edges[0].id);
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
  } else if (run.type === 'topo-sort') {
    // Reset restores guaranteed invalid initial order, submit -> rejected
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
    // Over-capacity flow
    await input.fill(String(firstEdge.capacity + 2));
    await input.press('Tab');
    const isOvercap = await row.evaluate((el) => el.classList.contains('is-overcap'));
    assert(isOvercap, `${tag}: expected .is-overcap on edge row ${firstEdge.id}`);
    await page.locator('#submit-btn').click();
    await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });

    // Unbalanced flow on an intermediate node (if any edge touches a non-source/sink node)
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
      const hasUnbalanced = await page
        .locator('.aa-node-balance-pill.is-unbalanced')
        .count();
      assert(hasUnbalanced > 0, `${tag}: expected .aa-node-balance-pill.is-unbalanced`);
      await page.locator('#submit-btn').click();
      await page.locator('#feedback-banner.is-invalid').waitFor({ state: 'visible', timeout: 2000 });
    }
  }

  log(
    `PASS ${tag}: optimal=3★, replay=${replayInfo.totalSteps} steps ("${replayInfo.captionAfterNext.slice(0, 48)}..."), wrong-solution rejected, layout=${layout.docScrollWidth}/${layout.innerWidth}px`
  );
}

async function main() {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  const lines = [];
  const log = (msg) => {
    console.log(msg);
    lines.push(msg);
  };

  const worlds = getWorlds();
  // 4 puzzle types x 3 seeds = 12 runs (seed 1 via Campaign Level 1, seeds 2 & 3 via Custom Seed UI)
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
  const { server, baseUrl } = await startStaticServer(REPO_ROOT);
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

    // --- DESKTOP 1280x800 (all 12 runs + Hint + Daily Challenge + localStorage check) ---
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

    // Verify Hint button + Daily Challenge + localStorage progress
    await page.locator('#hint-btn').click();
    await page.locator('#feedback-banner.is-hint').waitFor({ state: 'visible', timeout: 2000 });
    const hintsLeft = (await page.locator('#hints-left').textContent())?.trim();
    assert(hintsLeft === '2', `Expected hintsLeft=2 after 1 hint, got "${hintsLeft}"`);

    await page.locator('#daily-challenge-btn').click();
    const dailyBadge = (await page.locator('#puzzle-diff-badge').textContent())?.trim() || '';
    assert(dailyBadge.includes('Daily'), `Expected Daily badge, got "${dailyBadge}"`);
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

    // --- MOBILE 390x844 (all 4 puzzle types interactive + zero overflow) ---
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

    assert(consoleErrors.length === 0, `Console errors detected:\n${consoleErrors.join('\n')}`);
    assert(pageErrors.length === 0, `Page errors detected:\n${pageErrors.join('\n')}`);

    log('');
    log(`SUMMARY: ALL CHECKS PASSED (12 desktop runs + 4 mobile runs + Hint/Daily/Storage, 0 console.error, 0 pageerror, 0 horizontal overflow)`);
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
