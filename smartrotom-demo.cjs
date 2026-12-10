const assert = require('node:assert/strict');
const { join } = require('node:path');
const { createRequire } = require('node:module');
const { articles, notes, posts, replies, chats } = require('./smartrotom-demo-data.cjs');

const api = createRequire(join(process.cwd(), 'package.json'));
api('ts-node/register/transpile-only');
api('tsconfig-paths/register');
api('dotenv').config({ quiet: true });
const mysql = api('mysql2/promise');
const marker = 'Edición de muestra';
const demo = '[Muestra]';
const ownerName = 'Luisca343';
const { DEMO_CAST } = require('./apps/api/src/seed/bofftest/qa-cast.ts');
const { ROSTER } = require('./apps/api/src/seed/bofftest/roster.ts');
const { seedChats } = require('./apps/api/src/seed/bofftest/activity.ts');
const { text: chatText } = require('./apps/api/src/seed/bofftest/social-media.ts');
const { dialogue, ownerReplies, postUpdates, replyUpdates, newsResponses } = require('./smartrotom-demo-social.cjs');
const ids = DEMO_CAST.map(actor => actor.uuid);
const chatName = (title, members, owner) => members.length === 1
  ? [owner.uuid, ids[members[0]]].sort().join('_')
  : title === 'Redacción de Furret Today' ? 'Mesa editorial de Furret Today' : title;
const sections = { Servidor: 'servidor', Torneos: 'torneos', Comunidad: 'comunidad', Guías: 'guias', Opinión: 'opinion' };
const legacySections = { Servidor: 'Eventos', Torneos: 'Competitivo', Comunidad: 'Comunidad', Guías: 'Guías', Opinión: 'Opinión' };
const commit = process.argv.includes('--apply');
const summary = {};

const utc = (days, minute = 0) => {
  const date = new Date(Date.UTC(2026, 11, 7 + days, 20, minute));
  return date.toISOString().slice(0, 19).replace('T', ' ');
};

function queryHelpers(db) {
  async function rows(sql, params = []) {
    return (await db.query(sql, params))[0];
  }
  async function ensure(table, keys, fields = {}, column = 'id') {
    const filter = Object.keys(keys).map((field) => `\`${field}\` <=> ?`).join(' AND ');
    const existing = await rows(`SELECT \`${column}\` AS id FROM \`${table}\` WHERE ${filter} LIMIT 2`, Object.values(keys));
    assert.ok(existing.length <= 1, `Ambiguous fixture key in ${table}`);
    if (existing.length) return existing[0].id;
    const result = await rows('INSERT INTO ?? SET ?', [table, { ...keys, ...fields }]);
    summary[table] = (summary[table] ?? 0) + result.affectedRows;
    return result.insertId;
  }

  return { rows, ensure };
}

function legacyMessage(chatIndex, messageIndex, line) {
  return dialogue[chatIndex].get(messageIndex) ?? chatText(line);
}

async function seedSocial(db, owner, articleIds, refreshExisting = false) {
  const { rows, ensure } = queryHelpers(db);
  const counters = { messages: 0, posts: 0, comments: 0, titles: 0, repliesAdded: 0 };
  const unchangedOnly = {};
  // Match fixture ownership and the exact old body. Updating by ID preserves reactions and read receipts.
  async function rewrite(table, keys, column, oldContent, newValues, defaults, counter) {
    const filter = Object.keys(keys).map((field) => mysql.escapeId(field) + ' <=> ?').join(' AND ');
    const original = await rows(
      'SELECT id FROM ?? WHERE ' + filter + ' AND BINARY ?? = BINARY ? LIMIT 2 FOR UPDATE',
      [table, ...Object.values(keys), column, demo + ' ' + oldContent],
    );
    assert.ok(original.length <= 1, 'Ambiguous old fixture body in ' + table);
    if (original.length) {
      await rows('UPDATE ?? SET ? WHERE id = ?', [table, newValues, original[0].id]);
      counters[counter]++;
      return original[0].id;
    }

    const newBody = { ...keys, [column]: newValues[column] };
    if (refreshExisting) {
      const current = await rows(
        'SELECT id FROM ?? WHERE ' + filter + ' AND BINARY ?? = BINARY ? LIMIT 1',
        [table, ...Object.values(keys), column, newValues[column]],
      );
      return current[0]?.id;
    }
    return ensure(table, newBody, { ...defaults, ...newValues });
  }

  const reactionTypes = ['heart', 'pokeball', 'choque', 'shiny', 'fuego'];
  const postIds = [];
  for (const [i, [trainer, content, oldMedia]] of posts.entries()) {
    const [text, media] = postUpdates.get(i) ?? [content, oldMedia];
    const postId = await rewrite('rotom_rooker_posts', { uuid: ids[trainer], parent_id: null }, 'text', content,
      { text, type: media ? 'media' : 'text', media_url: media ?? null },
      { pinned: i === 0, created_at: utc(-3 + Math.floor(i / 8), i) }, 'posts');
    postIds.push(postId);
    if (!postId || refreshExisting) continue;
    for (const match of text.matchAll(/#([\p{L}\p{N}_]+)/gu)) {
      await ensure('rotom_rooker_hashtags', { post_id: postId, tag: match[1].toLowerCase() }, unchangedOnly, 'post_id');
    }
    for (const offset of [1, 2]) {
      await ensure('rotom_rooker_reactions', { post_id: postId, uuid: ids[(trainer + offset) % ids.length] }, {
        type: reactionTypes[(i + offset) % reactionTypes.length],
      }, 'post_id');
    }
    if (i % 4 === 0) await ensure('rotom_rooker_retrinos', { post_id: postId, uuid: ids[(trainer + 3) % ids.length] }, unchangedOnly, 'post_id');
  }
  for (const [i, [index, trainer, content]] of replies.entries()) {
    if (!postIds[index]) continue;
    const [text, media] = replyUpdates.get(i) ?? [content, null];
    await rewrite('rotom_rooker_posts', { uuid: ids[trainer], parent_id: postIds[index] }, 'text', content,
      { text, type: media ? 'media' : 'text', media_url: media },
      { created_at: utc(0, i) }, 'posts');
  }
  if (!refreshExisting) {
    for (const [i, follower_uuid] of ids.entries()) {
      for (const step of [1, 2]) {
        await ensure('rotom_rooker_follows', { follower_uuid, followee_uuid: ids[(i + step) % ids.length] }, unchangedOnly, 'follower_uuid');
      }
    }
  }
  for (const [i, entry] of articles.entries()) {
    if (i % 3 !== 0 || /borrador/i.test(entry[3])) continue;
    const [existing] = articleIds ? [{ id: articleIds[i] }] : await rows(
      'SELECT id FROM rotom_news WHERE author_role = ? AND title = ? ORDER BY id LIMIT 1', [marker, entry[3]],
    );
    if (!existing) continue;
    const body = newsResponses[(i / 3) % newsResponses.length];
    await rewrite('rotom_news_comments', { news_id: existing.id, uuid: ids[i % ids.length] }, 'body', body, { body }, unchangedOnly, 'comments');
  }

  for (const [i, [title, members, messages]] of chats.entries()) {
    const direct = members.length === 1;
    const name = chatName(title, members, owner);
    const type = direct ? 2 : 3;
    const description = 'Conversación de muestra de Bofftest';
    const date = utc(-2 + (i % 3), 0);
    const [old] = direct ? [] : await rows('SELECT id FROM rotom_chats WHERE type = ? AND name = ? AND description = ? LIMIT 1 FOR UPDATE',
      [type, demo + ' ' + title, description]);
    let chat_id = old?.id;
    if (old) {
      await rows('UPDATE rotom_chats SET name = ? WHERE id = ?', [name, chat_id]);
      counters.titles++;
    } else if (refreshExisting) {
      const [current] = await rows('SELECT id FROM rotom_chats WHERE type = ? AND name = ? AND description = ? ORDER BY id LIMIT 1',
        [type, name, description]);
      if (!current) continue;
      chat_id = current.id;
    } else {
      chat_id = await ensure('rotom_chats', { name, type }, { description, created_at: date });
    }
    if (!refreshExisting) {
      for (const uuid of [owner.uuid, ...members.map(trainer => ids[trainer])]) {
        await ensure('rotom_chat_members', { chat_id, uuid }, { pinned: i === 0 && uuid === owner.uuid }, 'chat_id');
      }
    }
    for (const [j, [trainer, line]] of messages.entries()) {
      const sender_uuid = ids[trainer];
      const message = legacyMessage(i, j, line);
      const messageId = await rewrite('rotom_chat_messages', { chat_id, sender_uuid }, 'content', line, message,
        { created_at: utc(-2 + (i % 3), j * 2) }, 'messages');
      if (!messageId || refreshExisting) continue;
      if (j < messages.length - 2 && i % 2 === 0) {
        await ensure('rotom_chat_message_reads', { message_id: messageId, uuid: owner.uuid }, unchangedOnly, 'message_id');
      }
      if (j % 4 === 1 && !direct) {
        await ensure('rotom_chat_message_reactions', {
          message_id: messageId, uuid: ids[members.find(member => member !== trainer)], emoji: j % 3 ? '👍' : '✨',
        }, unchangedOnly, 'message_id');
      }
    }
    const reply = ownerReplies.get(title);
    if (direct && reply) {
      const previous = summary.rotom_chat_messages ?? 0;
      await ensure('rotom_chat_messages', { chat_id, sender_uuid: owner.uuid, content: reply }, {
        type: 'text', created_at: utc(-2 + (i % 3), messages.length * 2),
      });
      counters.repliesAdded += (summary.rotom_chat_messages ?? 0) - previous;
    }
  }
  return counters;
}

async function seed(db, owner) {
  const { rows, ensure } = queryHelpers(db);
  const columns = await rows(`SELECT table_name AS name, column_name AS col FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name IN ('rotom_news', 'rotom_kart_races')`);
  const has = (table, field) => columns.some((c) => c.name === table && c.col === field);
  const modernNews = has('rotom_news', 'category_legacy');
  const articleIds = [];
  for (const [i, story] of articles.entries()) {
    const [issue, category, subcategory, title, subtitle, body, closing, image_url] = story;
    const published = !/borrador/i.test(title);
    const editorial = modernNews ? {
      exclusive: i === 0,
      big_words: i === 0 ? 3 : null,
      cover_figure: i === 3 ? '2' : null,
      cover_label: i === 3 ? 'referencias en el mapa' : null,
    } : {};
    const featured = subcategory === 'Crónica' || [10, 17, 23].includes(i);
    const [existingCover] = featured
      ? await rows('SELECT id FROM rotom_news WHERE issue = ? AND featured = 1 LIMIT 1', [issue])
      : [];
    articleIds.push(await ensure('rotom_news', { title, author_role: marker }, {
      issue, category: (modernNews ? sections : legacySections)[category], subcategory,
      subtitle: `${marker} · ${subtitle}`, published, featured: featured && !existingCover,
      author: DEMO_CAST[[0,1,2,4,0,2,3,1][i % 8]].username, image_url: image_url ?? null,
      button_text: 'Leer el artículo', claps: published ? 4 + (i * 13) % 46 : 0,
      content: `<p><em>${marker} de Furret Today.</em></p><p>${body}</p><h2>${category === 'Guías' ? 'Puesta en práctica' : 'Para la próxima visita'}</h2><p>${closing}</p>`,
      created_at: utc(-((5 - issue) * 7), 45 - i), ...editorial,
    }));
  }

  for (const { username, uuid } of DEMO_CAST) {
    const [user] = await rows('SELECT username FROM rotom_users WHERE uuid = ?', [uuid]);
    assert.equal(user?.username, username, 'Load the linked bofftest roster first');
  }

  const folders = [];
  const root = await ensure('rotom_note_folders', { uuid: owner.uuid, name: 'Cuaderno de muestra', parent_id: null }, { color: 'primary' });
  for (const [name, color] of [['Exploración', 'success'], ['Combate y karts', 'warning'], ['Redacción y feria', 'info']]) {
    folders.push(await ensure('rotom_note_folders', { uuid: owner.uuid, name, parent_id: root }, { color }));
  }
  const tags = [];
  for (const [label, color] of [['Muestra', 'primary'], ['Rutas', 'success'], ['Combate', 'warning'], ['Redacción', 'info'], ['Pendiente', 'accent']]) {
    tags.push(await ensure('rotom_note_tags', { uuid: owner.uuid, label }, { color }));
  }
  for (const [i, [folder, title, body]] of notes.entries()) {
    const [existing] = await rows(`SELECT d.id FROM rotom_documents d
      INNER JOIN rotom_user_documents u ON u.document_id = d.id
      INNER JOIN rotom_note_tag_links l ON l.document_id = d.id
      WHERE u.uuid = ? AND d.title = ? AND l.tag_id = ? LIMIT 1`, [owner.uuid, title, tags[0]]);
    const content = `<h1>${title}</h1>${body}`;
    const document_id = existing?.id ?? (await rows('INSERT INTO rotom_documents SET ?', [{
      title, type: 0, content, public: false, pinned: [0,6,14].includes(i),
      folder_id: folder === null ? null : folders[folder],
      deleted_at: i === 19 ? utc(0) : null,
    }])).insertId;
    if (!existing) summary.rotom_documents = (summary.rotom_documents ?? 0) + 1;
    await ensure('rotom_user_documents', { uuid: owner.uuid, document_id }, {}, 'document_id');
    for (const tag_id of [tags[0], ...(folder === null ? [] : [tags[folder + 1]]), ...(i % 4 === 2 ? [tags[4]] : [])]) {
      await ensure('rotom_note_tag_links', { document_id, tag_id }, {}, 'document_id');
    }
    if (i % 3 === 0) {
      const previous = `<h1>${title}</h1><p>Primera versión del cuaderno de muestra.</p>`;
      await ensure('rotom_note_versions', { document_id, label: 'Primer borrador de muestra' }, {
        content: previous, author_uuid: owner.uuid, words: title.split(/\s+/).length + 6, created_at: utc(-2, i),
      });
    }
  }

  await seedSocial(db, owner, articleIds);

  const offers = [
    ['pixelmon:water_stone', 'Piedra Agua', 'evolutivos', 330, 2],
    ['pixelmon:thunder_stone', 'Piedra Trueno', 'evolutivos', 310, 1],
    ['pixelmon:oran_berry', 'Baya Aranja', 'bayas', 35, 8],
    ['pixelmon:sitrus_berry', 'Baya Zidra', 'bayas', 55, 5],
    ['pixelmon:poke_ball', 'Poké Ball', 'pokeballs', 60, 10],
    ['pixelmon:great_ball', 'Super Ball', 'pokeballs', 110, 6],
    ['pixelmon:rare_candy', 'Caramelo Raro', 'consumibles', 450, 2],
    ['pixelmon:leaf_stone', 'Piedra Hoja', 'evolutivos', 280, 3],
  ];
  for (const [i, [item_id, itemName, category, price, qty]] of offers.entries()) {
    await ensure('rotom_wigglypop_catalog_items', { id: item_id }, { name: itemName, category, ref_price: price });
    const listing_id = await ensure('rotom_wigglypop_listings', { code: `QA-SR-ITEM-${i + 1}` }, {
      seller_uuid: ids[i % ids.length], kind: 'items', format: 'fixed', status: 'activo',
      title: `${demo} ${itemName} × ${qty}`, note: 'Anuncio ficticio para probar el catálogo y su ficha en Bofftest.',
      escrow: true, price: price * qty, value: price * qty, views: 6 + i * 7,
    });
    await ensure('rotom_wigglypop_listing_items', { listing_id, item_id }, {
      item_name: itemName, category, qty, unit_price: price,
    });
  }

  for (const [i, species] of [[0, [161, 162, 278, 279, 194]], [1, [479, 272, 279]], [2, [54, 60, 339]], [3, [162, 278, 133]], [4, [194, 195, 183, 184]]]) {
    for (const [j, pokemon_id] of species.entries()) {
      const palette_id = j === 1 && i % 2 === 0 ? 'shiny' : 'none';
      await ensure('rotom_pokedex', { uuid: ids[i], pokemon_id, form_id: 'base', palette_id }, {
        seen_at: utc(-4, j), caught_at: j === species.length - 1 ? null : utc(-3, j),
      });
    }
    await ensure('rotom_arcade_streaks', { uuid: ids[i] }, { last_claimed: utc(0), last_banner: null, streak: i + 2, total_claims: 9 + i * 3 });
  }

  const mineRewards = await rows(`SELECT id, value FROM rotom_mine_rewards
    WHERE item_id IN ('pixelmon:water_stone','pixelmon:thunder_stone','pixelmon:leaf_stone')
    ORDER BY id`);
  assert.ok(mineRewards.length > 0, 'Expected mine reward catalog');
  for (let i = 0; i < 9; i++) {
    const game_id = await ensure('rotom_mine_games', { uuid: i < 3 ? owner.uuid : ids[i % ids.length], created_at: utc(-12 + i, 11) });
    for (const reward of mineRewards.slice(0, 1 + (i % mineRewards.length))) {
      await ensure('rotom_mine_game_rewards', { game_id, reward_id: reward.id }, { value: reward.value });
    }
  }

  for (const [i, circuito] of ['Faro del puerto', 'Curvas del almacén', 'Pasarela del estuario'].entries()) {
    const race_id = await ensure('rotom_kart_races', { circuito: `${demo} ${circuito}`, fecha: utc(-5 + i) }, {
      modo: 'race', vueltas: 3, ...(has('rotom_kart_races', 'server') ? { server: 'wingull' } : {}),
    });
    for (const [position, uuid] of [ids[i], ids[(i + 1) % ids.length], ids[(i + 2) % ids.length]].entries()) {
      await ensure('rotom_kart_race_players', { race_id, uuid }, {
        nombre: DEMO_CAST[ids.indexOf(uuid)].username, posicion: position + 1, tiempo_ms: 179023 + position * 1412 + i * 522,
        mejor_vuelta_ms: 58411 + position * 107 + i * 242, vueltas_completadas: 3, dnf: false,
      });
    }
  }

  for (const [i, [title, body]] of [
    ['Plano de la feria de invierno', 'La entrada desde la plaza conecta con la mesa común y los puestos de intercambio.'],
    ['Tablón del embarcadero', 'Los avisos de prueba tendrán una fecha al pie. Los mapas se quedan en la columna de la izquierda.'],
    ['Paseo de la pasarela baja', 'El tramo desde los juncos lleva directamente al almacén. Seguid las marcas verdes para la vuelta corta.'],
  ].entries()) {
    await ensure('rotom_gobierno_anuncios', { title: `${demo} ${title}`, author_uuid: ids[2] }, {
      kind: 'anuncio', body: `Aviso ficticio de Bofftest. ${body}`, audience: 'public', pinned: i === 0,
    });
  }
  for (const [code, title, type] of [
    ['QA-SR-CAZA', 'Avistamientos del estuario', 'caza'],
    ['QA-SR-OBRAS', 'Un mirador para el puerto', 'construccion'],
  ]) {
    await ensure('rotom_gobierno_eventos', { code }, {
      type, status: 'upcoming', title: `${demo} ${title}`, brief: 'Evento ficticio de Bofftest para probar la agenda.',
      opens_at: utc(4), closes_at: utc(11), created_by_uuid: ids[2],
      ...(type === 'caza' ? { zone: 'Estuario', radius: 64 } : { build_closed_at: utc(9), rating_opens_at: utc(10), rating_closes_at: utc(11) }),
    });
  }
}

async function verify(db, owner) {
  const counts = {};
  const names = chats.map(([title,members]) => chatName(title,members,owner));
  const postBodies = posts.map((post,i)=>postUpdates.get(i)?.[0] ?? post[1]);
  const replyBodies = replies.map((reply,i)=>replyUpdates.get(i)?.[0] ?? reply[2]);
  const chatBodies = chats.flatMap(([, , messages],i)=>messages.map(([,line],j)=>legacyMessage(i,j,line).content));
  chatBodies.push(...ownerReplies.values());
  const checks = [
    ['articles', 'SELECT COUNT(*) AS n FROM rotom_news WHERE author_role = ? AND title IN (?)', [marker, articles.map((item) => item[3])], articles.length],
    ['published', 'SELECT COUNT(*) AS n FROM rotom_news WHERE author_role = ? AND title IN (?) AND published = 1', [marker, articles.map((item) => item[3])], articles.length - 2],
    ['privateNotes', 'SELECT COUNT(*) AS n FROM rotom_user_documents u JOIN rotom_documents d ON d.id = u.document_id WHERE u.uuid = ? AND d.`public` = 0 AND d.title IN (?)', [owner.uuid, notes.map((item) => item[1])], notes.length],
    ['rookers', 'SELECT COUNT(*) AS n FROM rotom_rooker_posts p JOIN rotom_rooker_profiles r ON r.uuid = p.uuid WHERE p.uuid IN (?) AND p.text IN (?)', [ids, [...postBodies,...replyBodies]], posts.length + replies.length],
    ['chats', 'SELECT COUNT(*) AS n FROM rotom_chats c JOIN rotom_chat_members u ON u.chat_id = c.id WHERE u.uuid = ? AND c.name IN (?)', [owner.uuid, names], chats.length],
    ['chatMessages', 'SELECT COUNT(*) AS n FROM rotom_chat_messages m JOIN rotom_chats c ON c.id = m.chat_id JOIN rotom_chat_members u ON u.chat_id = c.id WHERE u.uuid = ? AND c.name IN (?) AND m.sender_uuid IN (?) AND m.content IN (?)', [owner.uuid, names, [...ids,owner.uuid], chatBodies], chatBodies.length],
    ['marketListings', 'SELECT COUNT(*) AS n FROM rotom_wigglypop_listings l WHERE l.seller_uuid IN (?) AND l.code LIKE ? AND EXISTS (SELECT 1 FROM rotom_wigglypop_listing_items i WHERE i.listing_id=l.id)', [ids, 'QA-SR-ITEM-%'], 8],
    ['pokedexRows', 'SELECT COUNT(*) AS n FROM rotom_pokedex WHERE uuid IN (?)', [ids], 18, true],
    ['arcadeStreaks', 'SELECT COUNT(*) AS n FROM rotom_arcade_streaks WHERE uuid IN (?)', [ids], 5],
    ['mineGames', 'SELECT COUNT(*) AS n FROM rotom_mine_games g WHERE g.uuid IN (?) AND g.created_at IN (?) AND EXISTS (SELECT 1 FROM rotom_mine_game_rewards r WHERE r.game_id = g.id)', [[...ids, owner.uuid], Array.from({length:9},(_,i)=>utc(-12+i,11))], 9],
    ['kartRaces', 'SELECT COUNT(DISTINCT p.race_id) AS n FROM rotom_kart_race_players p JOIN rotom_kart_races r ON r.id=p.race_id WHERE p.uuid IN (?) AND r.circuito LIKE ?', [ids, `${demo}%`], 3],
    ['governmentNotices', 'SELECT COUNT(*) AS n FROM rotom_gobierno_anuncios WHERE author_uuid = ? AND title LIKE ?', [ids[2], `${demo}%`], 3],
    ['governmentEvents', 'SELECT COUNT(*) AS n FROM rotom_gobierno_eventos WHERE code IN (?,?)', ['QA-SR-CAZA', 'QA-SR-OBRAS'], 2],
  ];
  for (const [label, sql, args, expected, minimum] of checks) {
    const [[result]] = await db.query(sql, args);
    counts[label] = Number(result.n);
    if (minimum) assert.ok(counts[label] >= expected, label);
    else assert.equal(counts[label], expected, label);
  }
  return counts;
}

async function main() {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.pathname, '/bofftest');
  assert.notEqual(process.env.NODE_ENV, 'production');
  const db = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: 'Z' });
  try {
    const [[target]] = await db.query("SELECT DATABASE() AS name, GET_LOCK('bofftest:roster', 5) AS locked");
    assert.equal(target.name, 'bofftest');
    assert.equal(target.locked, 1);
    await db.query("SET time_zone = '+00:00'");
    const [[owner]] = await db.query('SELECT uuid, world FROM rotom_users WHERE username = ?', [ownerName]);
    assert.ok(owner, 'Test player not found');
    if (process.argv.includes('--verify')) {
      console.log(JSON.stringify({ database: target.name, owner: ownerName, counts: await verify(db, owner) }, null, 2));
      return;
    }
    await db.beginTransaction();
    try {
      let social;
      if (process.argv.includes('--social-only')) {
        social = await seedSocial(db, owner, null, true);
        const [users] = await db.query(
          'SELECT id,username,uuid FROM boffmedia_users WHERE deleted_at IS NULL AND username IN (?)',
          [ROSTER.map(([,username])=>username)],
        );
        const byName = new Map(users.map(user=>[user.username,user]));
        const players = ROSTER.map(([name, username, uuid])=>{
          const user = byName.get(username);
          assert.equal(user?.uuid,uuid,'Missing linked roster user: '+username);
          return { name, uuid, userId:user.id };
        });
        social.roster = await seedChats(api('drizzle-orm/mysql2').drizzle(db), players, true);
      } else {
        await seed(db, owner);
      }
      const counts = await verify(db, owner);
      if (commit) await db.commit();
      else await db.rollback();
      console.log(JSON.stringify({ database: target.name, owner: ownerName, committed: commit, counts, inserted: summary, social }, null, 2));
    } catch (error) {
      await db.rollback();
      throw error;
    }
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error.code ? `${error.code} ${error.sqlMessage ?? ''}` : error.message);
  process.exitCode = 1;
});
