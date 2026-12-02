(() => {
  // SHA-256 digest of the developer password (never stored in plaintext)
  const PASSWORD_SHA256 = '312eeac014b157d3a13c545beefec2258970922322892ed7ac1e631d0b3d6a0e';
  const GH_OWNER = 'ReforgeOS';
  const GH_REPO = 'ReforgeOS.github.io';
  const GH_BRANCH = 'main';
  const CONFIG_PATH = 'data/site-config.json';
  const PREVIEW_KEY = 'reforge_preview_config';
  const TOKEN_KEY = 'reforge_gh_token';
  const SESSION_KEY = 'reforge_admin_unlocked';

  // Compact pure-JS SHA-256 so password verification works over https, localhost, and file://
  function sha256Hex(str) {
    const bytes = new TextEncoder().encode(str);
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 8) >> 6 << 6) + 64;
    const buf = new Uint8Array(padLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 4, bitLen >>> 0, false);
    view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);

    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < padLen; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
        const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[t] + w[t]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  let state = {
    download: { tag: '', summary: '', notes: '', primaryLabel: '', primaryUrl: '', repoUrl: '', hfRepoUrl: '', links: [] },
    announcements: [],
    screenshots: [],
  };
  const pendingUploads = new Map(); // path -> { b64, dataUrl }

  const gateEl = document.getElementById('admin-gate');
  const panelEl = document.getElementById('admin-panel');
  const gateForm = document.getElementById('gate-form');
  const pwInput = document.getElementById('admin-password');
  const gateErr = document.getElementById('gate-error');
  const lockBtn = document.getElementById('btn-lock');
  const statusEl = document.getElementById('admin-status');

  function showStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', isError);
    statusEl.hidden = false;
  }

  function unlock() {
    gateEl.hidden = true;
    panelEl.hidden = false;
    lockBtn.hidden = false;
    sessionStorage.setItem(SESSION_KEY, '1');
    loadState();
  }

  function lock() {
    sessionStorage.removeItem(SESSION_KEY);
    pwInput.value = '';
    gateErr.hidden = true;
    panelEl.hidden = true;
    lockBtn.hidden = true;
    gateEl.hidden = false;
  }

  gateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (sha256Hex(pwInput.value) === PASSWORD_SHA256) {
      gateErr.hidden = true;
      unlock();
    } else {
      gateErr.hidden = false;
      pwInput.select();
    }
  });

  lockBtn.addEventListener('click', lock);

  async function loadState() {
    const savedToken = localStorage.getItem(TOKEN_KEY) || '';
    document.getElementById('gh-token').value = savedToken;
    document.getElementById('new-ann-date').value = new Date().toISOString().slice(0, 10);

    try {
      const previewRaw = localStorage.getItem(PREVIEW_KEY);
      if (previewRaw) {
        state = JSON.parse(previewRaw);
        showStatus('Loaded unsaved local preview from this browser.');
      } else {
        const res = await fetch(`../../${CONFIG_PATH}?ts=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        state = await res.json();
      }
    } catch (err) {
      showStatus(`Could not fetch ${CONFIG_PATH}: ${err.message}`, true);
    }
    renderAll();
  }

  function readDownloadFields() {
    state.download.tag = document.getElementById('dl-tag-input').value.trim();
    state.download.primaryLabel = document.getElementById('dl-primary-label-input').value.trim();
    state.download.summary = document.getElementById('dl-summary-input').value.trim();
    state.download.primaryUrl = document.getElementById('dl-primary-url-input').value.trim();
    state.download.hfRepoUrl = document.getElementById('dl-hf-url-input').value.trim();
    state.download.repoUrl = document.getElementById('dl-repo-url-input').value.trim();
    state.download.notes = document.getElementById('dl-notes-input').value;
  }

  function renderDownloadEditor() {
    const dl = state.download || {};
    document.getElementById('dl-tag-input').value = dl.tag || '';
    document.getElementById('dl-primary-label-input').value = dl.primaryLabel || '';
    document.getElementById('dl-summary-input').value = dl.summary || '';
    document.getElementById('dl-primary-url-input').value = dl.primaryUrl || '';
    document.getElementById('dl-hf-url-input').value = dl.hfRepoUrl || '';
    document.getElementById('dl-repo-url-input').value = dl.repoUrl || '';
    document.getElementById('dl-notes-input').value = dl.notes || '';

    const list = document.getElementById('admin-links-list');
    list.replaceChildren();
    (dl.links || []).forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'admin-row inner-box';

      const nameIn = document.createElement('input');
      nameIn.type = 'text';
      nameIn.placeholder = 'Filename / Label';
      nameIn.value = item.name || '';
      nameIn.addEventListener('input', () => { item.name = nameIn.value; });

      const metaIn = document.createElement('input');
      metaIn.type = 'text';
      metaIn.placeholder = 'Size / Mirror info';
      metaIn.value = item.meta || '';
      metaIn.addEventListener('input', () => { item.meta = metaIn.value; });

      const urlIn = document.createElement('input');
      urlIn.type = 'url';
      urlIn.placeholder = 'https://...';
      urlIn.value = item.url || '';
      urlIn.addEventListener('input', () => { item.url = urlIn.value; });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn danger small';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        state.download.links.splice(idx, 1);
        renderDownloadEditor();
      });

      row.append(nameIn, metaIn, urlIn, delBtn);
      list.appendChild(row);
    });
  }

  function renderAnnouncementsEditor() {
    const list = document.getElementById('admin-ann-list');
    list.replaceChildren();
    (state.announcements || []).forEach((ann, idx) => {
      const box = document.createElement('div');
      box.className = 'admin-item-box inner-box';

      const grid = document.createElement('div');
      grid.className = 'admin-form-grid';

      const tIn = document.createElement('input');
      tIn.type = 'text';
      tIn.value = ann.title || '';
      tIn.placeholder = 'Title';
      tIn.addEventListener('input', () => { ann.title = tIn.value; });

      const bIn = document.createElement('input');
      bIn.type = 'text';
      bIn.value = ann.badge || '';
      bIn.placeholder = 'Badge';
      bIn.addEventListener('input', () => { ann.badge = bIn.value; });

      const dIn = document.createElement('input');
      dIn.type = 'date';
      dIn.value = ann.date || '';
      dIn.addEventListener('input', () => { ann.date = dIn.value; });

      const bodyIn = document.createElement('textarea');
      bodyIn.rows = 2;
      bodyIn.className = 'span-2';
      bodyIn.value = ann.body || '';
      bodyIn.addEventListener('input', () => { ann.body = bodyIn.value; });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn danger small';
      delBtn.textContent = 'Remove';
      delBtn.addEventListener('click', () => {
        state.announcements.splice(idx, 1);
        renderAnnouncementsEditor();
      });

      grid.append(tIn, bIn, dIn, bodyIn);
      box.append(grid, delBtn);
      list.appendChild(box);
    });
  }

  function renderScreenshotsEditor() {
    const grid = document.getElementById('admin-shots-list');
    grid.replaceChildren();
    (state.screenshots || []).forEach((shot, idx) => {
      const card = document.createElement('div');
      card.className = 'admin-shot-card inner-box';

      const img = document.createElement('img');
      const srcVal = shot.src || '';
      const queued = pendingUploads.get(srcVal);
      if (queued) {
        img.src = queued.dataUrl;
      } else {
        img.src = (srcVal.startsWith('http') || srcVal.startsWith('data:')) ? srcVal : `../../${srcVal}`;
      }
      img.alt = shot.alt || shot.caption || 'Screenshot';

      const capIn = document.createElement('input');
      capIn.type = 'text';
      capIn.value = shot.caption || '';
      capIn.placeholder = 'Caption';
      capIn.addEventListener('input', () => { shot.caption = capIn.value; });

      const srcIn = document.createElement('input');
      srcIn.type = 'text';
      srcIn.value = shot.src || '';
      srcIn.placeholder = 'assets/screenshots/...';
      srcIn.addEventListener('input', () => { shot.src = srcIn.value; });

      const btns = document.createElement('div');
      btns.className = 'shot-ctrl-row';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'btn secondary small';
      upBtn.textContent = 'Up';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        [state.screenshots[idx - 1], state.screenshots[idx]] = [state.screenshots[idx], state.screenshots[idx - 1]];
        renderScreenshotsEditor();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn danger small';
      delBtn.textContent = 'Remove';
      delBtn.addEventListener('click', () => {
        state.screenshots.splice(idx, 1);
        renderScreenshotsEditor();
      });

      btns.append(upBtn, delBtn);
      card.append(img, capIn, srcIn, btns);
      grid.appendChild(card);
    });
  }

  function renderAll() {
    renderDownloadEditor();
    renderAnnouncementsEditor();
    renderScreenshotsEditor();
  }

  document.getElementById('btn-add-link').addEventListener('click', () => {
    readDownloadFields();
    state.download.links = state.download.links || [];
    state.download.links.push({ name: 'Mirror Link', meta: 'External Mirror', url: '' });
    renderDownloadEditor();
  });

  document.getElementById('new-ann-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('new-ann-title').value.trim();
    const badge = document.getElementById('new-ann-badge').value.trim() || 'Update';
    const date = document.getElementById('new-ann-date').value;
    const body = document.getElementById('new-ann-body').value.trim();
    if (!title || !body) return;
    state.announcements = state.announcements || [];
    state.announcements.unshift({
      id: `ann-${Date.now()}`,
      title,
      date,
      badge,
      body,
    });
    document.getElementById('new-ann-title').value = '';
    document.getElementById('new-ann-body').value = '';
    renderAnnouncementsEditor();
    showStatus('Announcement added to draft. Click "Publish Live to GitHub" or "Save Local Preview".');
  });

  const fileInput = document.getElementById('new-shot-file');
  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const relPath = `assets/screenshots/${safeName}`;
    document.getElementById('new-shot-src').value = relPath;
    if (!document.getElementById('new-shot-caption').value) {
      document.getElementById('new-shot-caption').value = safeName.replace(/\.[^.]+$/, '');
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const b64 = dataUrl.split(',')[1] || '';
      pendingUploads.set(relPath, { b64, dataUrl });
      showStatus(`Queued ${file.name} -> ${relPath} for GitHub upload.`);
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('new-shot-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const src = document.getElementById('new-shot-src').value.trim();
    const caption = document.getElementById('new-shot-caption').value.trim();
    const alt = document.getElementById('new-shot-alt').value.trim() || caption;
    if (!src || !caption) return;
    state.screenshots = state.screenshots || [];
    state.screenshots.push({ src, alt, caption });
    fileInput.value = '';
    document.getElementById('new-shot-src').value = '';
    document.getElementById('new-shot-caption').value = '';
    document.getElementById('new-shot-alt').value = '';
    renderScreenshotsEditor();
    showStatus('Screenshot added to draft. Click "Publish Live to GitHub" or "Save Local Preview".');
  });

  document.getElementById('btn-save-token').addEventListener('click', () => {
    const tok = document.getElementById('gh-token').value.trim();
    if (!tok) return;
    localStorage.setItem(TOKEN_KEY, tok);
    showStatus('GitHub PAT saved locally in this browser only.');
  });

  document.getElementById('btn-clear-token').addEventListener('click', () => {
    localStorage.removeItem(TOKEN_KEY);
    document.getElementById('gh-token').value = '';
    showStatus('Removed GitHub PAT from this browser.');
  });

  document.getElementById('btn-preview-local').addEventListener('click', () => {
    readDownloadFields();
    const cleanState = {
      ...state,
      screenshots: state.screenshots.map((s) => {
        const queued = pendingUploads.get(s.src);
        return queued ? { ...s, src: queued.dataUrl } : s;
      }),
    };
    localStorage.setItem(PREVIEW_KEY, JSON.stringify(cleanState));
    showStatus('Local preview saved! Open the main site in this browser to inspect your changes.');
  });

  document.getElementById('btn-clear-preview').addEventListener('click', () => {
    localStorage.removeItem(PREVIEW_KEY);
    pendingUploads.clear();
    loadState();
    showStatus('Local preview cleared; restored live site-config.json.');
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    readDownloadFields();
    const blob = new Blob([JSON.stringify(state, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'site-config.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  async function ghPutFile(token, path, base64Content, message) {
    const apiBase = `https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    };
    let sha = null;
    const check = await fetch(`${apiBase}?ref=${GH_BRANCH}`, { headers });
    if (check.ok) {
      const existing = await check.json();
      sha = existing.sha;
    }
    const body = { message, content: base64Content, branch: GH_BRANCH };
    if (sha) body.sha = sha;

    const put = await fetch(apiBase, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (!put.ok) {
      const errText = await put.text();
      throw new Error(`GitHub API ${put.status} on ${path}: ${errText}`);
    }
  }

  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  document.getElementById('btn-publish-gh').addEventListener('click', async () => {
    readDownloadFields();
    const token = document.getElementById('gh-token').value.trim() || localStorage.getItem(TOKEN_KEY) || '';
    if (!token) {
      showStatus('Paste a GitHub Fine-Grained PAT (Contents: Read & Write on ReforgeOS/ReforgeOS.github.io) first.', true);
      return;
    }
    localStorage.setItem(TOKEN_KEY, token);

    try {
      showStatus('Publishing changes to ReforgeOS/ReforgeOS.github.io...');
      for (const [relPath, entry] of pendingUploads.entries()) {
        await ghPutFile(token, relPath, entry.b64, `Upload screenshot ${relPath} via Dev Panel`);
      }
      pendingUploads.clear();
      const jsonText = JSON.stringify(state, null, 2) + '\n';
      await ghPutFile(token, CONFIG_PATH, utf8ToBase64(jsonText), 'Update site-config.json via Dev Panel');
      localStorage.removeItem(PREVIEW_KEY);
      showStatus('Published to GitHub main! GitHub Pages will reflect the update in ~30-60 seconds.');
    } catch (err) {
      showStatus(err.message, true);
    }
  });

  if (sessionStorage.getItem(SESSION_KEY) === '1') {
    unlock();
  }
})();
