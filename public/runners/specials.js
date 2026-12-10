/*
 * Lifeboard's background check for Coles specials, run by Capacitor's Background Runner in the
 * Android app every few hours, even while the app is closed. Plain JavaScript in its own small
 * engine: no imports, no DOM. Matching follows src/data/specials.ts (tests/specials-runner.test.ts
 * keeps the two in step).
 *
 * Events:
 * - "setWatch" (from the app): what to look for, where to ask, and what the app has already shown.
 * - "checkSpecials" (on the schedule): ask the service, and tell of anything new on special.
 */

var FILLER = ["and", "the", "of", "with", "in", "a", "an", "pack", "packs", "x", "coles"];
var KIND = ["ice", "cream", "creams", "icecream", "protein", "drink", "drinks", "snack", "snacks", "bar", "bars", "tub", "tubs", "bottle", "bottles", "flavour", "flavoured"];

function words(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(function (w) {
      return w && FILLER.indexOf(w) < 0 && !/^\d+(?:\.\d+)?[a-z]{0,3}$/.test(w);
    });
}

function alike(a, b) {
  if (a === b) return true;
  var short = a.length <= b.length ? a : b;
  var long = a.length <= b.length ? b : a;
  return short.length >= 3 && long.indexOf(short) === 0;
}

function isMatch(term, product) {
  var all = words(term);
  if (!all.length) return false;
  var core = all.filter(function (w) {
    return KIND.indexOf(w) < 0;
  });
  var want = core.length ? core : all;
  var have = words(product);
  var found = want.filter(function (w) {
    return have.some(function (h) {
      return alike(w, h);
    });
  }).length;
  if (want.length <= 2) return found === want.length;
  return found * 3 >= want.length * 2;
}

/** The new finds in an answer: [{ key, item }], each product once. */
function newFinds(answer, watch, told) {
  var out = [];
  (answer.terms || []).forEach(function (t) {
    var w = watch.filter(function (x) {
      return x.q === t.term;
    })[0];
    if (!w) return;
    (t.items || []).forEach(function (item) {
      var key = answer.week + ":" + item.id;
      if (!isMatch(w.term, item.name) || (w.not || []).indexOf(item.id) >= 0) return;
      if (told.indexOf(key) >= 0 || out.some(function (o) { return o.key === key; })) return;
      out.push({ key: key, item: item });
    });
  });
  return out;
}

function deal(item) {
  if (item.offer && !/^save\b/i.test(item.offer)) return item.offer;
  if (item.save) return "save $" + item.save.toFixed(2);
  if (item.was) return "was $" + item.was.toFixed(2);
  return item.offer || "on special";
}

function line(item) {
  return item.name + (item.size ? " " + item.size : "") + ": $" + item.price.toFixed(2) + ", " + deal(item);
}

/** A notification id that stays the same for the same finds. */
function idFor(text) {
  var h = 7;
  for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h) % 2000000000;
}

function read(key, fallback) {
  try {
    var v = CapacitorKV.get(key);
    return v && v.value ? JSON.parse(v.value) : fallback;
  } catch (e) {
    return fallback;
  }
}

function remember(told, keys) {
  var all = told.concat(keys.filter(function (k) { return told.indexOf(k) < 0; }));
  CapacitorKV.set("lifeboard.told", JSON.stringify(all.slice(-200)));
}

if (typeof addEventListener === "function") {
  addEventListener("setWatch", function (resolve, reject, args) {
    try {
      CapacitorKV.set("lifeboard.watch", JSON.stringify({ url: args.url, token: args.token, query: args.query, watch: args.watch }));
      remember(read("lifeboard.told", []), args.seen || []);
      resolve();
    } catch (e) {
      reject(e);
    }
  });

  addEventListener("checkSpecials", function (resolve, reject) {
    var cfg = read("lifeboard.watch", null);
    if (!cfg || !cfg.url || !cfg.token || !cfg.query || !cfg.watch || !cfg.watch.length) return resolve();
    // specials are the admin's: asked for with their sign-in
    fetch(cfg.url + "/specials?" + cfg.query, { headers: { Authorization: "Bearer " + cfg.token } })
      .then(function (res) {
        if (!res.ok) throw new Error("specials: " + res.status);
        return res.json();
      })
      .then(function (answer) {
        var told = read("lifeboard.told", []);
        var finds = newFinds(answer, cfg.watch, told);
        if (finds.length) {
          var keys = finds.map(function (f) { return f.key; });
          CapacitorNotifications.schedule([
            {
              id: idFor(keys.join(",")),
              title: finds.length === 1 ? "On special at Coles" : finds.length + " things on special at Coles",
              body: finds.map(function (f) { return line(f.item); }).join("\n"),
              largeBody: finds.map(function (f) { return line(f.item); }).join("\n"),
              scheduleAt: new Date(Date.now() + 1000),
              autoCancel: true,
            },
          ]);
          remember(told, keys);
        }
        resolve();
      })
      .catch(function (e) {
        console.warn(String(e));
        resolve();
      });
  });
}
