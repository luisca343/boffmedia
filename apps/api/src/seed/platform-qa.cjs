/* Run from apps/api with PHASE3_QA_APPLY=bofftest. Credentials go to a git-ignored file. */
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { createHash, randomBytes } = require('node:crypto');
const path = require('node:path');
const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');
const { drizzle } = require('drizzle-orm/mysql2');
const { sql } = require('drizzle-orm');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const receiptPath = path.resolve(__dirname, '../../.env.phase3-qa.local');
const label = (name) => `[QA P3] ${name}`;
const days = (offset) => new Date(Date.now() + offset * 86400000);
const secret = () => randomBytes(24).toString('base64url');
const hash = (token) => createHash('sha256').update(token).digest('hex');
const icon = '/boffmedia/img/profile.png';
const users = ['qa-p3-alba', 'qa-p3-bruno', 'qa-p3-celia', 'qa-p3-dario', 'qa-p3-spectator', 'qa-p3-content', 'qa-p3-admin', 'qa-p3-unverified', 'qa-p3-reset'];

function where(values) {
  return sql.join(Object.entries(values).map(([key, value]) => sql`${sql.identifier(key)} <=> ${value}`), sql` AND `);
}

async function find(db, table, keys) {
  const [rows] = await db.execute(sql`SELECT * FROM ${sql.identifier(table)} WHERE ${where(keys)} LIMIT 1`);
  return rows[0];
}

async function ensure(db, table, keys, data = {}) {
  const existing = await find(db, table, keys);
  if (existing) return existing;
  const values = { ...keys, ...data };
  await db.execute(sql`INSERT INTO ${sql.identifier(table)} (${sql.join(Object.keys(values).map(sql.identifier), sql`, `)}) VALUES (${sql.join(Object.values(values).map((value) => sql`${value}`), sql`, `)})`);
  return find(db, table, keys);
}

async function seed(db, credentials) {
  const row = (table, keys, values) => ensure(db, `boffmedia_${table}`, keys, values);
  const luisca = await find(db, 'boffmedia_users', { username: 'Luisca', deleted_at: null });
  if (!luisca) throw new Error('Expected the existing Luisca account in bofftest');
  const accounts = {};
  for (const username of users) {
    accounts[username] = await row('users', { username, email: `${username}@example.invalid` }, {
      password: await bcrypt.hash(credentials.passwords[username], 12), email_verified: username !== 'qa-p3-unverified',
      locale: username === 'qa-p3-bruno' ? 'en' : 'es', bio: label('Synthetic account for platform acceptance testing.'), last_seen_at: days(0),
    });
  }
  const [alba, bruno, celia, dario, spectator, content, admin, unverified, reset] = users.map((name) => accounts[name]);
  for (const [user, roleName] of [[content, 'BOFF_ADMIN_CONTENT'], [admin, 'BOFF_ADMIN']]) {
    const role = await find(db, 'boffmedia_roles', { name: roleName });
    if (!role) throw new Error(`Missing role ${roleName}`);
    await row('user_roles', { user_id: user.id, role_id: role.id });
  }
  for (const [name, account, offset] of [['verify', unverified, 7], ['verifyExpired', unverified, -1], ['reset', reset, 7], ['resetExpired', reset, -1]]) {
    const verification = name.startsWith('verify');
    await row(verification ? 'email_verifications' : 'password_reset_tokens', { token_hash: hash(credentials.tokens[name]) }, {
      user_id: account.id, expires_at: days(offset), ...(verification ? { email: account.email } : {}),
    });
  }

  const gameNames = ['Pixelmon', 'Pokémon VGC', 'Monster Hunter Wilds', 'Minecraft', 'Pokémon TCG Pocket', 'Mewgenics', 'Stardew Valley', 'Hytale', 'Rocket League', 'Game with no events'];
  const games = [];
  for (const title of gameNames) games.push(await row('games', { title: label(title) }, { description: `Platform QA game for ${title}.`, icon }));
  const eventSpecs = [
    ['Pixelmon Open', 0, 'active', -1, 3], ['VGC Academy', 1, 'upcoming', 5, 6], ['Wilds Expedition', 2, 'completed', -12, -10],
    ['Block Builders', 3, 'active', -2, 4], ['Pocket Draft', 4, 'upcoming', 13, 14], ['Mewgenics Challenge', 5, 'completed', -21, -19],
    ['Stardew Co-op', 6, 'upcoming', 40, 42], ['Hytale Weekend', 7, 'upcoming', 5, 7], ['Invite Only', 8, 'upcoming', 10, 11],
    ['Date TBA', 3, 'upcoming', null, null], ['Randomlocke test event', 0, 'upcoming', 20, 24],
  ];
  const events = [];
  for (const [title, game, status, start, end] of eventSpecs) events.push(await row('events', { title: label(title) }, {
    game_id: games[game].id, description: `## ${title}\nSynthetic event for the Phase 3 browser pass.`, icon, type: title === 'Block Builders' ? 'server' : 'event',
    status, visibility: title === 'Invite Only' ? 'private' : 'public', start_date: start === null ? null : days(start), end_date: end === null ? null : days(end),
  }));
  for (const invite of ['valid', 'expired', 'revoked', 'used']) await row('event_invites', { code: credentials.tokens[invite] }, {
    event_id: events[8].id, created_by: admin.id, expires_at: days(invite === 'expired' ? -1 : 14), max_uses: 1, uses: invite === 'used' ? 1 : 0, revoked: invite === 'revoked',
  });
  for (const [index, status] of ['pending', 'approved', 'rejected'].entries()) await row('event_suggestions', { title: label(`Event suggestion ${status}`) }, {
    proposer_user_id: spectator.id, game_name: gameNames[index], type: 'event', description: 'Synthetic suggestion for the approval queue.', suggested_date: days(8 + index), status,
  });
  const players = [luisca, alba, bruno, celia, dario];
  const participantIds = [];
  for (const user of players) participantIds.push((await row('participants', { user_id: user.id }, { nickname: user.username })).id);
  for (const event of [events[0], events[2], events[3], events[5]]) {
    for (const [index, participant] of participantIds.entries()) await row('event_participants', { event_id: event.id, participant_id: participant }, {
      status: index === 4 ? 'registered' : 'confirmed', comment: label('Seeded participant'),
    });
    for (const [index, name] of ['Orange Foxes', 'Blue Owls'].entries()) {
      const team = await row('event_teams', { event_id: event.id, name: label(name) }, { tag: index ? 'OWL' : 'FOX', total_score: 140 - index * 30 });
      for (let member = 0; member < 2; member++) await row('event_team_members', { team_id: team.id, participant_id: participantIds[index * 2 + member] }, { event_id: event.id, role: member ? 'member' : 'leader' });
    }
    for (const [index, rarity] of ['bronze', 'silver', 'gold'].entries()) {
      const award = await row('achievements', { event_id: event.id, name: label(`${event.title.slice(8)} ${rarity}`) }, {
        item_type: index === 0 ? 'achievement' : 'medal', icon, category: 'competition', rarity, points: 10 * (index + 1), max_progress: 10, order: index,
      });
      for (const [rank, participant] of participantIds.slice(0, 4).entries()) await row('participant_progress', { participant_id: participant, achievement_id: award.id }, {
        current_progress: rank < 2 ? 10 : 9 - rank, is_completed: rank < 2, completed_at: rank < 2 ? days(-rank) : null,
      });
    }
  }

  const tournaments = await seedTournaments(db, row, players, games, events);
  const threads = [];
  for (const [index, slug] of ['qa-p3-general', 'qa-p3-support', 'qa-p3-empty', 'qa-p3-locked'].entries()) {
    const category = await row('forum_categories', { slug }, { name: label(slug.slice(6)), description: 'Synthetic forum category.', icon: 'message', position: 100 + index, locked: index === 3 });
    if (index >= 2) continue;
    for (const [i, title] of ['Welcome and rules', 'Question with an accepted answer', 'Discussion with a deliberately long title to test wrapping on small screens'].entries()) {
      const thread = await row('forum_threads', { category_id: category.id, title: label(title) }, {
        user_id: alba.id, pinned: i === 0, solved: i === 1, locked: i === 0 && index === 1, reply_count: 2, vote_count: 2,
        view_count: 45 + i * 19, last_post_at: days(0), last_post_user_id: celia.id,
      });
      for (const [p, user] of [alba, bruno, celia].entries()) await row('forum_posts', { thread_id: thread.id, user_id: user.id, body: label(p ? `Reply ${p}: **works** with Markdown.` : 'Opening post.\n\n- First point\n- Second point') }, { is_solution: p === 1 && i === 1 });
      for (const user of [dario, spectator]) await row('forum_votes', { thread_id: thread.id, user_id: user.id });
      threads.push({ category: slug, id: thread.id });
    }
  }
  for (const user of [luisca, alba, spectator]) {
    for (const [index, type] of ['event', 'achievement', 'tournament', 'system', 'forum'].entries()) await row('notifications', { user_id: user.id, dedupe_key: `qa-p3-${type}-${user.id}` }, {
      type, title: label(`${type} notification`), body: 'Synthetic notification for the Phase 3 browser pass.',
      link: ['/eventos', '/logros', '/torneos', '/changelog', '/foro'][index], read_at: index === 3 ? days(-1) : null,
    });
  }
  await row('notification_preferences', { user_id: spectator.id, type: 'forum' }, { is_muted: true });
  for (const [index, status] of ['open', 'actioned', 'dismissed'].entries()) await row('content_reports', { content_type: 'forum_thread', content_id: threads[index].id, reporter_user_id: spectator.id }, {
    reason: 'other', detail: label('Synthetic moderation report'), author_user_id: alba.id, status,
  });
  for (const [subjectType, subjectId] of [['event', events[0].id], ['tournament', tournaments[0].id], ['content', threads[0].id]]) await row('audit', {
    subject_type: subjectType, subject_id: String(subjectId), action: 'qa_p3_fixture', actor_user_id: admin.id,
  }, { meta: JSON.stringify({ fixture: 'phase-3' }) });
  for (const [index, status] of ['published', 'draft', 'unpublished'].entries()) {
    const changelog = await row('changelogs', { product: 'boffmedia', platform: 'web', version: `0.0.0-qa-p3.${index + 1}` }, { status, published_at: status === 'published' ? days(-1) : null, created_by: admin.id, updated_by: admin.id });
    for (const locale of ['es', 'en']) await row('changelog_translations', { changelog_id: changelog.id, locale }, {
      title: label(locale === 'es' ? 'Actualización de prueba' : 'Test update'), summary: locale === 'es' ? 'Datos de prueba' : 'Test data', body: '## QA\n\n- Phase 3 fixture', status: status === 'published' ? 'reviewed' : 'draft',
    });
  }
  const packs = await seedPacks(db, admin);
  const tracker = await seedTracker(db, [luisca, alba]);
  return { database: 'bofftest', games: games.map(({ id, title }) => ({ id, title })), events: events.map(({ id, title }) => ({ id, title })), tournaments, threads, packs, tracker };
}

async function seedTracker(db, players) {
  const idFor = (key) => {
    const hex = hash(`qa-p3-tracker:${key}`);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  };
  const teams = [['Incineroar', 'Flutter Mane', 'Rillaboom', 'Urshifu-Rapid-Strike', 'Amoonguss', 'Landorus'], ['Indeedee-F', 'Armarouge', 'Torkoal', 'Hatterene', 'Ursaluna', 'Farigiraf']].map((species) => species.map((name, slotIndex) => ({
    slotIndex, speciesId: name.toLowerCase().replace(/[^a-z]/g, ''), speciesName: name, role: ['lead1', 'lead2', 'back1', 'back2', 'unknown', 'unknown'][slotIndex],
  })));
  const [myTeam, opponentTeam] = teams.map((slots) => JSON.stringify({ slots }));
  const sessions = [];
  for (const user of players) {
    for (const type of ['ladder', 'tournament', 'empty']) {
      const sessionId = idFor(`${user.id}:${type}`);
      const format = type === 'tournament' ? 'BO3' : 'BO1';
      await ensure(db, 'tools_vgc_sessions', { id: sessionId }, { user_id: user.id, label: label(`Tracker ${type}`), regulation_id: 'reg-f', type: type === 'empty' ? 'ladder' : type, format, started_at: days(-4), start_elo: 1400, tournament_name: type === 'tournament' ? label('VGC Academy') : null, session_notes: 'Synthetic sessions for testing stats, filters, and match editing.', client_updated_at: Date.now() });
      sessions.push({ username: user.username, type, id: sessionId });
      if (type === 'ladder') {
        for (const [i, result] of ['win', 'loss', 'win', 'draw', 'win', 'loss', 'win', 'loss'].entries()) await ensure(db, 'tools_vgc_matches', { id: idFor(`${sessionId}:${i}`) }, {
          session_id: sessionId, user_id: user.id, format, my_team: myTeam, opponent_team: opponentTeam, opponent_name: `QA Opponent ${i + 1}`, opponent_archetype: i % 2 ? 'Trick Room' : 'Balance', result, outcome_tag: i % 2 ? 'misplay' : 'skill', turn_count: 7 + i, elo_after: 1400 + i * 5, opponent_elo: 1400 + i * 10, created_at: days(-3 + i / 8), completed_at: days(-3 + (i + 0.1) / 8), client_updated_at: Date.now(),
        });
      }
      if (type === 'tournament') {
        for (const [i, result] of ['win', 'loss', 'win'].entries()) {
          const created = days(-2 + i / 8).getTime();
          const seriesGames = [result, result === 'win' ? 'loss' : 'win', result].map((gameResult, game) => ({ gameNumber: game + 1, result: gameResult, mySlots: teams[0], opponentSlots: teams[1], notes: [], turnCount: 6 + game }));
          await ensure(db, 'tools_vgc_series', { id: idFor(`${sessionId}:${i}`) }, { session_id: sessionId, user_id: user.id, created_at: created, completed_at: created + 1800000, round_number: i + 1, opponent_name: `QA Round ${i + 1}`, my_team: myTeam, opponent_team: opponentTeam, games: JSON.stringify(seriesGames), series_result: result, client_updated_at: Date.now() });
        }
      }
    }
  }
  return sessions;
}

async function seedPacks(db, admin) {
  const records = [];
  for (const [index, [name, access]] of [['Vanilla public pack', 'public'], ['Password pack', 'password'], ['Private allowlist pack', 'allowlist']].entries()) {
    const slug = ['qa-p3-vanilla', 'qa-p3-password', 'qa-p3-allowlist'][index];
    const id = hash(slug).slice(0, 32);
    const versionId = hash(`${slug}:published`).slice(0, 32);
    await ensure(db, 'packs', { id, slug }, { name: label(name), game_type: 'minecraft', access_kind: access, summary: 'Synthetic vanilla Minecraft pack.', description: '## About\nPhase 3 pack fixture.', icon_url: icon, gallery: JSON.stringify([]), latest_version_id: versionId, ...(access === 'password' ? { password_hash: admin.password } : {}) });
    for (const [version, published] of [['1.0', true], ['1.1 draft', false]]) await ensure(db, 'pack_versions', { id: published ? versionId : hash(`${slug}:draft`).slice(0, 32) }, {
      pack_id: id, name: version, minecraft: '1.21.4', files: JSON.stringify([]), published, notes: 'QA version', changelog: '## Changes\n- Baseline vanilla installation.', created_by: admin.id,
    });
    records.push({ id, slug, access });
  }
  return records;
}

async function seedTournaments(db, row, players, games, events) {
  const specs = [
    ['match-room', 'Live BO3 match room', 'single', 'live', -1], ['swiss-cut', 'Swiss and top cut', 'swiss', 'live', -1],
    ['league', 'Round-robin league', 'roundrobin', 'live', -2], ['open', 'Open registration', 'single', 'registration', 5],
    ['waiting', 'Registration closed', 'single', 'registration', 7], ['completed', 'Completed cup', 'single', 'completed', -10],
    ['cancelled', 'Cancelled cup', 'single', 'cancelled', -5], ['draft', 'Draft for admin', 'double', 'draft', null],
    ['scores', 'Score leaderboard', 'leaderboard', 'live', -1], ['empty', 'Empty registration', 'single', 'registration', 15],
    ['groups', 'Group stage', 'groups', 'live', -1], ['double', 'Double elimination', 'double', 'live', -1],
  ];
  const tournaments = [];
  for (const [index, [key, name, format, status, start]] of specs.entries()) {
    const slug = `qa-p3-${key}`;
    const tournament = await row('tournaments', { slug }, {
      name: label(name), game_id: games[index % 6].id, event_id: index === 0 ? events[0].id : null, format, status,
      best_of: format === 'leaderboard' ? 1 : 3, registration_open: ['open', 'empty'].includes(key), check_in_open: key === 'open',
      competitor_kind: format === 'leaderboard' ? 'entry' : 'solo', metric: format === 'leaderboard' ? 'score' : null, max_participants: 24,
      group_count: format === 'groups' ? 2 : null, advance_count: format === 'groups' ? 1 : null,
      teamsheet_visibility: key === 'match-room' ? 'public' : 'private', auto_verify_minutes: key === 'match-room' ? 10080 : null,
      description: '## Phase 3 QA\nSynthetic tournament with known entrants and scores.', rules: 'Best of three unless otherwise noted.',
      prizes: 'QA trophy', start_date: start === null ? null : days(start), end_date: start === null ? null : days(start + 2),
    });
    const manifest = { id: tournament.id, slug, matches: [] };
    tournaments.push(manifest);
    if (['empty', 'draft', 'cancelled'].includes(key)) continue;
    const phase = await row('tournament_phases', { tournament_id: tournament.id, phase_order: 0 }, {
      name: key === 'swiss-cut' ? 'Swiss' : name, format, status: status === 'live' ? 'live' : status === 'completed' ? 'completed' : 'pending', best_of: 3,
      rounds: format === 'swiss' ? 3 : null, advance_type: key === 'swiss-cut' ? 'top_n' : 'all', advance_count: key === 'swiss-cut' ? 2 : null,
    });
    if (key === 'swiss-cut') await row('tournament_phases', { tournament_id: tournament.id, phase_order: 1 }, { name: 'Top cut', format: 'single', status: 'pending', best_of: 3 });
    const groups = format === 'groups' ? await Promise.all(['A', 'B'].map((group) => row('tournament_groups', { tournament_id: tournament.id, phase_id: phase.id, name: group }, { label: `Group ${group}`, advance_count: 1 }))) : [];
    const entrants = [];
    for (const [i, user] of [players[1], players[2], players[0], players[3], players[4]].entries()) {
      const entrant = await row('tournament_participants', { tournament_id: tournament.id, user_id: user.id }, {
        name: i === 4 ? 'Darío with a long display name for mobile testing' : user.username, seed: i + 1, country: ['ES', 'GB', 'ES', 'FR', 'DE'][i],
        kind: format === 'leaderboard' ? 'entry' : 'solo', group_id: groups[i % 2]?.id ?? null,
        score: format === 'leaderboard' ? 150 - i * 17 : null, verified: i < 3, checked_in_at: i < 4 ? days(-1) : null,
        teamsheet: key === 'match-room' ? JSON.stringify([{ slot: 1, dex: 25, name: 'Pikachu', item: 'Light Ball', ability: 'Static', tera: 'Electric', moves: ['Thunderbolt', 'Protect', 'Fake Out', 'Volt Switch'] }]) : null,
      });
      entrants.push(entrant);
      await row('tournament_phase_entrants', { phase_id: phase.id, participant_id: entrant.id }, { seed: i + 1 });
    }
    if (status === 'registration' || format === 'leaderboard') continue;
    const [a, b, c, d, e] = entrants;
    const bracket = { swiss: 'swiss', roundrobin: 'league', groups: 'group' }[format] ?? 'winners';
    const pairs = key === 'match-room'
      ? [[a, b, 'ready'], [a, b, 'live', 'pending'], [a, b, 'live', 'disputed'], [a, b, 'completed'], [c, d, 'pending']]
      : format === 'roundrobin' ? [[a, b, 'completed'], [c, d, 'completed'], [b, d, 'ready'], [a, e, 'ready']]
        : format === 'groups' ? [[a, c, 'completed'], [b, d, 'ready'], [c, e, 'ready']]
          : [[a, b, 'completed'], [c, d, status === 'completed' ? 'completed' : 'ready']];
    for (const [i, [top, bot, matchStatus, proposal]] of pairs.entries()) {
      const match = await row('tournament_matches', { tournament_id: tournament.id, phase_id: phase.id, bracket, round_number: key === 'match-room' ? i + 1 : 1, position: key === 'match-room' ? 0 : i }, {
        top_participant_id: top.id, bot_participant_id: bot.id, group_id: top.group_id, status: matchStatus,
        scheduled_at: days(0), ...(matchStatus === 'completed' ? { top_score: 2, bot_score: 1, winner_participant_id: top.id, reported_at: days(-1) } : {}),
        ...(proposal ? { proposed_by_participant_id: top.id, proposed_top_score: 2, proposed_bot_score: 1, proposed_games: 'WLW', proposed_at: days(0), proposal_expires_at: days(7), proposal_state: proposal } : {}),
      });
      if (proposal) await db.execute(sql`UPDATE boffmedia_tournament_matches SET proposed_games = 'WLW' WHERE id = ${match.id} AND tournament_id = ${tournament.id} AND proposed_games = ${JSON.stringify(['W', 'L', 'W'])}`);
      manifest.matches.push({ id: match.id, status: matchStatus, proposal: proposal ?? null });
      if (key === 'match-room') await row('tournament_match_messages', { match_id: match.id, body: label('Ready when you are.') }, { author_user_id: players[1].id, author_name: players[1].username, kind: 'player' });
    }
    if (key === 'completed') await db.execute(sql`UPDATE boffmedia_tournaments SET champion_participant_id = ${a.id} WHERE id = ${tournament.id} AND champion_participant_id IS NULL`);
  }
  return tournaments;
}

async function main() {
  const target = new URL(process.env.DATABASE_URL ?? '');
  if (process.env.PHASE3_QA_APPLY !== 'bofftest' || target.pathname !== '/bofftest' || process.env.NODE_ENV === 'production') throw new Error('Phase 3 fixtures require an explicit bofftest target');
  const connection = await mysql.createConnection({ uri: target.href, connectTimeout: 10000 });
  const db = drizzle(connection);
  let locked = false;
  try {
    const [[state]] = await db.execute(sql`SELECT DATABASE() AS db, GET_LOCK('bofftest:phase3-qa', 5) AS locked`);
    locked = Number(state.locked) === 1;
    if (state.db !== 'bofftest' || !locked) throw new Error('Could not lock the verified bofftest database');
    const credentials = existsSync(receiptPath) ? JSON.parse(readFileSync(receiptPath, 'utf8')) : {
      passwords: Object.fromEntries(users.map((name) => [name, `Qa7!${secret()}`])),
      tokens: Object.fromEntries(['valid', 'expired', 'revoked', 'used', 'verify', 'verifyExpired', 'reset', 'resetExpired'].map((name) => [name, name.length <= 7 && !name.startsWith('verify') && name !== 'reset' ? randomBytes(5).toString('hex').toUpperCase() : secret()])),
    };
    writeFileSync(receiptPath, JSON.stringify(credentials, null, 2), { mode: 0o600 });
    const manifest = await db.transaction((transaction) => seed(transaction, credentials));
    writeFileSync(receiptPath, JSON.stringify({ ...credentials, manifest }, null, 2), { mode: 0o600 });
    console.log(JSON.stringify(manifest, null, 2));
  } finally {
    if (locked) await db.execute(sql`SELECT RELEASE_LOCK('bofftest:phase3-qa')`);
    await connection.end();
  }
}

main().catch((error) => {
  const cause = error.cause ?? error;
  console.error(cause.code ?? cause.name, cause.sqlMessage ?? cause.message);
  process.exitCode = 1;
});
