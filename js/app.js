// Screens and interactions for the player app.
(function () {
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var app = $('#app'), tabsEl = $('#tabs'), sheetEl = $('#sheet'), toastEl = $('#toast');
  var TABS = ['today', 'feed', 'mountain', 'team', 'schedule'];
  var join = { step: 'code', teamId: null, code: '', error: '' };   // state of the join flow
  var schedDay = null;                                     // day shown in the programme (null = today)
  var draft = null;                                        // submission being prepared in the sheet
  var pickedColor = null;

  function currentTab() {
    var t = location.hash.replace('#', '');
    if (/^room\//.test(t)) return 'feed';                       // a room's page lives under the Feed tab
    return TABS.indexOf(t) >= 0 ? t : 'today';
  }
  // #room/t3 -> 't3' (another room's page)
  function roomId() { var m = /^#room\/([A-Za-z0-9_-]+)$/.exec(location.hash); return m && Store.team(m[1]) ? m[1] : null; }
  var roomBack = '#feed';
  var pokes = [];                                                // taps on the salamander (easter egg)                                        // where "Back" goes from a room's page
  function dayLabel(key) { var d = SEED.days.filter(function (x) { return x[0] === key; })[0]; return d ? d[1] : key; }
  function chip(sub) {
    if (!sub) return '';
    if (sub.sending) return sub.waiting ? '<span class="chip pending">Saved · waiting for signal</span>' : '<span class="chip pending">Sending…</span>';
    if (sub.status === 'pending') return '<span class="chip pending">Waiting for review</span>';
    if (sub.status === 'approved') return '<span class="chip ok">Approved</span>';
    return '<span class="chip no">Rejected</span>';
  }
  function initial(t) { return esc((Store.displayName(t)[0] || '?').toUpperCase()); }
  function ledgerRows(rows) {
    return rows.slice().reverse().map(function (l) {
      return '<li><span>' + esc(l.label) + '</span><b>' + (l.points < 0 ? '−' + (-l.points) : '+' + l.points) + '</b></li>';
    }).join('') || '<li class="empty"><span>No points yet. Go get some!</span></li>';
  }

  // ---------- Join ----------
  function viewLoading() {
    return '<section class="join"><div class="hero small">' + Mascot.svg('idle') + '</div><p class="lead">Waxing the skis…</p></section>';
  }
  function viewJoin() {
    if (join.step === 'name') {
      var t = Store.team(join.teamId);
      return '<section class="join"><div class="hero small">' + Mascot.svg('wave') + '</div>' +
        '<h1>Room found!</h1><p class="lead">' + esc(t.room) + '. Who are you?</p>' +
        '<div class="names">' + t.members.map(function (n) {
          return '<button class="btn ghost" data-act="pick-name" data-name="' + esc(n) + '">' + esc(n) + '</button>';
        }).join('') + '</div>' +
        '<button class="link" data-act="join-back">Not my room</button></section>';
    }
    return '<section class="join"><div class="hero">' + Mascot.svg('wave') + '</div>' +
      '<h1>MIM28 Ski Trip</h1><p class="lead">' + (Store.teams().length ? Store.teams().length + ' rooms. ' : '') + 'One summit. Enter your room code to start climbing.</p>' +
      '<form data-form="join"><input id="code" class="field big" inputmode="text" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" maxlength="14" placeholder="ROOM CODE" aria-label="Room code">' +
      '<p class="error" id="join-error">' + esc(join.error) + '</p>' +
      '<button class="btn" type="submit">Join my room</button></form>' +
      (Store.demo ? '<p class="hint">' + (window.STORE_OFFLINE ? 'The server could not be reached, so this is the offline demo. ' : 'Demo: ') + 'use the code <b>DEMO</b></p>' : '') +
      '<p class="hint org"><a class="link" href="admin.html">Organisers</a></p></section>';
  }
  // the colours a room can pick: the palette minus what other rooms took, plus any colour at all
  function colourPicker(current) {
    var used = Store.usedColors().map(function (c) { return String(c).toUpperCase(); });
    var free = SEED.palette.filter(function (c) { return used.indexOf(c.toUpperCase()) < 0 || c === current; });
    if (current && free.indexOf(current) < 0) free.unshift(current);
    if (!pickedColor) pickedColor = current || free[0];
    var custom = free.indexOf(pickedColor) < 0;
    return '<div class="swatches">' + free.map(function (c) {
      return '<button type="button" class="swatch' + (c === pickedColor ? ' on' : '') + '" style="background:' + c + '" data-act="pick-color" data-color="' + c + '" aria-label="Colour ' + c + '"></button>';
    }).join('') +
      '<label class="swatch any' + (custom ? ' on' : '') + '" title="Any colour"' + (custom ? ' style="background:' + pickedColor + '"' : '') + '>' +
      '<input type="color" id="any-color" value="' + (custom ? pickedColor : '#FF5C7A') + '" aria-label="Pick any colour"><span>+</span></label></div>';
  }
  function viewNameTeam() {
    pickedColor = null;
    return '<section class="join"><div class="hero small">' + Mascot.svg('celebrate') + '</div>' +
      '<h1>You are first in!</h1><p class="lead">Name your team and choose your alpinist\'s colour. Choose well: your roommates are stuck with it.</p>' +
      '<form data-form="team"><input id="team-name" class="field" maxlength="24" placeholder="Team name" aria-label="Team name">' +
      colourPicker(null) +
      '<p class="error" id="team-error"></p><button class="btn" type="submit">Start climbing</button></form>' +
      '<button class="link" data-act="sign-out">Not my room</button></section>';
  }

  // ---------- Today ----------
  // proofs saved on this phone that could not go out yet
  function outboxBanner() {
    var o = Store.outbox();
    if (!o.count || !o.waiting) return '';
    return '<div class="outbox" role="status"><span><b>' + (o.count === 1 ? '1 proof' : o.count + ' proofs') + ' saved on your phone.</b> ' +
      'No signal right now: ' + (o.count === 1 ? 'it sends' : 'they send') + ' by itself as soon as you have some. Keep the app open if you can.</span>' +
      '<button class="btn small" data-act="send-now">Try now</button></div>';
  }
  // remembered on this phone once the Schedule tab has been opened
  var SEEN_KEY = 'mim28-seen-programme';
  function seenProgramme() { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } }
  function markProgrammeSeen() { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {} }
  // Before the trip: a countdown, what to do before leaving, and a look at Monday.
  function preTrip(team) {
    var n = Store.daysToGo(), joined = team.members.filter(function (m) { return Store.hasJoined(team.id, m); }).length;
    var todo = [
      [true, 'Join your room', 'done'],
      [!!team.name, team.name ? 'Room named <b>' + esc(team.name) + '</b>' : 'Give your room a name', '#team'],
      [!!team.avatar, team.avatar ? 'Team photo added' : 'Add a team photo', '#team'],
      [joined >= team.members.length, joined + ' of ' + team.members.length + ' roommates in the app', '#team'],
      [seenProgramme(), seenProgramme() ? 'Programme seen' : 'Look at the programme', '#schedule']
    ].map(function (t) {
      return '<li class="' + (t[0] ? 'done' : '') + '"><span class="tick">' + (t[0] ? '✓' : '') + '</span>' +
        (t[0] || t[2] === 'done' ? '<span>' + t[1] + '</span>' : '<a class="link" href="' + t[2] + '">' + t[1] + '</a>') + '</li>';
    }).join('');
    return '<article class="card countdown"><span class="tag">Les Menuires · 4–9 January</span>' +
      '<h3>The ski trip has not started yet</h3>' +
      '<p class="big">' + (n <= 1 ? 'Tomorrow!' : '<b>' + n + '</b> days to go') + '</p>' +
      '<p>Challenges, the bingo card and the points all open on <b>Monday 4 January</b>. Until then, get your room ready:</p>' +
      '<ul class="todo">' + todo + '</ul></article>';
  }
  function viewToday() {
    var me = Store.me(), team = Store.myTeam(), day = Store.today(), phase = Store.phase();
    var cards = Store.challenges(day).map(function (c) {
      var sub = Store.submissionFor(team.id, 'challenge', c.id);
      var send = phase !== 'during' ? '<span class="chip">' + (phase === 'before' ? 'Opens Monday' : 'Closed') + '</span>'
        : '<button class="btn small" data-act="open-submit" data-kind="challenge" data-id="' + esc(c.id) + '">' + (sub ? 'Try again' : 'Submit proof') + '</button>';
      var action = !sub ? send
        : chip(sub) + (sub.value ? '<span class="val">' + esc(sub.value) + ' ' + esc(c.unit || '') + '</span>' : '') + (sub.status === 'rejected' ? send : '');
      return '<article class="card ' + c.kind + '"><header><span class="tag">' + (c.kind === 'race' ? 'Race' : 'Mission') + '</span>' +
        '<span class="pts">' + (c.kind === 'race' ? 'up to ' : '') + c.points + ' pts</span></header>' +
        '<h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p>' +
        (c.prize ? '<p class="fine">' + esc(c.prize) + '</p>' : '') +
        (sub && sub.status === 'rejected' && sub.note ? '<p class="note">The jury says: ' + esc(sub.note) + '</p>' : '') +
        '<footer><span class="fine">' + (c.closes ? 'Closes ' + esc(c.closes) : '') + '</span>' + action + '</footer></article>';
    }).join('') || '<article class="card quiet"><h3>No challenges yet today</h3><p>The salamander is still thinking. Your bingo card is always open in the Team tab.</p></article>';
    // a vote shows from a day before it opens until the evening after it closes
    var votes = SEED.votes.map(function (v) {
      var info = Store.voteInfo(v.id), t = Store.clock().getTime(), b = Store.ballot(v.id);
      if (!info || info.opens - t > 864e5 || t - info.closes > 10 * 36e5 && info.state === 'closed') return '';
      var when = info.state === 'soon' ? '<span class="fine">Opens ' + esc(whenText(info.opens)) + '</span>'
        : info.state === 'open' ? '<span class="fine">Closes ' + esc(whenText(info.closes)) + '</span>'
        : '<span class="fine">Voting closed. Results at the reveal.</span>';
      var action = b ? '<span class="chip ok">You voted for ' + esc(Store.displayName(Store.team(b))) + '</span>'
        : info.state === 'open' ? '<button class="btn small" data-act="open-vote" data-id="' + v.id + '">Vote</button>' : '';
      return '<article class="card vote' + (info.state === 'open' ? '' : ' quiet') + '"><header><span class="tag">Vote</span>' +
        (info.state === 'open' ? '<span class="pts">Open now</span>' : '') + '</header><h3>' + esc(v.title) + '</h3><p>' + esc(v.note) + '</p>' +
        '<footer>' + when + action + '</footer></article>';
    }).join('');
    return '<section>' + outboxBanner() + '<div class="hello"><button class="mascot-btn" data-act="poke" aria-label="Poke the salamander">' + Mascot.svg('idle') + '</button>' +
      '<div class="bubble"><b>Hi ' + esc(me.name) + '!</b> ' + esc(Store.message()) + '</div></div>' +
      (phase === 'before' ? preTrip(team) + '<h2>Monday 4 January <span>a first look at day one</span></h2>'
        : phase === 'after' ? '<article class="card countdown"><span class="tag">Les Menuires · 4–9 January</span><h3>That’s a wrap!</h3>' +
          '<p>The ski trip is over and proofs are closed. Final standings are on the <a class="link" href="#mountain">Mountain</a>.</p></article>' +
          '<h2>' + esc(dayLabel(day)) + ' January <span>the last day</span></h2>'
        : '<h2>' + esc(dayLabel(day)) + ' January <span>challenges</span></h2>') + cards + (phase === 'during' ? votes : '') +
      (Store.demo ? '<p class="hint">Demo mode: nothing leaves this browser. Approve your own proofs in the <a class="link" href="admin.html">back office</a>.</p>' : '') +
      '</section>';
  }

  // ---------- Mountain ----------
  // The panorama climb lives in js/mountain.js; its look follows the time of day.
  function viewMountain() { return Mountain.view(); }

  // ---------- Team ----------
  function viewTeam() {
    var team = Store.myTeam(), me = Store.me();
    var rank = 1;
    Store.ranking().forEach(function (e, i) { if (e.team.id === team.id) rank = i + 1; });
    var squares = Store.bingoCard(team.id).map(function (sq) {
      var sub = Store.submissionFor(team.id, 'bingo', sq.id), cls = sub ? sub.status : 'empty';
      var open = (!sub || sub.status === 'rejected') && Store.phase() === 'during';
      return '<button class="sq ' + cls + '" ' + (open ? 'data-act="open-submit" data-kind="bingo" data-id="' + sq.id + '"' : 'disabled') + '>' +
        (sub && sub.status !== 'rejected' ? '<img alt="" data-photo="' + esc(sub.id) + '">' : '') + '<span>' + esc(sq.text) + '</span></button>';
    }).join('');
    return '<section>' + outboxBanner() + wallHero(team, { edit: true }) + memberChips(team) +
      '<div class="visit"><h2>Visit the other rooms <span>tap one to see its wall</span></h2>' + roomsStrip(team.id) +
      '<p class="fine"><a class="link" href="#room/' + team.id + '">See your wall as the others see it</a> · <button class="link" data-act="all-rooms">All rooms</button></p></div>' +
      '<h2>Bingo <span>' + (Store.phase() === 'before' ? 'opens Monday 4 January. ' : Store.phase() === 'after' ? 'closed: the trip is over. ' : '') + SEED.bingoPoints + ' pts a square, +' + SEED.bingoLine + ' a line. Dashed = waiting for review, red = try again.</span></h2>' +
      '<div class="bingo">' + squares + '</div>' +
      '<h2>Points <span>most recent first</span></h2><ul class="ledger panel">' + ledgerRows(Store.ledger(team.id)) + '</ul>' +
      '<p class="hint">Signed in as ' + esc(me.name) + '. <button class="link" data-act="sign-out">Switch player</button>' +
      (Store.demo ? ' · <button class="link" data-act="restart">Restart the demo</button>' : '') + '</p></section>';
  }

  // ---------- Schedule ----------
  function viewSchedule() {
    var day = schedDay || Store.today();
    var days = SEED.days.map(function (d) {
      return '<button class="day' + (d[0] === day ? ' on' : '') + '" data-act="pick-day" data-day="' + d[0] + '">' + d[1] + '</button>';
    }).join('');
    var items = Store.events(day).map(function (it) {
      return '<li><time>' + esc(it.time) + '</time><div><b>' + esc(it.title) + '</b>' + (it.detail ? '<p>' + esc(it.detail) + '</p>' : '') + '</div></li>';
    }).join('') || '<li class="empty"><div>Nothing planned yet for this day.</div></li>';
    return '<section><h2>Programme <span>times can still move, check back</span></h2><div class="days">' + days + '</div><ul class="timeline panel">' + items + '</ul></section>';
  }

  // ---------- Feed ----------
  function face(t, cls) {
    return t.avatar ? '<img class="' + (cls || 'avatar') + '" alt="" src="' + t.avatar + '">'
      : '<span class="' + (cls || 'avatar') + ' ini" style="background:' + t.color + '">' + initial(t) + '</span>';
  }
  // every room, best first: tap one to open its page
  function roomsStrip(active) {
    var mine = Store.me().teamId;
    return '<nav class="rooms" aria-label="Rooms">' + Store.ranking().map(function (e, i) {
      var t = e.team;
      return '<button class="room-chip' + (t.id === active ? ' on' : '') + '" data-act="team-info" data-id="' + t.id + '"' + (t.id === active ? ' aria-current="page"' : '') + '>' +
        '<span class="ring" style="--team:' + t.color + '">' + face(t, 'room-face') + '<i>' + (i + 1) + '</i></span>' +
        '<span class="room-name">' + (t.id === mine ? 'You' : esc(Store.displayName(t))) + '</span></button>';
    }).join('') + '</nav>';
  }

  // ---------- Walls: the shared header of a room (big photo, name, rank, score) ----------
  function standing(id) {
    var list = Store.ranking(), i = 0;
    list.forEach(function (e, k) { if (e.team.id === id) i = k; });
    return { rank: i + 1, of: list.length, points: list[i] ? list[i].points : 0, above: list[i - 1] || null, list: list };
  }
  function medal(rank) { return rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : '#' + rank; }
  function wallHero(t, opts) {
    var me = Store.me(), mine = me && me.teamId === t.id, st = standing(t.id);
    var gap = st.above ? st.above.points - st.points : 0;
    var chase = st.rank === 1 ? 'Leading the climb' : gap === 0 ? 'Level with ' + esc(Store.displayName(st.above.team)) : gap + ' pts behind ' + esc(Store.displayName(st.above.team));
    var nav = '';
    if (opts.nav) {                                       // previous / next room, in leaderboard order
      var i = st.rank - 1, prev = st.list[(i - 1 + st.of) % st.of].team, next = st.list[(i + 1) % st.of].team;
      nav = '<div class="wall-nav"><button class="wall-arrow" data-act="team-info" data-id="' + prev.id + '" aria-label="Previous room: ' + esc(Store.displayName(prev)) + '">‹</button>' +
        '<button class="wall-all" data-act="all-rooms">All ' + st.of + ' rooms</button>' +
        '<button class="wall-arrow" data-act="team-info" data-id="' + next.id + '" aria-label="Next room: ' + esc(Store.displayName(next)) + '">›</button></div>';
    }
    return '<header class="wall-hero" style="--team:' + t.color + '">' +
      '<div class="wall-cover' + (t.avatar ? ' has' : '') + '"' + (t.avatar ? ' style="background-image:url(' + t.avatar + ')"' : '') + '>' +
        (t.avatar ? '' : '<span class="wall-ini">' + initial(t) + '</span>') +
        '<span class="wall-rank r' + Math.min(st.rank, 4) + '">' + medal(st.rank) + '</span>' +
        (opts.edit ? '<label class="wall-btn">' + (t.avatar ? 'Change photo' : 'Add a team photo') + '<input id="team-photo" type="file" accept="image/*"></label>' : '') +
        '<div class="wall-title"><h1>' + esc(Store.displayName(t)) + (mine ? ' <span class="you">you</span>' : '') + '</h1>' +
          '<p>' + esc(t.room) + (t.name ? '' : ' · no team name yet') + '</p></div>' +
        '<div class="wall-score"><b>' + st.points + '</b><span>pts</span></div>' +
      '</div>' +
      '<div class="wall-sub"><span>' + chase + '</span>' + (opts.edit ? '<button class="link" data-act="edit-team">Rename · colour</button>' : '') + '</div>' +
      nav + '</header>';
  }
  function memberChips(t) {
    var me = Store.me();
    return '<div class="members">' + t.members.map(function (n) {
      var joined = Store.hasJoined(t.id, n);
      return '<span class="member' + (me && me.teamId === t.id && me.name === n ? ' me' : '') + (joined ? ' in' : '') + '"' + (joined ? ' title="In the app"' : '') + '>' + esc(n) + '</span>';
    }).join('') + '</div>';
  }
  // every challenge of the trip, and how this room did
  function challengeList(id, mine) {
    var order = SEED.days.map(function (d) { return d[0]; });
    var posts = {}; Store.posts(id).forEach(function (p) { if (p.kind === 'challenge') posts[p.refId] = p; });
    var all = Store.challenges().slice().sort(function (a, b) { return order.indexOf(a.day) - order.indexOf(b.day) || a.position - b.position; });
    if (!all.length) return '<p class="fine">The challenges appear here during the trip.</p>';
    var done = 0;
    var rows = all.map(function (c) {
      var sub = Store.submissionFor(id, 'challenge', c.id), p = posts[c.id];
      var state = p ? 'done' : sub && sub.status === 'pending' ? 'review' : mine && sub && sub.status === 'rejected' ? 'again' : 'open';
      if (p) done++;
      var right = p ? '<em>+' + p.worth + '</em>' : state === 'review' ? '<i class="st review">In review</i>' : state === 'again' ? '<i class="st again">Try again</i>' : '<i class="st open">' + c.points + ' pts</i>';
      var inner = '<span class="ch-mark ' + state + '" aria-hidden="true">' + (p ? '✓' : state === 'review' ? '…' : '') + '</span>' +
        (p ? '<span class="win-shot" data-photo="' + esc(p.id) + '"></span>' : '') +
        '<span class="win-text"><span class="tag ' + esc(c.kind) + '">' + (c.kind === 'race' ? 'Race' : 'Mission') + '</span> <b>' + esc(c.title) + '</b>' +
        '<span class="fine">' + esc(dayLabel(c.day)) + (p && p.value ? ' · ' + esc(p.value) + ' ' + esc(p.unit) : '') + '</span></span>' + right;
      return '<li class="' + state + '">' + (p ? '<button class="win" data-act="view-photo" data-id="' + esc(p.id) + '" data-room="' + id + '">' + inner + '</button>' : '<div class="win">' + inner + '</div>') + '</li>';
    }).join('');
    return '<p class="fine ch-count">' + done + ' of ' + all.length + ' done</p><ul class="wins panel">' + rows + '</ul>';
  }
  // the approved photos as a wall: the newest one big
  function photoWall(id) {
    var posts = Store.posts(id);
    if (!posts.length) return '<p class="fine">No approved photos yet.</p>';
    return '<div class="wall-grid">' + posts.map(function (p, i) {
      return '<button class="wphoto' + (i === 0 ? ' big' : '') + '" data-act="view-photo" data-id="' + esc(p.id) + '" data-room="' + id + '" data-photo="' + esc(p.id) + '">' +
        '<span>' + esc(p.text) + '</span></button>';
    }).join('') + '</div>';
  }
  // the bingo card as others see it: photos once approved
  function bingoWall(id) {
    var done = 0, waiting = 0;
    var squares = Store.bingoCard(id).map(function (sq) {
      var sub = Store.submissionFor(id, 'bingo', sq.id), st = sub ? sub.status : 'empty';
      if (st === 'pending') waiting++;
      if (st === 'approved') {
        done++;
        return '<button class="sq approved" data-act="view-photo" data-id="' + esc(sub.id) + '" data-room="' + id + '" aria-label="' + esc(sq.text) + ': see the photo">' +
          '<img alt="" data-photo="' + esc(sub.id) + '"><span>' + esc(sq.text) + '</span></button>';
      }
      return '<div class="sq ' + (st === 'pending' ? 'pending' : 'empty') + '"><span>' + esc(sq.text) + '</span></div>';
    }).join('');
    var lines = Store.lines(id);
    return { done: done, html: '<div class="bingo-meter"><span style="width:' + Math.round(done / 16 * 100) + '%"></span></div>' +
      '<p class="fine">' + done + ' of 16 squares · ' + lines + (lines === 1 ? ' line' : ' lines') + (waiting ? ' · ' + waiting + ' in review (dashed)' : '') + '</p>' +
      '<div class="bingo wall-bingo">' + squares + '</div>' };
  }
  function allRoomsSheet() {
    var mine = Store.me().teamId;
    openSheet('<h3>All rooms</h3><p>Ranked by points. Tap one to visit its wall.</p><div class="rooms-grid">' + Store.ranking().map(function (e, i) {
      var t = e.team;
      return '<button class="room-card" style="--team:' + t.color + '" data-act="team-info" data-id="' + t.id + '">' +
        '<span class="rc-cover"' + (t.avatar ? ' style="background-image:url(' + t.avatar + ')"' : '') + '>' + (t.avatar ? '' : initial(t)) + '<i>' + (i + 1) + '</i></span>' +
        '<b>' + (t.id === mine ? 'You · ' : '') + esc(Store.displayName(t)) + '</b><small>' + esc(t.room) + ' · ' + e.points + ' pts</small></button>';
    }).join('') + '</div>');
  }
  function editTeamSheet() {
    var t = Store.myTeam(); if (!t) return;
    pickedColor = t.color;
    openSheet('<h3>Your team</h3><p>Everyone sees the new name and colour straight away.</p>' +
      '<form data-form="edit-team">' +
      (Store.needsCode() ? '<label class="fine" for="edit-code">Your room code (asked once on this phone, so only your room can rename it)</label>' +
        '<input id="edit-code" class="field" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" maxlength="14" placeholder="ROOM CODE" aria-label="Room code">' : '') +
      '<input id="edit-name" class="field" maxlength="24" placeholder="Team name" aria-label="Team name" value="' + esc(t.name || '') + '">' +
      colourPicker(t.color) + '<p class="error" id="edit-error"></p><button class="btn" type="submit">Save</button></form>');
  }

  // ---------- A room's page: their bingo, the challenges they completed, every approved photo ----------
  function viewRoom(id) {
    var t = Store.team(id), me = Store.me(), mine = me.teamId === id;
    var bingo = bingoWall(id), posts = Store.posts(id);
    var wins = posts.filter(function (p) { return p.kind === 'challenge'; }).length;
    return '<section class="room">' +
      '<a class="back" href="' + esc(roomBack) + '">← Back</a>' + roomsStrip(id) +
      wallHero(t, { nav: true }) +
      '<div class="stats">' +
        '<div><b>' + bingo.done + '<small>/16</small></b><span>bingo</span></div>' +
        '<div><b>' + Store.lines(id) + '</b><span>' + (Store.lines(id) === 1 ? 'line' : 'lines') + '</span></div>' +
        '<div><b>' + wins + '</b><span>challenges</span></div>' +
        '<div><b>' + posts.length + '</b><span>photos</span></div></div>' +
      memberChips(t) +
      '<h2>Photo wall <span>approved by the jury, newest first</span></h2>' + photoWall(id) +
      '<h2>Challenges <span>the whole trip</span></h2>' + challengeList(id, mine) +
      '<h2>Bingo</h2>' + bingo.html +
      '<h2>Points <span>most recent first</span></h2><ul class="ledger panel">' + ledgerRows(Store.ledger(id)) + '</ul>' +
      (mine ? '' : '<p class="hint"><button class="link" data-act="all-rooms">See all rooms</button></p>') + '</section>';
  }

  // full-screen photo, with the room's other photos one swipe away
  var viewer = { list: [], i: 0 };
  function openViewer(id, room) {
    viewer.list = Store.posts(room).map(function (p) { return p.id; });
    viewer.room = room;
    viewer.i = Math.max(0, viewer.list.indexOf(id));
    if (viewer.list.indexOf(id) < 0) viewer.list.unshift(id);
    drawViewer();
  }
  function drawViewer() {
    var el = $('#viewer');
    if (!el) { el = document.createElement('div'); el.id = 'viewer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); bindViewer(el); }
    var id = viewer.list[viewer.i], p = Store.posts(viewer.room).filter(function (x) { return x.id === id; })[0];
    if (!p) { closeViewer(); return; }
    var c = p.kind === 'challenge' ? Store.challenge(p.refId) : null;
    el.innerHTML = '<button class="v-close" data-v="close" aria-label="Close">×</button>' +
      '<img class="v-img" alt="' + esc(Store.displayName(p.team) + ': ' + p.text) + '" data-photo="' + esc(p.id) + '">' +
      (viewer.list.length > 1 ? '<button class="v-nav prev" data-v="prev" aria-label="Previous photo">‹</button><button class="v-nav next" data-v="next" aria-label="Next photo">›</button>' : '') +
      '<div class="v-cap"><b>' + esc(Store.displayName(p.team)) + '</b> accomplished <i>' + esc(p.text) + '</i>' +
      (p.value ? ' · ' + esc(p.value) + ' ' + esc(p.unit) : '') +
      '<span>' + (c ? esc(dayLabel(c.day)) + ' · ' : p.kind === 'bingo' ? 'Bingo · ' : '') + '+' + p.worth + ' pts · ' + (viewer.i + 1) + ' / ' + viewer.list.length + '</span></div>';
    el.hidden = false;
    Store.hydratePhotos(el);
  }
  function closeViewer() { var el = $('#viewer'); if (el) { el.hidden = true; el.innerHTML = ''; } }
  function stepViewer(d) { viewer.i = (viewer.i + d + viewer.list.length) % viewer.list.length; drawViewer(); }
  function bindViewer(el) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'), a = b && b.getAttribute('data-v');
      if (a === 'prev') stepViewer(-1); else if (a === 'next') stepViewer(1);
      else if (a === 'close' || e.target === el) closeViewer();
    });
    var x0 = null;
    el.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    el.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 50 && viewer.list.length > 1) stepViewer(dx < 0 ? 1 : -1);
    });
  }

  // a room's new name or team photo
  function roomCard(c) {
    var t = c.team, name = Store.displayName(t);
    var line = c.what === 'name'
      ? '<b>' + esc(t.room) + '</b> is now called <i>' + esc(t.name) + '</i>'
      : '<b>' + esc(name) + '</b> has a new team photo';
    return '<article class="post room-post" data-act="team-info" data-id="' + t.id + '"><header class="post-head">' + face(t) +
      '<span class="post-meta">' + line + '</span></header>' +
      (t.avatar ? '<img class="post-img loaded" alt="' + esc(name) + ' team photo" src="' + t.avatar + '">'
        : '<div class="room-post-name" style="background:' + t.color + '">' + esc(t.name) + '</div>') + '</article>';
  }
  function viewFeed() {
    var posts = Store.feed(), rooms = Store.roomCards();
    if (!posts.length && !rooms.length) {
      return '<section><h2>Feed <span>validated moments</span></h2>' + roomsStrip(null) +
        '<article class="card quiet"><h3>Nothing here yet</h3><p>' + (Store.phase() === 'before'
          ? 'New room names and team photos show up here. From Monday, approved proofs too.'
          : 'Approved proofs land here, newest first. Send one from Today or from your bingo card.') + '</p></article></section>';
    }
    var all = posts.map(function (p) { return { at: p.at, post: p }; }).concat(rooms.map(function (c) { return { at: c.at, room: c }; }))
      .sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var items = all.map(function (x) {
      if (x.room) return roomCard(x.room);
      var p = x.post;
      var name = Store.displayName(p.team);
      var head = '<header class="post-head" data-act="team-info" data-id="' + p.team.id + '">' +
        face(p.team) +
        '<span class="post-meta"><b>' + esc(name) + '</b> accomplished <i>' + esc(p.text) + '</i></span></header>';
      return '<article class="post">' + head + '<img class="post-img" alt="' + esc(name + ': ' + p.text) + '" data-photo="' + esc(p.id) + '"></article>';
    }).join('');
    return '<section><h2>Feed <span>tap a room to see its bingo, challenges and photos</span></h2>' + roomsStrip(null) + items + '</section>';
  }

  // ---------- Sheets ----------
  function openSheet(html) {
    sheetEl.innerHTML = '<div class="sheet-bg" data-act="close-sheet"></div><div class="sheet-body" role="dialog" aria-modal="true">' +
      '<button class="close" data-act="close-sheet" aria-label="Close">×</button>' + html + '</div>';
    sheetEl.hidden = false;
    Store.hydratePhotos(sheetEl);
  }
  function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; draft = null; render(); }

  function sheetSubmit(kind, id) {
    var title, desc, unit = '';
    if (kind === 'bingo') {
      var sq = SEED.bingo.filter(function (b) { return b.id === id; })[0];
      title = 'Bingo square'; desc = sq.text;
    } else {
      var c = Store.challenge(id);
      if (!c) return;
      title = c.title; desc = c.desc; unit = c.kind === 'race' ? c.unit : '';
    }
    draft = { kind: kind, refId: id, unit: unit, race: kind !== 'bingo' && Store.challenge(id).kind === 'race', thumb: null };
    openSheet('<h3>' + esc(title) + '</h3><p>' + esc(desc) + '</p>' +
      (draft.race ? '<label class="row">Your number<span class="unit"><input id="sub-value" class="field" type="number" inputmode="decimal" min="0" step="0.1" placeholder="0.0"><em>' + esc(unit) + '</em></span></label>' : '') +
      '<label class="photo" id="photo-box"><input id="sub-photo" type="file" accept="image/*"><span id="photo-label">Add a photo or screenshot</span></label>' +
      (Store.demo ? '<button class="link" data-act="sample-photo">No photo handy? Use a sample</button>' : '') +
      '<p class="error" id="sub-error"></p><button class="btn" data-act="send-submit">Send to the jury</button>');
  }
  // "Thursday 00:00" / "today at 14:00", in Paris time (where the trip is)
  function whenText(d) {
    var o = { timeZone: 'Europe/Paris' }, now = Store.clock(), fmt = function (x, opt) { return x.toLocaleString('en-GB', Object.assign({}, o, opt)); };
    var ymd = function (x) { return fmt(x, { year: 'numeric', month: 'numeric', day: 'numeric' }); };
    var time = fmt(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    if (time === '00:00') {                                  // midnight belongs to the evening before
      var eve = new Date(d.getTime() - 60000);
      return ymd(eve) === ymd(now) ? 'tonight at midnight' : fmt(eve, { weekday: 'long' }) + ' night at midnight';
    }
    return (ymd(d) === ymd(now) ? 'today' : fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })) + ' at ' + time;
  }
  function sheetVote(id) {
    var v = SEED.votes.filter(function (x) { return x.id === id; })[0], mine = Store.me().teamId, info = Store.voteInfo(id);
    if (!info || info.state !== 'open') { toast('<b>' + esc(v ? v.title : 'This vote') + '</b> is not open right now.', 'idle'); return; }
    openSheet('<h3>' + esc(v.title) + '</h3><p>' + esc(v.note) + '</p><div class="vote-list">' +
      Store.teams().filter(function (t) { return t.id !== mine; }).map(function (t) {
        return '<button class="btn ghost" data-act="cast-vote" data-vote="' + v.id + '" data-id="' + t.id + '"><span class="dot" style="background:' + t.color + '"></span>' + esc(Store.displayName(t)) + '</button>';
      }).join('') + '</div>');
  }


  // Shrink a photo in the browser before it is sent, so uploads stay light on mountain 4G.
  function shrink(file, max, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        var inline = cv.toDataURL('image/jpeg', 0.72);
        if (cv.toBlob) cv.toBlob(function (blob) { done(inline, blob); }, 'image/jpeg', 0.72);
        else done(inline, null);
      };
      img.onerror = function () { done(null); };
      img.src = reader.result;
    };
    reader.onerror = function () { done(null); };
    reader.readAsDataURL(file);
  }
  function samplePhoto() {
    var cv = document.createElement('canvas'); cv.width = 320; cv.height = 240;
    var g = cv.getContext('2d');
    g.fillStyle = '#18244D'; g.fillRect(0, 0, 320, 240);
    g.fillStyle = '#F2F6FF'; g.beginPath(); g.moveTo(0, 240); g.lineTo(110, 90); g.lineTo(170, 160); g.lineTo(230, 70); g.lineTo(320, 240); g.fill();
    g.fillStyle = '#FFC933'; g.beginPath(); g.arc(262, 48, 22, 0, 7); g.fill();
    return cv.toDataURL('image/jpeg', 0.72);
  }
  function setPhoto(dataUrl, blob) {
    if (!draft) return;
    draft.thumb = dataUrl; draft.blob = blob || null;
    var box = $('#photo-box');
    if (box && dataUrl) { box.style.backgroundImage = 'url(' + dataUrl + ')'; box.classList.add('has'); $('#photo-label').textContent = 'Change photo'; }
    if (!dataUrl) $('#sub-error').textContent = 'That file could not be read. Try another photo.';
    else $('#sub-error').textContent = '';
  }

  // ---------- Toast ----------
  // One at a time. A toast stays at least 2.2 s, so two pieces of news in a row are both read.
  var toastQueue = [], toastShownAt = 0, toastHide, toastNext;
  function showToast(t) {
    toastEl.innerHTML = Mascot.svg(t[1] || 'celebrate') + '<div>' + t[0] + '</div>';
    toastEl.hidden = false; toastShownAt = Date.now();
    clearTimeout(toastHide); clearTimeout(toastNext);
    toastHide = setTimeout(function () { toastEl.hidden = true; }, 4200);
    if (toastQueue.length) toastNext = setTimeout(function () { showToast(toastQueue.shift()); }, 2200);
  }
  function toast(html, pose) {
    var wait = 2200 - (Date.now() - toastShownAt);
    if (toastEl.hidden || wait <= 0) { showToast([html, pose]); return; }
    toastQueue.push([html, pose]);
    if (toastQueue.length === 1) { clearTimeout(toastNext); toastNext = setTimeout(function () { showToast(toastQueue.shift()); }, wait); }
  }

  // ---------- Time of day ----------
  // The whole app follows the phone's clock: morning 06-11, day 11-16, golden 16-19, night 19-06
  // (?time=morning|day|golden|night previews one). The palettes live at the end of css/style.css.
  var BAR = { morning: '#F7EEF4', day: '#EEF4FC', golden: '#2B1734', night: '#0B0820' }, shownTime = null;
  function applyTime() {
    var t = Mountain.period();
    if (t === shownTime) return;
    shownTime = t;
    document.body.setAttribute('data-time', t);
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', BAR[t]);
  }
  // check once a minute; when the period changes, redraw (the mountain re-draws its own light)
  setInterval(function () {
    var before = shownTime;
    if (Mountain.period() === before) return;
    if (document.querySelector('#sheet:not([hidden]) input, #app input:focus')) { applyTime(); return; }   // don't wipe what someone is typing
    render();
  }, 60000);

  // ---------- Render ----------
  function view() {
    var me = Store.me(), team = Store.myTeam();
    if (!me) return { welcome: true, html: viewJoin() };
    if (!Store.ready()) return { welcome: true, html: viewLoading() };       // signed in, data still loading
    if (!team) { Store.signOut(); return { welcome: true, html: viewJoin() }; }
    if (!team.name) return { welcome: true, html: viewNameTeam() };
    return { tab: currentTab() };
  }
  function render() {
    var v = view();
    document.body.classList.toggle('welcome', !!v.welcome);
    document.body.classList.toggle('in-app', !v.welcome);
    var onMountain = !v.welcome && v.tab === 'mountain';
    document.body.classList.toggle('on-mountain', onMountain);
    if (!onMountain) Mountain.leave();
    applyTime();
    tabsEl.hidden = !!v.welcome;
    if (v.welcome) {
      // data can change while someone is typing their room code or team name: keep what they typed
      var keep = {}, focus = document.activeElement && document.activeElement.id;
      Array.prototype.forEach.call(app.querySelectorAll('input[id]'), function (i) { keep[i.id] = i.value; });
      app.innerHTML = v.html;
      for (var id in keep) { var el = document.getElementById(id); if (el) el.value = keep[id]; }
      if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
      return;
    }
    Array.prototype.forEach.call(tabsEl.querySelectorAll('a'), function (a) {
      a.classList.toggle('on', a.getAttribute('data-tab') === v.tab);
    });
    if (roomId()) { app.innerHTML = viewRoom(roomId()); Store.hydratePhotos(app); return; }
    if (v.tab === 'schedule') markProgrammeSeen();
    app.innerHTML = { today: viewToday, feed: viewFeed, mountain: viewMountain, team: viewTeam, schedule: viewSchedule }[v.tab]();
    if (v.tab === 'mountain') Mountain.mount();
    Store.hydratePhotos(app);
  }

  // ---------- Events ----------
  function resetJoin() { join = { step: 'code', teamId: null, code: '', error: '' }; }
  var actions = {
    'join-back': function () { resetJoin(); render(); },
    'pick-name': function (el) { Store.signIn(join.teamId, el.getAttribute('data-name'), join.code); location.hash = 'today'; },
    'pick-color': function (el) {
      pickedColor = el.getAttribute('data-color');
      Array.prototype.forEach.call(document.querySelectorAll('.swatch'), function (s) { s.classList.toggle('on', s === el); });
    },
    'all-rooms': function () { allRoomsSheet(); },
    'edit-team': function () { editTeamSheet(); },
    // poke the salamander: it dances. Poke it 5 times quickly and the secret game opens.
    'poke': function (el) {
      var now = Date.now();
      pokes = pokes.filter(function (t) { return now - t < 2500; }); pokes.push(now);
      if (pokes.length >= 5) { pokes = []; Slalom.open(); return; }
      Mascot.play($('.mascot', el), pokes.length >= 3 ? 'celebrate' : 'dance', 2200);
    },
    'sign-out': function () { resetJoin(); Store.signOut(); },
    'restart': function () {
      openSheet('<h3>Restart the demo?</h3><p>Points, proofs, votes and team names go back to the start, and you choose your room again.</p>' +
        '<button class="btn" data-act="restart-yes">Yes, restart</button>');
    },
    'restart-yes': function () { sheetEl.hidden = true; sheetEl.innerHTML = ''; resetJoin(); Store.restart(); },
    'open-submit': function (el) {
      if (Store.phase() !== 'during') { toast(Store.phase() === 'before' ? 'Proofs open on <b>Monday 4 January</b>.' : 'The trip is over: proofs are closed.', 'idle'); return; }
      sheetSubmit(el.getAttribute('data-kind'), el.getAttribute('data-id')); },
    'open-vote': function (el) { sheetVote(el.getAttribute('data-id')); },
    'team-info': function (el) {
      if (!sheetEl.hidden) { sheetEl.hidden = true; sheetEl.innerHTML = ''; draft = null; }
      if (!roomId()) roomBack = location.hash && location.hash !== '#' ? location.hash : '#feed';
      location.hash = 'room/' + el.getAttribute('data-id');
    },
    'view-photo': function (el) { openViewer(el.getAttribute('data-id'), el.getAttribute('data-room')); },
    'close-sheet': closeSheet,
    'sample-photo': function () { setPhoto(samplePhoto()); },
    'send-now': function (el) { el.disabled = true; el.textContent = 'Trying…'; Store.sendNow(); },
    'send-submit': function () {
      var value = '';
      if (draft.race) {
        value = ($('#sub-value').value || '').trim();
        if (!value || isNaN(+value) || +value <= 0) { $('#sub-error').textContent = 'Enter your number first.'; return; }
      }
      if (!draft.thumb) { $('#sub-error').textContent = 'Add a photo as proof first.'; return; }
      var d = draft; closeSheet();
      // saved on the phone first, then sent: bad signal can delay a proof but never lose it
      Store.submit(d.kind, d.refId, value, d.thumb);
    },
    'cast-vote': function (el) {
      var t = Store.team(el.getAttribute('data-id'));
      closeSheet();
      if (Store.vote(el.getAttribute('data-vote'), t.id)) toast('<b>Vote counted</b> for ' + esc(Store.displayName(t)) + '.', 'wave');
      else if (Store.voteInfo(el.getAttribute('data-vote')).state !== 'open') toast('<b>Too late:</b> this vote is closed.', 'idle');
    },
    'pick-day': function (el) { schedDay = el.getAttribute('data-day'); render(); },
    'mtn-zoom': function (el) { Mountain.zoom(el.getAttribute('data-z')); },
    'mtn-pick': function (el) { Mountain.select(el.getAttribute('data-id')); }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var fn = actions[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var kind = e.target.getAttribute('data-form');
    if (kind === 'join') {
      var typed = $('#code').value.replace(/\s+/g, '').toUpperCase(), btn = e.target.querySelector('button[type=submit]');
      if (!typed) return;
      btn.disabled = true; btn.textContent = 'Checking…';
      // the code is checked by the database (codes are secret), so this takes a moment
      Store.findRoom(typed).then(function (room) {
        if (join.step !== 'code') return;
        if (!room) {
          btn.disabled = false; btn.textContent = 'Join my room';
          join.error = 'No room has that code. Check it with your roommates.'; $('#join-error').textContent = join.error; return;
        }
        join = { step: 'name', teamId: room.id, code: typed, error: '' }; render();
      }, function () {
        btn.disabled = false; btn.textContent = 'Join my room';
        join.error = 'Could not check the code. Are you online? Try again.'; $('#join-error').textContent = join.error;
      });
    } else if (kind === 'edit-team') {
      var nn = $('#edit-name').value.trim(), codeEl = $('#edit-code'), colour = pickedColor, saveBtn = e.target.querySelector('button[type=submit]');
      if (nn.length < 2) { $('#edit-error').textContent = 'Give your team a name (2 letters or more).'; return; }
      var save = function () {
        return Store.nameTeam(nn, colour).then(function (ok) { if (ok) toast('<b>' + esc(nn) + '</b>: saved for everyone.', 'celebrate'); });
      };
      if (!codeEl) { closeSheet(); save(); return; }
      var typed = codeEl.value.replace(/\s+/g, '').toUpperCase();
      if (!typed) { $('#edit-error').textContent = 'Type your room code first.'; return; }
      saveBtn.disabled = true; saveBtn.textContent = 'Checking…';
      Store.findRoom(typed).then(function (room) {
        if (!room || room.id !== Store.me().teamId) { saveBtn.disabled = false; saveBtn.textContent = 'Save'; $('#edit-error').textContent = 'That is not your room\'s code.'; return; }
        Store.rememberCode(typed); closeSheet(); save();
      }, function () { saveBtn.disabled = false; saveBtn.textContent = 'Save'; $('#edit-error').textContent = 'Could not check the code. Are you online?'; });
    } else if (kind === 'team') {
      var name = $('#team-name').value.trim();
      if (name.length < 2) { $('#team-error').textContent = 'Give your team a name first.'; return; }
      Store.nameTeam(name, pickedColor);
      location.hash = 'today';
      toast('<b>' + esc(name) + '</b> is on the mountain. Good luck!', 'celebrate');
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'code') { join.error = ''; $('#join-error').textContent = ''; }
    if (e.target.id === 'team-name') $('#team-error').textContent = '';
    if (e.target.id === 'any-color') {
      var v = String(e.target.value || '').toUpperCase();
      if (/^#[0-9A-F]{6}$/.test(v)) {
        pickedColor = v;
        Array.prototype.forEach.call(document.querySelectorAll('.swatch'), function (s) { s.classList.remove('on'); });
        var any = e.target.parentNode; any.classList.add('on'); any.style.background = v;
      }
    }
    if (e.target.id === 'sub-value') $('#sub-error').textContent = '';
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'sub-photo' && e.target.files[0]) shrink(e.target.files[0], Store.demo ? 640 : 1080, setPhoto);
    // the team photo is the cover of the wall: keep it big (it goes to photo storage);
    // a smaller copy is the fallback if the upload fails
    if (e.target.id === 'team-photo' && e.target.files[0]) {
      var f = e.target.files[0];
      if (Store.needsCode()) { e.target.value = ''; editTeamSheet(); toast('Type your <b>room code</b> once, then add the photo.', 'idle'); return; }
      toast('<b>Uploading</b> your team photo…', 'wave');
      shrink(f, 1000, function (d, blob) {
        if (!d) return;
        shrink(f, 420, function (small) {
          Store.uploadPhoto(blob, small || d).then(function (photo) {
            if (photo) { Store.setAvatar(photo); toast('<b>Nice!</b> Team photo set.', 'celebrate'); }
          });
        });
      });
    }
  });
  document.addEventListener('keydown', function (e) {
    var v = $('#viewer');
    if (v && !v.hidden) {
      if (e.key === 'Escape') closeViewer(); else if (e.key === 'ArrowRight') stepViewer(1); else if (e.key === 'ArrowLeft') stepViewer(-1);
      return;
    }
    if (e.key === 'Escape' && !sheetEl.hidden) closeSheet();
  });
  window.addEventListener('hashchange', function () { app.scrollTop = 0; window.scrollTo(0, 0); render(); });

  Store.on(function (evt) {
    if (evt.type === 'approved') toast('<b>' + (evt.points ? '+' + evt.points + ' points!' : 'Approved!') + '</b> ' + esc(evt.label), 'celebrate');
    if (evt.type === 'rejected') toast('<b>Not this time.</b> ' + esc(evt.label) + (evt.note ? ': ' + esc(evt.note) : '') + '. You can try again.', 'idle');
    if (evt.type === 'sent') toast('<b>Sent!</b> ' + (evt.late ? esc(evt.label) + ' finally went through. ' : '') + 'The jury is having a look.', 'wave');
    if (evt.type === 'queued') toast('<b>No signal?</b> No worries, your proof is saved on your phone and will send by itself.', 'idle');
    if (evt.type === 'error') toast('<b>Oops.</b> ' + esc(evt.message), 'idle');
    if (evt.type === 'me' && !Store.me()) { resetJoin(); if (!sheetEl.hidden) { sheetEl.hidden = true; sheetEl.innerHTML = ''; draft = null; } }
    if (sheetEl.hidden) render();
  });
  render();
})();
