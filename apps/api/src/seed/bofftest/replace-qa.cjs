/* Run from apps/api. Without --apply the transaction is always rolled back. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const { DEMO_CAST, FURRET_CAST, PLATFORM_CAST } = require('./qa-cast.ts');
const { ROSTER } = require('./roster.ts');
const { minecraftAvatarUrl } = require('@boffmedia/asset-paths');

const PLATFORM_FIELDS = [
  'boffmedia_changelogs.created_by',
  'boffmedia_changelogs.updated_by',
  'boffmedia_content_reports.author_user_id',
  'boffmedia_content_reports.reporter_user_id',
  'boffmedia_event_invites.created_by',
  'boffmedia_event_suggestions.proposer_user_id',
  'boffmedia_forum_posts.user_id',
  'boffmedia_forum_threads.last_post_user_id',
  'boffmedia_forum_threads.user_id',
  'boffmedia_forum_votes.user_id',
  'boffmedia_notifications.user_id',
  'boffmedia_tournament_match_messages.author_user_id',
  'boffmedia_audit.actor_user_id',
  'pack_versions.created_by',
  'tools_vgc_matches.user_id',
  'tools_vgc_series.user_id',
  'tools_vgc_sessions.user_id',
];
const AUTH_FIELDS = new Set([
  'boffmedia_email_verifications.user_id',
  'boffmedia_password_reset_tokens.user_id',
  'boffmedia_user_roles.user_id',
  'boffmedia_refresh_tokens.user_id',
  'boffmedia_desktop_refresh_tokens.user_id',
]);
const ROTOM_FIELDS = [
  'rotom_chat_messages.sender_uuid',
  'rotom_mine_games.uuid',
  'rotom_news_comments.uuid',
  'rotom_news_submissions.user_uuid',
  'rotom_rooker_posts.uuid',
  'rotom_wigglypop_listings.seller_uuid',
  'rotom_kart_race_players.uuid',
  'rotom_gobierno_eventos.created_by_uuid',
  'rotom_gobierno_anuncios.author_uuid',
];
const ROTOM_LINKS = [
  ['rotom_chat_members', ['uuid']],
  ['rotom_chat_message_reactions', ['uuid']],
  ['rotom_chat_message_reads', ['uuid']],
  ['rotom_news_issue_votes', ['user_uuid']],
  ['rotom_rooker_follows', ['follower_uuid', 'followee_uuid']],
  ['rotom_rooker_reactions', ['uuid']],
  ['rotom_rooker_retrinos', ['uuid']],
  ['rotom_rooker_bookmarks', ['uuid']],
];
const ROTOM_SUPERSEDED = [
  'rotom_arcade_streaks',
  'rotom_pasaporte_profiles',
  'rotom_rooker_profiles',
];

const ident = mysql.escapeId;
const marks = (values) => values.map(() => '?').join(', ');

async function reassign(db) {
  const query = async (stmt, args = []) => (await db.query(stmt, args))[0];
  const list = async (stmt, args = []) => (await db.execute(stmt, args))[0];
  const summary = {};
  const archive = {};

  async function remember(table, rows) {
    if (rows.length) (archive[table] ??= []).push(...rows);
  }

  async function replace(fields, mapping, uuid = false) {
    if (!mapping.size) return;
    for (const field of fields) {
      const [table, column] = field.split('.').map(ident);
      const key = (uuid ? 'BINARY ' : '') + column;
      const entries = [...mapping];
      const source = entries.map(([old]) => old);
      const cases = entries.map(() => 'WHEN ? THEN ?').join(' ');
      const result = await list(
        'UPDATE ' +
          table +
          ' SET ' +
          column +
          ' = CASE ' +
          key +
          ' ' +
          cases +
          ' END WHERE ' +
          key +
          ' IN (' +
          marks(source) +
          ')',
        [...entries.flat(), ...source],
      );
      if (result.affectedRows) summary[field] = result.affectedRows;
    }
  }

  async function remove(table, where, args) {
    const tableName = ident(table);
    const original = await list(
      'SELECT * FROM ' + tableName + ' WHERE ' + where + ' FOR UPDATE',
      args,
    );
    await remember(table, original);
    if (original.length)
      await list('DELETE FROM ' + tableName + ' WHERE ' + where, args);
    return original.length;
  }

  async function moveLinks(table, columns, mapping) {
    const sources = [...mapping.keys()];
    if (!sources.length) return;
    const args = columns.flatMap(() => sources);
    const where = columns
      .map((col) => 'BINARY ' + ident(col) + ' IN (' + marks(sources) + ')')
      .join(' OR ');
    const originals = await list(
      'SELECT * FROM ' + ident(table) + ' WHERE ' + where + ' FOR UPDATE',
      args,
    );
    if (!originals.length) return;
    for (const original of originals) {
      const row = { ...original };
      for (const column of columns)
        row[column] = mapping.get(row[column]) ?? row[column];
      if (
        table === 'rotom_rooker_follows' &&
        row.follower_uuid === row.followee_uuid
      )
        continue;
      const first = ident(columns[0]);
      await query(
        'INSERT INTO ?? SET ? ON DUPLICATE KEY UPDATE ' + first + '=' + first,
        [table, row],
      );
    }
    await remove(table, where, args);
    summary[table] = originals.length;
  }

  const rotomCast = [...DEMO_CAST, ...FURRET_CAST];
  const knownUuids = rotomCast.map((actor) => actor.oldUuid);
  const presentRotom = await list(
    'SELECT uuid,username FROM rotom_users WHERE BINARY uuid IN (' +
      marks(knownUuids) +
      ')',
    knownUuids,
  );
  const fakeUuids = new Map(
    presentRotom.map(({ uuid, username }) => {
      const actor = rotomCast.find((row) => row.oldUuid === uuid);
      assert.equal(
        username,
        actor.oldName,
        'Unexpected identity on a fixture UUID',
      );
      return [uuid, actor.uuid];
    }),
  );
  const knownAliases = PLATFORM_CAST.map((actor) => actor.oldName);
  const presentBoff = await list(
    'SELECT id,username,email,uuid,deleted_at FROM boffmedia_users WHERE username IN (' +
      marks(knownAliases) +
      ')',
    knownAliases,
  );
  const targetNames = PLATFORM_CAST.map((actor) => actor.boffmediaName);
  const realBoff = await list(
    'SELECT id,username,uuid FROM boffmedia_users WHERE deleted_at IS NULL AND username IN (' +
      marks(targetNames) +
      ')',
    targetNames,
  );
  const accounts = new Map(realBoff.map((row) => [row.username, row]));
  const fakeBoff = new Map(
    presentBoff.map((old) => {
      assert(
        old.email === old.username + '@example.invalid' && !old.uuid,
        'Unexpected ownership for ' + old.username,
      );
      const actor = PLATFORM_CAST.find((row) => row.oldName === old.username);
      const real = accounts.get(actor.boffmediaName);
      assert(
        real?.uuid === actor.uuid,
        'Missing the linked roster account ' + actor.boffmediaName,
      );
      return [old.id, real.id];
    }),
  );
  if (fakeUuids.size) {
    const uniqueUuids = [...new Set(fakeUuids.values())];
    const [{ n }] = await list(
      'SELECT COUNT(*) AS n FROM rotom_users WHERE BINARY uuid IN (' +
        marks(uniqueUuids) +
        ')',
      uniqueUuids,
    );
    assert.equal(
      Number(n),
      uniqueUuids.length,
      'Missing verified SmartRotom actors',
    );
  }

  await replace(PLATFORM_FIELDS, fakeBoff);

  // Keep the canonical participant within the same game and tournament rows.
  for (const [old, userId] of fakeBoff) {
    const [participant] = await list(
      'SELECT id,nickname FROM boffmedia_participants WHERE user_id=?',
      [old],
    );
    const [{ username }] = await list(
      'SELECT username FROM boffmedia_users WHERE id=?',
      [userId],
    );
    if (participant) {
      const [real] = await list(
        'SELECT id FROM boffmedia_participants WHERE user_id=?',
        [userId],
      );
      if (real) {
        await replace(
          [
            'boffmedia_event_participants.participant_id',
            'boffmedia_event_team_members.participant_id',
            'boffmedia_participant_progress.participant_id',
          ],
          new Map([[participant.id, real.id]]),
        );
        await remove('boffmedia_participants', 'id=?', [participant.id]);
      } else {
        await list(
          'UPDATE boffmedia_participants SET user_id=?,nickname=? WHERE id=?',
          [userId, username, participant.id],
        );
      }
    }
    await list(
      'UPDATE boffmedia_tournament_participants SET user_id=?,name=? WHERE user_id=?',
      [userId, username, old],
    );
    const preferences = await list(
      'SELECT * FROM boffmedia_notification_preferences WHERE user_id=?',
      [old],
    );
    for (const preference of preferences) {
      await list(
        'INSERT INTO boffmedia_notification_preferences (user_id,type,is_muted) VALUES (?,?,?) ON DUPLICATE KEY UPDATE is_muted=is_muted',
        [userId, preference.type, preference.is_muted],
      );
    }
    if (preferences.length)
      await remove('boffmedia_notification_preferences', 'user_id=?', [old]);
  }
  for (const [index, actor] of ROSTER.slice(3, 11).entries()) {
    // These are explicit labels from the Phase 3 tracker fixture.
    for (const [table, label] of [
      ['tools_vgc_matches', 'QA Opponent '],
      ['tools_vgc_series', 'QA Round '],
    ]) {
      await list(
        'UPDATE ' +
          ident(table) +
          ' log JOIN tools_vgc_sessions session ON session.id=log.session_id SET log.opponent_name=? WHERE session.label LIKE ? AND log.opponent_name=?',
        [actor[0], '[QA P3] Tracker %', label + String(index + 1)],
      );
    }
  }

  await replace(ROTOM_FIELDS, fakeUuids, true);
  for (const [table, columns] of ROTOM_LINKS)
    await moveLinks(table, columns, fakeUuids);
  for (const [old, uuid] of fakeUuids) {
    const entries = await list(
      'SELECT id,pokemon_id,form_id,palette_id,caught_at FROM rotom_pokedex WHERE BINARY uuid=?',
      [old],
    );
    for (const item of entries) {
      const [real] = await list(
        'SELECT id,caught_at FROM rotom_pokedex WHERE BINARY uuid=? AND pokemon_id=? AND form_id=? AND palette_id=?',
        [uuid, item.pokemon_id, item.form_id, item.palette_id],
      );
      if (!real) {
        await list('UPDATE rotom_pokedex SET uuid=? WHERE id=?', [
          uuid,
          item.id,
        ]);
        continue;
      }
      if (!real.caught_at && item.caught_at)
        await list('UPDATE rotom_pokedex SET caught_at=? WHERE id=?', [
          item.caught_at,
          real.id,
        ]);
      await list(
        'UPDATE rotom_rooker_posts SET capture_id=? WHERE capture_id=?',
        [real.id, item.id],
      );
      await remove('rotom_pokedex', 'id=?', [item.id]);
    }
  }

  for (const actor of DEMO_CAST) {
    const result = await list(
      'UPDATE rotom_news SET author=? WHERE author_role=? AND author=?',
      [actor.username, 'Edición de muestra', actor.byline],
    );
    summary.bylines = (summary.bylines ?? 0) + result.affectedRows;
    const kart = await list(
      'UPDATE rotom_kart_race_players SET nombre=? WHERE BINARY uuid=? AND nombre=?',
      [actor.username, actor.uuid, actor.oldName],
    );
    if (kart.affectedRows)
      summary.kartDisplayNames =
        (summary.kartDisplayNames ?? 0) + kart.affectedRows;
  }
  const chats = await list('SELECT id,name FROM rotom_chats WHERE type=2');
  for (const chat of chats) {
    const participants = chat.name.split('_');
    if (!participants.some((uuid) => fakeUuids.has(uuid))) continue;
    const canonical = participants
      .map((uuid) => fakeUuids.get(uuid) ?? uuid)
      .sort()
      .join('_');
    const [real] = await list(
      'SELECT id FROM rotom_chats WHERE type=2 AND name=? AND id<>? ORDER BY id LIMIT 1',
      [canonical, chat.id],
    );
    if (!real) {
      await list('UPDATE rotom_chats SET name=? WHERE id=?', [
        canonical,
        chat.id,
      ]);
    } else {
      await list('UPDATE rotom_chat_messages SET chat_id=? WHERE chat_id=?', [
        real.id,
        chat.id,
      ]);
      const members = await list(
        'SELECT * FROM rotom_chat_members WHERE chat_id=?',
        [chat.id],
      );
      for (const member of members)
        await query(
          'INSERT INTO rotom_chat_members SET ? ON DUPLICATE KEY UPDATE chat_id=chat_id',
          [{ ...member, chat_id: real.id }],
        );
      await remove('rotom_chat_members', 'chat_id=?', [chat.id]);
      await remove('rotom_chats', 'id=?', [chat.id]);
    }
    summary.directChats = (summary.directChats ?? 0) + 1;
  }

  const identityColumns = await list(
    'SELECT table_name AS t,column_name AS c,referenced_table_name AS parent FROM information_schema.key_column_usage ' +
      "WHERE table_schema=DATABASE() AND referenced_table_name IN ('rotom_users','boffmedia_users')",
  );
  const uuids = [...fakeUuids.keys()];
  if (uuids.length) {
    const filter = 'BINARY uuid IN (' + marks(uuids) + ')';
    for (const table of ROTOM_SUPERSEDED) await remove(table, filter, uuids);
  }
  for (const { t, c, parent } of identityColumns) {
    const isRotom = parent === 'rotom_users';
    if (!isRotom && AUTH_FIELDS.has(t + '.' + c)) continue;
    const values = isRotom ? uuids : [...fakeBoff.keys()];
    if (!values.length) continue;
    const [{ n }] = await list(
      'SELECT COUNT(*) AS n FROM ' +
        ident(t) +
        ' WHERE ' +
        (isRotom ? 'BINARY ' : '') +
        ident(c) +
        ' IN (' +
        marks(values) +
        ')',
      values,
    );
    assert.equal(Number(n), 0, 'Pending references in ' + t + '.' + c);
  }
  if (uuids.length)
    summary.retiredRotom = await remove(
      'rotom_users',
      'BINARY uuid IN (' + marks(uuids) + ')',
      uuids,
    );
  const active = presentBoff
    .filter((user) => !user.deleted_at)
    .map((user) => user.id);
  if (active.length) {
    await list(
      'UPDATE boffmedia_users SET deleted_at=CURRENT_TIMESTAMP WHERE id IN (' +
        marks(active) +
        ')',
      active,
    );
    summary.retiredBoffmedia = active.length;
  }
  const stardust = ROSTER.find(([name]) => name === 'Stardust_D_Gash');
  const [avatarIdentity] = await list(
    'SELECT b.uuid, r.username FROM boffmedia_users b JOIN rotom_users r ON r.uuid=b.uuid WHERE b.username=? AND b.deleted_at IS NULL',
    [stardust[1]],
  );
  assert(
    avatarIdentity?.uuid === stardust[2] &&
      avatarIdentity.username === stardust[0],
    'Stardust_D_Gash UUID mismatch',
  );
  const avatar = await list(
    "UPDATE boffmedia_users SET profile_picture=? WHERE username=? AND uuid=? AND profile_picture IN ('/boffmedia/img/profile.png','/img/profile.png','')",
    [minecraftAvatarUrl(stardust[2]), stardust[1], stardust[2]],
  );
  summary.stardustAvatarUpdated = avatar.affectedRows === 1;
  return { summary, archive };
}

async function main() {
  dotenv.config({ quiet: true });
  const uri = new URL(process.env.DATABASE_URL || '');
  assert(
    uri.pathname === '/bofftest' && process.env.NODE_ENV !== 'production',
    'Requires bofftest',
  );
  const db = await mysql.createConnection({
    uri: uri.href,
    connectTimeout: 10000,
    timezone: 'Z',
  });
  const apply = process.argv.includes('--apply');
  try {
    const [[state]] = await db.query(
      "SELECT DATABASE() AS db, GET_LOCK('bofftest:roster',5) AS locked",
    );
    assert(
      state.db === 'bofftest' && state.locked === 1,
      'Could not lock bofftest',
    );
    await db.beginTransaction();
    try {
      const { summary, archive } = await reassign(db);
      if (apply) {
        if (Object.keys(archive).length) {
          fs.writeFileSync(
            '.env.bofftest-retired-qa-' + Date.now() + '.local',
            JSON.stringify(archive, null, 2),
            { flag: 'wx', mode: 0o600 },
          );
        }
        await db.commit();
      } else {
        await db.rollback();
      }
      console.log(
        JSON.stringify(
          { database: 'bofftest', applied: apply, ...summary },
          null,
          2,
        ),
      );
    } catch (error) {
      await db.rollback();
      throw error;
    }
  } finally {
    await db.end();
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.code ?? error.message);
    process.exitCode = 1;
  });
