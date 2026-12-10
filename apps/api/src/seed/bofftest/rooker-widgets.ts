import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { rotomNotifications } from '../../_db/schema/SmartRotom';
import { pokedexRegistry } from '../../_db/schema/SmartRotomPokedex';
import {
  rookerBookmarks,
  rookerFollows,
  rookerHashtags,
  rookerPosts,
  rookerProfiles,
  rookerReactions,
  rookerRetrinos,
} from '../../_db/schema/SmartRotomRooker';
import type { Player } from './players';
import { ensureId, type SeedTransaction } from './rows';

export async function seedRookerWidgets(
  tx: SeedTransaction,
  players: Player[],
) {
  const [luisca, kamina, ficus, shu, hammer, yinarimi, prima] = players;
  const profiles = await tx
    .select({ uuid: rookerProfiles.uuid, handle: rookerProfiles.handle })
    .from(rookerProfiles)
    .where(inArray(rookerProfiles.uuid, [luisca.uuid, yinarimi.uuid]));
  const handle = new Map(
    profiles.map((profile) => [profile.uuid, profile.handle]),
  );
  const luiscaHandle = handle.get(luisca.uuid);
  const editorHandle = handle.get(yinarimi.uuid);
  if (!luiscaHandle || !editorHandle)
    throw new Error('Missing seeded Rooker profiles.');
  const mention = '@' + luiscaHandle;
  const editor = '@' + editorHandle;

  const [pinned] = await tx
    .select({ id: rookerPosts.id })
    .from(rookerPosts)
    .where(
      and(
        eq(rookerPosts.uuid, luisca.uuid),
        eq(rookerPosts.pinned, true),
        isNull(rookerPosts.parentId),
      ),
    )
    .limit(1);

  const posts = [
    {
      uuid: luisca.uuid,
      type: 'text',
      text:
        'Hoy toca paseo por el puerto 🌊 ' + editor + ' ¿nos vemos en el faro?',
    },
    {
      uuid: luisca.uuid,
      type: 'media',
      text: 'La vista desde el embarcadero al cerrar la ruta 🐦 #PuertoWingull',
      mediaUrl: '/boffmedia/img/events/wingull/banner.png',
      pinned: !pinned,
    },
    {
      uuid: prima.uuid,
      type: 'media',
      text: 'Cuando el ferry sale y aún sigues comprando bayas 😂 #PuertoWingull',
      mediaUrl: '/smartrotom/img/apps/chatapp/stickers/torchic_run.webp',
    },
    {
      uuid: yinarimi.uuid,
      type: 'media',
      text: 'Eevee saluda desde el puesto de la redacción 👋 #PuertoWingull',
      mediaUrl: '/smartrotom/img/apps/chatapp/stickers/eevee_wave.webp',
    },
  ];
  const postIds: number[] = [];
  for (const post of posts) {
    const postId = await ensureId(
      tx,
      rookerPosts,
      and(
        eq(rookerPosts.uuid, post.uuid),
        eq(rookerPosts.text, post.text),
        isNull(rookerPosts.parentId),
      )!,
      post,
    );
    postIds.push(postId);
    if (post.text.includes('#PuertoWingull')) {
      await tx
        .insert(rookerHashtags)
        .values({ postId, tag: 'puertowingull' })
        .onDuplicateKeyUpdate({ set: { tag: sql`tag` } });
    }
  }
  const [, photoId, stickerId, animationId] = postIds;

  // Prefer a shiny catch owned by Luisca. Reuse its existing top-level trino if present.
  const [capture] = await tx
    .select({ id: pokedexRegistry.id })
    .from(pokedexRegistry)
    .where(
      and(
        eq(pokedexRegistry.uuid, luisca.uuid),
        isNotNull(pokedexRegistry.caughtAt),
      ),
    )
    .orderBy(sql`${pokedexRegistry.paletteId} <> 'shiny'`, pokedexRegistry.id)
    .limit(1);
  if (capture) {
    await ensureId(
      tx,
      rookerPosts,
      and(
        eq(rookerPosts.uuid, luisca.uuid),
        eq(rookerPosts.captureId, capture.id),
        isNull(rookerPosts.parentId),
      )!,
      {
        uuid: luisca.uuid,
        type: 'capture',
        captureId: capture.id,
        text: 'Primera captura de la ruta del faro ✨',
      },
    );
  }

  await tx
    .insert(rookerFollows)
    .values([
      { followerUuid: luisca.uuid, followeeUuid: prima.uuid },
      { followerUuid: luisca.uuid, followeeUuid: yinarimi.uuid },
      { followerUuid: prima.uuid, followeeUuid: luisca.uuid },
      { followerUuid: yinarimi.uuid, followeeUuid: luisca.uuid },
    ])
    .onDuplicateKeyUpdate({ set: { followeeUuid: sql`followee_uuid` } });
  await tx
    .insert(rookerReactions)
    .values([
      { postId: photoId, uuid: kamina.uuid, type: 'heart' },
      { postId: photoId, uuid: ficus.uuid, type: 'heart' },
      { postId: photoId, uuid: shu.uuid, type: 'pokeball' },
      { postId: photoId, uuid: hammer.uuid, type: 'choque' },
      { postId: photoId, uuid: prima.uuid, type: 'shiny' },
      { postId: photoId, uuid: yinarimi.uuid, type: 'fuego' },
      { postId: stickerId, uuid: luisca.uuid, type: 'shiny' },
    ])
    .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });
  await tx
    .insert(rookerBookmarks)
    .values({ postId: stickerId, uuid: luisca.uuid })
    .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });
  await tx
    .insert(rookerRetrinos)
    .values([
      { postId: animationId, uuid: luisca.uuid },
      { postId: photoId, uuid: prima.uuid },
    ])
    .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });

  const reply = mention + ' ¿Nos dejas usar esta foto en la portada? 📸';
  const response = editor + ' ¡Claro! La próxima hago otra desde el ferry.';
  const replies: number[] = [];
  for (const [uuid, text] of [
    [yinarimi.uuid, reply],
    [luisca.uuid, response],
  ]) {
    replies.push(
      await ensureId(
        tx,
        rookerPosts,
        and(
          eq(rookerPosts.parentId, photoId),
          eq(rookerPosts.uuid, uuid),
          eq(rookerPosts.text, text),
        )!,
        { uuid, text, type: 'text', parentId: photoId },
      ),
    );
  }

  for (const notification of [
    {
      title: editor + ' respondió tu trino',
      body: reply,
      link: '/smartrotom/rooker/trino/' + replies[0],
      isRead: false,
    },
    {
      title: 'Nuevas reacciones en tu foto del puerto',
      body: 'Tu foto del embarcadero tiene nuevas reacciones.',
      link: '/smartrotom/rooker/trino/' + photoId,
      isRead: true,
    },
  ]) {
    await ensureId(
      tx,
      rotomNotifications,
      and(
        eq(rotomNotifications.userUuid, luisca.uuid),
        eq(rotomNotifications.type, 'rooker'),
        eq(rotomNotifications.title, notification.title),
        eq(rotomNotifications.link, notification.link),
      )!,
      { userUuid: luisca.uuid, type: 'rooker', ...notification },
    );
  }
}
