var API = "https://script.google.com/macros/s/AKfycbyvy4rr5S4WbUSzsEEkCHTgm7WxB7iks2QOg5fqBseTmJgpwkk6ENIXUBJ4VrCHWR-zmA/exec";

var MILESTONE = "2026-11-18";
var END = "2026-12-31";
var START = null; // Set from the sheet once loaded.

var CHAPTER = "HUDA";
var DISTRICT = "Sector 19";

var members = [];
var logs = [];
var visits = [];

var $ = function (id) { return document.getElementById(id); };

/* ---------- time helpers ---------- */

function pad(n) { return n < 10 ? "0" + n : "" + n; }

function ymd(d) {
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
}

function parseYmd(s) {
  var p = String(s).split("-");
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
}

function istToday() {
  return ymd(new Date(Date.now() + 19800000));
}

function addDays(s, n) {
  var d = parseYmd(s);
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
}

function daysBetween(a, b) {
  return Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
}

var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(s) {
  var d = parseYmd(s);
  return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()];
}

function hm(minutes) {
  var m = Math.round(minutes);
  if (m <= 0) return "0h";
  var h = Math.floor(m / 60);
  var r = m % 60;
  if (h === 0) return r + "m";
  if (r === 0) return h + "h";
  return h + "h " + r + "m";
}

/* ---------- derived numbers ---------- */

function inCampaign(day) {
  if (!START) return false;
  return day >= START && day <= END;
}

function totalsByMember() {
  var out = Object.create(null);
  for (var i = 0; i < logs.length; i++) {
    var l = logs[i];
    if (!inCampaign(l.day)) continue;
    if (!out[l.name]) out[l.name] = { milestone: 0, added: 0 };
    var period = l.day <= MILESTONE ? "milestone" : "added";
    out[l.name][period] += l.minutes;
  }
  return out;
}

function memberTotal(entry) {
  return entry ? entry.milestone + entry.added : 0;
}

function totalsByDay() {
  var out = {};
  for (var i = 0; i < logs.length; i++) {
    var l = logs[i];
    if (!inCampaign(l.day)) continue;
    out[l.day] = (out[l.day] || 0) + l.minutes;
  }
  return out;
}

function campaignVisits() {
  var out = [];
  for (var i = 0; i < visits.length; i++) {
    if (inCampaign(visits[i].day)) out.push(visits[i]);
  }
  return out;
}

function visitsByMember() {
  var map = {};
  var vs = campaignVisits();
  for (var i = 0; i < vs.length; i++) {
    var v = vs[i];
    if (!map[v.visitor]) map[v.visitor] = [];
    if (!map[v.visited]) map[v.visited] = [];
    map[v.visitor].push({ name: v.visited, cls: "visited" });
    map[v.visited].push({ name: v.visitor, cls: "visitedby" });
  }
  return map;
}

function daysLeft() {
  var t = istToday();
  if (START && t < START) t = START;
  if (t > END) return 0;
  return daysBetween(t, END) + 1;
}

/* ---------- rendering ---------- */

function updateStartNotes() {
  var hasCampaign = START && START <= END;
  $("startNote").textContent = hasCampaign
    ? "Counting from " + shortDate(START) + " through " + shortDate(END) + " 2026"
    : "No campaign start date yet";
  $("dailyStartNote").textContent = hasCampaign
    ? "Counting from " + shortDate(START)
    : "No data yet";
}

function renderMine(per) {
  var me = $("who").value;
  $("mine").textContent = hm(me && me !== "__new" ? memberTotal(per[me]) : 0);
}

function renderStats(per) {
  var milestone = 0;
  var added = 0;
  Object.keys(per).forEach(function (name) {
    milestone += per[name].milestone;
    added += per[name].added;
  });

  renderMine(per);
  $("district").textContent = hm(milestone + added);
  $("milestone").textContent = hm(milestone);
  $("added").textContent = hm(added);
  $("daysleft").textContent = daysLeft();
  var countedVisits = campaignVisits();
  var milestoneVisits = countedVisits.filter(function (visit) { return visit.day <= MILESTONE; });
  $("districtvisits").textContent = countedVisits.length * 2;
  $("visitMilestone").textContent = milestoneVisits.length * 2 + " through Nov 18";
}

function renderMembers(per) {
  var names = members.filter(function (n) { return memberTotal(per[n]) > 0; });
  names.sort(function (a, b) { return memberTotal(per[b]) - memberTotal(per[a]); });

  if (!names.length) {
    $("members").innerHTML = '<p class="empty">No daimoku logged yet.</p>';
    return;
  }

  var max = memberTotal(per[names[0]]);
  var html = "";
  for (var i = 0; i < names.length; i++) {
    var n = names[i];
    var entry = per[n];
    var throughNov18 = hm(entry.milestone);
    var addedThroughDec31 = hm(entry.added);
    var label = throughNov18 + " through Nov 18. " + addedThroughDec31 + " from Nov 19 through Dec 31.";
    html += '<div class="row">'
      + '<span class="name" title="' + esc(n) + '">' + esc(n) + "</span>"
      + '<span class="member-periods">'
      + '<span class="track" role="img" aria-label="' + label + '">'
      + '<span class="period-milestone" style="width:' + (entry.milestone / max * 100) + '%"></span>'
      + '<span class="period-added" style="width:' + (entry.added / max * 100) + '%"></span>'
      + "</span>"
      + '<span class="period-values" aria-hidden="true">'
      + '<span class="milestone-value">' + throughNov18 + "</span>"
      + '<span class="added-value">' + addedThroughDec31 + "</span>"
      + "</span></span>"
      + '<span class="val">' + hm(memberTotal(entry)) + "</span>"
      + "</div>";
  }
  $("members").innerHTML = html;
}

function renderVisits() {
  var map = visitsByMember();
  var names = Object.keys(map);
  names.sort(function (a, b) { return map[b].length - map[a].length || a.localeCompare(b); });

  if (!names.length) {
    $("visits").innerHTML = '<p class="empty">No home visits logged yet.</p>';
    return;
  }

  var html = "";
  for (var i = 0; i < names.length; i++) {
    var n = names[i];
    var chips = map[n];
    var chipHtml = "";
    for (var j = 0; j < chips.length; j++) {
      var c = chips[j];
      var cls = c.cls === "visited" ? "chip-visited" : "chip-visitedby";
      chipHtml += '<span class="chip ' + cls + '">' + esc(c.name) + "</span>";
    }
    html += '<div class="vrow">'
      + '<span class="name" title="' + esc(n) + '">' + esc(n) + "</span>"
      + '<span class="chips">' + chipHtml + "</span>"
      + "</div>";
  }
  $("visits").innerHTML = html;
}

function renderDaily() {
  var today = istToday();
  var last = today > END ? END : today;
  if (!START || START > last) {
    $("daily").innerHTML = "";
    $("dates").innerHTML = "";
    $("ymax").textContent = "0h";
    $("ymid").textContent = "0h";
    return;
  }

  var byDay = totalsByDay();
  var days = [];
  for (var d = START; d <= last; d = addDays(d, 1)) {
    days.push(d);
  }

  var max = 0;
  for (var i = 0; i < days.length; i++) {
    var v = byDay[days[i]] || 0;
    if (v > max) max = v;
  }

  $("ymax").textContent = hm(max);
  $("ymid").textContent = hm(max / 2);

  var step = Math.max(1, Math.ceil(days.length / 5));
  var bars = "", dates = "";

  for (var j = 0; j < days.length; j++) {
    var mins = byDay[days[j]] || 0;
    var h = max > 0 ? Math.max(2, Math.round((mins / max) * 104)) : 2;
    bars += '<div style="height:' + h + 'px" title="' + shortDate(days[j]) + ": " + hm(mins) + '"></div>';
    dates += "<div>" + (j % step === 0 ? shortDate(days[j]) : "") + "</div>";
  }

  $("daily").innerHTML = bars;
  $("dates").innerHTML = dates;
}

function renderToday() {
  var me = $("who").value;
  var t = istToday();
  if (!me || me === "__new") { $("today").textContent = ""; return; }

  var mine = logs.filter(function (l) { return l.name === me && l.day === t; });
  if (!mine.length) { $("today").textContent = "Nothing logged today yet."; return; }

  var sum = 0, parts = [];
  for (var i = 0; i < mine.length; i++) {
    sum += mine[i].minutes;
    parts.push(hm(mine[i].minutes));
  }
  $("today").textContent = "Today: " + parts.join(" + ") + (mine.length > 1 ? " = " + hm(sum) : "");
}

function renderAll() {
  var per = totalsByMember();
  renderStats(per);
  renderMembers(per);
  renderVisits();
  renderDaily();
  renderToday();
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

/* ---------- dropdowns ---------- */

function optionsHtml(extraLabel) {
  var sorted = members.slice().sort(function (a, b) { return a.localeCompare(b); });
  var html = "";
  for (var i = 0; i < sorted.length; i++) {
    html += '<option value="' + esc(sorted[i]) + '">' + esc(sorted[i]) + "</option>";
  }
  html += '<option value="__new">' + extraLabel + "</option>";
  return html;
}

function storageKey() {
  return "daimokuMember:" + CHAPTER + ":" + DISTRICT;
}

function fillSelect(keep) {
  var sel = $("who");
  sel.innerHTML = '<option value="">Select your name</option>' + optionsHtml("+ Add new member");
  var want = keep || localStorage.getItem(storageKey()) || "";
  if (want && members.indexOf(want) !== -1) sel.value = want;
  onWhoChange();
}

function fillVisitSelects(keepVisitor) {
  var vwho = $("vwho");
  vwho.innerHTML = '<option value="">Select your name</option>' + optionsHtml("+ Add new member");
  var want = keepVisitor || localStorage.getItem(storageKey()) || "";
  if (want && members.indexOf(want) !== -1) vwho.value = want;

  var vvisited = $("vvisited");
  vvisited.innerHTML = '<option value="">Select a name</option>' + optionsHtml("+ Add new person");

  onVwhoChange();
  onVvisitedChange();
}

function onWhoChange() {
  var v = $("who").value;
  $("newbox").hidden = v !== "__new";
  if (v && v !== "__new") localStorage.setItem(storageKey(), v);
  renderMine(totalsByMember());
  renderToday();
}

function onVwhoChange() {
  $("vnewbox").hidden = $("vwho").value !== "__new";
}

function onVvisitedChange() {
  $("vnewbox2").hidden = $("vvisited").value !== "__new";
}

/* ---------- network ---------- */

function load() {
  var url = API + "?chapter=" + encodeURIComponent(CHAPTER)
    + "&district=" + encodeURIComponent(DISTRICT)
    + "&t=" + Date.now();

  return fetch(url)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (!data.ok) throw new Error(data.error || "Could not load");
      members = data.members || [];
      logs = data.logs || [];
      visits = data.visits || [];
      START = data.start || null;
      updateStartNotes();
      fillSelect();
      fillVisitSelects();
      renderAll();
    })
    .catch(function (err) {
      $("members").innerHTML = '<p class="empty">Could not load the Sector 19 tracker. Refresh the page to try again.</p>';
      $("visits").innerHTML = "";
      console.error(err);
    });
}

function send(payload) {
  payload.chapter = CHAPTER;
  payload.district = DISTRICT;
  return fetch(API, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  }).then(function (r) { return r.json(); });
}

/* ---------- daimoku form ---------- */

$("who").addEventListener("change", onWhoChange);

$("minutes").addEventListener("input", function () {
  var n = parseInt(this.value, 10);
  $("live").textContent = n > 0 ? "That is " + hm(n) : "Enter minutes only.";
});

$("submit").addEventListener("click", function () {
  var btn = this;
  var sel = $("who").value;
  var raw = $("minutes").value;
  var mins = Math.round(parseFloat(raw));
  var msg = $("msg");

  msg.className = "msg";

  if (!sel) { fail("Select your name first."); return; }
  if (sel === "__new" && !$("newname").value.trim()) { fail("Enter your name first."); return; }
  if (!raw || isNaN(mins) || mins <= 0) { fail("Enter minutes as a whole number."); return; }
  if (mins > 1440) { fail("That is more than 24 hours. Check the number."); return; }

  btn.disabled = true;
  msg.textContent = "Saving…";

  var name = sel === "__new" ? $("newname").value.trim() : sel;
  var action = sel === "__new" ? "addAndLog" : "log";

  send({ action: action, name: name, minutes: mins })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || "Could not save");
      $("minutes").value = "";
      $("newname").value = "";
      $("live").textContent = "Enter minutes only.";
      localStorage.setItem(storageKey(), name);
      return load().then(function () {
        $("who").value = name;
        onWhoChange();
        var t = istToday();
        var got = 0;
        for (var i = 0; i < logs.length; i++) {
          if (logs[i].name === name && logs[i].day === t) got += logs[i].minutes;
        }
        if (got > 0) {
          msg.className = "msg";
          msg.textContent = "Saved. " + hm(got) + " logged today.";
        } else {
          msg.className = "msg bad";
          msg.textContent = "Saved to the sheet but not showing yet. Refresh in a moment.";
        }
      });
    })
    .catch(function (err) {
      fail("Could not save. Try again.");
      console.error(err);
    })
    .then(function () { btn.disabled = false; });

  function fail(text) {
    msg.className = "msg bad";
    msg.textContent = text;
  }
});

/* ---------- home visit form ---------- */

$("vwho").addEventListener("change", onVwhoChange);
$("vvisited").addEventListener("change", onVvisitedChange);

$("vsubmit").addEventListener("click", function () {
  var btn = this;
  var vsel = $("vwho").value;
  var wsel = $("vvisited").value;
  var msg = $("vmsg");

  msg.className = "msg";

  if (!vsel) { fail("Select your name first."); return; }
  if (vsel === "__new" && !$("vnewname").value.trim()) { fail("Enter your name first."); return; }
  if (!wsel) { fail("Select who you visited."); return; }
  if (wsel === "__new" && !$("vnewname2").value.trim()) { fail("Enter their name first."); return; }

  var visitor = vsel === "__new" ? $("vnewname").value.trim() : vsel;
  var visited = wsel === "__new" ? $("vnewname2").value.trim() : wsel;

  if (visitor.toLowerCase() === visited.toLowerCase()) {
    fail("You visited yourself? Pick two different people.");
    return;
  }

  btn.disabled = true;
  msg.textContent = "Saving…";

  send({ action: "visit", visitor: visitor, visited: visited })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || "Could not save");
      $("vnewname").value = "";
      $("vnewname2").value = "";
      localStorage.setItem(storageKey(), visitor);
      return load().then(function () {
        $("who").value = visitor;
        onWhoChange();
        $("vwho").value = visitor;
        onVwhoChange();
        msg.className = "msg";
        msg.textContent = "Logged: " + visitor + " visited " + visited + ".";
      });
    })
    .catch(function (err) {
      fail("Could not save. Try again.");
      console.error(err);
    })
    .then(function () { btn.disabled = false; });

  function fail(text) {
    msg.className = "msg bad";
    msg.textContent = text;
  }
});

load();
