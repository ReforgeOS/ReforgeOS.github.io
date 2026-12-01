(() => {
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const panels = document.querySelectorAll('.tab-panel');
  const tabLinks = document.querySelectorAll('[data-tab-link]');

  function activateTab(name, pushHash = true) {
    const targetPanel = document.getElementById(`tab-${name}`);
    if (!targetPanel) return;

    tabBtns.forEach((btn) => {
      const isMatch = btn.dataset.tab === name;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
      btn.tabIndex = isMatch ? 0 : -1;
    });

    panels.forEach((panel) => {
      const isMatch = panel.id === `tab-${name}`;
      panel.classList.toggle('active', isMatch);
      panel.hidden = !isMatch;
    });

    if (pushHash && window.location.hash !== `#${name}`) {
      history.pushState(null, '', `#${name}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = e.key === 'ArrowRight'
        ? (idx + 1) % tabBtns.length
        : (idx - 1 + tabBtns.length) % tabBtns.length;
      tabBtns[next].focus();
      activateTab(tabBtns[next].dataset.tab);
    });
  });

  tabLinks.forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      activateTab(el.dataset.tabLink);
    });
  });

  function syncTabFromHash() {
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      activateTab(hash, false);
    } else {
      activateTab('home', false);
    }
  }

  window.addEventListener('hashchange', syncTabFromHash);
  syncTabFromHash();

  // Interactive phone preview switcher & live clock
  const phoneFrame = document.querySelector('.phone-frame');
  const modePills = document.querySelectorAll('.mode-pill');
  modePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      modePills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      if (phoneFrame) {
        phoneFrame.dataset.mode = pill.dataset.preview;
      }
    });
  });

  function updateSimClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${hh}:${mm}`;
    const dateStr = now.toLocaleDateString('en-US', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    }).toUpperCase();

    ['sim-time-small', 'sim-clock', 'sim-widget-clock'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = timeStr;
    });
    ['sim-date', 'sim-widget-date'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = dateStr;
    });
  }
  updateSimClock();
  setInterval(updateSimClock, 30000);

  // Device search filter with empty state
  const searchInput = document.getElementById('device-search');
  const deviceCards = document.querySelectorAll('#device-list .device-card');
  const emptyState = document.getElementById('device-empty');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      let visible = 0;
      deviceCards.forEach((card) => {
        const hay = (card.dataset.search || '').toLowerCase();
        const show = !q || hay.includes(q);
        card.style.display = show ? '' : 'none';
        if (show) visible += 1;
      });
      if (emptyState) {
        emptyState.hidden = visible > 0;
      }
    });
  }

  // Copy command buttons
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        const old = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = old; }, 1400);
      } catch {
        // Clipboard unavailable
      }
    });
  });

  // Safe GitHub Releases lookup (handles prereleases and avoids innerHTML injection)
  async function loadLatestRelease() {
    const tagEl = document.getElementById('dl-tag');
    const summaryEl = document.getElementById('dl-summary');
    const notesEl = document.getElementById('dl-notes');
    const assetsEl = document.getElementById('dl-assets');
    const primaryBtn = document.getElementById('dl-primary');

    try {
      let data = null;
      const latestRes = await fetch('https://api.github.com/repos/hecker3432/dumpster-begonia/releases/latest');
      if (latestRes.ok) {
        data = await latestRes.json();
      } else {
        const listRes = await fetch('https://api.github.com/repos/hecker3432/dumpster-begonia/releases?per_page=1');
        if (listRes.ok) {
          const list = await listRes.json();
          if (Array.isArray(list) && list.length > 0) {
            data = list[0];
          }
        }
      }

      if (!data) throw new Error('No release published yet');

      tagEl.textContent = data.tag_name || 'Latest';
      tagEl.classList.add('active');

      const published = data.published_at ? new Date(data.published_at).toLocaleDateString() : '';
      summaryEl.textContent = published
        ? `Latest release ${data.tag_name} published on ${published}.`
        : `Latest release ${data.tag_name} is ready to download.`;

      if (data.body && data.body.trim()) {
        notesEl.textContent = data.body.trim().slice(0, 1200);
        notesEl.hidden = false;
      }

      const assets = data.assets || [];
      const zipAsset = assets.find((a) => a.name.endsWith('.zip') || a.name.endsWith('.tar.zst'));
      if (zipAsset) {
        primaryBtn.href = zipAsset.browser_download_url;
        primaryBtn.textContent = `Download ${zipAsset.name}`;
      } else if (data.html_url) {
        primaryBtn.href = data.html_url;
        primaryBtn.textContent = `Open Release ${data.tag_name || ''}`.trim();
      }

      assetsEl.replaceChildren();
      assets.forEach((asset) => {
        const row = document.createElement('div');
        row.className = 'asset-item';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'asset-name';
        nameSpan.textContent = asset.name;

        const rightWrap = document.createElement('div');
        rightWrap.className = 'asset-actions';

        const metaSpan = document.createElement('span');
        metaSpan.className = 'asset-meta';
        const mb = (asset.size / (1024 * 1024)).toFixed(1);
        metaSpan.textContent = `${mb} MB`;

        const dlLink = document.createElement('a');
        dlLink.className = 'btn secondary small';
        dlLink.href = asset.browser_download_url;
        dlLink.target = '_blank';
        dlLink.rel = 'noopener';
        dlLink.textContent = 'Download';

        rightWrap.append(metaSpan, dlLink);
        row.append(nameSpan, rightWrap);
        assetsEl.appendChild(row);
      });
    } catch {
      tagEl.textContent = 'Incubating';
      summaryEl.textContent = 'Automated cloud & local builds are in development under Dumpuseros (begonia). Check GitHub Releases or the repo for the latest scripts and repacks.';
    }
  }

  loadLatestRelease();
})();
