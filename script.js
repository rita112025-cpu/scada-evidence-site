const copyBtn = document.getElementById('copyBtn');
const promptText = document.getElementById('promptText');

copyBtn?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(promptText.innerText);
    const original = copyBtn.textContent;
    copyBtn.textContent = '已複製';
    setTimeout(() => (copyBtn.textContent = original), 1600);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(promptText);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyBtn.textContent = '請按 Ctrl+C';
  }
});

/* ---------- pull-box evidence (data/pull-box.json) ---------- */
const PB_STATUS_CLASS = {
  CONFLICT: 'conflict',
  CONFIRMED: 'pass',
  PASS: 'pass',
  'SOURCE CHECK REQUIRED': 'src',
  TBD: 'src',
  'MEASUREMENT REQUIRED': 'measure'
};

const PB_STATS = [
  { keys: ['total_rules'], label: '可執行規則', accent: true },
  { keys: ['confirmed'], label: 'confirmed' },
  { keys: ['conflicting'], label: 'conflicting' },
  { keys: ['needs_review'], label: 'needs-review' },
  { keys: ['sources'], label: '份來源' },
  { keys: ['conflict_groups', 'open_items'], label: '衝突組 / 待確認項' }
];

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderPullBox(data) {
  const $ = (id) => document.getElementById(id);

  $('pbKicker').textContent = data.kicker;
  const intro = $('pbIntro');
  intro.append(el('code', data.skill), '：' + data.intro);

  $('pbStats').replaceChildren(...PB_STATS.map((s) => {
    const tile = el('div', undefined, 'tile stat' + (s.accent ? ' accent' : ''));
    tile.append(
      el('b', s.keys.map((k) => data.summary[k]).join(' / ')),
      el('span', s.label)
    );
    return tile;
  }));

  $('pbRows').replaceChildren(...data.quick_reference.map((r) => {
    const tr = document.createElement('tr');
    const badge = el('span', r.status, 'status ' + (PB_STATUS_CLASS[r.status] || 'src'));
    const statusTd = document.createElement('td');
    statusTd.append(badge);
    tr.append(el('td', r.item), el('td', r.content), el('td', r.refs.join(' · ')), statusTd);
    return tr;
  }));

  $('pbNotFound').replaceChildren(...data.not_found_in_sources.map((t) => el('li', t)));
  $('pbNotFoundNote').textContent = data.not_found_note;
  $('pbLimits').replaceChildren(...data.limitations.map((t) => el('li', t)));

  $('pbLeadNote').textContent = data.prompt_usage.lead_note;
  $('pbPromptNote').textContent = data.prompt_usage.prompt_note;
}

fetch('data/pull-box.json')
  .then((res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  })
  .then(renderPullBox)
  .catch((err) => {
    const box = document.getElementById('pbStatus');
    if (!box) return;
    box.hidden = false;
    box.textContent = '拉線箱資料載入失敗（' + err.message + '）。請透過 HTTP server 或 GitHub Pages 開啟本頁；以 file:// 直接開啟時，瀏覽器會阻擋讀取 data/pull-box.json。';
  });

/* ---------- evidence cards (data/evidence-cards.json, registered in data/index.json) ---------- */
const EC_STATUS_CLASS = {
  CONFLICT: 'conflict',
  TBD: 'src',
  'SOURCE CHECK REQUIRED': 'src',
  'MEASUREMENT REQUIRED': 'measure',
  UNVERIFIED: 'unv',
  'SOURCE CHECKED': 'pass'
};

function ecChip(label, value, group, active) {
  const b = el('button', label, 'ec-chip');
  b.type = 'button';
  b.dataset.group = group;
  b.dataset.value = value;
  b.setAttribute('aria-pressed', active ? 'true' : 'false');
  return b;
}

function ecLabeled(label, text, className) {
  const p = el('p', undefined, className);
  p.append(el('b', label + '：'), document.createTextNode(text));
  return p;
}

function renderCard(card, cats, srcById) {
  const art = el('article', undefined, 'card ec-card');
  art.id = 'card-' + card.id;

  const top = el('div', undefined, 'ec-top');
  top.append(
    el('span', card.id, 'ec-id'),
    el('span', cats[card.category] || card.category, 'ec-cat'),
    el('span', card.status, 'status ' + (EC_STATUS_CLASS[card.status] || 'src'))
  );
  art.append(top, el('h3', card.title), el('p', card.content, 'ec-content'));

  if (card.values && card.values.length) {
    const dl = el('dl', undefined, 'ec-values');
    card.values.forEach((v) => {
      dl.append(el('dt', v.item), el('dd', v.value + (v.condition ? '（' + v.condition + '）' : '')));
    });
    art.append(dl);
  }

  art.append(
    ecLabeled('來源判定', card.source_verdict, 'ec-verdict'),
    ecLabeled('適用情境', card.applies_when, 'ec-applies')
  );

  if (card.limits && card.limits.length) {
    const box = el('div', undefined, 'ec-limits');
    box.append(el('b', '使用界線'));
    const ul = el('ul');
    card.limits.forEach((t) => ul.append(el('li', t)));
    box.append(ul);
    art.append(box);
  }

  if (card.next_action) art.append(ecLabeled('下一步', card.next_action, 'ec-next'));

  const src = el('div', undefined, 'ec-src');
  src.append(el('b', '來源'));
  const ul = el('ul');
  card.sources.forEach((s) => {
    const meta = srcById[s.ref];
    const li = el('li');
    li.append(el('code', s.ref), document.createTextNode(' ' + (meta ? meta.title : '（未登錄來源）') + ' · ' + s.locator));
    if (s.cited_original) li.append(el('small', '來源內引用：' + s.cited_original));
    ul.append(li);
  });
  src.append(ul);
  art.append(src);

  art.dataset.category = card.category;
  art.dataset.status = card.status;
  art.dataset.search = [card.id, card.title, card.content, card.source_verdict, card.applies_when,
    card.next_action || '', ...(card.limits || []),
    ...(card.values || []).map((v) => v.item + ' ' + v.value + ' ' + v.condition),
    ...card.sources.map((s) => s.ref + ' ' + s.locator + ' ' + (s.cited_original || '') + ' ' + ((srcById[s.ref] || {}).title || ''))
  ].join(' ').toLowerCase();
  return art;
}

function renderEvidenceCards(data) {
  const $ = (id) => document.getElementById(id);
  const cats = Object.fromEntries(data.categories.map((c) => [c.id, c.label]));
  const srcById = Object.fromEntries(data.sources.map((s) => [s.id, s]));

  $('ecKicker').textContent = data.kicker;
  $('ecIntro').textContent = data.intro;
  $('ecTierRule').textContent = data.tier_rule;
  $('ecRedaction').textContent = data.redaction_note || '';

  const cards = data.cards.map((c) => renderCard(c, cats, srcById));
  $('ecGrid').replaceChildren(...cards);

  const count = (pred) => data.cards.filter(pred).length;
  $('ecCategoryFilters').replaceChildren(
    ecChip('全部 ' + data.cards.length, '', 'category', true),
    ...data.categories.map((c) => ecChip(c.label + ' ' + count((x) => x.category === c.id), c.id, 'category', false))
  );
  const usedStatus = data.allowed_status.filter((s) => count((x) => x.status === s) > 0);
  $('ecStatusFilters').replaceChildren(
    ecChip('全部狀態', '', 'status', true),
    ...usedStatus.map((s) => ecChip(s + ' ' + count((x) => x.status === s), s, 'status', false))
  );

  $('ecSourceRows').replaceChildren(...data.sources.map((s) => {
    const tr = document.createElement('tr');
    tr.append(el('td', s.id), el('td', s.title), el('td', s.kind), el('td', s.date), el('td', s.cites));
    return tr;
  }));

  const state = { category: '', status: '', q: '' };
  const apply = () => {
    let shown = 0;
    cards.forEach((node) => {
      const ok = (!state.category || node.dataset.category === state.category)
        && (!state.status || node.dataset.status === state.status)
        && (!state.q || node.dataset.search.includes(state.q));
      node.hidden = !ok;
      if (ok) shown += 1;
    });
    $('ecCount').textContent = '顯示 ' + shown + ' / ' + cards.length + ' 張卡片';
  };

  document.querySelectorAll('#ecCategoryFilters, #ecStatusFilters').forEach((wrap) => {
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.ec-chip');
      if (!btn) return;
      state[btn.dataset.group] = btn.dataset.value;
      wrap.querySelectorAll('.ec-chip').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      apply();
    });
  });
  $('ecSearch').addEventListener('input', (e) => {
    state.q = e.target.value.trim().toLowerCase();
    apply();
  });
  apply();
}

fetch('data/index.json')
  .then((res) => {
    if (!res.ok) throw new Error('index.json HTTP ' + res.status);
    return res.json();
  })
  .then((index) => {
    const entry = index.datasets.find((d) => d.id === 'evidence-cards');
    if (!entry) throw new Error('data/index.json 未登錄 evidence-cards');
    return fetch(entry.file);
  })
  .then((res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  })
  .then(renderEvidenceCards)
  .catch((err) => {
    const box = document.getElementById('ecStatus');
    if (!box) return;
    box.hidden = false;
    box.textContent = '證據卡片載入失敗（' + err.message + '）。請透過 HTTP server 或 GitHub Pages 開啟本頁；以 file:// 直接開啟時，瀏覽器會阻擋讀取 data/*.json。';
  });
