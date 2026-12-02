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

  function safeHref(raw, allowRelative = false) {
    if (typeof raw !== 'string') return '#';
    const val = raw.trim();
    if (val.startsWith('https://') || val.startsWith('http://')) return val;
    if (allowRelative && (val.startsWith('assets/') || val.startsWith('./assets/') || val.startsWith('data:image/'))) {
      return val;
    }
    return '#';
  }

  function renderDownloadConfig(dl) {
    if (!dl || typeof dl !== 'object') return;
    const tagEl = document.getElementById('dl-tag');
    const summaryEl = document.getElementById('dl-summary');
    const notesEl = document.getElementById('dl-notes');
    const assetsEl = document.getElementById('dl-assets');
    const primaryBtn = document.getElementById('dl-primary');
    const hfBtn = document.getElementById('dl-hf-repo');
    const srcBtn = document.getElementById('dl-source-repo');

    if (tagEl && dl.tag) {
      tagEl.textContent = dl.tag;
      tagEl.classList.add('active');
    }
    if (summaryEl && dl.summary) summaryEl.textContent = dl.summary;
    if (notesEl) {
      if (dl.notes && dl.notes.trim()) {
        notesEl.textContent = dl.notes.trim();
        notesEl.hidden = false;
      } else {
        notesEl.hidden = true;
      }
    }
    if (primaryBtn && dl.primaryUrl) {
      primaryBtn.href = safeHref(dl.primaryUrl);
      primaryBtn.textContent = dl.primaryLabel || 'Download Latest';
    }
    if (hfBtn && dl.hfRepoUrl) {
      hfBtn.href = safeHref(dl.hfRepoUrl);
    }
    if (srcBtn && dl.repoUrl) {
      srcBtn.href = safeHref(dl.repoUrl);
    }
    if (assetsEl && Array.isArray(dl.links)) {
      assetsEl.replaceChildren();
      dl.links.forEach((item) => {
        if (!item || !item.url) return;
        const row = document.createElement('div');
        row.className = 'asset-item';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'asset-name';
        nameSpan.textContent = item.name || item.url;

        const rightWrap = document.createElement('div');
        rightWrap.className = 'asset-actions';

        if (item.meta) {
          const metaSpan = document.createElement('span');
          metaSpan.className = 'asset-meta';
          metaSpan.textContent = item.meta;
          rightWrap.appendChild(metaSpan);
        }

        const dlLink = document.createElement('a');
        dlLink.className = 'btn secondary small';
        dlLink.href = safeHref(item.url);
        dlLink.target = '_blank';
        dlLink.rel = 'noopener';
        dlLink.textContent = 'Download';

        rightWrap.appendChild(dlLink);
        row.append(nameSpan, rightWrap);
        assetsEl.appendChild(row);
      });
    }
  }

  function renderAnnouncements(items) {
    const listEl = document.getElementById('announcements-list');
    if (!listEl || !Array.isArray(items)) return;
    listEl.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No announcements published yet.';
      listEl.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      if (!item) return;
      const card = document.createElement('article');
      card.className = 'announcement-card glass';

      const top = document.createElement('div');
      top.className = 'announcement-top';

      const titleWrap = document.createElement('div');
      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = 'status-badge active';
        badge.textContent = item.badge;
        titleWrap.appendChild(badge);
      }
      const h3 = document.createElement('h3');
      h3.textContent = item.title || 'Announcement';
      titleWrap.appendChild(h3);

      const dateEl = document.createElement('time');
      dateEl.className = 'announcement-date';
      if (item.date) {
        dateEl.dateTime = item.date;
        dateEl.textContent = item.date;
      }

      top.append(titleWrap, dateEl);

      const body = document.createElement('p');
      body.textContent = item.body || '';

      card.append(top, body);
      listEl.appendChild(card);
    });
  }

  function renderScreenshots(items) {
    const gridEl = document.getElementById('screenshots-grid');
    if (!gridEl || !Array.isArray(items) || items.length === 0) return;
    gridEl.replaceChildren();

    items.forEach((shot) => {
      if (!shot || !shot.src) return;
      const fig = document.createElement('figure');
      fig.className = 'shot-card glass';

      const img = document.createElement('img');
      img.src = safeHref(shot.src, true);
      img.alt = shot.alt || shot.caption || 'ReforgeOS screenshot';
      img.loading = 'lazy';

      const cap = document.createElement('figcaption');
      cap.textContent = shot.caption || '';

      fig.append(img, cap);
      gridEl.appendChild(fig);
    });
  }

  async function loadSiteConfig() {
    try {
      const localPreview = localStorage.getItem('reforge_preview_config');
      if (localPreview) {
        const parsed = JSON.parse(localPreview);
        renderDownloadConfig(parsed.download);
        renderAnnouncements(parsed.announcements);
        renderScreenshots(parsed.screenshots);
        return;
      }
      const res = await fetch(`./data/site-config.json?ts=${Date.now()}`);
      if (!res.ok) return;
      const cfg = await res.json();
      renderDownloadConfig(cfg.download);
      renderAnnouncements(cfg.announcements);
      renderScreenshots(cfg.screenshots);
    } catch {
      // Keep static fallback HTML intact
    }
  }

  loadSiteConfig();
})();
