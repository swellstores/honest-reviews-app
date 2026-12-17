// Honest Reviews storefront blocks (swell.json storefront.embeds). A storefront that supports Swell app blocks loads
// this file once on pages that hold one of them, and mounts each placed block through its block registry.
// Three blocks: product_reviews (product pages), star_rating (inline in the product's info) and featured_reviews (home,
// content and category pages).
// Everything renders into the block's own shadow root, in the theme's colors and fonts (--swell-* properties), and
// talks only to this app, through the storefront's app proxy (context.proxy). The words come from the app with the
// data (lib/text.ts), in the page's language, so the blocks show none of their own until the first answer arrives.
(function () {
  'use strict';

  var CSS =
    ':host{display:block;color:var(--swell-color-text,#1a1a1a);font-family:var(--swell-font-body,system-ui,sans-serif);line-height:1.5}' +
    '*{box-sizing:border-box}' +
    '.hr{display:grid;gap:calc(var(--swell-space,8px)*3)}' +
    'h2{margin:0;font-family:var(--swell-font-heading,inherit);font-size:1.6em;line-height:1.2}' +
    'h3{margin:0;font-size:1.05em}' +
    'p{margin:0}' +
    '.muted{color:var(--swell-color-muted,#666)}' +
    '.small{font-size:.875em}' +
    '.stars{display:inline-flex;gap:1px;color:var(--swell-color-accent,#b7791f);font-size:1.1em;letter-spacing:0;line-height:1}' +
    '.stars .off{color:var(--swell-color-border,#d6d3d1)}' +
    '.stars .half{background:linear-gradient(90deg,var(--swell-color-accent,#b7791f) 50%,var(--swell-color-border,#d6d3d1) 50%);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.stars .half:dir(rtl){background-image:linear-gradient(270deg,var(--swell-color-accent,#b7791f) 50%,var(--swell-color-border,#d6d3d1) 50%)}' +
    '.summary{display:grid;gap:calc(var(--swell-space,8px)*3);grid-template-columns:minmax(0,1fr);align-items:start}' +
    '@media (min-width:640px){.summary{grid-template-columns:minmax(160px,220px) minmax(0,1fr) auto}}' +
    '.avg{display:grid;gap:4px}.avg strong{font-size:2.4em;line-height:1;font-family:var(--swell-font-heading,inherit)}' +
    '.bars{display:grid;gap:6px;margin:0;padding:0;list-style:none}' +
    '.bar{display:grid;grid-template-columns:4.5em 1fr 3em;gap:8px;align-items:center;width:100%;padding:2px 4px;border:0;border-radius:var(--swell-radius,6px);background:none;color:inherit;font:inherit;font-size:.9em;text-align:left;cursor:pointer}' +
    '.bar:hover,.bar[aria-pressed=true]{background:var(--swell-color-surface,#f5f5f4)}' +
    '.bar:disabled{cursor:default;opacity:.6}' +
    '.track{height:8px;border-radius:4px;background:var(--swell-color-border,#e7e5e4);overflow:hidden}' +
    '.fill{display:block;height:100%;background:var(--swell-color-accent,#b7791f)}' +
    '.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:8px 16px;border:1px solid transparent;border-radius:var(--swell-radius,6px);background:var(--swell-color-accent,#1a1a1a);color:var(--swell-color-on-accent,#fff);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}' +
    '.btn.secondary{background:transparent;color:inherit;border-color:var(--swell-color-border,#d6d3d1)}' +
    '.btn.link{min-height:0;padding:0;background:none;border:0;color:inherit;font-weight:400;text-decoration:underline}' +
    '.btn:disabled{opacity:.6;cursor:default}' +
    '.btn:focus-visible,.bar:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--swell-color-accent,#1a1a1a);outline-offset:2px}' +
    '.controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}' +
    'select,input,textarea{font:inherit;color:inherit;background:var(--swell-color-background,#fff);border:1px solid var(--swell-color-border,#d6d3d1);border-radius:var(--swell-radius,6px);padding:8px 10px}' +
    'select{-webkit-appearance:none;appearance:none;padding-right:32px;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 17px) 50%,calc(100% - 12px) 50%;background-size:5px 5px;background-repeat:no-repeat}' +
    'textarea{width:100%;min-height:140px;resize:vertical}input[type=text],input[type=email]{width:100%}' +
    '.list{display:grid;gap:0;margin:0;padding:0;list-style:none}' +
    '.review{display:grid;gap:8px;padding:calc(var(--swell-space,8px)*2.5) 0;border-top:1px solid var(--swell-color-border,#e7e5e4)}' +
    '.review:focus{outline:none}.review>button{justify-self:start}' +
    '.meta{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}' +
    '.tag{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:999px;background:var(--swell-color-surface,#f5f5f4);font-size:.8em;font-weight:600}' +
    '.body{white-space:pre-line;overflow-wrap:anywhere}' +
    '.photos{display:flex;flex-wrap:wrap;gap:8px}' +
    '.photos a{display:block;width:88px;height:88px;border-radius:var(--swell-radius,6px);overflow:hidden;background:var(--swell-color-surface,#f5f5f4)}' +
    '.photos img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.reply{padding:12px 14px;border:1px solid var(--swell-color-border,#e7e5e4);background:var(--swell-color-surface,#f5f5f4);border-radius:var(--swell-radius,6px)}' +
    '.reply p:first-child{font-weight:600;font-size:.875em;margin-bottom:4px}' +
    'details{border-top:1px solid var(--swell-color-border,#e7e5e4);padding-top:12px}summary{cursor:pointer;font-weight:600}details ul{margin:8px 0 0;padding-left:1.2em;display:grid;gap:4px}' +
    'form{display:grid;gap:16px;padding:calc(var(--swell-space,8px)*3);border:1px solid var(--swell-color-border,#e7e5e4);border-radius:var(--swell-radius,8px);background:var(--swell-color-surface,#fafaf9)}' +
    'fieldset{margin:0;padding:0;border:0}legend{font-weight:600;margin-bottom:6px;padding:0}' +
    'label{display:grid;gap:4px;font-weight:600}label span.hint{font-weight:400}' +
    '.rate{display:inline-flex;flex-direction:row-reverse;justify-content:flex-end;gap:2px}' +
    '.rate input{position:absolute;opacity:0;width:1px;height:1px}' +
    '.rate label{display:inline-block;font-size:2em;line-height:1;cursor:pointer;color:var(--swell-color-border,#d6d3d1);font-weight:400}' +
    '.rate input:checked~label,.rate label:hover,.rate label:hover~label{color:var(--swell-color-accent,#b7791f)}' +
    '.rate input:focus-visible+label{outline:2px solid var(--swell-color-accent,#1a1a1a);outline-offset:2px;border-radius:4px}' +
    '.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +
    '.trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}' +
    '.status{min-height:1.5em}.error{color:var(--swell-color-danger,#b91c1c)}' +
    '.gallery{display:grid;gap:8px;margin:0;padding:0;list-style:none;grid-template-columns:repeat(auto-fill,minmax(120px,1fr))}' +
    '.gallery button{display:block;width:100%;aspect-ratio:1;padding:0;border:0;border-radius:var(--swell-radius,6px);overflow:hidden;background:var(--swell-color-surface,#f5f5f4);cursor:zoom-in}' +
    '.gallery img{width:100%;height:100%;object-fit:cover;display:block}.gallery button:focus-visible{outline:2px solid var(--swell-color-accent,#1a1a1a);outline-offset:2px}' +
    '.lb{width:min(920px,calc(100vw - 32px));max-height:calc(100vh - 32px);padding:0;border:0;border-radius:var(--swell-radius,8px);background:var(--swell-color-background,#fff);color:inherit}' +
    '.lb::backdrop{background:rgba(0,0,0,.6)}.lb-box{display:grid;gap:16px;padding:16px;grid-template-columns:minmax(0,1fr)}' +
    '@media (min-width:720px){.lb-box{grid-template-columns:minmax(0,3fr) minmax(0,2fr)}.lb-nav{grid-column:1/-1}}' +
    '.lb-media{display:flex;align-items:center;justify-content:center;background:var(--swell-color-surface,#f5f5f4);border-radius:var(--swell-radius,6px);min-height:240px}' +
    '.lb-img{max-width:100%;max-height:70vh;object-fit:contain;display:block}.lb-about{display:grid;gap:8px;align-content:start}' +
    '.lb-nav{display:flex;gap:8px;align-items:center}.grow{flex:1}.lb a{color:inherit}' +
    '.answers{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}.answers p{flex-basis:100%}' +
    '.chip{min-height:32px;padding:4px 12px;border:1px solid var(--swell-color-border,#d6d3d1);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:.875em;cursor:pointer}' +
    '.chip[aria-pressed=true]{background:var(--swell-color-accent,#1a1a1a);color:var(--swell-color-on-accent,#fff);border-color:transparent}.chip:disabled{opacity:.5;cursor:default}' +
    '.chip:focus-visible{outline:2px solid var(--swell-color-accent,#1a1a1a);outline-offset:2px}' +
    '.grid{display:grid;gap:calc(var(--swell-space,8px)*2);grid-template-columns:repeat(auto-fit,minmax(240px,400px));justify-content:center}' +
    '.card{display:grid;gap:8px;align-content:start;padding:calc(var(--swell-space,8px)*2.5);border:1px solid var(--swell-color-border,#e7e5e4);border-radius:var(--swell-radius,8px);background:var(--swell-color-surface,#fff)}' +
    '.card a{color:inherit}' +
    '.head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;justify-content:space-between}' +
    '.skel{display:grid;gap:10px}.skel span{display:block;height:14px;width:70%;border-radius:4px;background:var(--swell-color-surface,#f0efee);animation:hr-pulse 1.4s ease-in-out infinite}' +
    '.skel span:first-child{width:40%;height:24px}.skel span:last-child{width:55%}' +
    '@keyframes hr-pulse{50%{opacity:.45}}@media (prefers-reduced-motion:reduce){.skel span{animation:none}}';

  var sheet = null;
  function styles(root) {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    root.adoptedStyleSheets = [sheet];
  }

  // A small element builder: h('p', {class: 'x'}, 'text', child). Text is always set as text, never as HTML.
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else if (k === 'text') el.textContent = v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.append(x); });
      else el.append(typeof c === 'string' || typeof c === 'number' ? String(c) : c);
    }
    return el;
  }

  // A block's own heading, or nothing when the merchant or theme turned it off (the section shows its own).
  function blockHeading(props, title) {
    return props.show_heading === false ? null : h('h2', null, title);
  }

  function head(title, action) {
    return title || action ? h('div', { class: 'head' }, title, action) : null;
  }

  function stars(rating, label) {
    var wrap = h('span', { class: 'stars', role: 'img', 'aria-label': label });
    // To the nearest half star: 4.3 shows four and a half
    var shown = Math.round(rating * 2) / 2;
    for (var i = 1; i <= 5; i++) wrap.append(h('span', { class: i <= shown ? 'on' : i - 0.5 === shown ? 'half' : 'off', 'aria-hidden': 'true' }, '★'));
    return wrap;
  }

  // ----- words, numbers and dates in the page's language -----
  // text: the phrases the app sent (lib/text.ts); lang: their language. {name} in a phrase is filled from vars.
  function t(text, key, vars) {
    return String((text && text[key]) || '').replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] !== undefined ? String(vars[k]) : m;
    });
  }

  // A counted phrase in the form the language uses for n (key_one, key_few, key_many), else key_other
  function tn(text, lang, key, n, vars) {
    var form = 'other';
    try {
      form = new Intl.PluralRules(lang || undefined).select(n);
    } catch (e) {}
    var all = { count: whole(n, lang) };
    for (var k in vars) all[k] = vars[k];
    var forms = {};
    forms[key] = (text && (text[key + '_' + form] || text[key + '_other'])) || '';
    return t(forms, key, all);
  }

  function whole(n, lang) {
    try {
      return new Intl.NumberFormat(lang || undefined).format(n);
    } catch (e) {
      return String(n);
    }
  }

  function percent(x, lang) {
    try {
      return new Intl.NumberFormat(lang || undefined, { style: 'percent', maximumFractionDigits: 0 }).format(x);
    } catch (e) {
      return Math.round(x * 100) + '%';
    }
  }

  function oneDecimal(x, lang) {
    var r = Math.round(x * 10) / 10;
    try {
      return new Intl.NumberFormat(lang || undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r);
    } catch (e) {
      return r.toFixed(1);
    }
  }

  function ratedLabel(text, lang, rating, count) {
    var label = t(text, 'rated', { rating: oneDecimal(rating, lang) });
    return count !== undefined ? label + ', ' + tn(text, lang, 'review_count', count) : label;
  }

  function formatDate(iso, lang) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(lang || undefined, { dateStyle: 'medium' }).format(new Date(iso));
    } catch (e) {
      return iso.slice(0, 10);
    }
  }

  // An error for the shopper: the app's phrase for its code, else its message; a failed request or a server error
  // says the general phrase
  function errorText(err, text) {
    if (err && err.code && text && text[err.code]) return text[err.code];
    if (!err || !err.status || err.status >= 500) return (text && text.error_generic) || 'Something went wrong. Please try again.';
    return err.message;
  }

  // The page's language from the storefront: <html lang> (set on stores with more than one language)
  function pageLocale(context) {
    return (context.storefront && context.storefront.locale) || document.documentElement.lang || undefined;
  }

  // A link to a storefront page in the page's language: /es/products/x on a page under /es/
  function localPath(path, lang) {
    var m = location.pathname.match(/^\/([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?)\//);
    return m && lang && m[1].toLowerCase() === String(lang).toLowerCase() ? '/' + m[1] + path : path;
  }

  // Shown while the first answer loads, before there are words to show
  function skeleton() {
    return h('div', { class: 'skel', 'aria-hidden': 'true' }, h('span'), h('span'), h('span'));
  }

  function api(proxy, path, options) {
    var init = { headers: { accept: 'application/json' }, credentials: 'same-origin' };
    if (options && options.body !== undefined) {
      init.method = 'POST';
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    return fetch(proxy + path, init).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (body) {
          if (!res.ok) {
            var err = new Error(body.error || 'Something went wrong. Please try again.');
            err.status = res.status;
            err.code = body.code;
            throw err;
          }
          return body;
        });
    });
  }

  function qs(params) {
    var parts = [];
    for (var k in params) if (params[k] !== undefined && params[k] !== null && params[k] !== '') parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
    return parts.length ? '?' + parts.join('&') : '';
  }

  // The product this page shows: the host says so (context.page), else the page address /products/<slug>
  function productRef(context) {
    var page = context.page;
    if (page && page.type === 'product' && page.id) return page.id;
    var m = location.pathname.match(/\/products\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function num(value, min, max, fallback) {
    var n = Number(value);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback;
  }

  // ---------- Product reviews ----------

  function mountProductReviews(element, context) {
    var root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    styles(root);
    var props = context.props || {};
    var proxy = context.proxy;
    var locale = pageLocale(context);
    var ref = productRef(context);
    var limit = num(props.page_size, 3, 30, 5);
    var showForm = props.show_form !== false;
    var token = new URLSearchParams(location.search).get('review');
    // A star clicked in a review request email: the form opens with that rating chosen
    var chosen = token ? Number(new URLSearchParams(location.search).get('rating')) : 0;
    var state = { sort: 'newest', stars: null, answer: null, page: 1, reviews: [], data: null, voted: {} };
    var alive = true;

    var box = h('section', { class: 'hr', 'aria-busy': 'true' });
    root.replaceChildren(box);
    // The Star rating block links here
    if (!document.getElementById('reviews')) element.id = 'reviews';
    if (!ref) {
      // Only where the block was placed off a product page, which storefronts refuse: a note for the merchant
      box.removeAttribute('aria-busy');
      box.append(h('p', { class: 'muted' }, 'Reviews show on product pages.'));
      return function () {};
    }
    box.append(skeleton());

    // Loads a page of reviews: the next one appended (Load more), else page 1. The page only moves once it loaded.
    function load(append) {
      var page = append ? state.page + 1 : 1;
      var params = { product: ref, sort: state.sort, stars: state.stars, answer: state.answer, page: page, limit: limit, locale: locale };
      if (state.fresh) params.t = state.fresh;
      return api(proxy, '/reviews' + qs(params)).then(function (data) {
        if (!alive) return;
        state.page = page;
        state.data = data;
        state.reviews = append ? state.reviews.concat(data.reviews) : data.reviews;
        render(append ? data.reviews.length : 0);
      });
    }

    var formBox = null;
    var statusLine = h('p', { class: 'status small', role: 'status', 'aria-live': 'polite' });

    function render(added) {
      var d = state.data;
      var text = d.text;
      var lang = d.lang;
      var p = d.product;
      var nodes = [];
      var heading = blockHeading(props, props.heading || text.heading);
      box.removeAttribute('aria-busy');
      box.setAttribute('aria-label', props.heading || text.heading);
      var write =
        showForm &&
        h('button', { class: 'btn', type: 'button', 'aria-expanded': formBox ? 'true' : 'false', onclick: function () { openForm(true); } }, text.write);

      if (!p.count && !d.count && !state.stars && !state.answer) {
        nodes.push(head(heading, write), h('p', { class: 'muted' }, text.empty));
      } else {
        var bars = h('ul', { class: 'bars', 'aria-label': text.filter_label });
        for (var s = 5; s >= 1; s--) {
          (function (s) {
            var count = p.counts[s] || 0;
            var pct = p.count ? Math.round((count / p.count) * 100) : 0;
            bars.append(
              h(
                'li',
                null,
                h(
                  'button',
                  {
                    class: 'bar',
                    type: 'button',
                    'aria-pressed': state.stars === s ? 'true' : 'false',
                    disabled: count ? null : true,
                    'aria-label': tn(text, lang, 'star_count', s) + ': ' + tn(text, lang, 'review_count', count) + (state.stars === s ? ', ' + text.filter_on : ''),
                    onclick: function () {
                      state.stars = state.stars === s ? null : s;
                      load(false).catch(showError);
                    },
                  },
                  h('span', { 'aria-hidden': 'true' }, s + ' ★'),
                  h('span', { class: 'track', 'aria-hidden': 'true' }, h('span', { class: 'fill', style: 'width:' + pct + '%' })),
                  h('span', { class: 'muted', 'aria-hidden': 'true' }, whole(count, lang)),
                ),
              ),
            );
          })(s);
        }
        nodes.push(
          heading,
          h(
            'div',
            { class: 'summary' },
            h('div', { class: 'avg' }, h('strong', { 'aria-hidden': 'true' }, oneDecimal(p.rating, lang)), stars(p.rating, ratedLabel(text, lang, p.rating, p.count)), h('p', { class: 'muted small', 'aria-hidden': 'true' }, tn(text, lang, 'review_count', p.count))),
            bars,
            write || h('span'),
          ),
        );
        // The review form questions' answers, added up: each answer filters the reviews
        (d.questions || []).forEach(function (q) {
          var total = q.counts.reduce(function (a, b) { return a + b; }, 0);
          if (!total) return;
          var row = h('div', { class: 'answers', role: 'group', 'aria-label': q.label }, h('p', { class: 'small', style: 'font-weight:600' }, q.label));
          q.answers.forEach(function (a, i) {
            var value = q.key + ':' + i;
            var on = state.answer === value;
            row.append(
              h('button', {
                class: 'chip',
                type: 'button',
                'aria-pressed': on ? 'true' : 'false',
                disabled: q.counts[i] ? null : true,
                onclick: function () {
                  state.answer = on ? null : value;
                  load(false).catch(showError);
                },
              }, a + ' · ' + percent(q.counts[i] / total, lang)),
            );
          });
          nodes.push(row);
        });
        // Written by AI from the reviews, when the store turned summaries on
        if (d.summary) nodes.push(h('div', { class: 'reply' }, h('p', null, text.summary_heading), h('p', { class: 'body' }, d.summary), h('p', { class: 'muted small', style: 'margin-top:6px' }, text.summary_note)));
        var sort = h(
          'select',
          {
            'aria-label': text.sort_label,
            onchange: function (e) {
              state.sort = e.target.value;
              load(false).catch(showError);
            },
          },
          h('option', { value: 'newest' }, text.sort_newest),
          h('option', { value: 'helpful' }, text.sort_helpful),
          h('option', { value: 'highest' }, text.sort_highest),
          h('option', { value: 'lowest' }, text.sort_lowest),
          d.settings.photos ? h('option', { value: 'photos' }, text.sort_photos) : null,
        );
        sort.value = state.sort;
        nodes.push(
          h(
            'div',
            { class: 'controls' },
            h(
              'p',
              { class: 'muted small' },
              state.stars ? t(text, 'showing_stars', { stars: whole(state.stars, lang), count: whole(d.count, lang) }) + ' ' : t(text, 'showing', { shown: whole(state.reviews.length, lang), count: whole(d.count, lang) }) + ' ',
              state.answer ? t(text, 'showing_answer', { answer: answerText(d.questions, state.answer) }) + ' ' : null,
              state.stars || state.answer ? h('button', { class: 'btn link', type: 'button', onclick: function () { state.stars = null; state.answer = null; load(false).catch(showError); } }, text.show_all) : null,
            ),
            sort,
          ),
        );
        var list = h('ul', { class: 'list' });
        var firstNew = null;
        state.reviews.forEach(function (r, i) {
          var item = reviewItem(r, d.settings.helpful, text, lang);
          if (added && i === state.reviews.length - added) firstNew = item;
          list.append(item);
        });
        nodes.push(list);
        if (state.page < d.pages) {
          nodes.push(
            h('div', null, h('button', {
              class: 'btn secondary',
              type: 'button',
              onclick: function (e) {
                var btn = e.currentTarget;
                btn.disabled = true;
                load(true).catch(function (err) {
                  btn.disabled = false;
                  statusLine.textContent = text.load_more_failed + ' ' + errorText(err, text);
                });
              },
            }, text.load_more)),
          );
        }
      }
      if (formBox) nodes.push(formBox);
      nodes.push(statusLine);
      nodes.push(policy(d.policy, text));
      box.replaceChildren.apply(box, nodes.filter(Boolean));
      if (firstNew) {
        firstNew.setAttribute('tabindex', '-1');
        firstNew.focus();
      }
    }

    function reviewItem(r, helpfulOn, text, lang) {
      var name = r.name || text.anonymous_name;
      var meta = h('p', { class: 'meta small' }, h('span', null, name), r.date ? h('span', { class: 'muted' }, formatDate(r.date, lang)) : null, r.verified ? h('span', { class: 'tag' }, '✓ ' + text.verified) : null, r.employee ? h('span', { class: 'tag' }, text.employee) : null);
      var photos = null;
      if (r.photos.length) {
        photos = h('div', { class: 'photos' });
        r.photos.forEach(function (ph, i) {
          photos.append(h('a', { href: ph.url, target: '_blank', rel: 'noopener' }, h('img', { src: ph.url, alt: t(text, 'photo_alt', { n: whole(i + 1, lang), name: name }), loading: 'lazy' })));
        });
      }
      var helpful = null;
      if (helpfulOn) {
        var voted = state.voted[r.id];
        helpful = h('button', {
          class: 'btn link small',
          type: 'button',
          'aria-pressed': voted ? 'true' : 'false',
          disabled: voted ? true : null,
          onclick: function (e) {
            var btn = e.currentTarget;
            btn.disabled = true;
            api(proxy, '/votes', { body: { review: r.id } })
              .then(function (res) {
                state.voted[r.id] = true;
                r.helpful = res.helpful;
                btn.textContent = text.helpful + ' (' + whole(res.helpful, lang) + ')';
                btn.setAttribute('aria-pressed', 'true');
              })
              .catch(function (err) {
                btn.disabled = false;
                statusLine.textContent = errorText(err, text);
              });
          },
        }, text.helpful + (r.helpful ? ' (' + whole(r.helpful, lang) + ')' : ''));
      }
      return h(
        'li',
        { class: 'review' },
        stars(r.rating, t(text, 'rated', { rating: whole(r.rating, lang) })),
        r.title ? h('h3', null, r.title) : null,
        meta,
        h('p', { class: 'body' }, r.body),
        photos,
        answersLine(r.answers),
        r.reply ? h('div', { class: 'reply' }, h('p', null, text.store_reply), h('p', { class: 'body' }, r.reply.body)) : null,
        helpful,
      );
    }

    // "How does it fit? True to size · Pressure: Just right"
    function answersLine(answers) {
      var parts = [];
      (state.data.questions || []).forEach(function (q) {
        var n = answers ? answers[q.key] : undefined;
        if (typeof n === 'number' && q.answers[n]) parts.push(q.label + (/[?:¿？：]$/.test(q.label) ? ' ' : ': ') + q.answers[n]);
      });
      return parts.length ? h('p', { class: 'small muted' }, parts.join(' · ')) : null;
    }

    function answerText(questions, value) {
      var bits = String(value).split(':');
      var q = (questions || []).filter(function (x) { return x.key === bits[0]; })[0];
      return q ? q.answers[Number(bits[1])] || '' : '';
    }

    function policy(lines, text) {
      var ul = h('ul', { class: 'small' });
      (lines || []).forEach(function (l) {
        ul.append(h('li', null, l));
      });
      return h('details', null, h('summary', { class: 'small' }, text.policy_heading), ul);
    }

    // ----- the form -----
    function openForm(focus) {
      if (formBox) {
        var first = formBox.querySelector('input');
        if (focus && first) first.focus();
        return;
      }
      var text = state.data ? state.data.text : null;
      formBox = h('div', { id: 'write-review' }, h('div', { role: 'status' }, h('span', { class: 'sr' }, t(text, 'loading')), skeleton()));
      if (state.data) render(0);
      api(proxy, '/viewer' + qs({ product: ref, review: token }))
        .then(function (viewer) {
          if (!alive) return;
          formBox.replaceChildren(viewer.canReview ? reviewForm(viewer) : h('p', { class: 'muted' }, (viewer.reason && text && text[viewer.reason]) || t(text, 'cant_review')));
          formBox.scrollIntoView({ block: 'nearest' });
          var first = formBox.querySelector('input:not([tabindex="-1"])');
          if (focus && first) first.focus();
        })
        .catch(function (err) {
          formBox.replaceChildren(h('p', { class: 'error' }, errorText(err, text)));
        });
    }

    function reviewForm(viewer) {
      var d = state.data;
      var text = d.text;
      var lang = d.lang;
      var uploads = []; // {id, ticket}: the ticket proves this shopper uploaded it
      var pending = 0;
      var rate = h('div', { class: 'rate' });
      for (var s = 5; s >= 1; s--) {
        var id = 'hr-star-' + s + '-' + Math.random().toString(36).slice(2, 7);
        rate.append(h('input', { type: 'radio', name: 'rating', value: s, id: id, required: true, checked: s === chosen }), h('label', { for: id }, h('span', { 'aria-hidden': 'true' }, '★'), h('span', { class: 'sr' }, tn(text, lang, 'star_count', s))));
      }
      var formStatus = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
      var submit = h('button', { class: 'btn', type: 'submit' }, text.submit);
      var photoInput = null;
      var photoNote = h('p', { class: 'muted small', role: 'status', 'aria-live': 'polite' });
      if (viewer.photos) {
        photoInput = h('input', {
          type: 'file',
          accept: 'image/jpeg,image/png,image/webp',
          multiple: true,
          onchange: function (e) {
            var files = Array.prototype.slice.call(e.target.files || [], 0, 4 - uploads.length - pending);
            if (!files.length) return;
            pending += files.length;
            submit.disabled = true;
            photoNote.textContent = text.adding_photos;
            files
              .reduce(function (chain, file) {
                return chain.then(function () {
                  return shrink(file, text).then(function (photo) {
                    return api(proxy, '/photos', { body: photo }).then(function (res) {
                      uploads.push({ id: res.id, ticket: res.ticket });
                    });
                  });
                });
              }, Promise.resolve())
              .then(function () {
                photoNote.textContent = tn(text, lang, 'photos_added', uploads.length) + (uploads.length >= 4 ? ' ' + text.photos_max : '');
              })
              .catch(function (err) {
                photoNote.textContent = errorText(err, text);
              })
              .finally(function () {
                pending -= files.length;
                if (!pending) submit.disabled = false;
                e.target.value = '';
              });
          },
        });
      }
      var form = h(
        'form',
        {
          novalidate: true,
          onsubmit: function (e) {
            e.preventDefault();
            var f = e.currentTarget;
            var rating = f.querySelector('input[name=rating]:checked');
            var body = f.elements.body.value.trim();
            if (!rating) return (formStatus.textContent = text.choose_rating), f.querySelector('input[name=rating]').focus();
            if (body.length < 10) return (formStatus.textContent = text.body_short), f.elements.body.focus();
            if (viewer.needsEmail && !f.elements.email.value.trim()) return (formStatus.textContent = text.enter_email), f.elements.email.focus();
            if (pending) return (formStatus.textContent = text.photos_wait);
            submit.disabled = true;
            formStatus.textContent = text.sending;
            api(proxy, '/reviews', {
              body: {
                product: d.product.id,
                rating: Number(rating.value),
                title: f.elements.title.value,
                body: body,
                name: f.elements.name.value,
                email: viewer.needsEmail ? f.elements.email.value : undefined,
                photos: uploads,
                answers: (d.questions || []).reduce(function (all, q) {
                  var v = f.elements['answer:' + q.key] && f.elements['answer:' + q.key].value;
                  if (v !== '' && v != null) all[q.key] = Number(v);
                  return all;
                }, {}),
                token: token || undefined,
                website: f.elements.website.value,
                locale: locale,
              },
            })
              .then(function (res) {
                formBox.replaceChildren(h('p', { role: 'status', tabindex: '-1' }, res.status === 'approved' ? text.thanks_published : text.thanks_pending));
                formBox.firstChild.focus();
                if (res.status === 'approved') {
                  state.fresh = Date.now();
                  load(false).catch(function () {});
                }
              })
              .catch(function (err) {
                submit.disabled = false;
                formStatus.textContent = errorText(err, text);
              });
          },
        },
        h('h3', null, text.write),
        h('fieldset', null, h('legend', null, text.your_rating), rate),
        h('label', null, text.title_label, h('span', { class: 'hint muted small' }, text.optional), h('input', { type: 'text', name: 'title', maxlength: 150 })),
        h('label', null, text.body_label, h('textarea', { name: 'body', required: true, maxlength: 5000 })),
        (d.questions || []).map(function (q) {
          var select = h('select', { name: 'answer:' + q.key }, h('option', { value: '' }, text.choose_answer));
          q.answers.forEach(function (a, i) {
            select.append(h('option', { value: String(i) }, a));
          });
          return h('label', null, q.label, h('span', { class: 'hint muted small' }, text.optional), select);
        }),
        h('label', null, text.name_label, h('input', { type: 'text', name: 'name', maxlength: 60, autocomplete: 'nickname', placeholder: text.name_placeholder })),
        viewer.needsEmail ? h('label', null, text.email_label, h('span', { class: 'hint muted small' }, text.email_hint), h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email', maxlength: 254 })) : null,
        photoInput ? h('label', null, text.photos_label, h('span', { class: 'hint muted small' }, text.photos_hint), photoInput, photoNote) : null,
        h('div', { class: 'trap', 'aria-hidden': 'true' }, h('label', null, 'Leave this empty', h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }))),
        viewer.verified ? h('p', { class: 'small muted' }, text.will_be_verified) : null,
        h('p', { class: 'small muted' }, text.privacy_note),
        h('div', null, submit),
        formStatus,
      );
      return form;
    }

    // Before the first answer there are no words from the app: then English
    function showError(err) {
      if (!alive) return;
      var text = state.data ? state.data.text : { load_failed: 'Reviews couldn’t load.', try_again: 'Try again' };
      box.removeAttribute('aria-busy');
      box.replaceChildren(
        h('p', { class: 'error' }, text.load_failed + (err && err.status === 404 ? '' : ' ' + errorText(err, state.data && text))),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { load(false).catch(showError); } }, text.try_again),
      );
    }

    load(false)
      .then(function () {
        if (showForm && (token || location.hash === '#write-review')) openForm(true);
      })
      .catch(showError);

    function onHash() {
      if (location.hash === '#write-review' && showForm && state.data) openForm(true);
    }
    // The Star rating block's "Be the first to review" link
    function onWrite() {
      if (showForm && state.data) openForm(true);
      else element.scrollIntoView({ block: 'start' });
    }
    window.addEventListener('hashchange', onHash);
    window.addEventListener('honest-reviews:write', onWrite);
    return function () {
      alive = false;
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('honest-reviews:write', onWrite);
      root.replaceChildren();
    };
  }

  // Re-encodes a photo at most 1600 px wide or tall as JPEG. Drawing it on a canvas drops its location and camera data.
  function shrink(file, text) {
    // Rejected with the phrase's key as the error's code, so errorText shows it
    function problem(key) {
      var err = new Error(text[key]);
      err.code = key;
      err.status = 400;
      return err;
    }
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(problem('photo_type'));
      if (file.size > 25e6) return reject(problem('photo_too_large'));
      // Read as a data: address: storefronts' content rules may refuse blob: images
      var reader = new FileReader();
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        var quality = 0.85;
        var data = canvas.toDataURL('image/jpeg', quality);
        while (data.length > 1000000 && quality > 0.4) {
          quality -= 0.15;
          data = canvas.toDataURL('image/jpeg', quality);
        }
        if (data.length > 1000000) return reject(problem('photo_too_large'));
        resolve({ type: 'image/jpeg', data: data.slice(data.indexOf(',') + 1) });
      };
      img.onerror = reader.onerror = function () {
        reject(problem('photo_unreadable'));
      };
      reader.onload = function () {
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Star rating (inline, in the product's info column) ----------

  function mountStarRating(element, context) {
    var root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    styles(root);
    var props = context.props || {};
    var ref = productRef(context);
    var alive = true;
    root.replaceChildren();
    if (!ref) return function () {};
    api(context.proxy, '/rating' + qs({ product: ref, locale: pageLocale(context) }))
      .then(function (d) {
        if (!alive) return;
        var text = d.text;
        var label = ratedLabel(text, d.lang, d.rating, d.count);
        if (!d.count) {
          if (props.show_empty === false) return;
          // Opens the Product reviews block's form; says "No reviews yet" on pages without that block
          var first = h('a', { href: '#write-review', class: 'muted' }, text.be_first);
          first.addEventListener('click', function (event) {
            event.preventDefault();
            if (document.getElementById('reviews')) window.dispatchEvent(new CustomEvent('honest-reviews:write'));
            else first.replaceWith(h('span', { class: 'muted' }, text.no_reviews));
          });
          root.replaceChildren(h('p', { class: 'meta small' }, first));
          return;
        }
        var line = h(
          'p',
          { class: 'meta small' },
          stars(d.rating, label),
          h('span', { 'aria-hidden': 'true' }, oneDecimal(d.rating, d.lang)),
          props.show_count === false ? null : h('span', { class: 'muted', 'aria-hidden': 'true' }, '(' + whole(d.count, d.lang) + ')'),
        );
        root.replaceChildren(props.link === false ? line : h('a', { href: '#reviews', style: 'color:inherit;text-decoration:none', 'aria-label': label + '. ' + text.read_reviews }, line));
      })
      .catch(function () {
        if (alive) root.replaceChildren();
      });
    return function () {
      alive = false;
      root.replaceChildren();
    };
  }

  // ---------- Featured reviews ----------

  function mountFeaturedReviews(element, context) {
    var root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    styles(root);
    var props = context.props || {};
    var locale = pageLocale(context);
    var alive = true;
    var box = h('section', { class: 'hr', 'aria-busy': 'true' }, skeleton());
    root.replaceChildren(box);
    api(context.proxy, '/featured' + qs({ limit: num(props.count, 1, 12, 6), min: num(props.min_stars, 1, 5, 4), locale: locale }))
      .then(function (d) {
        if (!alive) return;
        var text = d.text;
        var lang = d.lang;
        box.removeAttribute('aria-busy');
        if (!d.reviews.length) return box.replaceChildren();
        box.setAttribute('aria-label', props.heading || text.featured_heading);
        var grid = h('ul', { class: 'grid', style: 'list-style:none;margin:0;padding:0' });
        d.reviews.forEach(function (r) {
          var excerpt = r.body.length > 240 ? r.body.slice(0, 237).trim() + '…' : r.body;
          grid.append(
            h(
              'li',
              { class: 'card' },
              stars(r.rating, t(text, 'rated', { rating: whole(r.rating, lang) })),
              r.title ? h('h3', null, r.title) : null,
              h('p', { class: 'body' }, excerpt),
              h('p', { class: 'meta small muted' }, h('span', null, r.name || text.anonymous_name), r.verified ? h('span', { class: 'tag' }, '✓ ' + text.verified) : null),
              r.product && r.product.slug ? h('p', { class: 'small' }, h('a', { href: localPath('/products/' + encodeURIComponent(r.product.slug), locale) }, r.product.name || text.see_product)) : null,
            ),
          );
        });
        box.replaceChildren.apply(box, [
          head(
            blockHeading(props, props.heading || text.featured_heading),
            d.store.count ? h('p', { class: 'meta' }, stars(d.store.rating, ratedLabel(text, lang, d.store.rating, d.store.count)), h('span', { 'aria-hidden': 'true' }, tn(text, lang, 'store_rating', d.store.count, { rating: oneDecimal(d.store.rating, lang) }))) : null,
          ),
          grid,
          h('p', { class: 'small muted' }, text.featured_note),
        ].filter(Boolean));
      })
      .catch(function () {
        if (alive) {
          box.removeAttribute('aria-busy');
          box.replaceChildren();
        }
      });
    return function () {
      alive = false;
      root.replaceChildren();
    };
  }

  // ---------- Product questions ----------

  // Shoppers' questions with the store's answers, and a form to ask one. A question shows only once the store answers.
  function mountProductQuestions(element, context) {
    var root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    styles(root);
    var props = context.props || {};
    var proxy = context.proxy;
    var locale = pageLocale(context);
    var ref = productRef(context);
    var limit = num(props.page_size, 3, 30, 5);
    var showForm = props.show_form !== false;
    var state = { page: 1, questions: [], data: null };
    var alive = true;
    var formBox = null;
    var statusLine = h('p', { class: 'status small', role: 'status', 'aria-live': 'polite' });

    var box = h('section', { class: 'hr', 'aria-busy': 'true' });
    root.replaceChildren(box);
    if (!document.getElementById('questions')) element.id = 'questions';
    if (!ref) {
      box.removeAttribute('aria-busy');
      box.append(h('p', { class: 'muted' }, 'Questions show on product pages.'));
      return function () {};
    }
    box.append(skeleton());

    function load(append) {
      var page = append ? state.page + 1 : 1;
      return api(proxy, '/questions' + qs({ product: ref, page: page, limit: limit, locale: locale })).then(function (data) {
        if (!alive) return;
        state.page = page;
        state.data = data;
        state.questions = append ? state.questions.concat(data.questions) : data.questions;
        render(append ? data.questions.length : 0);
      });
    }

    function render(added) {
      var d = state.data;
      var text = d.text;
      var lang = d.lang;
      var title = props.heading || text.questions_heading;
      box.removeAttribute('aria-busy');
      box.setAttribute('aria-label', title);
      var ask = showForm && h('button', { class: 'btn secondary', type: 'button', 'aria-expanded': formBox ? 'true' : 'false', onclick: function () { openForm(true); } }, text.ask_question);
      var nodes = [head(blockHeading(props, title), ask)];
      if (!d.count) nodes.push(h('p', { class: 'muted' }, text.no_questions));
      else {
        var list = h('ul', { class: 'list' });
        var firstNew = null;
        state.questions.forEach(function (q, i) {
          var item = h(
            'li',
            { class: 'review' },
            h('p', { class: 'body', style: 'font-weight:600' }, q.body),
            h('p', { class: 'meta small muted' }, h('span', null, q.name || text.anonymous_name), q.date ? h('span', null, formatDate(q.date, lang)) : null),
            q.answer ? h('div', { class: 'reply' }, h('p', null, text.store_reply), h('p', { class: 'body' }, q.answer)) : null,
          );
          if (added && i === state.questions.length - added) firstNew = item;
          list.append(item);
        });
        nodes.push(list);
        if (state.page < d.pages) {
          nodes.push(
            h('div', null, h('button', {
              class: 'btn secondary',
              type: 'button',
              onclick: function (e) {
                var btn = e.currentTarget;
                btn.disabled = true;
                load(true).catch(function (err) {
                  btn.disabled = false;
                  statusLine.textContent = errorText(err, text);
                });
              },
            }, text.load_more_questions)),
          );
        }
      }
      if (formBox) nodes.push(formBox);
      nodes.push(statusLine);
      box.replaceChildren.apply(box, nodes.filter(Boolean));
      if (firstNew) {
        firstNew.setAttribute('tabindex', '-1');
        firstNew.focus();
      }
    }

    function openForm(focus) {
      if (!formBox) {
        formBox = h('div', { id: 'ask-question' }, askForm());
        render(0);
      }
      var first = formBox.querySelector('textarea');
      if (focus && first) first.focus();
    }

    function askForm() {
      var d = state.data;
      var text = d.text;
      var formStatus = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
      var submit = h('button', { class: 'btn', type: 'submit' }, text.question_submit);
      return h(
        'form',
        {
          novalidate: true,
          onsubmit: function (e) {
            e.preventDefault();
            var f = e.currentTarget;
            var body = f.elements.body.value.trim();
            if (body.length < 10) return (formStatus.textContent = text.question_short), f.elements.body.focus();
            if (!d.signedIn && !f.elements.email.value.trim()) return (formStatus.textContent = text.enter_email), f.elements.email.focus();
            submit.disabled = true;
            formStatus.textContent = text.question_sending;
            api(proxy, '/questions', {
              body: {
                product: ref,
                body: body,
                name: f.elements.name.value,
                email: d.signedIn ? undefined : f.elements.email.value,
                website: f.elements.website.value,
                locale: locale,
                url: location.href,
              },
            })
              .then(function () {
                formBox.replaceChildren(h('p', { role: 'status', tabindex: '-1' }, text.question_sent));
                formBox.firstChild.focus();
              })
              .catch(function (err) {
                submit.disabled = false;
                formStatus.textContent = errorText(err, text);
              });
          },
        },
        h('h3', null, text.ask_question),
        h('label', null, text.question_label, h('textarea', { name: 'body', required: true, maxlength: 1000, style: 'min-height:96px' })),
        h('label', null, text.question_name_label, h('span', { class: 'hint muted small' }, text.optional), h('input', { type: 'text', name: 'name', maxlength: 60, autocomplete: 'nickname', placeholder: text.name_placeholder })),
        d.signedIn ? null : h('label', null, text.email_label, h('span', { class: 'hint muted small' }, text.question_email_hint), h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email', maxlength: 254 })),
        h('div', { class: 'trap', 'aria-hidden': 'true' }, h('label', null, 'Leave this empty', h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }))),
        h('div', null, submit),
        formStatus,
      );
    }

    function showError(err) {
      if (!alive) return;
      var text = state.data ? state.data.text : { questions_load_failed: 'Questions couldn’t load.', try_again: 'Try again' };
      box.removeAttribute('aria-busy');
      box.replaceChildren(
        h('p', { class: 'error' }, text.questions_load_failed + (err && err.status === 404 ? '' : ' ' + errorText(err, state.data && text))),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { load(false).catch(showError); } }, text.try_again),
      );
    }

    load(false)
      .then(function () {
        if (showForm && location.hash === '#ask-question') openForm(true);
      })
      .catch(showError);
    return function () {
      alive = false;
      root.replaceChildren();
    };
  }

  // ---------- Photo gallery ----------

  // Shoppers' photos from published reviews: the product's on a product page, else the whole store's. A photo opens
  // larger with its review, and the arrow buttons or keys move through them.
  function mountPhotoGallery(element, context) {
    var root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    styles(root);
    var props = context.props || {};
    var locale = pageLocale(context);
    var ref = productRef(context);
    var alive = true;
    var box = h('section', { class: 'hr', 'aria-busy': 'true' }, skeleton());
    root.replaceChildren(box);
    api(context.proxy, '/photos' + qs({ product: ref, limit: num(props.count, 3, 24, 12), locale: locale }))
      .then(function (d) {
        if (!alive) return;
        var text = d.text;
        var lang = d.lang;
        box.removeAttribute('aria-busy');
        if (!d.photos.length) return box.replaceChildren();
        var title = props.heading || text.gallery_heading;
        box.setAttribute('aria-label', title);
        var current = 0;
        var big = h('img', { class: 'lb-img', alt: '' });
        var about = h('div', { class: 'lb-about' });
        var dialog = h(
          'dialog',
          { class: 'lb', 'aria-label': title, onclick: function (e) { if (e.target === dialog) dialog.close(); }, onkeydown: function (e) { if (e.key === 'ArrowRight') show(current + 1); if (e.key === 'ArrowLeft') show(current - 1); } },
          h(
            'div',
            { class: 'lb-box' },
            h('div', { class: 'lb-media' }, big),
            about,
            h(
              'div',
              { class: 'lb-nav' },
              h('button', { class: 'btn secondary', type: 'button', onclick: function () { show(current - 1); } }, '←', h('span', { class: 'sr' }, text.gallery_previous)),
              h('button', { class: 'btn secondary', type: 'button', onclick: function () { show(current + 1); } }, '→', h('span', { class: 'sr' }, text.gallery_next)),
              h('span', { class: 'grow' }),
              h('button', { class: 'btn', type: 'button', onclick: function () { dialog.close(); } }, text.close),
            ),
          ),
        );
        function show(i) {
          current = (i + d.photos.length) % d.photos.length;
          var p = d.photos[current];
          var r = p.review;
          var name = r.name || text.anonymous_name;
          big.src = p.url;
          big.alt = t(text, 'photo_alt', { n: whole(r.photos.map(function (x) { return x.url; }).indexOf(p.url) + 1, lang), name: name });
          about.replaceChildren(
            stars(r.rating, t(text, 'rated', { rating: whole(r.rating, lang) })),
            r.title ? h('h3', null, r.title) : null,
            h('p', { class: 'body' }, r.body),
            h('p', { class: 'meta small muted' }, h('span', null, name), r.date ? h('span', null, formatDate(r.date, lang)) : null, r.verified ? h('span', { class: 'tag' }, '✓ ' + text.verified) : null),
            !ref && r.product && r.product.slug ? h('p', { class: 'small' }, h('a', { href: localPath('/products/' + encodeURIComponent(r.product.slug), locale) }, r.product.name || text.see_product)) : null,
          );
        }
        var grid = h('ul', { class: 'gallery' });
        d.photos.forEach(function (p, i) {
          var name = p.review.name || text.anonymous_name;
          grid.append(
            h('li', null, h('button', { type: 'button', onclick: function () { show(i); dialog.showModal(); } }, h('img', { src: p.url, alt: t(text, 'photo_alt', { n: whole(p.review.photos.map(function (x) { return x.url; }).indexOf(p.url) + 1, lang), name: name }), loading: 'lazy' }))),
          );
        });
        box.replaceChildren.apply(box, [blockHeading(props, title), grid, dialog].filter(Boolean));
      })
      .catch(function () {
        if (alive) {
          box.removeAttribute('aria-busy');
          box.replaceChildren();
        }
      });
    return function () {
      alive = false;
      root.replaceChildren();
    };
  }

  (window.SwellAppBlocks = window.SwellAppBlocks || []).push({
    app: 'honest_reviews',
    blocks: {
      product_reviews: { mount: mountProductReviews },
      featured_reviews: { mount: mountFeaturedReviews },
      star_rating: { mount: mountStarRating },
      product_questions: { mount: mountProductQuestions },
      photo_gallery: { mount: mountPhotoGallery },
    },
  });
})();
