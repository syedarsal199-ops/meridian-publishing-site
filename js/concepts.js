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
          book.style.transform = 'rotateY(' + (-24 + x * 26) + 'deg) rotateX(' + (6 - y * 14) + 'deg)';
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
