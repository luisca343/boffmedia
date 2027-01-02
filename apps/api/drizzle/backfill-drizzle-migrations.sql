-- GENERATED FILE -- DO NOT EDIT.
-- Source:     apps/api/drizzle/migrations (read through drizzle-orm's own readMigrationFiles)
-- Regenerate: node scripts/generate-migration-backfill.mjs
--
-- Records the current journal (62 entries) in an empty ledger.
--
-- RUN THIS ONLY ON A DATABASE WHERE EVERY MIGRATION IN THE JOURNAL IS ALREADY
-- APPLIED. On a fresh database, run the migrations instead -- backfilling there
-- would skip them forever and leave you with an empty schema the tooling
-- believes is current.
--
-- Safe to run twice: the insert is guarded on the ledger being empty, so a
-- non-empty ledger is left exactly as it was rather than being appended to.
--
--   mysql -u <user> -p <database> < apps/api/drizzle/backfill-drizzle-migrations.sql

CREATE TABLE IF NOT EXISTS `__drizzle_migrations` (
  id serial primary key,
  hash text not null,
  created_at bigint
);

-- Read the count once before inserting the journal entries.
SET @ledger_rows := (SELECT COUNT(*) FROM `__drizzle_migrations`);

INSERT INTO `__drizzle_migrations` (`hash`, `created_at`)
SELECT * FROM (
  SELECT 'dc4731aa63ac2b26eda5574ad0824955b09f9622d92290f63fbc00052cd4cbc7', 1796324255286  -- 0000_baseline_0_10_0
  UNION ALL SELECT 'bc8328f1fc1f904fdbad1c8f4ce51997891f5b0e10ec78792cc94564e9190e69', 1796679583316  -- 0001_media
  UNION ALL SELECT '06ec299190afdcad7413c07972de7d358922c147bc5b257dd2b02f1a48de6390', 1796683937749  -- 0002_furrettoday_sections
  UNION ALL SELECT '2a72f179d397d17babcc0da9418d7b6c0e376f959bfde617a4951708795e1f92', 1796694965539  -- 0003_furrettoday_poll
  UNION ALL SELECT '9921e88f48f5329f15386261e7b5b7ec626d5b5de8d9a9152a442ac2dbb893b4', 1796723358344  -- 0004_furrettoday_brief
  UNION ALL SELECT '71681fa95b0eeec84a20d8a21c45bc46a7dd59e148d87414a603022025038e20', 1796724857346  -- 0005_furrettoday_submissions
  UNION ALL SELECT 'f694b23a486da21ec9827ba73dc9f1d88e11d7b22de012a5d8da01bd40f593ce', 1796727663213  -- 0006_furrettoday_poster_quiz
  UNION ALL SELECT '08f18a528a7ffc57ed2820a434c343e2a4ea2847d5e3a2a713c02515adfd0a29', 1796730409614  -- 0007_furrettoday_comment_hide
  UNION ALL SELECT 'e7695111f1f153871ca461838c3be49eb625d75453cf709ca8abdeb3b479a67d', 1796732331936  -- 0008_furrettoday_extras
  UNION ALL SELECT '92c81205611905d02feaf220c9604de25e1362256fc6adea4eb17cf680dc975d', 1796744175721  -- 0009_arcade_delivered_at
  UNION ALL SELECT 'f1f718708b93f718f089da37481067220f4c85d2b4175922cd86cea9a81ef49f', 1796828080521  -- 0010_misiones_events
  UNION ALL SELECT 'e1dc90eecde645ce84673b7bd7033759fc76fc36be9c2b2e7e99f0b132c85f3d', 1797008883735  -- 0011_starbank_account_name_scope
  UNION ALL SELECT '1055acf40f54beaaf3bea9b8b99bf744f614faa07d0effe6d2d4b8ec28784e73', 1797013568053  -- 0012_starbank_payment_requests
  UNION ALL SELECT '260d4c86454c3b20efc2c50f8ecbd9bd868cfa1a75ff7ba5ee1440ab3a425bcf', 1797017570438  -- 0013_starbank_account_archived_at
  UNION ALL SELECT 'fde439a2e411ab0f08adb79b163c7655db850aa3cee4adfd0bf2feff7885a963', 1797019815483  -- 0014_starbank_shared_accounts
  UNION ALL SELECT '0f6bd7555db27fc6c0337c83647f82a5603d7c9835f25502fd899eb9269c5da2', 1797021993025  -- 0015_starbank_invite_limit_nullable
  UNION ALL SELECT 'd49b3b48c79218af4a47f3f6e31ec652174f412a728f3b9d3bd50b376f0ca10b', 1797025204442  -- 0016_starbank_favorites
  UNION ALL SELECT '5c549775e9fd25b658ccb5364e2718e02d5f30b02dc06c6bd99ce3f4d8396c10', 1797070783750  -- 0017_notas_share
  UNION ALL SELECT 'b087c02b4b5fa39030cb517f6652dace24dc6cf75207182100f823d9176ef259', 1797074986799  -- 0018_note_templates
  UNION ALL SELECT 'ffcfe1236a4a8c4219cfa72ca2aaa3a82cb4fabbf7a60615eff446b282ac388c', 1797077668595  -- 0019_note_captures
  UNION ALL SELECT '59d49b6d29fae2c0352be875d6e68cdca31d3c41824528fe98b81926b59bb131', 1797107076936  -- 0020_pc_prefs
  UNION ALL SELECT '9dd9f6102cb43453b256405fbb4c20737ed5db4cb6ecfa5b9aaf651495cf786b', 1797184280637  -- 0021_gobierno_caso_notas
  UNION ALL SELECT 'ae9e223744a9e2803efadc4589bad71e33da763bf6931b638100762c78797439', 1797188212507  -- 0022_gobierno_avistamientos
  UNION ALL SELECT 'c80564814fbce91b1c66e3bcccedf8c5857ab4f60a2f543328519cc2b043a169', 1797200082841  -- 0023_gobierno_consultas_normativa
  UNION ALL SELECT '3766349a24a1a710a25ae4bdf5f3e3f031cf24dbdb68526fac65f53b618f7c84', 1797210039620  -- 0024_gobierno_servicio
  UNION ALL SELECT 'e550dd5f751ed84972741c22e2c90b76b659a6067ce4a165ebc75089871f7d2d', 1797258521503  -- 0025_rooker_post_deleted_at
  UNION ALL SELECT 'e719d40a11b0823747e35cdf8cf3f42209b116156f65a039d83625081a9b4778', 1797260821947  -- 0026_rooker_profile_institution
  UNION ALL SELECT 'fc47af7c85378b71e9b9ad6fc8039355fd4297051ce340e91ec143883d12743b', 1797265039001  -- 0027_rooker_blocks
  UNION ALL SELECT '8961de264ff4223bb00cf9d48811aa424757192ca6a1f96f6fb7597ae7fe8a01', 1797268553090  -- 0028_rooker_notification_refs
  UNION ALL SELECT '28ab73d6fd902ccacd2f2653f8fedad3a0a979909e85104f2415aabe7a26a2c2', 1797271190109  -- 0029_taxi_trips
  UNION ALL SELECT '212a6d2d7062c8f445f5b66bb072ef2a962cca9853bf3a0b8013231153e5e17c', 1797273014768  -- 0030_rooker_profile_prefs
  UNION ALL SELECT '3686ee2e0c84023b3f08b44105a880daa6ea67d5917928700275efe542927606', 1797275177870  -- 0031_rooker_quotes_polls
  UNION ALL SELECT 'bf96e83f67a5dea201ade34c02d07946de88c7a9b70886938f6f6051c33b7c1a', 1797275267116  -- 0032_taxi_trips_group
  UNION ALL SELECT '7984c79ccca52fff3c1687bc2cf47430087ab4e641d5163cfdc0d8990828c8ad', 1797280655977  -- 0033_rooker_post_place
  UNION ALL SELECT 'c5ea1ecbf6949b26b3ad88d84fec0c7ee8089529e531d1b995eb2a899898149f', 1797282997930  -- 0034_pullbewear_owned
  UNION ALL SELECT 'd0cfd9a9a306cf04baa100a0f78f51c3008211a023f499c9efee2a5e8cd8caa6', 1797284710763  -- 0035_bidkea_tables
  UNION ALL SELECT '170a00ce48b8c8180c878a8bc649f8f75922f4f7e726c4e49f64a2a8741b1025', 1797285822976  -- 0036_rooker_reactions_created_idx
  UNION ALL SELECT '0375d955af3e50493c12ede06ba9de52d49e8519b0da4440f1e009b1b18f1f25', 1797288087041  -- 0037_bidkea_saved
  UNION ALL SELECT '0d6ac134ce7fb766cd55c5b8d03c37c4c025266e492503a9bc399220bf812042', 1797292554184  -- 0038_pullbewear_saved
  UNION ALL SELECT 'fc81ec3f2626235b969794a6bddd1b223b2196cbd95451dd3701455a26b45618', 1797292620018  -- 0039_bidkea_editions
  UNION ALL SELECT '74465c1f9d10e500b16ab8ffa184265d0efb8550d9f289655ac31275f5a52a00', 1797295519341  -- 0040_bidkea_gift_columns
  UNION ALL SELECT 'cef95170e6eb79929b23296829e1fb1515152a114e238ddb8432197dccd0b361', 1797360212580  -- 0041_wigglypop_types_incidents
  UNION ALL SELECT '752a986919b8ba555eb8996c7ffb2db7d58d4290db21258a30a187593946e3e4', 1797362934039  -- 0042_wigglypop_reviews_per_seller
  UNION ALL SELECT 'fdd10eb9962b373f840d205088e9d0e38bf1cdddf1e56c3fb4421164da4265ba', 1797364872920  -- 0043_wigglypop_offers_bids
  UNION ALL SELECT '843b37a60096531c69c55b6fa6aa402481bd1dc128fc8338cfac69128332df6a', 1797365644294  -- 0044_wigglypop_trade_delivery
  UNION ALL SELECT 'eb31f6f0f4384f6329b0d6e359faa0f8a91f4946e737ed3ec98ed311145a06fd', 1797366602312  -- 0045_wigglypop_saved_searches
  UNION ALL SELECT '6fcb88fc7dbafa9100c543f6a3ed413a54bdb5fa34f8c94bd6dfb199c88ec227', 1797380158379  -- 0046_chat_reply_edit
  UNION ALL SELECT 'a4dfc04f63a6c56c95b2858b6971d0646b259a16eb48d7ae56e725c40d3aca48', 1797414646297  -- 0047_chat_blocks
  UNION ALL SELECT '85e977606bac3a574e867e7f9bc57c447b8382ace18fe2bef9e8f633fb2889d0', 1797418143758  -- 0048_chat_member_roles
  UNION ALL SELECT 'f3abebead4156cf83ec3db7316c50cdeb3021415dd4f2e73d2ce52807b6a549b', 1797433462378  -- 0049_chat_meet_answers
  UNION ALL SELECT '45362a5eaadddbc7e0cff48589537b7b6ec49ef6fa956f1662fc1ee0feed26e3', 1797517192207  -- 0050_gobierno_red_viaria_sl3
  UNION ALL SELECT '21a2cebdb966605a47d9e362d7d7f39d91e146dd83fe39ca5e4ebeae7dac32e5', 1797517650719  -- 0051_gobierno_red_viaria_sl4
  UNION ALL SELECT '3569d2af2c02563a972c17c980489d36ab9058ac13c3fc4584a49c927479c5be', 1797962587340  -- 0052_starbank_shop_receipts
  UNION ALL SELECT 'a010fa99a4450e4989d7e4597da562d551da03b0d639e351b723406d373e7768', 1798290000000  -- 0053_wingull2_role_names
  UNION ALL SELECT '00d50ed6b8fd4ec989a88bf80f3f2d079e2886449df4ecfed51a8b08770a2b94', 1798296935036  -- 0054_gobierno_oficios
  UNION ALL SELECT '20c21cc17cd56a4ae1b114e9f1c49f99a14b7479731a872da3acb037b4c94020', 1798565000000  -- 0055_vgc_regulation
  UNION ALL SELECT '28b7d76c9e62f7315de78d1c521f6c35def515e7ec39980b126c19b67cb20114', 1798565001000  -- 0056_vgc_circuit
  UNION ALL SELECT 'd661ba16c1c4370181c36b2b9327021ceecf6357acef55dd999912d4963ae341', 1798570500000  -- 0057_vgc_seasons
  UNION ALL SELECT '5be967250ed18efc5ab5b7d916ab4b0f77234b06ce49b797dd74a1d655119cae', 1798585000058  -- 0058_starbank_vehicle_receipts
  UNION ALL SELECT '8026704ddd5daae805d60ff252d0ddae869e7b4b59587b9eb6f280707781ce8b', 1798585000059  -- 0059_starbank_services
  UNION ALL SELECT 'daa22057904aa2fad6894c8f8f583816069293a80ed8b07d925c876664e091a8', 1798585000060  -- 0060_starbank_market
  UNION ALL SELECT '07a3830d03eb91ef135d51f94e13749fc09738a6694185bce79312597f0d9690', 1798736967814  -- 0061_npc_rewards
) AS applied
WHERE @ledger_rows = 0;

-- What you should see: 62 rows, and a newest `created_at` of
-- 1798736967814 (0061_npc_rewards).
-- If `ledger_rows_before` is not 0, nothing was written and the ledger already
-- had content -- work out why before forcing anything.
SELECT
  @ledger_rows                                   AS ledger_rows_before,
  COUNT(*)                                       AS ledger_rows_now,
  MAX(created_at)                                AS newest_created_at
FROM `__drizzle_migrations`;
