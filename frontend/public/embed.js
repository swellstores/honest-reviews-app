// Honest Reviews storefront blocks (swell.json storefront.embeds). A storefront that supports Swell app blocks loads
// this file once on pages that hold one of them, and mounts each placed block through its block registry.
// Three blocks: product_reviews (product pages), star_rating (inline in the product's info) and featured_reviews (home,
// content and category pages).
// Everything renders into the block's own shadow root, in the theme's colors and fonts (--swell-* properties), and
// talks only to this app, through the storefront's app proxy (context.proxy).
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
    '.reply{padding:12px 14px;border-left:3px solid var(--swell-color-accent,#1a1a1a);background:var(--swell-color-surface,#f5f5f4);border-radius:0 var(--swell-radius,6px) var(--swell-radius,6px) 0}' +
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
    '.grid{display:grid;gap:calc(var(--swell-space,8px)*2);grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}' +
    '.card{display:grid;gap:8px;align-content:start;padding:calc(var(--swell-space,8px)*2.5);border:1px solid var(--swell-color-border,#e7e5e4);border-radius:var(--swell-radius,8px);background:var(--swell-color-surface,#fff)}' +
    '.card a{color:inherit}' +
    '.head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;justify-content:space-between}';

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
      el.append(typeof c === 'string' || typeof c === 'number' ? String(c) : c);
    }
    return el;
  }

  function stars(rating, label) {
    var wrap = h('span', { class: 'stars', role: 'img', 'aria-label': label });
    // To the nearest half star: 4.3 shows four and a half
    var shown = Math.round(rating * 2) / 2;
    for (var i = 1; i <= 5; i++) wrap.append(h('span', { class: i <= shown ? 'on' : i - 0.5 === shown ? 'half' : 'off', 'aria-hidden': 'true' }, '★'));
    return wrap;
  }

  function ratedLabel(rating, count) {
    var r = Math.round(rating * 10) / 10;
    return 'Rated ' + r + ' out of 5' + (count !== undefined ? ', ' + count + (count === 1 ? ' review' : ' reviews') : '');
  }

  function formatDate(iso, locale) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'medium' }).format(new Date(iso));
    } catch (e) {
      return iso.slice(0, 10);
    }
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
    var locale = (context.storefront && context.storefront.locale) || document.documentElement.lang || undefined;
    var ref = productRef(context);
    var limit = num(props.page_size, 3, 30, 5);
    var showForm = props.show_form !== false;
    var token = new URLSearchParams(location.search).get('review');
    var state = { sort: 'newest', stars: null, page: 1, reviews: [], data: null, voted: {} };
    var alive = true;

    var box = h('section', { class: 'hr', 'aria-label': 'Reviews' });
    root.replaceChildren(box);
    // The Star rating block links here
    if (!document.getElementById('reviews')) element.id = 'reviews';
    if (!ref) {
      box.append(h('p', { class: 'muted' }, 'Reviews show on product pages.'));
      return function () {};
    }
    box.append(h('p', { class: 'muted', role: 'status' }, 'Loading reviews…'));

    // Loads a page of reviews: the next one appended (Load more), else page 1. The page only moves once it loaded.
    function load(append) {
      var page = append ? state.page + 1 : 1;
      var params = { product: ref, sort: state.sort, stars: state.stars, page: page, limit: limit, locale: locale };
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
      var p = d.product;
      var nodes = [];
      var heading = h('h2', null, props.heading || text.heading);
      var write =
        showForm &&
        h('button', { class: 'btn', type: 'button', 'aria-expanded': formBox ? 'true' : 'false', onclick: function () { openForm(true); } }, text.write);

      if (!p.count && !d.count && !state.stars) {
        nodes.push(h('div', { class: 'head' }, heading, write), h('p', { class: 'muted' }, text.empty));
      } else {
        var bars = h('ul', { class: 'bars', 'aria-label': 'Filter by stars' });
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
                    'aria-label': s + ' stars: ' + count + (count === 1 ? ' review' : ' reviews') + (state.stars === s ? ', showing only these' : ''),
                    onclick: function () {
                      state.stars = state.stars === s ? null : s;
                      load(false).catch(showError);
                    },
                  },
                  h('span', { 'aria-hidden': 'true' }, s + ' ★'),
                  h('span', { class: 'track', 'aria-hidden': 'true' }, h('span', { class: 'fill', style: 'width:' + pct + '%' })),
                  h('span', { class: 'muted', 'aria-hidden': 'true' }, String(count)),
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
            h('div', { class: 'avg' }, h('strong', { 'aria-hidden': 'true' }, (Math.round(p.rating * 10) / 10).toFixed(1)), stars(p.rating, ratedLabel(p.rating, p.count)), h('p', { class: 'muted small', 'aria-hidden': 'true' }, p.count + (p.count === 1 ? ' review' : ' reviews'))),
            bars,
            write || h('span'),
          ),
        );
        var sort = h(
          'select',
          {
            'aria-label': 'Sort reviews',
            onchange: function (e) {
              state.sort = e.target.value;
              load(false).catch(showError);
            },
          },
          h('option', { value: 'newest' }, 'Newest'),
          h('option', { value: 'helpful' }, 'Most helpful'),
          h('option', { value: 'highest' }, 'Highest rated'),
          h('option', { value: 'lowest' }, 'Lowest rated'),
          d.settings.photos ? h('option', { value: 'photos' }, 'With photos') : null,
        );
        sort.value = state.sort;
        nodes.push(
          h(
            'div',
            { class: 'controls' },
            h('p', { class: 'muted small' }, state.stars ? 'Showing ' + d.count + ' ' + state.stars + '-star ' + (d.count === 1 ? 'review' : 'reviews') + ' ' : 'Showing ' + state.reviews.length + ' of ' + d.count, state.stars ? h('button', { class: 'btn link', type: 'button', onclick: function () { state.stars = null; load(false).catch(showError); } }, 'Show all') : null),
            sort,
          ),
        );
        var list = h('ul', { class: 'list' });
        var firstNew = null;
        state.reviews.forEach(function (r, i) {
          var item = reviewItem(r, d.settings.helpful);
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
                  statusLine.textContent = 'More reviews couldn’t load. ' + (err.message || '');
                });
              },
            }, 'Load more reviews')),
          );
        }
      }
      if (formBox) nodes.push(formBox);
      nodes.push(statusLine);
      nodes.push(policy(d.policy));
      box.replaceChildren.apply(box, nodes);
      if (firstNew) {
        firstNew.setAttribute('tabindex', '-1');
        firstNew.focus();
      }
    }

    function reviewItem(r, helpfulOn) {
      var meta = h('p', { class: 'meta small' }, h('span', null, r.name), r.date ? h('span', { class: 'muted' }, formatDate(r.date, locale)) : null, r.verified ? h('span', { class: 'tag' }, '✓ Verified buyer') : null, r.employee ? h('span', { class: 'tag' }, 'Store employee') : null);
      var photos = null;
      if (r.photos.length) {
        photos = h('div', { class: 'photos' });
        r.photos.forEach(function (ph, i) {
          photos.append(h('a', { href: ph.url, target: '_blank', rel: 'noopener' }, h('img', { src: ph.url, alt: 'Photo ' + (i + 1) + ' from ' + r.name + "'s review", loading: 'lazy' })));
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
                btn.textContent = 'Helpful (' + res.helpful + ')';
                btn.setAttribute('aria-pressed', 'true');
              })
              .catch(function (err) {
                btn.disabled = false;
                statusLine.textContent = err.message;
              });
          },
        }, 'Helpful' + (r.helpful ? ' (' + r.helpful + ')' : ''));
      }
      return h(
        'li',
        { class: 'review' },
        stars(r.rating, 'Rated ' + r.rating + ' out of 5'),
        r.title ? h('h3', null, r.title) : null,
        meta,
        h('p', { class: 'body' }, r.body),
        photos,
        r.reply ? h('div', { class: 'reply' }, h('p', null, 'Store reply'), h('p', { class: 'body' }, r.reply.body)) : null,
        helpful,
      );
    }

    function policy(lines) {
      var ul = h('ul', { class: 'small' });
      (lines || []).forEach(function (l) {
        ul.append(h('li', null, l));
      });
      return h('details', null, h('summary', { class: 'small' }, 'How reviews work'), ul);
    }

    // ----- the form -----
    function openForm(focus) {
      if (formBox) {
        var first = formBox.querySelector('input');
        if (focus && first) first.focus();
        return;
      }
      formBox = h('div', { id: 'write-review' }, h('p', { class: 'muted' }, 'Loading…'));
      if (state.data) render(0);
      api(proxy, '/viewer' + qs({ product: ref, review: token }))
        .then(function (viewer) {
          if (!alive) return;
          formBox.replaceChildren(viewer.canReview ? reviewForm(viewer) : h('p', { class: 'muted' }, viewer.reason || 'You can’t review this product.'));
          formBox.scrollIntoView({ block: 'nearest' });
          var first = formBox.querySelector('input:not([tabindex="-1"])');
          if (focus && first) first.focus();
        })
        .catch(function (err) {
          formBox.replaceChildren(h('p', { class: 'error' }, err.message));
        });
    }

    function reviewForm(viewer) {
      var d = state.data;
      var uploads = []; // {id, ticket}: the ticket proves this shopper uploaded it
      var pending = 0;
      var rate = h('div', { class: 'rate' });
      for (var s = 5; s >= 1; s--) {
        var id = 'hr-star-' + s + '-' + Math.random().toString(36).slice(2, 7);
        rate.append(h('input', { type: 'radio', name: 'rating', value: s, id: id, required: true }), h('label', { for: id }, h('span', { 'aria-hidden': 'true' }, '★'), h('span', { class: 'sr' }, s + (s === 1 ? ' star' : ' stars'))));
      }
      var formStatus = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
      var submit = h('button', { class: 'btn', type: 'submit' }, 'Submit review');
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
            photoNote.textContent = 'Adding ' + files.length + (files.length === 1 ? ' photo…' : ' photos…');
            files
              .reduce(function (chain, file) {
                return chain.then(function () {
                  return shrink(file).then(function (photo) {
                    return api(proxy, '/photos', { body: photo }).then(function (res) {
                      uploads.push({ id: res.id, ticket: res.ticket });
                    });
                  });
                });
              }, Promise.resolve())
              .then(function () {
                photoNote.textContent = uploads.length + (uploads.length === 1 ? ' photo added.' : ' photos added.') + (uploads.length >= 4 ? ' That’s the most you can add.' : '');
              })
              .catch(function (err) {
                photoNote.textContent = err.message;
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
            if (!rating) return (formStatus.textContent = 'Choose a star rating.'), f.querySelector('input[name=rating]').focus();
            if (body.length < 10) return (formStatus.textContent = 'Tell other shoppers a little more: at least 10 characters.'), f.elements.body.focus();
            if (viewer.needsEmail && !f.elements.email.value.trim()) return (formStatus.textContent = 'Enter your email address.'), f.elements.email.focus();
            if (pending) return (formStatus.textContent = 'Wait for your photos to finish adding.');
            submit.disabled = true;
            formStatus.textContent = 'Sending your review…';
            api(proxy, '/reviews', {
              body: {
                product: d.product.id,
                rating: Number(rating.value),
                title: f.elements.title.value,
                body: body,
                name: f.elements.name.value,
                email: viewer.needsEmail ? f.elements.email.value : undefined,
                photos: uploads,
                token: token || undefined,
                website: f.elements.website.value,
              },
            })
              .then(function (res) {
                formBox.replaceChildren(h('p', { role: 'status', tabindex: '-1' }, res.status === 'approved' ? d.text.thanks_published : d.text.thanks_pending));
                formBox.firstChild.focus();
                if (res.status === 'approved') {
                  state.fresh = Date.now();
                  load(false).catch(function () {});
                }
              })
              .catch(function (err) {
                submit.disabled = false;
                formStatus.textContent = err.message;
              });
          },
        },
        h('h3', null, d.text.write),
        h('fieldset', null, h('legend', null, 'Your rating'), rate),
        h('label', null, 'Title', h('span', { class: 'hint muted small' }, 'Optional'), h('input', { type: 'text', name: 'title', maxlength: 150 })),
        h('label', null, 'Your review', h('textarea', { name: 'body', required: true, maxlength: 5000 })),
        h('label', null, 'Name shown with your review', h('input', { type: 'text', name: 'name', maxlength: 60, autocomplete: 'nickname', placeholder: 'For example, Jane D.' })),
        viewer.needsEmail ? h('label', null, 'Email', h('span', { class: 'hint muted small' }, 'Not shown with your review.'), h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email', maxlength: 254 })) : null,
        photoInput ? h('label', null, 'Photos', h('span', { class: 'hint muted small' }, 'Up to 4. Location data is removed.'), photoInput, photoNote) : null,
        h('div', { class: 'trap', 'aria-hidden': 'true' }, h('label', null, 'Leave this empty', h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }))),
        viewer.verified ? h('p', { class: 'small muted' }, 'Your review will be marked “Verified buyer”.') : null,
        h('p', { class: 'small muted' }, 'Your name, review and photos are shown on this store. Your email isn’t.'),
        h('div', null, submit),
        formStatus,
      );
      return form;
    }

    function showError(err) {
      if (!alive) return;
      box.replaceChildren(
        h('p', { class: 'error' }, 'Reviews couldn’t load. ' + (err && err.status === 404 ? '' : err.message || '')),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { load(false).catch(showError); } }, 'Try again'),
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
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Use a JPEG, PNG or WebP photo.'));
      if (file.size > 25e6) return reject(new Error('That photo is too large.'));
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
        if (data.length > 1000000) return reject(new Error('That photo is too large.'));
        resolve({ type: 'image/jpeg', data: data.slice(data.indexOf(',') + 1) });
      };
      img.onerror = reader.onerror = function () {
        reject(new Error('That file isn’t a photo we can read.'));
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
    api(context.proxy, '/rating' + qs({ product: ref }))
      .then(function (d) {
        if (!alive) return;
        var label = ratedLabel(d.rating, d.count);
        if (!d.count) {
          if (props.show_empty === false) return;
          // Opens the Product reviews block's form; says "No reviews yet" on pages without that block
          var first = h('a', { href: '#write-review', class: 'muted' }, 'Be the first to review this product');
          first.addEventListener('click', function (event) {
            event.preventDefault();
            if (document.getElementById('reviews')) window.dispatchEvent(new CustomEvent('honest-reviews:write'));
            else first.replaceWith(h('span', { class: 'muted' }, 'No reviews yet'));
          });
          root.replaceChildren(h('p', { class: 'meta small' }, first));
          return;
        }
        var line = h(
          'p',
          { class: 'meta small' },
          stars(d.rating, label),
          h('span', { 'aria-hidden': 'true' }, (Math.round(d.rating * 10) / 10).toFixed(1)),
          props.show_count === false ? null : h('span', { class: 'muted', 'aria-hidden': 'true' }, '(' + d.count + ')'),
        );
        root.replaceChildren(props.link === false ? line : h('a', { href: '#reviews', style: 'color:inherit;text-decoration:none', 'aria-label': label + '. Read the reviews' }, line));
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
    var locale = (context.storefront && context.storefront.locale) || document.documentElement.lang || undefined;
    var alive = true;
    var box = h('section', { class: 'hr', 'aria-label': 'Featured reviews' }, h('p', { class: 'muted', role: 'status' }, 'Loading reviews…'));
    root.replaceChildren(box);
    api(context.proxy, '/featured' + qs({ limit: num(props.count, 1, 12, 6), min: num(props.min_stars, 1, 5, 4), locale: locale }))
      .then(function (d) {
        if (!alive) return;
        if (!d.reviews.length) return box.replaceChildren();
        var grid = h('ul', { class: 'grid', style: 'list-style:none;margin:0;padding:0' });
        d.reviews.forEach(function (r) {
          var excerpt = r.body.length > 240 ? r.body.slice(0, 237).trim() + '…' : r.body;
          grid.append(
            h(
              'li',
              { class: 'card' },
              stars(r.rating, 'Rated ' + r.rating + ' out of 5'),
              r.title ? h('h3', null, r.title) : null,
              h('p', { class: 'body' }, excerpt),
              h('p', { class: 'meta small muted' }, h('span', null, r.name), r.verified ? h('span', { class: 'tag' }, '✓ Verified buyer') : null),
              r.product && r.product.slug ? h('p', { class: 'small' }, h('a', { href: '/products/' + encodeURIComponent(r.product.slug) }, r.product.name || 'See the product')) : null,
            ),
          );
        });
        box.replaceChildren(
          h(
            'div',
            { class: 'head' },
            h('h2', null, props.heading || d.text.featured_heading),
            d.store.count ? h('p', { class: 'meta' }, stars(d.store.rating, ratedLabel(d.store.rating, d.store.count)), h('span', { 'aria-hidden': 'true' }, (Math.round(d.store.rating * 10) / 10).toFixed(1) + ' from ' + d.store.count + (d.store.count === 1 ? ' review' : ' reviews') + ' across the store')) : null,
          ),
          grid,
          h('p', { class: 'small muted' }, 'A selection of reviews. The rating above counts every published review.'),
        );
      })
      .catch(function () {
        if (alive) box.replaceChildren();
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
    },
  });
})();
