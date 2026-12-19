import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRATCH_DIR = process.env.RESULTS_DIR || join(tmpdir(), 'pm-verify-results');
mkdirSync(SCRATCH_DIR, { recursive: true });
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FRONTEND_URL = 'http://localhost:5173';
const BACKEND_URL = 'http://localhost:8000';
const CDP_PORT = 9224;

const tempProfile = mkdtempSync(join(tmpdir(), 'chrome-phase-e-'));
const chrome = spawn(CHROME_PATH, [
  '--headless=new',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${tempProfile}`,
  '--window-size=1440,900',
  '--no-first-run',
  '--no-default-browser-check',
  'about:blank',
]);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const results = [];
function record(id, name, status, details) {
  results.push({ id, name, status, details });
  console.log(`[${status}] ${id} - ${name}`);
}

async function run() {
  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const tabs = await res.json();
      const tab = tabs.find((t) => t.type === 'page') || tabs[0];
      if (tab?.webSocketDebuggerUrl) {
        wsUrl = tab.webSocketDebuggerUrl;
        break;
      }
    } catch {}
    await sleep(300);
  }
  if (!wsUrl) throw new Error(`Could not connect to Chrome CDP on port ${CDP_PORT}`);

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let msgId = 1;
  const pending = new Map();
  const eventListeners = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && eventListeners.has(msg.method)) {
      for (const cb of eventListeners.get(msg.method)) {
        cb(msg.params);
      }
    }
  };

  function on(method, cb) {
    if (!eventListeners.has(method)) eventListeners.set(method, []);
    eventListeners.get(method).push(cb);
  }

  function send(method, params = {}) {
    const id = msgId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Runtime evaluation error'
      );
    }
    return res.result?.value;
  }

  const consoleErrors = [];
  const consoleWarnings = [];
  const runtimeExceptions = [];
  const networkRequests = new Map();
  const failedRequests = [];
  const apiEvents = [];

  on('Runtime.consoleAPICalled', (p) => {
    const text = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    if (p.type === 'error') consoleErrors.push(text);
    else if (p.type === 'warning') consoleWarnings.push(text);
  });

  on('Runtime.exceptionThrown', (p) => {
    runtimeExceptions.push(
      p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Unknown exception'
    );
  });

  on('Network.requestWillBeSent', (p) => {
    const { requestId, request } = p;
    networkRequests.set(requestId, {
      url: request.url,
      method: request.method,
      status: null,
      responseBody: null,
    });
  });

  on('Network.responseReceived', (p) => {
    const entry = networkRequests.get(p.requestId);
    if (entry) entry.status = p.response.status;
  });

  on('Network.loadingFinished', async (p) => {
    const entry = networkRequests.get(p.requestId);
    if (!entry) return;
    if (
      entry.url.includes('/api/v1/working/reports/') ||
      (entry.method !== 'GET' && entry.url.includes('/api/v1/'))
    ) {
      try {
        const bodyRes = await send('Network.getResponseBody', { requestId: p.requestId });
        entry.responseBody = bodyRes.body;
      } catch {}
      apiEvents.push({ ...entry });
    }
    if (entry.status >= 400) {
      failedRequests.push({ url: entry.url, method: entry.method, status: entry.status });
    }
  });

  on('Network.loadingFailed', (p) => {
    const entry = networkRequests.get(p.requestId);
    failedRequests.push({
      url: entry?.url || p.requestId,
      method: entry?.method || '',
      errorText: p.errorText,
    });
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('DOM.enable');
  await send('Network.enable');

  async function setInputValue(selector, value) {
    return evaluate(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        if (el.tagName === 'INPUT') {
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return true;
      })()
    `);
  }

  async function focusAndType(selector, textToType) {
    await evaluate(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) throw new Error('Input not found: ' + ${JSON.stringify(selector)});
        el.scrollIntoView({ block: 'center' });
        el.focus();
        if (el.value !== '') {
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          setter.call(el, '');
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      })()
    `);
    await sleep(60);
    for (const ch of textToType) {
      await send('Input.insertText', { text: ch });
      await sleep(15);
    }
    await sleep(60);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).blur()`);
    await sleep(60);
  }

  async function waitForSelector(selector, timeoutMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const exists = await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`);
      if (exists) return true;
      await sleep(100);
    }
    return false;
  }

  async function waitForCondition(expr, timeoutMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await evaluate(expr)) return true;
      } catch {}
      await sleep(100);
    }
    return false;
  }

  async function waitForApiEvent(startIdx, method, endpointPart, timeoutMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = apiEvents.slice(startIdx).find((e) => e.method === method && e.url.includes(endpointPart));
      if (found) return found;
      await sleep(80);
    }
    return null;
  }

  async function waitForRouteReady(expectedPath, timeoutMs = 8000) {
    await waitForCondition(
      `window.location.pathname === ${JSON.stringify(expectedPath)} && document.body.innerText.trim().length > 20`,
      timeoutMs
    );
    await waitForCondition(`!document.querySelector('.loading-state, .spinner')`, 4000);
  }

  async function clickCenter(selector) {
    const ok = await waitForSelector(selector, 5000);
    if (!ok) {
      const debugInfo = await evaluate(`({
        path: window.location.pathname,
        modals: document.querySelectorAll('.wrl-modal-card').length,
        modalText: document.querySelector('.wrl-modal-card')?.innerText || '',
        errText: document.querySelector('.entry-error-summary')?.innerText || '',
        rows: document.querySelectorAll('.wrl-desktop-table tbody tr').length,
      })`);
      throw new Error(`Element not found: ${selector} | debug=${JSON.stringify(debugInfo)}`);
    }
    const box = await evaluate(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()
    `);
    if (!box) throw new Error(`Element not found after wait: ${selector}`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }

  async function loginAs(account, password = '123') {
    const hasLogout = await evaluate(`!!document.querySelector('.logout-btn')`);
    if (hasLogout) {
      await clickCenter('.logout-btn');
      await waitForSelector('#account', 8000);
    }
    const onLogin = await evaluate(`window.location.pathname === '/login'`);
    if (!onLogin) {
      await send('Page.navigate', { url: `${FRONTEND_URL}/login` });
    }
    const accountReady = await waitForSelector('#account', 10000);
    if (!accountReady) {
      throw new Error('Login page failed to render #account within 10s');
    }
    await setInputValue('#account', account);
    await setInputValue('#password', password);
    await clickCenter('.btn-submit-login');
    await waitForCondition(`window.location.pathname !== '/login' && !!document.querySelector('.sidebar-nav, .logout-btn')`, 10000);
    await sleep(300);
  }

  async function testWorkerListWorkflow({
    testId,
    account,
    formPath,
    listPath,
    endpointPart,
    fillCreateFn,
    editFieldId,
    initialValStr,
    editedValStr,
    verifyCascadeChange = false,
  }) {
    await loginAs(account);
    await waitForCondition(`window.location.pathname === ${JSON.stringify(formPath)}`, 8000);
    await waitForCondition(`(document.querySelector('select[name="ma_hang"]')?.options?.length || 0) > 1`, 8000);
    const landedPath = await evaluate(`window.location.pathname`);
    const hasBottomListBtn = await evaluate(
      `Array.from(document.querySelectorAll('a.btn-entry-list')).some(a => a.getAttribute('href') === ${JSON.stringify(listPath)} && a.textContent.includes('Xem Danh Sách Đã Nhập'))`
    );

    await fillCreateFn();
    let createdId = null;
    let deletedViaUi = false;
    try {
      let idx = apiEvents.length;
      await clickCenter('.btn-entry-submit');
      await waitForSelector('.entry-success-card', 8000);
      const postEvent = await waitForApiEvent(idx, 'POST', endpointPart);
      const postStatus = postEvent?.status || null;
      createdId = postEvent?.responseBody ? JSON.parse(postEvent.responseBody).id : null;

      const hasSuccessListBtn = await evaluate(
        `Array.from(document.querySelectorAll('.entry-success-card a.btn-entry-list')).some(a => a.getAttribute('href') === ${JSON.stringify(listPath)} && a.textContent.includes('Xem Danh Sách Đã Nhập'))`
      );

      await clickCenter(`.entry-success-card a[href="${listPath}"]`);
      await waitForCondition(`window.location.pathname === ${JSON.stringify(listPath)} && document.querySelectorAll('.wrl-desktop-table tbody tr').length > 0`, 8000);
      const navigatedListPath = await evaluate(`window.location.pathname`);

      // Verify ownership in table (all visible rows belong to the logged-in user)
      const expectedWorkerName = await evaluate(
        `(document.querySelector('.worker-user-name')?.textContent || document.querySelector('.topbar-right strong')?.textContent || '').trim()`
      );
      const tableSnap = await evaluate(`
        (() => {
          const rows = Array.from(document.querySelectorAll('.wrl-desktop-table tbody tr'));
          const names = rows.map(r => r.querySelector('td:first-child')?.textContent?.trim() || '');
          const firstRowCells = Array.from(rows[0]?.querySelectorAll('td') || []).map(td => td.textContent?.trim() || '');
          const firstRowStrong = Array.from(rows[0]?.querySelectorAll('td strong') || []).map(el => el.textContent?.trim() || '');
          const hasActionHeader = Array.from(document.querySelectorAll('.wrl-desktop-table thead th')).some(th => th.textContent.trim() === 'Thao tác');
          const actionBtnCount = document.querySelectorAll('.wrl-desktop-table button.wrl-btn-sm, .wrl-mobile-cards button.wrl-btn-sm').length;
          const subtitleText = document.querySelector('.entry-card-title')?.textContent || '';
          const totalMatch = subtitleText.match(/Tổng\\s+(\\d+)\\s+bản ghi/);
          const totalCount = totalMatch ? Number(totalMatch[1]) : rows.length;
          return { count: rows.length, totalCount, names, firstRowCells, firstRowStrong, hasActionHeader, actionBtnCount };
        })()
      `);
      const allOwnRows =
        Boolean(expectedWorkerName) &&
        tableSnap.count > 0 &&
        tableSnap.names.every((n) => n === expectedWorkerName) &&
        (tableSnap.firstRowStrong.includes(initialValStr) || tableSnap.firstRowCells.some((c) => new RegExp(`\\b${initialValStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(c)));
      const workerReadOnlyUi = !tableSnap.hasActionHeader && tableSnap.actionBtnCount === 0;

      // Worker MUST receive 403 on direct PATCH and DELETE of their own record
      const workerToken = await evaluate(`localStorage.getItem('pm_access_token') || ''`);
      const selfApiUrl = `${BACKEND_URL}${endpointPart}${createdId}/`;
      const workerPatchRes = await fetch(selfApiUrl, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${workerToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const workerDeleteRes = await fetch(selfApiUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${workerToken}` },
      });
      const workerBlockedEditDelete = workerPatchRes.status === 403 && workerDeleteRes.status === 403;

      // Switch to QUAN_LY for Edit & Delete (only QUAN_LY and PREMIUM may edit/delete)
      await loginAs('worker_quanly');
      await send('Page.navigate', { url: `${FRONTEND_URL}${listPath}` });
      await waitForCondition(`window.location.pathname === ${JSON.stringify(listPath)} && document.querySelectorAll('.wrl-desktop-table tbody tr').length > 0`, 8000);

      // Optional check: changing ma_hang in Edit modal clears stale mau once cascade loaded
      let cascadeChangeClearedMau = true;
      if (verifyCascadeChange) {
        await clickCenter('.wrl-desktop-table tbody tr:first-child button.wrl-btn-sm:not(.danger)');
        await waitForCondition(`!!document.querySelector('.wrl-modal-card select[name="mau"]') && !document.querySelector('.wrl-modal-card select[name="mau"]').disabled`, 8000);
        const beforeChange = await evaluate(`({
          ma_hang: document.querySelector('.wrl-modal-card select[name="ma_hang"]')?.value || '',
          mau: document.querySelector('.wrl-modal-card select[name="mau"]')?.value || '',
        })`);
        const altProduct = await evaluate(`
          (() => {
            const sel = document.querySelector('.wrl-modal-card select[name="ma_hang"]');
            const opts = Array.from(sel?.options || []).map(o => o.value).filter(v => v && v !== 'A101');
            return opts[0] || '';
          })()
        `);
        await setInputValue('.wrl-modal-card select[name="ma_hang"]', altProduct);
        await waitForCondition(`(document.querySelector('.wrl-modal-card select[name="mau"]')?.value || '') === ''`, 4000);
        const afterChangeMau = await evaluate(`document.querySelector('.wrl-modal-card select[name="mau"]')?.value || ''`);
        cascadeChangeClearedMau = beforeChange.ma_hang === 'A101' && beforeChange.mau === 'Đỏ' && afterChangeMau === '';
        await clickCenter('.wrl-modal-card .btn-entry-list');
        await waitForCondition(`!document.querySelector('.wrl-modal-card')`, 5000);
      }

      // Edit top row (without touching ma_hang or mau — verifies pre-populated 'Đỏ' is preserved!)
      await clickCenter('.wrl-desktop-table tbody tr:first-child button.wrl-btn-sm:not(.danger)');
      await waitForCondition(`!!document.querySelector('.wrl-modal-card select[name="mau"]') && !document.querySelector('.wrl-modal-card select[name="mau"]').disabled`, 8000);
      const editModalInit = await evaluate(`({
        ma_hang: document.querySelector('.wrl-modal-card select[name="ma_hang"]')?.value || '',
        mau: document.querySelector('.wrl-modal-card select[name="mau"]')?.value || '',
      })`);
      const mauPreservedOnOpen = editModalInit.ma_hang === 'A101' && editModalInit.mau === 'Đỏ';

      await focusAndType(editFieldId, editedValStr);
      idx = apiEvents.length;
      await clickCenter('.wrl-modal-card .btn-entry-submit');
      await waitForCondition(`!document.querySelector('.wrl-modal-card')`, 8000);
      const patchEvent = await waitForApiEvent(idx, 'PATCH', endpointPart);
      const patchStatus = patchEvent?.status || null;

      // Reload (F5) to verify MySQL persistence (not just React state)
      await send('Page.reload', { ignoreCache: false });
      await waitForCondition(`!document.body.innerText.includes('Đang tải dữ liệu') && document.querySelectorAll('.wrl-desktop-table tbody tr').length > 0`, 8000);
      const afterEditSnap = await evaluate(`({
        cells: Array.from(document.querySelectorAll('.wrl-desktop-table tbody tr:first-child td')).map(td => td.textContent?.trim() || ''),
        strongs: Array.from(document.querySelectorAll('.wrl-desktop-table tbody tr:first-child td strong')).map(el => el.textContent?.trim() || ''),
      })`);
      const editedVisible =
        afterEditSnap.strongs.includes(editedValStr) ||
        afterEditSnap.cells.some((c) => new RegExp(`\\b${editedValStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(c));

      // Delete top row
      const countBeforeDelete = await evaluate(`document.querySelectorAll('.wrl-desktop-table tbody tr').length`);
      const totalBeforeDelete = await evaluate(`
        (() => {
          const m = (document.querySelector('.entry-card-title')?.textContent || '').match(/Tổng\\s+(\\d+)\\s+bản ghi/);
          return m ? Number(m[1]) : document.querySelectorAll('.wrl-desktop-table tbody tr').length;
        })()
      `);
      await clickCenter('.wrl-desktop-table tbody tr:first-child button.wrl-btn-sm.danger');
      await waitForSelector('.wrl-modal-card button.wrl-btn-sm.danger', 6000);
      idx = apiEvents.length;
      await clickCenter('.wrl-modal-card button.wrl-btn-sm.danger');
      await waitForCondition(`!document.querySelector('.wrl-modal-card')`, 8000);
      const deleteEvent = await waitForApiEvent(idx, 'DELETE', endpointPart);
      const deleteStatus = deleteEvent?.status || null;
      if (deleteStatus === 204) deletedViaUi = true;
      await waitForCondition(`
        (() => {
          const m = (document.querySelector('.entry-card-title')?.textContent || '').match(/Tổng\\s+(\\d+)\\s+bản ghi/);
          return m ? Number(m[1]) === ${totalBeforeDelete - 1} : false;
        })()
      `, 8000);
      const deleteSuccessBanner = await evaluate(`document.querySelector('.entry-success-card')?.textContent || ''`);
      await send('Page.reload', { ignoreCache: false });
      await waitForCondition(`!!document.querySelector('.entry-card-title') && !document.body.innerText.includes('Đang tải dữ liệu') && (document.querySelectorAll('.wrl-desktop-table tbody tr').length > 0 || document.body.innerText.includes('Chưa có bản ghi'))`, 8000);
      const countAfterDelete = await evaluate(`document.querySelectorAll('.wrl-desktop-table tbody tr').length`);
      const totalAfterDelete = await evaluate(`
        (() => {
          const m = (document.querySelector('.entry-card-title')?.textContent || '').match(/Tổng\\s+(\\d+)\\s+bản ghi/);
          return m ? Number(m[1]) : document.querySelectorAll('.wrl-desktop-table tbody tr').length;
        })()
      `);
      const deletedRemoved =
        totalAfterDelete === totalBeforeDelete - 1 &&
        deleteSuccessBanner.includes(`#${createdId}`);

      const pass =
        landedPath === formPath &&
        hasBottomListBtn &&
        postStatus === 201 &&
        Boolean(createdId) &&
        hasSuccessListBtn &&
        navigatedListPath === listPath &&
        allOwnRows &&
        workerReadOnlyUi &&
        workerBlockedEditDelete &&
        cascadeChangeClearedMau &&
        mauPreservedOnOpen &&
        patchStatus === 200 &&
        editedVisible &&
        deleteStatus === 204 &&
        deletedRemoved;

      record(testId, `${account} Read-Only List + QUAN_LY Edit/Delete (${listPath})`, pass ? 'PASS' : 'FAIL', {
        landedPath,
        hasBottomListBtn,
        postStatus,
        createdId,
        hasSuccessListBtn,
        navigatedListPath,
        expectedWorkerName,
        rowCount: tableSnap.count,
        allOwnRows,
        workerReadOnlyUi,
        workerBlockedEditDelete,
        workerPatchStatus: workerPatchRes.status,
        workerDeleteStatus: workerDeleteRes.status,
        cascadeChangeClearedMau,
        editModalInit,
        mauPreservedOnOpen,
        patchStatus,
        editedVisible,
        deleteStatus,
        countBeforeDelete,
        countAfterDelete,
        totalBeforeDelete,
        totalAfterDelete,
      });
    } finally {
      if (createdId && !deletedViaUi) {
        try {
          const token = await evaluate(`localStorage.getItem('pm_access_token') || localStorage.getItem('access_token') || ''`);
          if (token) {
            const cleanUrl = `${BACKEND_URL}${endpointPart}${createdId}/`;
            await fetch(cleanUrl, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        } catch {}
      }
    }
  }

  // =====================================================
  // WLIST-01..04: Worker List / Edit / Delete Parity for all 4 worker forms
  // =====================================================
  await send('Page.navigate', { url: `${FRONTEND_URL}/login` });
  await waitForSelector('#account', 10000);

  await testWorkerListWorkflow({
    testId: 'WLIST-01',
    account: 'worker_a',
    formPath: '/working/to-cat',
    listPath: '/working/to-cat/danh-sach',
    endpointPart: '/api/v1/working/reports/cut/',
    fillCreateFn: async () => {
      await setInputValue('input[name="ngay_lam_viec"]', '2026-12-18');
      await setInputValue('select[name="ma_hang"]', 'A101');
      await waitForCondition(`Array.from(document.querySelector('select[name="mau"]')?.options || []).some(o => o.value === 'Đỏ')`, 5000);
      await setInputValue('select[name="mau"]', 'Đỏ');
      await focusAndType('#id_cat_chinh', '33');
    },
    editFieldId: '#edit_cat_chinh',
    initialValStr: '33',
    editedValStr: '44',
    verifyCascadeChange: true,
  });

  await testWorkerListWorkflow({
    testId: 'WLIST-02',
    account: 'worker_basic',
    formPath: '/working/san-xuat',
    listPath: '/working/san-xuat/danh-sach',
    endpointPart: '/api/v1/working/reports/process/',
    fillCreateFn: async () => {
      await setInputValue('input[name="ngay_lam_viec"]', '2026-12-18');
      await focusAndType('#id_xuong', '1');
      await focusAndType('#id_to', '2');
      await setInputValue('select[name="ma_hang"]', 'A101');
      await waitForCondition(`Array.from(document.querySelector('select[name="mau"]')?.options || []).some(o => o.value === 'Đỏ')`, 5000);
      await setInputValue('select[name="mau"]', 'Đỏ');
      await focusAndType('#id_nhan_btp', '55');
    },
    editFieldId: '#edit_nhan_btp',
    initialValStr: '55',
    editedValStr: '66',
  });

  await testWorkerListWorkflow({
    testId: 'WLIST-03',
    account: 'worker_kcs',
    formPath: '/working/kcs',
    listPath: '/working/kcs/danh-sach',
    endpointPart: '/api/v1/working/reports/kcs/',
    fillCreateFn: async () => {
      await setInputValue('input[name="ngay_lam_viec"]', '2026-12-18');
      await focusAndType('#id_xuong', '1');
      await focusAndType('#id_to', '2');
      await setInputValue('select[name="ma_hang"]', 'A101');
      await waitForCondition(`Array.from(document.querySelector('select[name="mau"]')?.options || []).some(o => o.value === 'Đỏ')`, 5000);
      await setInputValue('select[name="mau"]', 'Đỏ');
      await focusAndType('#id_qua_tay', '77');
    },
    editFieldId: '#edit_qua_tay',
    initialValStr: '77',
    editedValStr: '88',
  });

  await testWorkerListWorkflow({
    testId: 'WLIST-04',
    account: 'worker_ht',
    formPath: '/working/hoan-thien',
    listPath: '/working/hoan-thien/danh-sach',
    endpointPart: '/api/v1/working/reports/finishing/',
    fillCreateFn: async () => {
      await setInputValue('input[name="ngay_lam_viec"]', '2026-12-18');
      await setInputValue('select[name="ma_hang"]', 'A101');
      await waitForCondition(`Array.from(document.querySelector('select[name="mau"]')?.options || []).some(o => o.value === 'Đỏ')`, 5000);
      await setInputValue('select[name="mau"]', 'Đỏ');
      await focusAndType('#id_the_bai', '99');
    },
    editFieldId: '#edit_the_bai',
    initialValStr: '99',
    editedValStr: '111',
  });

  // =====================================================
  // WLIST-05: Cross-worker & Manager permissions on list pages
  // =====================================================
  await loginAs('worker_quanly');
  await send('Page.navigate', { url: `${FRONTEND_URL}/working/to-cat/danh-sach` });
  await sleep(900);
  const qlCutListOk = await evaluate(
    `document.body.innerText.includes('Danh Sách Dữ Liệu Tổ Cắt') && !document.body.innerText.includes('Không Có Quyền Truy Cập') && document.querySelectorAll('.wrl-desktop-table tbody tr').length > 0`
  );
  await clickCenter('a[href="/working/to-cat"]');
  await sleep(750);
  const qlBackToFormOk = await evaluate(`window.location.pathname === '/working/to-cat'`);

  await loginAs('worker_kcs');
  await send('Page.navigate', { url: `${FRONTEND_URL}/working/to-cat/danh-sach` });
  await sleep(650);
  const kcsBlockedCutList = await evaluate(`document.body.innerText.includes('Không Có Quyền Truy Cập')`);

  const listRoutes = [
    '/working/to-cat/danh-sach',
    '/working/san-xuat/danh-sach',
    '/working/kcs/danh-sach',
    '/working/hoan-thien/danh-sach',
  ];
  const nonWorkerBlocked = {};
  for (const acc of ['worker_ketoan', 'worker_kho']) {
    await loginAs(acc);
    nonWorkerBlocked[acc] = {};
    for (const r of listRoutes) {
      await send('Page.navigate', { url: `${FRONTEND_URL}${r}` });
      await sleep(550);
      nonWorkerBlocked[acc][r] = await evaluate(`document.body.innerText.includes('Không Có Quyền Truy Cập')`);
    }
  }

  record(
    'WLIST-05',
    'Cross-Worker & Manager Access Control on List Routes',
    qlCutListOk &&
      qlBackToFormOk &&
      kcsBlockedCutList &&
      Object.values(nonWorkerBlocked.worker_ketoan).every(Boolean) &&
      Object.values(nonWorkerBlocked.worker_kho).every(Boolean)
      ? 'PASS'
      : 'FAIL',
    { qlCutListOk, qlBackToFormOk, kcsBlockedCutList, nonWorkerBlocked }
  );

  // =====================================================
  // WLIST-RESP: Responsive 390x844, 768x1024, 1440x900 on /working/san-xuat/danh-sach & /working/to-cat/danh-sach
  // =====================================================
  const viewports = [
    { w: 390, h: 844 },
    { w: 768, h: 1024 },
    { w: 1440, h: 900 },
  ];
  const respList = {};
  await loginAs('worker_basic');
  respList['/working/san-xuat/danh-sach'] = [];
  await send('Page.navigate', { url: `${FRONTEND_URL}/working/san-xuat/danh-sach` });
  await waitForSelector('.wrl-mobile-cards', 8000);
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w < 768 });
    await sleep(200);
    const m = await evaluate(`
      (() => {
        const mc = document.querySelector('.wrl-mobile-cards');
        const dt = document.querySelector('.wrl-desktop-table');
        return {
          winWidth: window.innerWidth,
          docWidth: document.documentElement.scrollWidth,
          noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
          mobileCardsDisplay: mc ? getComputedStyle(mc).display : 'missing',
          desktopTableDisplay: dt ? getComputedStyle(dt).display : 'missing',
        };
      })()
    `);
    respList['/working/san-xuat/danh-sach'].push({ vp: `${vp.w}x${vp.h}`, ...m });
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await loginAs('worker_a');
  respList['/working/to-cat/danh-sach'] = [];
  await send('Page.navigate', { url: `${FRONTEND_URL}/working/to-cat/danh-sach` });
  await waitForSelector('.wrl-mobile-cards', 8000);
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w < 768 });
    await sleep(200);
    const m = await evaluate(`
      (() => {
        const mc = document.querySelector('.wrl-mobile-cards');
        const dt = document.querySelector('.wrl-desktop-table');
        return {
          winWidth: window.innerWidth,
          docWidth: document.documentElement.scrollWidth,
          noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
          mobileCardsDisplay: mc ? getComputedStyle(mc).display : 'missing',
          desktopTableDisplay: dt ? getComputedStyle(dt).display : 'missing',
        };
      })()
    `);
    respList['/working/to-cat/danh-sach'].push({ vp: `${vp.w}x${vp.h}`, ...m });
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  const wlistRespPass = Object.values(respList)
    .flat()
    .every((r) => r.noOverflow && (r.vp === '1440x900' ? r.desktopTableDisplay !== 'none' : r.mobileCardsDisplay !== 'none'));

  record('WLIST-RESP', 'Responsive 390x844, 768x1024, 1440x900 on Worker List Pages', wlistRespPass ? 'PASS' : 'FAIL', respList);

  // =====================================================
  // FULL-8-ROLE: All 8 roles landing, Sidebar exact hrefs, allowed & blocked routes
  // =====================================================
  const roleMatrix = [
    {
      account: 'worker_premium',
      role: 'PREMIUM',
      landing: '/dashboard',
      expectedHrefs: [
        '/dashboard?tab=cut',
        '/dashboard?tab=tracking',
        '/working/ngoai-le',
        '/inventory',
        '/inventory/lich-su-nhap',
        '/inventory/lich-su-xuat',
        '/accounting',
        '/accounting/xuat-hang',
        '/accounting/don-gia',
        '/accounting/bao-cao-to-xuong',
        '/config',
        '/manage-accounts',
      ],
      allowedCheck: ['/dashboard', '/accounting', '/inventory', '/config', '/manage-accounts', '/working/ngoai-le', '/change-password'],
      blockedCheck: ['/inventory/nhap'],
    },
    {
      account: 'worker_quanly',
      role: 'QUAN_LY',
      landing: '/dashboard',
      expectedHrefs: [
        '/dashboard?tab=cut',
        '/dashboard?tab=tracking',
        '/working/ngoai-le',
        '/working/to-cat',
        '/working/san-xuat',
        '/working/kcs',
        '/working/hoan-thien',
        '/inventory',
        '/inventory/lich-su-nhap',
        '/inventory/lich-su-xuat',
        '/inventory/nhap',
        '/config',
      ],
      allowedCheck: ['/dashboard', '/working/to-cat', '/working/san-xuat', '/working/kcs', '/working/hoan-thien', '/working/ngoai-le', '/inventory', '/inventory/nhap', '/config'],
      blockedCheck: ['/accounting', '/manage-accounts'],
    },
    {
      account: 'worker_ketoan',
      role: 'KE_TOAN',
      landing: '/accounting',
      expectedHrefs: [
        '/dashboard?tab=cut',
        '/dashboard?tab=tracking',
        '/inventory',
        '/inventory/lich-su-nhap',
        '/inventory/lich-su-xuat',
        '/accounting',
        '/accounting/xuat-hang',
        '/accounting/don-gia',
        '/accounting/bao-cao-to-xuong',
        '/config',
      ],
      allowedCheck: ['/accounting', '/accounting/xuat-hang', '/accounting/don-gia', '/accounting/bao-cao-to-xuong', '/dashboard', '/inventory', '/config'],
      blockedCheck: ['/working/to-cat', '/working/ngoai-le', '/manage-accounts', '/inventory/nhap'],
    },
    {
      account: 'worker_kho',
      role: 'KHO',
      landing: '/inventory',
      expectedHrefs: ['/inventory', '/inventory/lich-su-nhap', '/inventory/lich-su-xuat', '/inventory/nhap'],
      allowedCheck: ['/inventory', '/inventory/nhap', '/inventory/lich-su-nhap', '/inventory/lich-su-xuat'],
      blockedCheck: ['/dashboard', '/accounting', '/config', '/manage-accounts', '/working/to-cat'],
    },
    {
      account: 'worker_a',
      role: 'NHA_CAT',
      landing: '/working/to-cat',
      expectedHrefs: ['/working/to-cat'],
      allowedCheck: ['/working/to-cat', '/working/to-cat/danh-sach'],
      blockedCheck: ['/dashboard', '/working/san-xuat', '/inventory', '/accounting', '/config'],
    },
    {
      account: 'worker_basic',
      role: 'BASIC',
      landing: '/working/san-xuat',
      expectedHrefs: ['/working/san-xuat'],
      allowedCheck: ['/working/san-xuat', '/working/san-xuat/danh-sach'],
      blockedCheck: ['/dashboard', '/working/to-cat', '/inventory', '/accounting', '/config'],
    },
    {
      account: 'worker_kcs',
      role: 'KCS',
      landing: '/working/kcs',
      expectedHrefs: ['/working/kcs'],
      allowedCheck: ['/working/kcs', '/working/kcs/danh-sach'],
      blockedCheck: ['/dashboard', '/working/to-cat', '/inventory', '/accounting', '/config'],
    },
    {
      account: 'worker_ht',
      role: 'HOAN_THIEN',
      landing: '/working/hoan-thien',
      expectedHrefs: ['/working/hoan-thien', '/working/ngoai-le'],
      allowedCheck: ['/working/hoan-thien', '/working/hoan-thien/danh-sach', '/working/ngoai-le'],
      blockedCheck: ['/dashboard', '/working/to-cat', '/inventory', '/accounting', '/config'],
    },
  ];

  const roleResults = {};
  for (const r of roleMatrix) {
    await loginAs(r.account);
    const actualLanding = await evaluate(`window.location.pathname`);
    const actualHrefs = await evaluate(`Array.from(document.querySelectorAll('.sidebar-nav a')).map(a => a.getAttribute('href'))`);

    await send('Page.navigate', { url: `${FRONTEND_URL}/` });
    await sleep(600);
    const rootRedirect = await evaluate(`window.location.pathname`);

    const allowedOk = {};
    for (const p of r.allowedCheck) {
      await send('Page.navigate', { url: `${FRONTEND_URL}${p}` });
      await sleep(550);
      allowedOk[p] = await evaluate(`!document.body.innerText.includes('Không Có Quyền Truy Cập') && document.body.innerText.trim().length > 30`);
    }

    const blockedOk = {};
    for (const p of r.blockedCheck) {
      await send('Page.navigate', { url: `${FRONTEND_URL}${p}` });
      await sleep(500);
      blockedOk[p] = await evaluate(`document.body.innerText.includes('Không Có Quyền Truy Cập')`);
    }

    const sidebarMatch =
      actualHrefs.length === r.expectedHrefs.length &&
      r.expectedHrefs.every((h) => actualHrefs.includes(h));

    roleResults[r.role] = {
      pass:
        actualLanding === r.landing &&
        rootRedirect === r.landing &&
        sidebarMatch &&
        Object.values(allowedOk).every(Boolean) &&
        Object.values(blockedOk).every(Boolean),
      actualLanding,
      rootRedirect,
      expectedCount: r.expectedHrefs.length,
      actualCount: actualHrefs.length,
      sidebarMatch,
      allowedOk,
      blockedOk,
    };
  }

  record(
    'FULL-8-ROLE',
    'All 8 Roles Parity (Landing, Root Redirect, Sidebar Links, Allowed & Forbidden Routes)',
    Object.values(roleResults).every((x) => x.pass) ? 'PASS' : 'FAIL',
    roleResults
  );

  // =====================================================
  // FULL-MODULES: Smoke visit every migrated React route cleanly
  // =====================================================
  const moduleChecks = {};
  await loginAs('worker_premium');
  const premRoutes = [
    '/dashboard?tab=cut',
    '/dashboard?tab=tracking',
    '/accounting',
    '/accounting/xuat-hang',
    '/accounting/don-gia',
    '/accounting/bao-cao-to-xuong',
    '/inventory',
    '/inventory/lich-su-nhap',
    '/inventory/lich-su-xuat',
    '/config',
    '/manage-accounts',
    '/change-password',
    '/working/ngoai-le',
  ];
  for (const r of premRoutes) {
    await send('Page.navigate', { url: `${FRONTEND_URL}${r}` });
    await sleep(650);
    moduleChecks[r] = await evaluate(`!document.body.innerText.includes('Không Có Quyền Truy Cập') && document.body.innerText.trim().length > 40`);
  }

  await loginAs('worker_quanly');
  const qlRoutes = [
    '/inventory/nhap',
    '/working/to-cat',
    '/working/to-cat/danh-sach',
    '/working/san-xuat',
    '/working/san-xuat/danh-sach',
    '/working/kcs',
    '/working/kcs/danh-sach',
    '/working/hoan-thien',
    '/working/hoan-thien/danh-sach',
  ];
  for (const r of qlRoutes) {
    await send('Page.navigate', { url: `${FRONTEND_URL}${r}` });
    await waitForRouteReady(r.split('?')[0], 8000);
    moduleChecks[r] = await evaluate(`!document.body.innerText.includes('Không Có Quyền Truy Cập') && !document.body.innerText.includes('Trang không tồn tại') && document.body.innerText.trim().length > 40`);
  }

  record(
    'FULL-MODULES',
    'All Migrated React Module Routes Render Cleanly Without Crash',
    Object.values(moduleChecks).every(Boolean) ? 'PASS' : 'FAIL',
    { totalChecked: Object.keys(moduleChecks).length, moduleChecks }
  );

  // =====================================================
  // LEGACY-SMOKE: Legacy Django routes + React /register route smoke
  // =====================================================
  const legacyEndpoints = [
    { path: '/login/', expected: 200 },
    { path: '/cut/', expected: 302, expectLoginRedirect: true },
    { path: '/accounting/', expected: 302, expectLoginRedirect: true },
    { path: '/kho/tong-hop/', expected: 302, expectLoginRedirect: true },
    { path: '/config/', expected: 302, expectLoginRedirect: true },
    { path: '/manage-accounts/', expected: 302, expectLoginRedirect: true },
  ];
  const legacyResults = {};
  for (const ep of legacyEndpoints) {
    const res = await fetch(`${BACKEND_URL}${ep.path}`, { redirect: 'manual' });
    const location = res.headers.get('location') || '';
    legacyResults[ep.path] = {
      status: res.status,
      location,
      ok: res.status === ep.expected && (!ep.expectLoginRedirect || location.includes('/login/')),
    };
  }
  await evaluate(`try { localStorage.removeItem('pm_access_token'); localStorage.removeItem('pm_refresh_token'); } catch {}`);
  await send('Page.navigate', { url: `${FRONTEND_URL}/register` });
  await waitForSelector('#reg_account', 8000);
  const registerPageOk = await evaluate(`!!document.querySelector('#reg_name') && !!document.querySelector('#reg_role') && document.body.innerText.includes('ĐĂNG KÝ TÀI KHOẢN')`);
  legacyResults['/register (React)'] = { ok: registerPageOk };
  const legacyPass = Object.values(legacyResults).every((x) => x.ok);
  record('LEGACY-SMOKE', 'Legacy Django Routes (200/302 -> /login/) & React /register Renders Cleanly', legacyPass ? 'PASS' : 'FAIL', legacyResults);

  // =====================================================
  // FINAL-CONSOLE-NET: 0 unexpected console/network/SVG errors
  // =====================================================
  const unexpectedNetworkFailures = failedRequests;
  const unexpectedConsoleErrors = consoleErrors;
  const reactSvgWarnings = [...consoleWarnings, ...consoleErrors].filter(
    (w) => w.toLowerCase().includes('svg') || w.includes('Invalid DOM property') || w.includes('stroke-')
  );

  record(
    'FINAL-CONSOLE-NET',
    '0 Unexpected Console Errors / SVG Warnings / Runtime Exceptions / Network Failures',
    unexpectedConsoleErrors.length === 0 &&
      reactSvgWarnings.length === 0 &&
      runtimeExceptions.length === 0 &&
      unexpectedNetworkFailures.length === 0
      ? 'PASS'
      : 'FAIL',
    {
      unexpectedConsoleErrors,
      reactSvgWarnings,
      runtimeExceptions,
      unexpectedNetworkFailures,
      failedRequestsCount: failedRequests.length,
    }
  );

  const summary = {
    results,
    consoleErrors,
    unexpectedConsoleErrors,
    reactSvgWarnings,
    runtimeExceptions,
    failedRequests,
    unexpectedNetworkFailures,
  };
  writeFileSync(join(SCRATCH_DIR, 'phase_e_results.json'), JSON.stringify(summary, null, 2));
  const failCount = results.filter((r) => r.status === 'FAIL').length;
  console.log('SUMMARY_FILE:', join(SCRATCH_DIR, 'phase_e_results.json'));
  console.log('PASS:', results.filter((r) => r.status === 'PASS').length, '/', results.length);
  console.log('FAIL:', failCount);

  try { ws.close(); } catch {}
  await sleep(150);
  try {
    chrome.kill('SIGKILL');
  } catch {}
  await sleep(300);
  try {
    rmSync(tempProfile, { recursive: true, force: true });
  } catch {}
  process.exit(failCount > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('FATAL ERROR:', err);
  try { ws?.close(); } catch {}
  try {
    chrome.kill('SIGKILL');
  } catch {}
  try {
    rmSync(tempProfile, { recursive: true, force: true });
  } catch {}
  process.exit(1);
});
