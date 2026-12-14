/* Homepage concepts: the cover forge (hero) and the letter (closing). */
(function () {
  'use strict';
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- the forge ---------------- */
  var book = document.getElementById('forgeBook');
  if (book) {
    var KIND = { memoir: 'A Memoir', business: 'A Business Book', fiction: 'A Novel', selfhelp: 'A Guide' };
    var DEF  = { memoir: 'The Story Only You Can Tell', business: 'What I Learned Building It',
                 fiction: 'The House at the End of Winter', selfhelp: 'The Quiet Way Forward' };
    var tIn = document.getElementById('fTitle'), nIn = document.getElementById('fName'),
        title = document.getElementById('fbTitle'), author = document.getElementById('fbAuthor'),
        kind = document.getElementById('fbKind'), go = document.getElementById('forgeGo'),
        stage = document.getElementById('forgeStage');
    var genre = 'memoir', pulseT;

    function render(pulse) {
      title.textContent = tIn.value.trim() || DEF[genre];
      author.textContent = nIn.value.trim() || 'Your Name';
      kind.textContent = KIND[genre];
      book.dataset.genre = genre;
      var q = new URLSearchParams();
      if (tIn.value.trim()) q.set('title', tIn.value.trim());
      q.set('genre', genre);
      go.href = 'contact.html?' + q.toString();
      if (pulse && !reduced) {
        book.classList.remove('pulse'); void book.offsetWidth; book.classList.add('pulse');
      }
    }
    tIn.addEventListener('input', function () { clearTimeout(pulseT); pulseT = setTimeout(function(){render(true);}, 280); render(false); });
    nIn.addEventListener('input', function () { render(false); });
    document.querySelectorAll('.forge-genres button').forEach(function (b) {
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', b.classList.contains('on'));
      b.addEventListener('click', function () {
        document.querySelectorAll('.forge-genres button').forEach(function (x) {
          x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b);
        });
        genre = b.dataset.g; render(true);
      });
    });
    document.getElementById('forgeForm').addEventListener('submit', function (e) { e.preventDefault(); go.click(); });

    /* the book follows the cursor, like holding it */
    if (!reduced && matchMedia('(pointer: fine)').matches) {
      var raf;
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          book.style.transform = 'rotateY(' + (x * 14) + 'deg) rotateX(' + (-y * 10) + 'deg) translateY(-6px)';
        });
      });
      stage.addEventListener('pointerleave', function () { book.style.transform = ''; });
    }
    render(false);
  }

  /* ---------------- the letter ---------------- */
  var form = document.getElementById('letterForm');
  if (form) {
    var d = document.getElementById('letterDate');
    d.textContent = 'New York, ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    var nm = document.getElementById('lName'), sig = document.getElementById('letterSig');
    nm.addEventListener('input', function () { sig.textContent = nm.value.trim() || ' '; });

    /* inputs grow with what is typed, so the sentence stays a sentence */
    form.querySelectorAll('.blank input').forEach(function (i) {
      function fit() { i.style.width = Math.max(i.value.length, i.placeholder.length, 6) + 1 + 'ch'; }
      i.addEventListener('input', fit); fit();
    });

    var status = document.getElementById('letterStatus'), send = document.getElementById('letterSend');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var missing = ['lName','lAbout','lEmail'].filter(function (id) { return !document.getElementById(id).checkValidity(); });
      if (missing.length) {
        status.className = 'letter-status bad';
        status.textContent = 'Fill in the underlined blanks so we know who to reply to.';
        document.getElementById(missing[0]).focus();
        return;
      }
      var fd = new FormData(form);
      fd.append('message', 'My name is ' + fd.get('name') + '. I want to write ' + fd.get('book_type') +
        ' about ' + fd.get('about') + '. Right now I have ' + fd.get('stage') + '.');
      send.classList.add('sending'); send.disabled = true;
      status.className = 'letter-status'; status.textContent = 'Sealing your letter…';
      fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j.success) throw new Error();
          form.classList.add('sent');
          status.className = 'letter-status ok';
          status.textContent = 'Received. We will write back within one business day.';
        })
        .catch(function () {
          status.className = 'letter-status bad';
          status.textContent = 'That did not send. Email hello@kingsleybookpublishers.com or call (475) 315-0205.';
          send.disabled = false;
        })
        .then(function () { send.classList.remove('sending'); });
    });
  }

  /* ---------------- contact page: carry the forged title through ---------------- */
  var q = new URLSearchParams(location.search), msg = document.getElementById('message');
  if (msg && (q.get('title') || q.get('genre'))) {
    var g = { memoir:'memoir', business:'business book', fiction:'novel', selfhelp:'self-help book' }[q.get('genre')] || 'book';
    msg.value = 'I am working on a ' + g + (q.get('title') ? ' with the working title “' + q.get('title') + '”' : '') + '. ';
  }
})();

/* ---------------- The four: page-turn book ---------------- */
(function () {
  var band = document.querySelector('.diff-band'), book = document.getElementById('flipBook');
  if (!band || !book) return;
  if (innerWidth < 900) return;                 /* phones read the cards */
  band.classList.add('flip-on');

  var leaves = Array.prototype.slice.call(book.querySelectorAll('.leaf'));
  var prev = document.getElementById('flipPrev'), next = document.getElementById('flipNext'),
      count = document.getElementById('flipCount');
  var N = leaves.length, at = 0, busy = false;

  function stack() {
    leaves.forEach(function (l, i) {
      /* unturned: first leaf on top. turned: last turned on top. */
      l.style.zIndex = i < at ? 10 + i : 50 - i;
    });
    prev.disabled = at === 0; next.disabled = at === N;
    count.textContent = 'Spread ' + (at + 1) + ' of ' + (N + 1);
  }
  function go(dir) {
    if (busy) return;
    var target = at + dir; if (target < 0 || target > N) return;
    var leaf = dir > 0 ? leaves[at] : leaves[at - 1];
    busy = true; leaf.classList.add('moving');
    leaf.style.zIndex = 80;                      /* the moving page is always on top */
    leaf.classList.toggle('turned', dir > 0);
    at = target;
    setTimeout(function () { leaf.classList.remove('moving'); stack(); busy = false; }, 1150);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { leaf.classList.remove('moving'); stack(); busy = false; }
  }
  leaves.forEach(function (l, i) {
    l.addEventListener('click', function () { go(l.classList.contains('turned') ? -1 : 1); });
  });
  next.addEventListener('click', function () { go(1); });
  prev.addEventListener('click', function () { go(-1); });
  band.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft')  { go(-1); e.preventDefault(); }
  });
  /* swipe on trackpads and touch screens */
  var sx = null;
  book.addEventListener('pointerdown', function (e) { sx = e.clientX; });
  book.addEventListener('pointerup', function (e) {
    if (sx === null) return; var dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });
  stack();
})();

/* ---------------- Calculator: the book grows with the manuscript ---------------- */
(function () {
  var book = document.getElementById('growBook'), wc = document.getElementById('wc');
  if (!book || !wc) return;
  var genre = document.getElementById('genre'), spec = document.getElementById('growSpec'),
      kind = document.getElementById('gbKind');
  var opts = Array.prototype.slice.call(document.querySelectorAll('.copt input'));
  var badges = Array.prototype.slice.call(document.querySelectorAll('.gb-badge'));
  var MAP = [['Memoir','memoir','Memoir'],['Fiction','fiction','Fiction'],['Guide','guide','Guide'],
             ['Technical','technical','Non-fiction'],['Business','business','Business']];

  function update() {
    var words = +wc.value;
    var pages = Math.round(words / 250);                     /* 6x9 trade, ~250 words a page */
    var spineIn = pages * 0.002252;                          /* KDP white paper caliper */
    var px = Math.max(7, Math.min(64, pages * 0.12));
    book.style.setProperty('--t', px.toFixed(1) + 'px');
    spec.textContent = '≈ ' + pages + ' pages · ' + spineIn.toFixed(2) + '″ spine';

    var label = genre.options[genre.selectedIndex].text, g = MAP[4];
    for (var i = 0; i < MAP.length; i++) if (label.indexOf(MAP[i][0]) > -1) { g = MAP[i]; break; }
    book.dataset.genre = g[1]; kind.textContent = g[2];

    var coverOn = opts.some(function (o) { return o.dataset.add === '750' && o.checked; });
    book.classList.toggle('proof', !coverOn);
    badges.forEach(function (b) {
      b.classList.toggle('on', opts.some(function (o) { return o.dataset.add === b.dataset.add && o.checked; }));
    });
  }
  [wc, genre].forEach(function (el) { el.addEventListener('input', update); el.addEventListener('change', update); });
  opts.forEach(function (o) { o.addEventListener('change', update); });
  update();
})();

/* ---------------- The edit: red pen draws in, then the page typesets ---------------- */
(function () {
  var ed = document.getElementById('edit'), again = document.getElementById('editReplay');
  if (!ed) return;
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { ed.classList.add('seen'); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { ed.classList.add('seen'); io.disconnect(); } });
  }, { threshold: 0.3 });
  io.observe(ed);
  if (again) again.addEventListener('click', function () {
    ed.classList.remove('seen'); void ed.offsetWidth;
    setTimeout(function () { ed.classList.add('seen'); }, 80);
  });
})();

/* ---------------- The rotunda: scroll turns the shelf ---------------- */
(function () {
  var band = document.getElementById('covers'), ring = document.getElementById('ring');
  if (!band || !ring) return;
  var books = Array.prototype.slice.call(ring.querySelectorAll('.rb'));
  var N = books.length, STEP = 360 / N;
  var cap = band.querySelector('.ring-cap'), nEl = document.getElementById('rcN'),
      tEl = document.getElementById('rcT'), gEl = document.getElementById('rcG'),
      bar = document.getElementById('ringBar');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var a = 0, target = 0, active = -1, running = false;

  function progress() {
    var r = band.getBoundingClientRect(), span = r.height - innerHeight;
    return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  }
  function measure() { target = -progress() * (N - 1) * STEP; kick(); }
  function wrap(d) { d = ((d % 360) + 540) % 360 - 180; return d; }

  function paint() {
    ring.style.setProperty('--a', a.toFixed(2) + 'deg');
    for (var i = 0; i < N; i++) {
      var rel = wrap(i * STEP + a);                       /* 0 = facing the reader */
      var f = Math.cos(rel * Math.PI / 180);
      var lit = f > 0 ? 0.16 + 0.84 * Math.pow(f, 2.2) : 0.14;
      books[i].style.setProperty('--lit', lit.toFixed(3));
      books[i].style.setProperty('--sat', (0.45 + 0.55 * Math.max(0, f)).toFixed(3));
    }
    var idx = ((Math.round(-a / STEP) % N) + N) % N;
    if (idx !== active) {
      active = idx;
      var b = books[idx];
      nEl.textContent = ('0' + (idx + 1)).slice(-2);
      tEl.textContent = b.dataset.t;
      gEl.textContent = b.dataset.g + ' · cover concept';
      cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
    }
    bar.style.width = (-a / ((N - 1) * STEP) * 100).toFixed(1) + '%';
  }

  function frame() {
    var d = target - a;
    a += reduced ? d : d * 0.09;
    paint();
    if (Math.abs(d) > 0.02) requestAnimationFrame(frame); else { a = target; paint(); running = false; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  /* move the page so a given book comes to the front */
  function goTo(i) {
    i = Math.max(0, Math.min(N - 1, i));
    var r = band.getBoundingClientRect(), span = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + span * (i / (N - 1)) + 1, behavior: reduced ? 'auto' : 'smooth' });
  }
  document.getElementById('rcPrev').addEventListener('click', function () { goTo(active - 1); });
  document.getElementById('rcNext').addEventListener('click', function () { goTo(active + 1); });
  books.forEach(function (b, i) { b.addEventListener('click', function () { goTo(i); }); });

  addEventListener('scroll', function () {
    measure();
    if (progress() > 0.02) band.classList.add('moved');
  }, { passive: true });
  addEventListener('resize', measure);
  measure(); a = target; paint();
})();

/* ---------------- Terms: linked list, depth, entrance, ownership meter ---------------- */
(function () {
  var col = document.getElementById('terms'), art = document.getElementById('tart');
  if (!col) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var terms = Array.prototype.slice.call(col.querySelectorAll('.term'));
  var keys = terms.map(function (t) { return t.dataset.term; });
  var cycle = null, userTook = false, n = document.getElementById('tshareN');

  function setActive(k) {
    if (k) col.dataset.active = k; else delete col.dataset.active;
    terms.forEach(function (t) { t.classList.toggle('on', t.dataset.term === k); });
  }
  function take() { userTook = true; clearInterval(cycle); }
  terms.forEach(function (t) {
    t.addEventListener('mouseenter', function () { take(); setActive(t.dataset.term); });
    t.addEventListener('focus', function () { take(); setActive(t.dataset.term); });
    t.addEventListener('click', function () { take(); setActive(col.dataset.active === t.dataset.term ? null : t.dataset.term); });
  });
  col.querySelector('.terms').addEventListener('mouseleave', function () { setActive(null); });

  function countUp() {
    if (!n) return; if (reduced) { n.textContent = '100'; return; }
    var t0 = null;
    setTimeout(function () {
      requestAnimationFrame(function step(ts) {
        if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1800);
        n.textContent = Math.round(100 * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      });
    }, 1200);
  }

  function enter() {
    col.classList.add('in'); countUp();
    if (reduced) return;
    /* a slow tour of the terms, until the visitor takes over */
    var i = 0;
    setTimeout(function () {
      if (userTook) return;
      cycle = setInterval(function () {
        if (userTook) return clearInterval(cycle);
        setActive(keys[i % keys.length]); i++;
        if (i > keys.length) { clearInterval(cycle); setActive(null); }
      }, 2300);
    }, 3600);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { enter(); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(col);
  } else enter();

  /* depth parallax on desktop */
  if (art && !reduced && matchMedia('(pointer: fine)').matches) {
    var raf;
    col.addEventListener('pointermove', function (e) {
      var r = art.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        art.style.setProperty('--mx', (x * -0.9).toFixed(3));
        art.style.setProperty('--my', (y * -0.9).toFixed(3));
      });
    });
    col.addEventListener('pointerleave', function () { art.style.setProperty('--mx', 0); art.style.setProperty('--my', 0); });
  }
})();

/* ---------- Bookshelf of twelve ---------- */
(function(){
  var row=document.getElementById('shelfRow'); if(!row) return;
  var items=[].slice.call(document.querySelectorAll('.cat-item')); if(!items.length) return;
  var C=['#7d1d2b','#2b3a4f','#1f3a33','#4a2f5c','#a3742a','#14110f','#6b2f22','#24485a','#3a3d22','#8e1f2f','#2d2a4a','#5b3a1e'];
  var H=[98,92,100,96,90,99,100,97,92,96,90,95], W=[64,60,66,62,64,58,66,64,62,60,58,60];
  var spines=items.map(function(b,i){
    var name=b.querySelector('.cat-name').textContent;
    var s=document.createElement('button'); s.type='button'; s.className='spine';
    s.style.setProperty('--c',C[i]); s.style.setProperty('--h',H[i]+'%'); s.style.setProperty('--w',W[i]+'px'); s.style.setProperty('--d',(i*0.06)+'s');
    s.setAttribute('aria-label',name);
    s.innerHTML='<span class="sp-band" aria-hidden="true"></span><span class="sp-t">'+name+'</span><span class="sp-n">'+('0'+(i+1)).slice(-2)+'</span><span class="sp-k" aria-hidden="true">K</span>';
    function pick(){ items[i].dispatchEvent(new Event('focus')); }
    s.addEventListener('mouseenter',function(){ pick(); });
    s.addEventListener('focus',pick);
    s.addEventListener('click',function(){ if(s.classList.contains('on')){ location.href=document.getElementById('catLink').getAttribute('href'); } else pick(); });
    s.addEventListener('keydown',function(e){var k=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(k){e.preventDefault(); spines[(i+k+12)%12].focus();}});
    row.appendChild(s); return s;
  });
  var cv=document.getElementById('catCover');
  function sync(){ items.forEach(function(b,i){ var on=b.classList.contains('on'); spines[i].classList.toggle('on',on); if(on&&cv&&matchMedia('(min-width:981px)').matches) cv.style.background='linear-gradient(90deg,rgba(0,0,0,.3),rgba(255,255,255,.08) 12%,transparent 30%),'+C[i]; }); }
  new MutationObserver(sync).observe(document.getElementById('catList'),{attributes:true,subtree:true,attributeFilter:['class']});
  sync();
  var sh=document.getElementById('shelf');
  if('IntersectionObserver' in window){ new IntersectionObserver(function(e,o){ if(e[0].isIntersecting){ sh.classList.add('lit'); o.disconnect(); } },{threshold:.3}).observe(sh); } else sh.classList.add('lit');
})();
