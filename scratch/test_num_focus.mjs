async function check() {
  const listRes = await fetch('http://127.0.0.1:9222/json/list');
  const tabs = await listRes.json();
  const pageTab = tabs.find((t) => t.type === 'page');
  if (!pageTab) {
    console.log('No page tab found');
    return;
  }
  const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const send = (method, params = {}) => new Promise((resolve) => {
    const reqId = id++;
    const handler = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id === reqId) { ws.removeEventListener('message', handler); resolve(msg.result); }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: reqId, method, params }));
  });

  // Navigate to /working
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/working' });
  await new Promise(r => setTimeout(r, 1500));

  const initial = await send('Runtime.evaluate', {
    expression: 'document.querySelector(".numeric-input")?.value',
    returnByValue: true
  });
  console.log('Initial value:', initial.result?.value);

  // Click / focus input
  const focusRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const input = document.querySelector(".numeric-input");
        if (!input) return 'no input';
        input.focus();
        input.dispatchEvent(new Event('focus', { bubbles: true }));
        return { activeTag: document.activeElement.tagName, value: input.value };
      })()
    `,
    returnByValue: true
  });
  console.log('Focus result:', focusRes.result?.value);

  await new Promise(r => setTimeout(r, 300));

  const afterFocus = await send('Runtime.evaluate', {
    expression: 'document.querySelector(".numeric-input")?.value',
    returnByValue: true
  });
  console.log('Value after 300ms:', afterFocus.result?.value);

  ws.close();
}
check().catch(console.error);
