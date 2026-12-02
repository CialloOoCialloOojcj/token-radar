/* Token Radar — the dashboard. Static page, no network: it reads window.RADAR
   from ../data.js, written by main.ts from the same board as board.json. */
(function () {
  var DATA = window.RADAR;
  var root = document.getElementById('board');
  root.setAttribute('aria-busy', 'false');

  /* ---------- formatting ---------- */
  function fmtUsd(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function fmtPct(n) {
    if (n === null || n === undefined) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return '—';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.round(days / 30) + 'mo';
    return (days / 365).toFixed(1) + 'y';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- farm plans, generated in the page from the row's own record ---------- */
  function chainOf(r) { return r.chains && r.chains.length > 0 ? r.chains[0] : 'its main chain'; }
  function capitalFor(r) {
    if (r.tvl_usd >= 5e9) return 250;
    if (r.tvl_usd >= 1e9) return 150;
    if (r.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(r, capital, chain) {
    var c = (r.category || '').toLowerCase();
    var name = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + '\'s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt token.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged trade.';
    if (c.indexOf('prediction') >= 0) return 'Fund your account with $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('vault') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the vault shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the protocol\'s yield-bearing asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('basis') >= 0 || c.indexOf('farm') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + '\'s main strategy on ' + chain + ' and keep it running.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(r) {
    var chain = chainOf(r);
    var capital = capitalFor(r);
    var hold = holdDaysFor(r.age_days);
    var second = r.chains && r.chains.length > 1 ? r.chains[1] : null;
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(r, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      second
        ? { text: 'Repeat the same position on ' + second + ' so the activity shows on two chains, not one.', cost: 'another $' + capital + ' of capital and about $4 of gas', time: '15 minutes to set up' }
        : { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' }
    ];
  }

  /* ---------- state in the URL hash ---------- */
  function readHash() {
    var params = new URLSearchParams(location.hash.slice(1));
    return {
      tab: params.get('tab') || 'board',
      q: params.get('q') || '',
      cat: params.get('cat') || 'all',
      chain: params.get('chain') || 'all',
      watch: params.get('watch') === '1',
      sort: params.get('sort') || 'implied',
      dir: params.get('dir') === 'asc' ? 1 : -1,
      detail: params.get('detail') || null
    };
  }
  var state = readHash();
  function writeHash() {
    var p = new URLSearchParams();
    if (state.tab !== 'board') p.set('tab', state.tab);
    if (state.q) p.set('q', state.q);
    if (state.cat !== 'all') p.set('cat', state.cat);
    if (state.chain !== 'all') p.set('chain', state.chain);
    if (state.watch) p.set('watch', '1');
    if (state.sort !== 'implied') p.set('sort', state.sort);
    if (state.dir === 1) p.set('dir', 'asc');
    if (state.detail) p.set('detail', state.detail);
    var h = p.toString();
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }

  /* ---------- tiny DOM helpers ---------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined) return;
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
      else if (k === 'class') node.className = v;
      else node.setAttribute(k, v);
    });
    if (children) (Array.isArray(children) ? children : [children]).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  /* ---------- filtering and sorting ---------- */
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var list = DATA.rows.filter(function (r) {
      if (state.watch && !r.watch) return false;
      if (state.cat !== 'all' && (r.category || 'Other') !== state.cat) return false;
      if (state.chain !== 'all' && !(r.chains || []).includes(state.chain)) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = state.sort;
    var dir = state.dir;
    return list.slice().sort(function (a, b) {
      var av = a[key], bv = b[key];
      if (av === null || av === undefined) av = -Infinity;
      if (bv === null || bv === undefined) bv = -Infinity;
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return (av - bv) * dir || (a.rank - b.rank);
    });
  }

  /* ---------- views ---------- */
  function header() {
    var top = el('header', { class: 'top' }, [
      el('div', {}, [
        el('h1', { html: 'TOKEN RADAR<span class="dot">.</span>' }),
        el('p', { class: 'sub', html: 'Pre-token protocols, ranked by what their token would be worth if the market priced them like the ones that already trade. <b>Every row records no token</b> — never that it has none.' })
      ]),
      el('div', { class: 'stats' }, [
        el('div', { class: 'stat' }, [el('div', { class: 'n', text: String(DATA.board_size) }), el('div', { class: 'l', text: 'ranked' })]),
        el('div', { class: 'stat' }, [el('div', { class: 'n', text: String(DATA.watchlist_size) }), el('div', { class: 'l', text: 'watchlist' })]),
        el('div', { class: 'stat' }, [el('div', { class: 'n', text: String(DATA.early_size) }), el('div', { class: 'l', text: 'early finds' })]),
        el('div', { class: 'stat' }, [el('div', { class: 'n', text: 'as of ' + DATA.as_of }), el('div', { class: 'l', text: 'snapshot' })])
      ])
    ]);
    var model = el('section', { class: 'card' }, [
      el('h2', { text: 'How the implied value is built — model ' + DATA.model_version }),
      el('div', { class: 'formula', html: 'implied = TVL × <b>category multiple</b> × growth × maturity × breadth' }),
      el('p', { html: '<b>Category multiple:</b> the median market-cap / TVL of the token-bearing protocols in the same category — the market prices each kind of protocol, so the multiple comes from the snapshot, not from a list. Categories with fewer than 3 live protocols fall back to the global median of <b>' + DATA.global_multiple.toFixed(3) + '×</b>.' }),
      el('p', { html: '<b>Growth:</b> the 7-day TVL change, clamped to −60%…+120% and weighted 0.5. <b>Maturity:</b> 0.6 at listing, rising to 1.0 after 3 years tracked with no token. <b>Breadth:</b> +2% per chain, capped at +10%. No protocol name is ever special-cased: the same function scores every row.' }),
      el('div', { class: 'multis' }, DATA.multiples.slice(0, 8).map(function (m) {
        return el('span', { class: 'multi', html: esc(m.category) + ' <b>' + m.multiple.toFixed(2) + '×</b> · n=' + m.samples });
      }))
    ]);
    return [top, model];
  }

  function tabs() {
    return el('div', { class: 'tabs' }, [
      el('button', { type: 'button', class: 'tab', 'aria-pressed': state.tab === 'board' ? 'true' : 'false', text: 'Pre-token board (' + DATA.board_size + ')', onclick: function () { state.tab = 'board'; state.detail = null; writeHash(); render(); } }),
      el('button', { type: 'button', class: 'tab', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens — comparables (' + DATA.live_size + ')', onclick: function () { state.tab = 'live'; state.detail = null; writeHash(); render(); } })
    ]);
  }

  function controls(total) {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', placeholder: 'Search name or slug…', value: state.q, 'aria-label': 'Search protocols' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var catSel = el('select', { 'aria-label': 'Category' }, [el('option', { value: 'all', text: 'All categories' })].concat(cats.map(function (c) {
      return el('option', { value: c, text: c, selected: c === state.cat ? 'selected' : null });
    })));
    catSel.addEventListener('change', function () { state.cat = catSel.value; writeHash(); render(); });
    var chainSel = el('select', { 'aria-label': 'Chain' }, [el('option', { value: 'all', text: 'All chains' })].concat(chains.map(function (c) {
      return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null });
    })));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var watchBox = el('input', { type: 'checkbox', checked: state.watch ? 'checked' : null });
    watchBox.addEventListener('change', function () { state.watch = watchBox.checked; writeHash(); render(); });
    return el('div', { class: 'controls' }, [
      search, catSel, chainSel,
      el('label', { class: 'chk' }, [watchBox, document.createTextNode(' Watchlist only')]),
      el('span', { class: 'count', html: 'Showing <b>' + total + '</b> of ' + DATA.board_size })
    ]);
  }

  function sortHeader(key, label) {
    var arrow = state.sort === key ? (state.dir === -1 ? ' ▼' : ' ▲') : '';
    return el('th', { class: key === 'implied_value_usd' || key === 'tvl_usd' || key === 'change_7d' || key === 'age_days' ? 'num' : '' }, [
      el('button', { type: 'button', text: label + arrow, onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } writeHash(); render(); } })
    ]);
  }

  function boardTable(list) {
    var table = el('table', { class: 'board' }, [
      el('thead', {}, [el('tr', {}, [
        sortHeader('rank', '#'),
        sortHeader('name', 'Protocol'),
        sortHeader('category', 'Category'),
        el('th', { text: 'Chains' }),
        sortHeader('tvl_usd', 'TVL'),
        sortHeader('change_7d', '7d'),
        sortHeader('age_days', 'Age'),
        sortHeader('implied_value_usd', 'Implied value')
      ])]),
      el('tbody', {}, list.map(function (r) {
        return el('tr', {
          tabindex: '0',
          onclick: function () { openDetail(r.slug); },
          onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
        }, [
          el('td', { text: String(r.rank) }),
          el('td', { class: 'name', html: '<b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span>' }),
          el('td', { text: r.category || '—' }),
          el('td', { text: (r.chains || []).slice(0, 3).join(', ') || '—' }),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) }),
          el('td', { class: 'num', text: fmtAge(r.age_days) }),
          el('td', { class: 'num val', text: fmtUsd(r.implied_value_usd) })
        ]);
      }))
    ]);
    if (list.length === 0) return el('div', { class: 'card empty', text: 'No protocols match these filters. Clear the search or pick another category.' });
    return table;
  }

  function liveTable() {
    return el('table', { class: 'board' }, [
      el('thead', {}, [el('tr', {}, [
        el('th', { text: 'Protocol' }), el('th', { text: 'Category' }),
        el('th', { class: 'num', text: 'TVL' }), el('th', { class: 'num', text: 'Market cap' }),
        el('th', { class: 'num', text: 'Mcap / TVL' }), el('th', { class: 'num', text: '7d' })
      ])]),
      el('tbody', {}, DATA.live.map(function (r) {
        return el('tr', {}, [
          el('td', { class: 'name', html: '<b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span>' }),
          el('td', { text: r.category || '—' }),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
          el('td', { class: 'num val', text: r.mcap_tvl === null ? '—' : r.mcap_tvl.toFixed(2) + '×' }),
          el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) })
        ]);
      }))
    ]);
  }

  function openDetail(slug) { state.detail = slug; writeHash(); render(); window.scrollTo(0, 0); }

  function detailView(r) {
    var base = Math.round(r.tvl_usd * r.category_multiple);
    var steps = farmSteps(r);
    var back = el('button', { class: 'back', type: 'button', text: '← Back to the board', onclick: function () { state.detail = null; writeHash(); render(); } });
    var head = el('div', { class: 'detail' }, [
      el('h2', { text: r.name }),
      el('div', { class: 'slug', text: r.slug + ' · ' + (r.category || 'no category') + ' · ' + (r.chains || []).join(', ') }),
      el('div', { class: 'grid' }, [
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: '#' + r.rank }), el('div', { class: 'l', text: 'rank' })]),
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: fmtUsd(r.implied_value_usd) }), el('div', { class: 'l', text: 'implied value' })]),
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: fmtUsd(r.tvl_usd) }), el('div', { class: 'l', text: 'TVL' })]),
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: fmtPct(r.change_7d) }), el('div', { class: 'l', text: '7-day change' })]),
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: fmtAge(r.age_days) }), el('div', { class: 'l', text: 'tracked, no token' })]),
        el('div', { class: 'cell' }, [el('div', { class: 'n', text: r.watch ? 'Yes' : 'No' }), el('div', { class: 'l', text: 'on the watchlist' })])
      ])
    ]);
    var model = el('section', { class: 'card' }, [
      el('h2', { text: 'How rank #' + r.rank + ' is valued' }),
      el('table', { class: 'model' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Step' }), el('th', { text: 'Figure' }), el('th', { text: 'Value' })])]),
        el('tbody', {}, [
          el('tr', {}, [el('td', { text: 'TVL × category multiple (' + r.category_multiple.toFixed(3) + '×)' }), el('td', { text: r.multiple_source }), el('td', { text: fmtUsd(base) })]),
          el('tr', {}, [el('td', { text: 'Growth multiplier' }), el('td', { text: '7d ' + fmtPct(r.change_7d) }), el('td', { text: '×' + r.growth_multiplier.toFixed(3) })]),
          el('tr', {}, [el('td', { text: 'Maturity multiplier' }), el('td', { text: fmtAge(r.age_days) + ' tracked' }), el('td', { text: '×' + r.maturity_multiplier.toFixed(3) })]),
          el('tr', {}, [el('td', { text: 'Breadth multiplier' }), el('td', { text: (r.chains || []).length + ' chains' }), el('td', { text: '×' + r.breadth_multiplier.toFixed(3) })]),
          el('tr', {}, [el('td', {}, [el('b', { text: 'Implied value' })]), el('td', { text: 'base × growth × maturity × breadth' }), el('td', {}, [el('b', { text: fmtUsd(r.implied_value_usd) })])])
        ])
      ]),
      el('p', { class: 'warn', text: 'This is the entry\u2019s own claim from the snapshot\u2019s figures. It does not predict whether or when a token is issued.' })
    ]);
    var plan = el('section', { class: 'card' }, [
      el('h2', { text: 'How to farm it — 6 steps' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        return el('li', { html: esc(s.text) + '<br><span class="meta">Cost: <b>' + esc(s.cost) + '</b> · Time: <b>' + esc(s.time) + '</b></span>' });
      }))
    ]);
    return el('div', {}, [back, head, model, plan]);
  }

  function render() {
    root.innerHTML = '';
    var wrap = el('div', { class: 'wrap' });
    header().forEach(function (n) { wrap.appendChild(n); });
    wrap.appendChild(tabs());
    if (state.detail) {
      var row = DATA.rows.find(function (r) { return r.slug === state.detail; });
      if (row) { wrap.appendChild(detailView(row)); }
      else { state.detail = null; wrap.appendChild(controls(0)); wrap.appendChild(boardTable(filteredRows())); }
    } else if (state.tab === 'live') {
      wrap.appendChild(el('section', { class: 'card' }, [
        el('h2', { text: 'Live tokens — what the market already pays' }),
        el('p', { text: 'These protocols already trade. Their market-cap / TVL ratios are the comparables the model is calibrated on — the board never ranks them, because their value is the market\u2019s, not a model\u2019s.' })
      ]));
      wrap.appendChild(liveTable());
    } else {
      var list = filteredRows();
      wrap.appendChild(controls(list.length));
      wrap.appendChild(boardTable(list));
    }
    wrap.appendChild(el('footer', { html: 'Source: DefiLlama public API, snapshot ' + esc(DATA.as_of) + ' · ' + esc(DATA.source) + ' · Token Radar, model ' + esc(DATA.model_version) + '. A protocol is shown as recording no token, never as having none.' }));
    root.appendChild(wrap);
  }

  window.addEventListener('hashchange', function () { state = readHash(); render(); });
  render();
})();
