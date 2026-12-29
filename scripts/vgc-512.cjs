// From the repository root with dev:win running. Only bofftest is allowed.
// Creates persistent synthetic participants and a tournament. Temporary organizer
// permissions are removed in finally. Exit 1 for correctness, 2 for latency.
"use strict";
async function run() {
  if (!process.argv.includes("--bofftest"))
    throw Error("Explicit --bofftest required");
  const env = (f) =>
      require("util").parseEnv(require("fs").readFileSync(f, "utf8")),
    a = env("apps/api/.env"),
    w = env("apps/web/.env.development.local"),
    api = w.NEXT_PUBLIC_API,
    base = "http://localhost:3000";
  if (
    a.DB_NAME !== "bofftest" ||
    a.DB_HOST !== "127.0.0.1" ||
    api !== "http://localhost:34301"
  )
    throw Error("target");
  const mysql = require("mysql2/promise");
  const db = await mysql.createConnection({
    host: a.DB_HOST,
    port: +a.DB_PORT,
    user: a.DB_USER,
    password: a.DB_PASSWORD,
    database: a.DB_NAME,
  });
  const q = async (sql, v = []) => (await db.execute(sql, v))[0];
  try {
    const [[check]] = await db.query("select database() as db");
    if (check.db !== "bofftest") throw Error("Unexpected database");
    if (a.DISCORD_WEBHOOK_URL || a.TOURNAMENTS_DISCORD_WEBHOOK_URL)
      throw Error("webhook");
    const http = require("node:http"),
      rulesTest = process.argv.includes("--rules"),
      N = rulesTest ? 4 : 512,
      clients = Array.from({ length: N }, (_, i) => ({
        i,
        agent: new http.Agent({ keepAlive: true, maxSockets: 1 }),
      }));
    const assert = require("node:assert/strict"),
      slug = "qavgc" + Date.now().toString(36),
      pw = require("crypto").randomBytes(20).toString("hex") + "Z!",
      adminPassword = require("crypto").randomBytes(24).toString("hex") + "Z!",
      hash = await require("bcrypt").hash(pw, 10),
      users = [],
      browser = await require("@playwright/test").chromium.launch(),
      sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let id;
    console.log(slug);
    try {
      for (let i = 0; i < 1; i++) {
        let name = slug + i;
        users.push(
          (
            await q(
              "insert into boffmedia_users(username,email,password,email_verified) values(?,?,?,1)",
              [
                name,
                name + "@example.invalid",
                await require("bcrypt").hash(adminPassword, 10),
              ],
            )
          ).insertId,
        );
      }
      await q(
        "insert into boffmedia_user_roles(user_id,role_id) select ?,id from boffmedia_roles where name=?",
        [users[0], rulesTest ? "BOFF_ADMIN_CONTENT" : "BOFF_ADMIN"],
      );
      await db.query(
        "insert into boffmedia_users(username,email,password,email_verified) values ?",
        [
          clients.map(({ i }) => [
            slug + (i + 1),
            slug + (i + 1) + "@example.invalid",
            hash,
            1,
          ]),
        ],
      );
      async function login(i) {
        const page = await browser.newPage({
          viewport: { width: i ? 360 : 390, height: 800 },
          isMobile: true,
          hasTouch: true,
          locale: "es-ES",
        });
        page.setDefaultTimeout(45000);
        page.on("pageerror", (e) =>
          console.log("UI", i, e.message.slice(0, 120)),
        );
        page.on("dialog", (d) => d.accept());
        const csrfToken = (
          await (await page.request.get(base + "/api/auth/csrf")).json()
        ).csrfToken;
        const auth = await page.request.post(
          base + "/api/auth/callback/boffmedia",
          {
            form: {
              csrfToken,
              username: slug + i,
              password: i === 0 ? adminPassword : pw,
              json: "true",
              callbackUrl: base,
            },
          },
        );
        console.log(
          "auth",
          auth.status(),
          new URL((await auth.json()).url, base).searchParams.get("error"),
        );
        let session = await (
          await page.request.get(base + "/api/auth/session")
        ).json();
        if (session.user?.twoFactorPending) {
          const enrol = async (path, data) => {
            const r = await page.request.post(
              api + "/auth/2fa/challenge/enroll/" + path,
              {
                headers: {
                  Authorization: "Bearer " + session.user.challengeToken,
                },
                data,
              },
            );
            if (!r.ok()) throw Error("MFA " + r.status());
            return (await r.json()).data;
          };
          const { secret } = await enrol("start", {});
          const { access_token, refresh_token, user } = await enrol("confirm", {
            code: require("otplib").authenticator.generate(secret),
          });
          session = await (
            await page.request.post(base + "/api/auth/session", {
              data: {
                csrfToken,
                data: { twoFactor: { access_token, refresh_token, user } },
              },
            })
          ).json();
        }
        assert(session.user?.accessToken);
        console.log("login", i, session.user.roles);
        const call = async (
          path = "",
          data,
          method = data ? "POST" : "GET",
          bad = 0,
        ) => {
          let r = await page.request.fetch(api + "/tournaments" + path, {
            timeout: 180000,
            method,
            headers: { Authorization: "Bearer " + session.user.accessToken },
            data,
          });
          let obj = await r.json();
          if (bad) {
            assert.equal(r.status(), bad);
            return;
          }
          if (!r.ok() || obj.success === false)
            throw Error(
              path + " " + r.status() + " " + "organizer request failed",
            );
          return obj.data ?? obj;
        };
        return { page, call };
      }
      const { call: org, page: desk } = await login(0);
      const formats = await org("/vgc/regulations");
      assert(formats.length > 0);
      const tn = await org("", {
        name: (rulesTest ? "VGC BO3 Swiss tie " : "VGC Top Cut 512 ") + slug,
        slug,
        format: "single",
        bestOf: 3,
        maxParticipants: N,
        teamsheetRequired: true,
        vgcRegulation: formats[0].id,
        registrationOpen: true,
        checkInOpen: true,
        phases: rulesTest
          ? [
              {
                name: "Swiss",
                format: "swiss",
                rounds: 1,
                advanceType: "top_n",
                advanceCount: 2,
                tiebreakProfile: "resistance",
                bestOf: 3,
              },
              { name: "Final", format: "single", bestOf: 3 },
            ]
          : undefined,
        ...(!rulesTest && {
          vgcDays: 2,
          gameId: 3,
          vgcCircuit: "QA " + slug,
          vgcDivision: "masters",
          vgcSeason: 2027,
          vgcTier: "regional",
        }),
      });
      id = tn.id;
      console.log("created", id, tn.status, tn.phases?.length);
      assert(id);
      if (!rulesTest) {
        assert.equal(tn.vgcDays, 2);
        assert.equal(tn.phases[0].rounds, 8);
        assert.equal(tn.phases[1].rounds, 3);
      }
      const run = (path, data = {}, method = "POST", bad) =>
        org("/" + id + path, data, method, bad);
      if (tn.status !== "registration")
        await run("/status", { status: "registration" });
      let measuring = false;
      const spans = {};
      let reused = 0,
        opened = 0;
      const freed = new WeakMap();
      const sockets = new Set();
      let peak = 0;
      function request(c, path, data, method = data ? "POST" : "GET") {
        return new Promise((resolve) => {
          const start = Date.now();
          const body = data ? JSON.stringify(data) : "";
          const staged = c.gate;
          let sent = false;
          let req = http.request(
            api + path,
            {
              agent: c.agent,
              family: c.i % 2 ? 4 : 6,
              method,
              headers: {
                ...(c.token ? { Authorization: "Bearer " + c.token } : {}),
                ...(data
                  ? {
                      "content-type": "application/json",
                      "content-length": Buffer.byteLength(body),
                    }
                  : {}),
              },
            },
            (r) => {
              if (r.statusCode >= 400)
                console.log("HTTP", r.statusCode, path, req.reusedSocket);
              const [queued, guards, handler] = Array.from(
                (r.headers["server-timing"] || "").matchAll(/dur=([0-9.]+)/g),
                (m) => Number(m[1]),
              );
              let str = "";
              r.on("data", (x) => (str += x));
              r.on("end", () => {
                let obj;
                try {
                  obj = JSON.parse(str);
                } catch {}
                const end = Date.now();
                const timing = { queued, guards, handler, t: end - start };
                const rec = {
                  c,
                  queued,
                  timing,
                  status: r.statusCode,
                  end,
                  t: end - start,
                  data: obj?.data ?? obj,
                };
                const tag =
                  path === "/notifications"
                    ? "inbox"
                    : path.endsWith("/unread-count")
                      ? "unread"
                      : path.endsWith("/confirm")
                        ? "confirm"
                        : path.endsWith("/propose")
                          ? "propose"
                          : null;
                if (tag && measuring) (spans[tag] ??= []).push(timing);
                resolve(rec);
              });
              r.on("aborted", () =>
                console.log("aborted", path, req.reusedSocket),
              );
              r.on("aborted", () =>
                resolve({
                  c,
                  status: 0,
                  end: Date.now(),
                  t: Date.now() - start,
                }),
              );
            },
          );
          req.on("socket", (s) => {
            if (!sockets.has(s)) {
              sockets.add(s);
              s.on("close", () => sockets.delete(s));
              s.on("connect", () => {
                peak = Math.max(
                  peak,
                  [...sockets].filter((x) => !x.connecting && !x.destroyed)
                    .length,
                );
              });
            }
          });
          req.on("error", (e) =>
            console.log(
              "transport",
              path,
              e.code,
              e.syscall,
              req.reusedSocket,
              Date.now() - start,
              "age",
              start - freed.get(req.socket),
            ),
          );
          req.on("error", (e) => {
            if (
              staged &&
              !sent &&
              e.code === "EADDRINUSE" &&
              e.syscall === "connect" &&
              !c.portRetried
            ) {
              c.portRetried = true;
              c.gate = staged;
              console.log("reopen before send", c.i);
              resolve(request(c, path, data, method));
              return;
            }
            resolve({
              c,
              status: e.code,
              end: Date.now(),
              t: Date.now() - start,
            });
          });
          req.setTimeout(150000, () => req.destroy());
          if (c.gate) {
            req.on("socket", (s) => {
              if (typeof reused !== "undefined") {
                if (req.reusedSocket) reused++;
                else opened++;
              }
            });
            const gate = c.gate;
            delete c.gate;
            gate.then(() => {
              sent = true;
              if (!req.destroyed) req.end(body);
            });
          } else req.end(body);
        });
      }
      const lag = require("node:perf_hooks").monitorEventLoopDelay({
        resolution: 10,
      });
      lag.enable();
      async function wave(label, list, fn, limit = list.length) {
        let t = Date.now(),
          i = 0,
          rs = [];
        if (list.length === limit && limit >= 128) {
          let unlock;
          const gate = new Promise((r) => (unlock = r));
          const jobs = [];
          peak = 0;
          for (let j = 0; j < list.length; j += 16) {
            for (const c of list.slice(j, j + 16)) {
              c.gate = gate;
              jobs.push(fn(c));
            }
            await sleep(32);
          }
          await sleep(180);
          console.log(
            "connected",
            label,
            [...sockets].filter((x) => !x.connecting && !x.destroyed).length,
          );
          t = Date.now();
          lag.reset();
          unlock();
          rs = await Promise.all(jobs);
          const max = (key) =>
            Math.round(Math.max(...rs.map((r) => r.timing?.[key] || 0)));
          console.log(
            "wave-ms",
            label,
            "clientLag",
            Math.round(lag.max / 1e6),
            "guard",
            max("guards"),
            "handler",
            max("handler"),
          );
          for (let r of rs) {
            r.t = r.end - t;
            if (r.timing) r.timing.t = r.t;
          }
          i = list.length;
        }
        await Promise.all(
          Array.from({ length: limit }, async () => {
            while (i < list.length) {
              const c = list[i++];
              rs.push(await fn(c));
            }
          }),
        );
        let ms = rs.map((r) => r.t).sort((a, b) => a - b);
        // Measure from the same release barrier as match writes, through
        // receipt of the full response. Continue the tournament after a miss.
        if (["register", "sheets", "resubmit", "checkin"].includes(label)) {
          const slow = ms.filter((elapsed) => elapsed >= 1000).length;
          if (slow) {
            console.log("entry latency threshold", label, slow);
            process.exitCode = 2;
          }
        }
        let counts = {};
        for (let r of rs) counts[r.status] = (counts[r.status] || 0) + 1;
        console.log(
          label,
          JSON.stringify(counts),
          "duration",
          Date.now() - t,
          "p50/95/max",
          ...[0.5, 0.95, 1].map((n) => ms[Math.ceil(n * ms.length) - 1]),
          "peak",
          peak,
        );
        return rs;
      }
      const loginResults = await wave(
        "login",
        clients,
        (c) =>
          request(c, "/auth/login", {
            username: slug + (c.i + 1),
            password: pw,
          }),
        12,
      );
      for (let r of loginResults) {
        assert(r.data?.access_token, "login failed");
        r.c.token = r.data.access_token;
        r.c.refresh = r.data.refresh_token;
        assert(r.c.refresh);
        r.c.uid = r.data.user.id;
      }
      const path = "/tournaments/" + id;
      for (let c of clients) {
        c.agent.destroy();
        c.agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
      }
      const stats = async () =>
        console.log(
          "db",
          await q(
            "select count(*) n,count(distinct user_id) users,count(teamsheet) sheets,count(checked_in_at) ready from boffmedia_tournament_participants where tournament_id=?",
            [id],
          ),
        );
      const read = (c) => request(c, "/notifications/unread-count");
      for (let size of [32, 128]) {
        let r = await wave("warm" + size, clients.slice(0, size), read);
        if (r.every((x) => x.status >= 500)) throw Error("down");
        await sleep(1300);
      }
      for (const c of clients) {
        c.agent.destroy();
        c.agent = new http.Agent({
          keepAlive: true,
          maxSockets: 1,
          timeout: 2800,
        });
        c.agent.on("free", (s) => freed.set(s, Date.now()));
      }
      const active = new Set(),
        bg = [],
        pool = new http.Agent({
          keepAlive: true,
          maxSockets: 32,
          timeout: 2500,
        }),
        epoch = Date.now();
      let ptr = 0;
      pool.on("free", (s) => freed.set(s, Date.now()));
      const poll = setInterval(() => {
        if (active.size > 16) return;
        for (let i = 0; i < 16; i++) {
          const c = clients[ptr++ % N];
          const job = read({ token: c.token, agent: pool }).then((r) => {
            bg.push([r.status, r.t]);
            active.delete(job);
          });
          active.add(job);
        }
      }, 1000);
      try {
        measuring = true;
        peak = 0;
        const reg = await wave("register", clients, (c) =>
          request(c, path + "/register", {}),
        );
        await stats();
        if (reg.filter((r) => r.status === 201).length !== N)
          throw Error("not registered");
        assert.equal(new Set(reg.map((r) => r.data.id)).size, N);
        for (const r of reg)
          assert.equal(r.data.name, slug + (r.c.i + 1));
        const sheet = [
          "Pikachu",
          "Gengar",
          "Dragonite",
          "Raichu",
          "Charizard",
          "Venusaur",
        ].map((name, i) => ({
          name,
          slot: i + 1,
          ability: [
            "Static",
            "Cursed Body",
            "Inner Focus",
            "Static",
            "Blaze",
            "Overgrow",
          ][i],
          moves: ["Protect"],
          item: "Leftovers",
        }));
        const send = async (label, cs, fn) => {
          const rs = await wave(label, cs, fn);
          await stats();
          if (!rs.every((r) => r.status >= 200 && r.status < 300))
            throw Error("failed " + label);
          return rs;
        };
        // Exercise 512 distinct slot orders without changing the six species.
        function teamFor(i) {
          if (!i) return sheet;
          const pool = sheet.map(({ item, ...mon }) => mon);
          return sheet.map((_, slot) => {
            const index = i % pool.length;
            i = Math.floor(i / pool.length);
            return { ...pool.splice(index, 1)[0], slot: slot + 1 };
          });
        }
        const savedSheets = await send("sheets", clients, (c) =>
          request(
            c,
            path + "/teamsheet",
            { mons: teamFor(c.i) },
            "PUT",
          ),
        );
        assert(
          savedSheets.every((r) => Array.isArray(r.data.warnings)),
          "regulation review",
        );
        assert(
          savedSheets.some((r) =>
            r.data.warnings.some((w) => w.includes("Duplicate item")),
          ),
        );
        const submitted = await q(
          "select user_id,teamsheet from boffmedia_tournament_participants where tournament_id=?",
          [id],
        );
        const orders = new Map(submitted.map((p) => [+p.user_id, JSON.parse(p.teamsheet).map(m => m.name)]));
        for (const c of clients)
          assert.deepEqual(orders.get(+c.uid), teamFor(c.i).map(m => m.name));
        console.log("verified sheet orders", orders.size);
        await send("checkin", clients, (c) =>
          request(c, path + "/checkin", {}),
        );
        if (process.argv.includes("--entry-only")) {
          // A second submission must also succeed when nothing changed.
          await send("resubmit", clients, (c) =>
            request(c, path + "/teamsheet", { mons: teamFor(c.i) }, "PUT"),
          );
          return;
        }
        const inboxTimes = [],
          inboxWait = [],
          detailChecks = [],
          flip = (s) => s.replace(/[WL]/g, (x) => (x === "W" ? "L" : "W"));
        const byUid = new Map(clients.map((c) => [+c.uid, c]));
        if (rulesTest) {
          await org(
            "/" + id,
            {
              vgcTier: "regional",
              vgcCircuit: "Forbidden",
              vgcSeason: 2027,
              vgcDivision: "masters",
            },
            "PATCH",
            403,
          );
          const ready = () =>
            q(
              "select m.id,a.user_id a,b.user_id b from boffmedia_tournament_matches m join boffmedia_tournament_participants a on a.id=m.top_participant_id join boffmedia_tournament_participants b on b.id=m.bot_participant_id where m.tournament_id=? and m.status='ready' order by m.id",
              [id],
            );
          async function settle(m, invalid, games) {
            const url = path + "/matches/" + m.id;
            const a = byUid.get(m.a),
              b = byUid.get(m.b);
            assert.equal(
              (await request(a, url + "/propose", { games: invalid })).status,
              400,
            );
            assert.equal(
              (await request(a, url + "/propose", { games })).status,
              201,
            );
            if (process.argv.includes("--desk") && games === "WLTT") {
              await desk.goto(base + "/admin?section=tournaments&manage=" + slug, {
                waitUntil: "domcontentloaded",
                timeout: 90000,
              });
              const link = desk.locator('a[href="/torneos/' + slug + '/partida/' + m.id + '"]');
              await link.first().waitFor({ state: "visible", timeout: 45000 });
              for (const width of [390, 1440]) {
                await desk.setViewportSize({ width, height: 900 });
                const size = await desk.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
                console.log("organizer pending", width, size);
                assert(size[1] <= size[0]);
              }
            }
            const view = await request(
              b,
              "/tournaments/" + slug + "/matches/" + m.id,
            );
            assert.equal(view.data.proposal.games, flip(games));
            assert.equal(
              (await request(b, url + "/confirm", { accept: true })).status,
              201,
            );
            return org("/" + slug + "/broadcast/" + m.id);
          }
          await run("/generate", { onlyCheckedIn: true });
          const tables = await ready();
          assert.equal(tables.length, 2);
          const tie = await settle(tables[0], "WLT", "WLTT");
          assert.equal(tie.winner, null);
          assert.deepEqual([tie.topScore, tie.botScore], [1, 1]);
          const win = await settle(tables[1], "TWWT", "TWT");
          assert.equal(win.winner, "top");
          await run("/advance");
          const [final] = await ready();
          const result = await settle(final, "WLTT", "WLTTW");
          assert.equal(result.winner, "top");
          const record = await request(
            byUid.get(tables[0].a),
            "/tournaments/mine/record",
          );
          assert.equal(
            record.data.find((row) => row.tournamentId === id).draws,
            1,
          );
          console.log("BO3 Swiss tie, cut sudden death and record OK");
          return;
        }
        let total = 0,
          stages = 0;
        const queues = [],
          other = [],
          day1 = [],
          ct = [],
          pt = [],
          ct1 = [];
        const percs = (xs) =>
          [0.5, 0.95, 1].map(
            (n) => xs.sort((a, b) => a - b)[Math.ceil(xs.length * n) - 1],
          );
        const rotations = [],
          renewed = new Set();
        let renewedP = 0,
          renewedC = 0;
        async function rotate(cs) {
          const subset = cs.map((c) => ({
            c,
            agent: new http.Agent({ keepAlive: true, maxSockets: 1 }),
          }));
          try {
            const results = await wave(
              "refresh",
              subset,
              (item) =>
                request(item, "/auth/refresh", {
                  refresh_token: item.c.refresh,
                }),
              8,
            );
            for (const { data, status, c: item, t } of results) {
              const c = item.c;
              assert(status === 201 || status === 200, "refresh " + status);
              assert(
                data.access_token &&
                  data.refresh_token &&
                  data.access_token !== c.token &&
                  data.refresh_token !== c.refresh &&
                  data.user.id === c.uid,
                "rotation",
              );
              c.token = data.access_token;
              c.refresh = data.refresh_token;
              renewed.add(c.uid);
              rotations.push(t);
            }
          } finally {
            subset.forEach((i) => i.agent.destroy());
          }
        }
        const playRound = async (label) => {
          if (process.argv.includes("--refresh") && label === "D1R6")
            await rotate(clients);
          const matches = await q(
            "select m.id,a.user_id a,b.user_id b from boffmedia_tournament_matches m join boffmedia_tournament_participants a on a.id=m.top_participant_id join boffmedia_tournament_participants b on b.id=m.bot_participant_id where m.tournament_id=? and m.status='ready' order by m.id",
            [id],
          );
          assert(matches.length, "no ready " + label);
          for (const c of clients) {
            c.mid = null;
            c.top = false;
          }
          for (const m of matches) {
            const a = byUid.get(m.a),
              b = byUid.get(m.b);
            assert(a && b && !a.mid && !b.mid);
            a.mid = b.mid = m.id;
            a.top = m.id % 2 === 0;
            b.top = !a.top;
            const topGames =
              m.id % 3 === 0
                ? m.id % 5 < 2
                  ? "LL"
                  : "LWL"
                : m.id % 5 < 2
                  ? "WW"
                  : "WLW";
            a.games = topGames;
            b.games = flip(topGames);
            a.side = "top";
            b.side = "bot";
          }
          console.log(
            "round",
            label,
            matches.length,
            "bg",
            bg.length,
            "elapsed",
            Date.now() - epoch,
          );
          const burst = async (propose) => {
            const rs = await send(
              label + (propose ? "P" : "C"),
              clients,
              (c) =>
                c.mid && c.top === propose
                  ? request(
                      c,
                      path +
                        "/matches/" +
                        c.mid +
                        (propose ? "/propose" : "/confirm"),
                      propose ? { games: c.games } : { accept: true },
                    )
                  : request(c, "/notifications"),
            );
            const boxes = rs.filter((r) => !r.c.mid || r.c.top !== propose);
            for (const r of boxes) {
              assert(
                r.data.every((n) => n.userId === r.c.uid),
                "inbox isolation",
              );
              inboxTimes.push(r.t);
              inboxWait.push(r.queued);
            }
            console.log(
              "boxes",
              label,
              propose ? "P" : "C",
              boxes.length,
              percs(boxes.map((r) => r.t)),
              percs(boxes.map((r) => r.queued)),
            );
            if (label.startsWith("cut") && !propose)
              console.log(
                "cut times",
                rs
                  .filter((r) => r.c.mid && !r.c.top)
                  .map((r) => [r.c.mid, r.t]),
              );
            if (!propose) {
              for (const r of rs)
                if (r.c.mid && !r.c.top) {
                  queues.push(r.queued);
                  other.push(r.t - r.queued);
                  if (stages < 8) day1.push(r.t);
                }
            }
            for (const r of rs)
              if (r.c.mid && r.c.top === propose && renewed.has(r.c.uid)) {
                if (propose) renewedP++;
                else renewedC++;
              }
            const times = rs
              .filter((r) => r.c.mid && r.c.top === propose)
              .map((r) => r.t);
            (propose ? pt : ct).push(...times);
            if (!propose && stages === 0) ct1.push(...times);
            for (const r of rs)
              if (!r.c.mid || r.c.top !== propose)
                assert(Array.isArray(r.data), "missing inbox");
          };
          const testJudge =
            label === "D1R1" && process.argv.includes("--incidents");
          if (testJudge) {
            const table = matches[0];
            const judgePath = path + "/matches/" + table.id + "/judge";
            const calls = await Promise.all(
              [table.a, table.b].map((uid) =>
                request(byUid.get(uid), judgePath, {}),
              ),
            );
            assert(
              calls.every((r) => r.status === 201),
              "Judge request failed",
            );
            const open = await org("/" + id + "/incidents");
            assert.equal(open.length, 1);
            assert.equal(open[0].id, table.id);
            const view = await org("/" + slug + "/matches/" + table.id);
            assert.equal(view.viewerRole, "admin");
            assert.equal(view.proposal, null);
            assert.equal(view.opponentTeamsheet, null);
            const messages = await org(
              "/" + id + "/matches/" + table.id + "/messages",
            );
            assert(Array.isArray(messages));
            assert.equal(
              (await request(byUid.get(table.a), path + "/incidents")).status,
              403,
            );
          }
          await burst(true);
          if (testJudge) {
            const judgeView = await org(
              "/" + slug + "/matches/" + matches[0].id,
            );
            assert(judgeView.proposal);
            const feed = await org("/" + slug + "/broadcast/" + matches[0].id);
            assert.equal(feed.topScore, null);
            assert.equal(feed.botScore, null);
            assert(!("proposalState" in feed || "judgeRequestedAt" in feed));
          }

          const viewers = clients.filter((c) => c.mid && !c.top).slice(0, 4);
          const details = await Promise.all(
            viewers.map((c) =>
              request(c, "/tournaments/" + slug + "/matches/" + c.mid),
            ),
          );
          const correct = details.filter(
            ({ data, c, status }) =>
              status === 200 &&
              data?.viewerRole === c.side &&
              data?.proposal?.mine === false &&
              data?.proposal?.games === c.games &&
              data?.opponentTeamsheet?.length === 6 &&
              data?.viewerTeamsheet?.length === 6,
          );
          detailChecks.push(...details.map((r) => r.t));
          console.log("detail", correct.length, details.length);
          assert.equal(correct.length, details.length, "opponent view");
          await burst(false);
          if (testJudge) {
            assert.equal((await org("/" + id + "/incidents")).length, 0);
            const messages = (
              await request(
                byUid.get(matches[0].a),
                path + "/matches/" + matches[0].id + "/messages",
              )
            ).data;
            assert.equal(
              messages.filter((m) => m.body.includes("ha solicitado un juez"))
                .length,
              1,
            );
            console.log("judge incident OK");
          }
          total += matches.length;
          stages++;
          const scores = await q(
            "select count(*) n,sum(if(mod(id,3)=0,bot_score=2 and top_score=if(mod(id,5)<2,0,1) and winner_participant_id=bot_participant_id,top_score=2 and bot_score=if(mod(id,5)<2,0,1) and winner_participant_id=top_participant_id)) correct from boffmedia_tournament_matches where tournament_id=? and status='completed'",
            [id],
          );
          console.log(
            "valid",
            scores[0],
            percs(ct.slice(-matches.length)),
            "queue",
            percs(queues.slice(-matches.length)),
          );
          assert.equal(+scores[0].correct, total);
          assert.equal(+scores[0].n, total);
        };
        for (const [day, rounds] of [
          [1, 8],
          [2, 3],
        ]) {
          for (let r = 1; r <= rounds; r++) {
            if (day === 1 || r > 1)
              await run("/generate", { onlyCheckedIn: true });
            await playRound("D" + day + "R" + r);
          }
          await run("/advance");
        }
        for (let i = 1; i <= 10; i++) {
          const [t] = await q(
            "select status,champion_participant_id champion from boffmedia_tournaments where id=?",
            [id],
          );
          console.log("cut", t);
          if (t.status === "completed" && t.champion) break;
          await playRound("cut" + i);
        }
        console.log(
          "rotation",
          renewed.size,
          rotations.length,
          percs(rotations),
          renewedP,
          renewedC,
        );
        console.log("detail timings", detailChecks.length, percs(detailChecks));
        console.log(
          "queue",
          percs(queues),
          "remainder",
          percs(other),
          "day1",
          percs(day1),
        );
        console.log(
          "results",
          stages,
          total,
          percs(pt),
          percs(ct),
          percs(ct1),
          "elapsed",
          Date.now() - epoch,
        );
        const fields = await q(
          "select ph.phase_order as stage,count(*) n from boffmedia_tournament_phases ph join boffmedia_tournament_phase_entrants e on e.phase_id=ph.id where ph.tournament_id=? group by ph.phase_order order by ph.phase_order",
          [id],
        );
        console.log("fields", fields);
        const [, second, cut] = fields.map((x) => +x.n);
        assert.equal(+fields[0].n, 512);
        assert(second >= 2 && cut >= 8 && cut <= 32);
        const expectedNotices = 2 * N + second + 1 + total * 3;
        const ranking = await org("/vgc/circuits/" + id);
        assert.equal(ranking.rows.length, N);
        assert.equal(ranking.calendar[0].attendance, N);
        assert.equal(ranking.rows[0].points, 350);
        assert.equal(ranking.rows[127].points, 80);
        assert.equal(ranking.rows[128].points, 0);
        console.log("circuit OK", ranking.rows.length, ranking.rows[0].points);
        let notices;
        for (let i = 0; i < 60; i++) {
          notices = await q(
            "select status,count(*) n from boffmedia_outbox where topic='notification:create' and substring_index(json_unquote(json_extract(payload,'$.link')),'/',3)=? group by status",
            ["/torneos/" + slug],
          );
          if (
            notices.length === 1 &&
            notices[0].status === "delivered" &&
            Number(notices[0].n) === expectedNotices
          )
            break;
          await sleep(2000);
        }
        assert.equal(stages, 11 + Math.ceil(Math.log2(cut)));
        assert.equal(total, 2048 + Math.floor(second / 2) * 3 + cut - 1);
        assert.equal(notices.length, 1);
        assert.equal(notices[0].status, "delivered");
        assert.equal(Number(notices[0].n), expectedNotices);
        const [finished] = await q(
          "select status,champion_participant_id from boffmedia_tournaments where id=?",
          [id],
        );
        assert.equal(finished.status, "completed");
        assert(finished.champion_participant_id);
        console.log(
          "notices",
          notices,
          await q(
            "select count(*) n,count(distinct user_id) recipients from boffmedia_notifications where link like ?",
            ["/torneos/" + slug + "%"],
          ),
        );
        const record = await request(clients[0], "/tournaments/mine/record");
        assert.equal(record.status, 200);
        assert(
          record.data.some(
            (r) =>
              r.tournamentId === id &&
              r.played >= 8 &&
              r.played === r.wins + r.losses + r.draws,
          ),
        );
        const final = await send("inbox", clients, (c) =>
          request(c, "/notifications"),
        );
        for (const r of final) {
          assert(r.data.every((n) => n.userId === r.c.uid));
          inboxTimes.push(r.t);
          inboxWait.push(r.queued);
        }
        const expected = await q(
          "select user_id uid,count(*) n from boffmedia_notifications where link like ? group by user_id",
          ["/torneos/" + slug + "%"],
        );
        const totals = new Map(expected.map((x) => [x.uid, +x.n]));
        assert(final.every((r) => r.data.length === totals.get(r.c.uid)));
        assert.equal(
          final.filter(
            (r) =>
              r.data?.length &&
              r.data.every((n) => n.link.startsWith("/torneos/" + slug)),
          ).length,
          512,
        );
        console.log(
          "inboxStats",
          inboxTimes.length,
          percs(inboxTimes),
          inboxTimes.filter((x) => x >= 1000).length,
          "wait",
          percs(inboxWait),
        );
        console.log(
          "verified",
          final.filter(
            (r) =>
              r.data?.length &&
              r.data.every((n) => n.link.startsWith("/torneos/" + slug)),
          ).length,
        );
      } finally {
        clearInterval(poll);
        await Promise.all([...active]);
        pool.destroy();
        for (const [tag, recs] of Object.entries(spans)) {
          if (recs.some((r) => r.t >= 1000)) process.exitCode = 2;
          let p = (a) =>
            [0.5, 0.95, 1].map(
              (n) => a.sort((a, b) => a - b)[Math.ceil(a.length * n) - 1],
            );
          const max = recs.reduce((x, y) => (x.t > y.t ? x : y));
          console.log(
            "timed",
            tag,
            recs.length,
            p(recs.map((r) => r.t)),
            recs.filter((r) => r.t >= 1000).length,
            "guards",
            p(recs.map((r) => r.guards)),
            "handler",
            p(recs.map((r) => r.handler)),
            "worst",
            [max.queued, max.guards, max.handler, max.t],
          );
        }
        console.log("sockets", opened, reused);
        console.log(
          "counterStats",
          bg
            .map((r) => r[1])
            .sort((a, b) => a - b)
            .filter((_, i) =>
              [Math.ceil(bg.length / 2) - 1, bg.length - 1].includes(i),
            ),
          bg.filter((x) => x[1] >= 1000).length,
        );
        if (!bg.length || bg.some((r) => r[0] !== 200)) process.exitCode = 1;
        console.log(
          "polls",
          bg.length,
          bg.filter((r) => r[0] !== 200).length,
          "p95",
          bg.map((r) => r[1]).sort((a, b) => a - b)[
            Math.ceil(bg.length * 0.95) - 1
          ],
          "elapsed",
          Date.now() - epoch,
        );
      }
    } finally {
      clients.forEach((c) => c.agent.destroy());
      if (users[0])
        await q(
          "delete ur from boffmedia_user_roles ur join boffmedia_roles r on r.id=ur.role_id where ur.user_id=? and r.name in ('BOFF_ADMIN_CONTENT','BOFF_ADMIN')",
          [users[0]],
        );
      if (users[0])
        await q(
          "update boffmedia_users set session_version=session_version+1 where id=?",
          [users[0]],
        );
      await browser.close();
      console.log("kept", id, slug);
    }
  } finally {
    await db.end();
  }
}
run().catch((error) => {
  console.error(
    "VGC failed",
    error.code ?? error.name,
    error.stack
      ?.split("\n")
      .filter((line) => line.includes("vgc-512.cjs"))
      .slice(-3),
  );
  process.exitCode = 1;
});
