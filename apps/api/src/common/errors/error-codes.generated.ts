// GENERATED FILE — DO NOT EDIT.
// Source: apps/api/src/common/errors/catalog.json
// Regenerate: pnpm generate:error-codes

/** Stable, machine-readable codes for errors that surface to a user. */
export const ApiErrorCode = {
  ACTOR_NOT_SELF: 'ACTOR_NOT_SELF',
  ARCADE_STREAK_ALREADY_CLAIMED: 'ARCADE_STREAK_ALREADY_CLAIMED',
  AUTH_CLIENT_NOT_ALLOWED: 'AUTH_CLIENT_NOT_ALLOWED',
  AUTH_EMAIL_NOT_VERIFIED: 'AUTH_EMAIL_NOT_VERIFIED',
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_REFRESH_INVALID: 'AUTH_REFRESH_INVALID',
  AUTH_REFRESH_REUSE_DETECTED: 'AUTH_REFRESH_REUSE_DETECTED',
  AUTH_STEP_UP_REQUIRED: 'AUTH_STEP_UP_REQUIRED',
  AUTH_TWO_FACTOR_ALREADY_ENROLLED: 'AUTH_TWO_FACTOR_ALREADY_ENROLLED',
  AUTH_TWO_FACTOR_ENROLMENT_REQUIRED: 'AUTH_TWO_FACTOR_ENROLMENT_REQUIRED',
  AUTH_TWO_FACTOR_INVALID_CODE: 'AUTH_TWO_FACTOR_INVALID_CODE',
  AUTH_TWO_FACTOR_NOT_ENROLLED: 'AUTH_TWO_FACTOR_NOT_ENROLLED',
  AUTH_TWO_FACTOR_REQUIRED: 'AUTH_TWO_FACTOR_REQUIRED',
  AUTH_TWO_FACTOR_UNAVAILABLE: 'AUTH_TWO_FACTOR_UNAVAILABLE',
  BANK_ACCOUNT_ARCHIVED: 'BANK_ACCOUNT_ARCHIVED',
  BANK_ACCOUNT_NAME_INVALID: 'BANK_ACCOUNT_NAME_INVALID',
  BANK_ACCOUNT_NAME_TAKEN: 'BANK_ACCOUNT_NAME_TAKEN',
  BANK_ACCOUNT_NOT_ARCHIVABLE: 'BANK_ACCOUNT_NOT_ARCHIVABLE',
  BANK_ACCOUNT_NOT_OWNED: 'BANK_ACCOUNT_NOT_OWNED',
  BANK_ACCOUNT_NOT_SHAREABLE: 'BANK_ACCOUNT_NOT_SHAREABLE',
  BANK_ACCOUNT_NOT_TITULAR: 'BANK_ACCOUNT_NOT_TITULAR',
  BANK_ACCOUNT_NOT_YOURS: 'BANK_ACCOUNT_NOT_YOURS',
  BANK_ACCOUNT_OWNER_REQUIRED: 'BANK_ACCOUNT_OWNER_REQUIRED',
  BANK_ALREADY_MEMBER: 'BANK_ALREADY_MEMBER',
  BANK_AMOUNT_NOT_POSITIVE: 'BANK_AMOUNT_NOT_POSITIVE',
  BANK_BALANCE_ADJUST_FAILED: 'BANK_BALANCE_ADJUST_FAILED',
  BANK_DAILY_LIMIT_EXCEEDED: 'BANK_DAILY_LIMIT_EXCEEDED',
  BANK_FAVORITE_INVALID: 'BANK_FAVORITE_INVALID',
  BANK_FAVORITE_LIMIT: 'BANK_FAVORITE_LIMIT',
  BANK_IDEMPOTENCY_CONFLICT: 'BANK_IDEMPOTENCY_CONFLICT',
  BANK_IDEMPOTENCY_KEY_INVALID: 'BANK_IDEMPOTENCY_KEY_INVALID',
  BANK_INSUFFICIENT_FUNDS: 'BANK_INSUFFICIENT_FUNDS',
  BANK_INSUFFICIENT_FUNDS_PURCHASE: 'BANK_INSUFFICIENT_FUNDS_PURCHASE',
  BANK_INVITE_NOT_FOUND: 'BANK_INVITE_NOT_FOUND',
  BANK_INVITE_NOT_PENDING: 'BANK_INVITE_NOT_PENDING',
  BANK_MAIN_ACCOUNT_EXISTS: 'BANK_MAIN_ACCOUNT_EXISTS',
  BANK_MC_ACCOUNT_REQUIRED: 'BANK_MC_ACCOUNT_REQUIRED',
  BANK_MEMBER_INVALID: 'BANK_MEMBER_INVALID',
  BANK_MEMBER_NOT_FOUND: 'BANK_MEMBER_NOT_FOUND',
  BANK_NEGATIVE_BALANCE: 'BANK_NEGATIVE_BALANCE',
  BANK_REPORT_NO_WEB_ACCOUNT: 'BANK_REPORT_NO_WEB_ACCOUNT',
  BANK_REQUEST_INVALID: 'BANK_REQUEST_INVALID',
  BANK_REQUEST_NOT_FOUND: 'BANK_REQUEST_NOT_FOUND',
  BANK_REQUEST_NOT_PENDING: 'BANK_REQUEST_NOT_PENDING',
  BANK_REQUEST_NOT_YOURS: 'BANK_REQUEST_NOT_YOURS',
  BANK_REQUEST_REMIND_TOO_SOON: 'BANK_REQUEST_REMIND_TOO_SOON',
  BANK_SAME_ACCOUNT: 'BANK_SAME_ACCOUNT',
  BANK_SOURCE_ACCOUNT_NOT_FOUND: 'BANK_SOURCE_ACCOUNT_NOT_FOUND',
  BANK_TARGET_ACCOUNT_NOT_FOUND: 'BANK_TARGET_ACCOUNT_NOT_FOUND',
  BANK_TRANSACTION_NOT_YOURS: 'BANK_TRANSACTION_NOT_YOURS',
  BANK_TRANSFER_FAILED: 'BANK_TRANSFER_FAILED',
  BIDKEA_EDITION_CLOSED: 'BIDKEA_EDITION_CLOSED',
  BIDKEA_EDITION_OWNED: 'BIDKEA_EDITION_OWNED',
  BIDKEA_EDITION_SOLD_OUT: 'BIDKEA_EDITION_SOLD_OUT',
  BIDKEA_FAILED: 'BIDKEA_FAILED',
  BIDKEA_GIFT_INVALID: 'BIDKEA_GIFT_INVALID',
  BIDKEA_GIFT_NO_ACCOUNT: 'BIDKEA_GIFT_NO_ACCOUNT',
  BIDKEA_GIFT_UNKNOWN_PLAYER: 'BIDKEA_GIFT_UNKNOWN_PLAYER',
  BIDKEA_NO_ACCOUNT: 'BIDKEA_NO_ACCOUNT',
  BIDKEA_PENDING: 'BIDKEA_PENDING',
  BIDKEA_PIECE_UNAVAILABLE: 'BIDKEA_PIECE_UNAVAILABLE',
  BIDKEA_PRICE_CHANGED: 'BIDKEA_PRICE_CHANGED',
  BIDKEA_SHORT_BALANCE: 'BIDKEA_SHORT_BALANCE',
  CHANGELOG_CONTENT_INVALID: 'CHANGELOG_CONTENT_INVALID',
  CHANGELOG_ENTRY_NOT_FOUND: 'CHANGELOG_ENTRY_NOT_FOUND',
  CHANGELOG_SPANISH_REVIEW_REQUIRED: 'CHANGELOG_SPANISH_REVIEW_REQUIRED',
  CHAT_BLOCKED: 'CHAT_BLOCKED',
  CHAT_CALL_NO_PARTICIPANTS: 'CHAT_CALL_NO_PARTICIPANTS',
  CHAT_GROUP_NO_ACCESS: 'CHAT_GROUP_NO_ACCESS',
  CHAT_MEMBERSHIP_FIXED: 'CHAT_MEMBERSHIP_FIXED',
  CHAT_MESSAGE_NOT_DELETABLE: 'CHAT_MESSAGE_NOT_DELETABLE',
  CHAT_MESSAGE_NOT_EDITABLE: 'CHAT_MESSAGE_NOT_EDITABLE',
  CHAT_NOT_FOUND: 'CHAT_NOT_FOUND',
  CHAT_NOT_MEMBER: 'CHAT_NOT_MEMBER',
  DATA_EXPORT_EXPIRED: 'DATA_EXPORT_EXPIRED',
  DATA_EXPORT_NOT_READY: 'DATA_EXPORT_NOT_READY',
  DATA_EXPORT_TOO_SOON: 'DATA_EXPORT_TOO_SOON',
  EVENT_DELETE_BLOCKED_BY_TOURNAMENT: 'EVENT_DELETE_BLOCKED_BY_TOURNAMENT',
  EVENT_LIFECYCLE_FORWARD_ONLY: 'EVENT_LIFECYCLE_FORWARD_ONLY',
  EVENT_REOPEN_BLOCKED_BY_RANDOMIZER: 'EVENT_REOPEN_BLOCKED_BY_RANDOMIZER',
  FICUSAI_DAILY_BUDGET_SPENT: 'FICUSAI_DAILY_BUDGET_SPENT',
  FICUSAI_INPUT_TOO_LARGE: 'FICUSAI_INPUT_TOO_LARGE',
  FICUSAI_REQUEST_BUSY: 'FICUSAI_REQUEST_BUSY',
  FURRET_LIMIT_REACHED: 'FURRET_LIMIT_REACHED',
  FURRET_POLL_CLOSED: 'FURRET_POLL_CLOSED',
  FURRET_POLL_LOCKED: 'FURRET_POLL_LOCKED',
  FURRET_SUBMISSION_QUOTA: 'FURRET_SUBMISSION_QUOTA',
  GOB_CITIZEN_NOT_FOUND: 'GOB_CITIZEN_NOT_FOUND',
  GOB_OFICIO_NOT_FOUND: 'GOB_OFICIO_NOT_FOUND',
  HYTALE_ENGINE_UNAVAILABLE: 'HYTALE_ENGINE_UNAVAILABLE',
  HYTALE_INVALID_SEED: 'HYTALE_INVALID_SEED',
  HYTALE_INVALID_TILE: 'HYTALE_INVALID_TILE',
  HYTALE_WORKER_BUSY: 'HYTALE_WORKER_BUSY',
  MATCH_AMENDMENT_CONFLICT: 'MATCH_AMENDMENT_CONFLICT',
  MATCH_SETTLED_CONCURRENTLY: 'MATCH_SETTLED_CONCURRENTLY',
  MEDIA_FOLLOW_LIMIT: 'MEDIA_FOLLOW_LIMIT',
  MEDIA_ITEM_INVALID: 'MEDIA_ITEM_INVALID',
  MEDIA_SAVED_LIMIT: 'MEDIA_SAVED_LIMIT',
  MEDIA_SOURCE_DUPLICATE: 'MEDIA_SOURCE_DUPLICATE',
  MEDIA_SOURCE_INVALID: 'MEDIA_SOURCE_INVALID',
  MEDIA_SOURCE_NOT_FOUND: 'MEDIA_SOURCE_NOT_FOUND',
  MEDIA_SOURCE_NOT_FOUND_UPSTREAM: 'MEDIA_SOURCE_NOT_FOUND_UPSTREAM',
  MEDIA_TWITCH_NOT_LINKED: 'MEDIA_TWITCH_NOT_LINKED',
  MEDIA_TWITCH_OAUTH_FAILED: 'MEDIA_TWITCH_OAUTH_FAILED',
  MEDIA_TWITCH_REDIRECT_INVALID: 'MEDIA_TWITCH_REDIRECT_INVALID',
  MEDIA_TWITCH_UNAVAILABLE: 'MEDIA_TWITCH_UNAVAILABLE',
  MEDIA_UPSTREAM_NOT_CONFIGURED: 'MEDIA_UPSTREAM_NOT_CONFIGURED',
  MEDIA_YOUTUBE_UNAVAILABLE: 'MEDIA_YOUTUBE_UNAVAILABLE',
  MISIONES_ACTION_INVALID: 'MISIONES_ACTION_INVALID',
  MISIONES_ACTION_REFUSED: 'MISIONES_ACTION_REFUSED',
  MISIONES_EVENT_NOT_FOUND: 'MISIONES_EVENT_NOT_FOUND',
  MISIONES_EVENT_QUESTS_OVERLAP: 'MISIONES_EVENT_QUESTS_OVERLAP',
  MISIONES_EVENT_QUESTS_UNKNOWN: 'MISIONES_EVENT_QUESTS_UNKNOWN',
  MISIONES_FINISH_NOT_ALLOWED: 'MISIONES_FINISH_NOT_ALLOWED',
  MISIONES_PLAYER_OFFLINE: 'MISIONES_PLAYER_OFFLINE',
  MISIONES_QUEST_NOT_FOUND: 'MISIONES_QUEST_NOT_FOUND',
  MODERATION_AUTHOR_UNKNOWN: 'MODERATION_AUTHOR_UNKNOWN',
  MODERATION_CONTENT_BANNED: 'MODERATION_CONTENT_BANNED',
  MODERATION_CONTENT_NOT_FOUND: 'MODERATION_CONTENT_NOT_FOUND',
  MODERATION_CONTENT_TYPE_UNKNOWN: 'MODERATION_CONTENT_TYPE_UNKNOWN',
  MODERATION_NOT_HIDDEN: 'MODERATION_NOT_HIDDEN',
  MODERATION_REPORT_NOT_FOUND: 'MODERATION_REPORT_NOT_FOUND',
  MODERATION_SELF_REPORT: 'MODERATION_SELF_REPORT',
  PB_ALREADY_OWNED: 'PB_ALREADY_OWNED',
  PB_GIFT_INVALID: 'PB_GIFT_INVALID',
  PB_QUOTE_CHANGED: 'PB_QUOTE_CHANGED',
  RANK_INSUFFICIENT: 'RANK_INSUFFICIENT',
  SERVICE_DATABASE_UNAVAILABLE: 'SERVICE_DATABASE_UNAVAILABLE',
  TAXI_INSUFFICIENT_FUNDS: 'TAXI_INSUFFICIENT_FUNDS',
  TAXI_INVITE_GONE: 'TAXI_INVITE_GONE',
  TAXI_IN_DUNGEON_RUN: 'TAXI_IN_DUNGEON_RUN',
  TAXI_PLAYER_OFFLINE: 'TAXI_PLAYER_OFFLINE',
  TAXI_SERVER_BUSY: 'TAXI_SERVER_BUSY',
  TAXI_STOP_NOT_FOUND: 'TAXI_STOP_NOT_FOUND',
  TAXI_UNSAFE_ARRIVAL: 'TAXI_UNSAFE_ARRIVAL',
  TOOL_ACCESS_UNKNOWN_TOOL: 'TOOL_ACCESS_UNKNOWN_TOOL',
  TOURNAMENT_CHECKIN_CLOSED: 'TOURNAMENT_CHECKIN_CLOSED',
  TOURNAMENT_EVENT_MEMBERSHIP_REQUIRED: 'TOURNAMENT_EVENT_MEMBERSHIP_REQUIRED',
  TOURNAMENT_PARTICIPANT_IN_BRACKET: 'TOURNAMENT_PARTICIPANT_IN_BRACKET',
  TOURNAMENT_PROPOSAL_ALREADY_EXISTS: 'TOURNAMENT_PROPOSAL_ALREADY_EXISTS',
  TOURNAMENT_PROPOSAL_AUTO_VERIFIED: 'TOURNAMENT_PROPOSAL_AUTO_VERIFIED',
  TOURNAMENT_PROPOSAL_INVALIDATED: 'TOURNAMENT_PROPOSAL_INVALIDATED',
  TOURNAMENT_PROPOSAL_SETTLED_CONCURRENTLY:
    'TOURNAMENT_PROPOSAL_SETTLED_CONCURRENTLY',
  TOURNAMENT_REOPEN_BLOCKED_BY_COMPLETED_EVENT:
    'TOURNAMENT_REOPEN_BLOCKED_BY_COMPLETED_EVENT',
  TOURNAMENT_TEAMSHEET_LOCKED: 'TOURNAMENT_TEAMSHEET_LOCKED',
  TOURNAMENT_TEAMSHEET_REQUIRED: 'TOURNAMENT_TEAMSHEET_REQUIRED',
  WP_ALREADY_LISTED: 'WP_ALREADY_LISTED',
  WP_AUCTION_BOUNDS: 'WP_AUCTION_BOUNDS',
  WP_AUCTION_ENDED: 'WP_AUCTION_ENDED',
  WP_BID_TOO_LOW: 'WP_BID_TOO_LOW',
  WP_CUSTODY_TAKE_FAILED: 'WP_CUSTODY_TAKE_FAILED',
  WP_INSUFFICIENT_FUNDS: 'WP_INSUFFICIENT_FUNDS',
  WP_LISTING_UNAVAILABLE: 'WP_LISTING_UNAVAILABLE',
  WP_MON_GONE: 'WP_MON_GONE',
  WP_OFFER_EXPIRED: 'WP_OFFER_EXPIRED',
  WP_ORDER_STATE_LOCKED: 'WP_ORDER_STATE_LOCKED',
  WP_OWN_LISTING: 'WP_OWN_LISTING',
  WP_SAVED_LIMIT: 'WP_SAVED_LIMIT',
  WP_STATUS_TRANSITION: 'WP_STATUS_TRANSITION',
  WP_TRADE_STATE_LOCKED: 'WP_TRADE_STATE_LOCKED',
} as const;

export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/** Spanish fallback text shipped as `userMessage` alongside each code. */
export const API_ERROR_FALLBACK_ES: Record<ApiErrorCode, string> = {
  ACTOR_NOT_SELF: 'No puedes actuar en nombre de otro jugador.',
  ARCADE_STREAK_ALREADY_CLAIMED: 'Ya has reclamado la recompensa de hoy.',
  AUTH_CLIENT_NOT_ALLOWED:
    'Esta acción no está disponible desde esta aplicación.',
  AUTH_EMAIL_NOT_VERIFIED:
    'Verifica tu correo antes de continuar. Te hemos enviado un enlace al registrarte.',
  AUTH_INVALID_CREDENTIALS: 'Usuario o contraseña incorrectos.',
  AUTH_REFRESH_INVALID: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  AUTH_REFRESH_REUSE_DETECTED:
    'Tu sesión se ha cerrado por seguridad: se ha reutilizado un token ya canjeado. Vuelve a iniciar sesión.',
  AUTH_STEP_UP_REQUIRED:
    'Confirma esta acción con tu código de verificación en dos pasos.',
  AUTH_TWO_FACTOR_ALREADY_ENROLLED:
    'Esta cuenta ya tiene la verificación en dos pasos activada.',
  AUTH_TWO_FACTOR_ENROLMENT_REQUIRED:
    'Tu cuenta de administración necesita verificación en dos pasos antes de continuar.',
  AUTH_TWO_FACTOR_INVALID_CODE: 'El código no es válido o ya ha caducado.',
  AUTH_TWO_FACTOR_NOT_ENROLLED:
    'Esta cuenta todavía no tiene la verificación en dos pasos activada.',
  AUTH_TWO_FACTOR_REQUIRED:
    'Introduce el código de verificación de tu aplicación de autenticación.',
  AUTH_TWO_FACTOR_UNAVAILABLE:
    'La verificación en dos pasos no está disponible en este servidor. Avisa a un administrador.',
  BANK_ACCOUNT_ARCHIVED: 'Esa cuenta está archivada.',
  BANK_ACCOUNT_NAME_INVALID:
    'El nombre de la cuenta debe tener entre 1 y 32 caracteres.',
  BANK_ACCOUNT_NAME_TAKEN: 'Ya tienes una cuenta con ese nombre.',
  BANK_ACCOUNT_NOT_ARCHIVABLE:
    'Solo las cuentas secundarias se pueden archivar.',
  BANK_ACCOUNT_NOT_OWNED:
    'No puedes transferir desde una cuenta que no es tuya.',
  BANK_ACCOUNT_NOT_SHAREABLE:
    'Solo las cuentas secundarias se pueden compartir.',
  BANK_ACCOUNT_NOT_TITULAR: 'Solo quien creó la cuenta puede hacer eso.',
  BANK_ACCOUNT_NOT_YOURS: 'Esa cuenta no es tuya.',
  BANK_ACCOUNT_OWNER_REQUIRED: 'Falta el titular de la cuenta.',
  BANK_ALREADY_MEMBER: 'Ese jugador ya usa la cuenta.',
  BANK_AMOUNT_NOT_POSITIVE: 'El importe debe ser mayor que cero.',
  BANK_BALANCE_ADJUST_FAILED: 'No se pudo ajustar el saldo.',
  BANK_DAILY_LIMIT_EXCEEDED: 'Has superado tu límite diario en esta cuenta.',
  BANK_FAVORITE_INVALID: 'Ese jugador no se puede añadir a favoritos.',
  BANK_FAVORITE_LIMIT:
    'Ya tienes el máximo de favoritos. Quita alguno para añadir otro.',
  BANK_IDEMPOTENCY_CONFLICT:
    'La clave de reintento ya está asociada a otra transferencia.',
  BANK_IDEMPOTENCY_KEY_INVALID: 'La clave de reintento no es válida.',
  BANK_INSUFFICIENT_FUNDS: 'Saldo insuficiente.',
  BANK_INSUFFICIENT_FUNDS_PURCHASE: 'Saldo insuficiente para la compra.',
  BANK_INVITE_NOT_FOUND: 'Esa invitación no existe.',
  BANK_INVITE_NOT_PENDING: 'Esa invitación ya no está pendiente.',
  BANK_MAIN_ACCOUNT_EXISTS: 'Ese jugador ya tiene una cuenta principal.',
  BANK_MC_ACCOUNT_REQUIRED:
    'Vincula tu cuenta de Minecraft para usar Starbank.',
  BANK_MEMBER_INVALID: 'A ese jugador no se le puede invitar.',
  BANK_MEMBER_NOT_FOUND: 'Ese jugador no usa la cuenta.',
  BANK_NEGATIVE_BALANCE: 'El saldo no puede ser negativo.',
  BANK_REPORT_NO_WEB_ACCOUNT:
    'Para reportar un movimiento necesitas vincular tu cuenta de la web a tu jugador.',
  BANK_REQUEST_INVALID: 'La solicitud no es válida.',
  BANK_REQUEST_NOT_FOUND: 'Esa solicitud no existe.',
  BANK_REQUEST_NOT_PENDING: 'Esa solicitud ya no está pendiente.',
  BANK_REQUEST_NOT_YOURS: 'Esa solicitud no es tuya.',
  BANK_REQUEST_REMIND_TOO_SOON:
    'Ya enviaste un recordatorio hace poco. Prueba dentro de un rato.',
  BANK_SAME_ACCOUNT: 'No puedes transferir a la misma cuenta.',
  BANK_SOURCE_ACCOUNT_NOT_FOUND: 'La cuenta de origen no existe.',
  BANK_TARGET_ACCOUNT_NOT_FOUND: 'La cuenta de destino no existe.',
  BANK_TRANSACTION_NOT_YOURS: 'Ese movimiento no es tuyo.',
  BANK_TRANSFER_FAILED: 'No se pudo completar la transferencia.',
  BIDKEA_EDITION_CLOSED: 'Esa edición no está a la venta ahora mismo.',
  BIDKEA_EDITION_OWNED: 'Ya tienes esa edición. Una por jugador.',
  BIDKEA_EDITION_SOLD_OUT: 'Esa edición se ha agotado.',
  BIDKEA_FAILED: 'Esta compra se rechazó. No se ha cobrado nada.',
  BIDKEA_GIFT_INVALID: 'Esa pieza no se puede regalar así.',
  BIDKEA_GIFT_NO_ACCOUNT: 'Ese jugador no tiene cuenta de StarBank.',
  BIDKEA_GIFT_UNKNOWN_PLAYER: 'Ningún jugador con ese nombre.',
  BIDKEA_NO_ACCOUNT: 'No tienes una cuenta de StarBank para pagar.',
  BIDKEA_PENDING:
    'No hemos podido confirmar el pago. Vuelve a pulsar Pagar: no se cobra dos veces.',
  BIDKEA_PIECE_UNAVAILABLE: 'Alguna pieza de la cesta ya no está a la venta.',
  BIDKEA_PRICE_CHANGED: 'Los precios han cambiado. No se ha cobrado nada.',
  BIDKEA_SHORT_BALANCE: 'Te falta saldo en StarBank para esta compra.',
  CHANGELOG_CONTENT_INVALID:
    'Revisa el contenido de la novedad antes de guardarla.',
  CHANGELOG_ENTRY_NOT_FOUND: 'Esta novedad ya no existe.',
  CHANGELOG_SPANISH_REVIEW_REQUIRED:
    'Revisa la traducción al español antes de publicar la novedad.',
  CHAT_BLOCKED: 'No puedes escribir a este jugador.',
  CHAT_CALL_NO_PARTICIPANTS: 'No hay nadie más en el chat para llamar.',
  CHAT_GROUP_NO_ACCESS: 'No tienes acceso a este grupo.',
  CHAT_MEMBERSHIP_FIXED:
    'La lista de miembros de este chat no se puede modificar.',
  CHAT_MESSAGE_NOT_DELETABLE: 'No puedes eliminar este mensaje.',
  CHAT_MESSAGE_NOT_EDITABLE: 'No puedes editar este mensaje.',
  CHAT_NOT_FOUND: 'No se encontró el chat.',
  CHAT_NOT_MEMBER: 'No formas parte de este chat.',
  DATA_EXPORT_EXPIRED:
    'Esta copia de tus datos ha caducado y se ha borrado. Puedes volver a pedirla.',
  DATA_EXPORT_NOT_READY:
    'Todavía estamos preparando tus datos. Te avisaremos cuando puedas descargarlos.',
  DATA_EXPORT_TOO_SOON:
    'Ya has pedido tus datos hace poco. Espera un poco antes de volver a pedirlos.',
  EVENT_DELETE_BLOCKED_BY_TOURNAMENT:
    'No se puede eliminar este evento: tiene un torneo anexo. Elimina o desvincula el torneo primero.',
  EVENT_LIFECYCLE_FORWARD_ONLY:
    'El ciclo de vida del evento solo avanza. Marca «reabrir» si de verdad quieres retrocederlo.',
  EVENT_REOPEN_BLOCKED_BY_RANDOMIZER:
    'No se puede reabrir: el evento tiene un randomizer que ya no es borrador. Ciérralo o elimínalo antes.',
  FICUSAI_DAILY_BUDGET_SPENT:
    'Has agotado tu presupuesto diario de FicusAI. Vuelve a intentarlo mañana.',
  FICUSAI_INPUT_TOO_LARGE:
    'El mensaje y el historial reciente superan el límite de FicusAI. Prueba con un mensaje más corto.',
  FICUSAI_REQUEST_BUSY:
    'FicusAI está procesando otras solicitudes. Inténtalo de nuevo en unos segundos.',
  FURRET_LIMIT_REACHED:
    'Ya hay el máximo permitido. Quita uno antes de añadir otro.',
  FURRET_POLL_CLOSED:
    'La encuesta de este número ya está cerrada. Estos son los resultados.',
  FURRET_POLL_LOCKED:
    'Ya hay votos: la pregunta y las opciones no se pueden cambiar. Sí puedes abrir o cerrar la encuesta y cambiar cuándo cierra.',
  FURRET_SUBMISSION_QUOTA:
    'Ya enviaste esto en este número. Tu envío anterior sigue en la bandeja.',
  GOB_CITIZEN_NOT_FOUND: 'Esa persona no está en el registro.',
  GOB_OFICIO_NOT_FOUND: 'Ese oficio no existe.',
  HYTALE_ENGINE_UNAVAILABLE:
    'Esta versión del mapa no está disponible. Inténtalo más tarde.',
  HYTALE_INVALID_SEED: 'La semilla debe ser un entero válido de 64 bits.',
  HYTALE_INVALID_TILE: 'La zona solicitada está fuera de los límites del mapa.',
  HYTALE_WORKER_BUSY:
    'El servicio de mapas está ocupado. Inténtalo de nuevo en unos segundos.',
  MATCH_AMENDMENT_CONFLICT:
    'La partida fue corregida por otro administrador. Vuelve a cargarla antes de corregirla de nuevo.',
  MATCH_SETTLED_CONCURRENTLY:
    'La partida se resolvió mientras enviabas el resultado. Vuelve a cargarla antes de corregirla.',
  MEDIA_FOLLOW_LIMIT: 'Ya sigues el máximo de canales (500).',
  MEDIA_ITEM_INVALID:
    'El identificador del vídeo o canal no tiene el formato correcto para su servicio.',
  MEDIA_SAVED_LIMIT: 'Esa lista está llena (1000 vídeos).',
  MEDIA_SOURCE_DUPLICATE: 'Esa fuente ya está en el contenido del servidor.',
  MEDIA_SOURCE_INVALID:
    'La combinación o el identificador de la fuente no es válido (las fuentes de Twitch deben ser canales de tipo creador).',
  MEDIA_SOURCE_NOT_FOUND: 'La fuente ya no existe.',
  MEDIA_SOURCE_NOT_FOUND_UPSTREAM:
    'YouTube o Twitch no tienen ningún canal ni lista con ese identificador.',
  MEDIA_TWITCH_NOT_LINKED:
    'Esta cuenta no tiene Twitch vinculado. Vincula Twitch primero.',
  MEDIA_TWITCH_OAUTH_FAILED:
    'Twitch no ha aceptado la autorización. Inténtalo de nuevo.',
  MEDIA_TWITCH_REDIRECT_INVALID:
    'La dirección de retorno de Twitch no es una de las nuestras.',
  MEDIA_TWITCH_UNAVAILABLE:
    'Twitch no responde ahora mismo. No se han podido cargar los directos.',
  MEDIA_UPSTREAM_NOT_CONFIGURED:
    'Esta sección no está disponible: el servidor no tiene configurado YouTube o Twitch.',
  MEDIA_YOUTUBE_UNAVAILABLE:
    'YouTube no responde ahora mismo. No se ha podido cargar el contenido del servidor.',
  MISIONES_ACTION_INVALID: 'No se ha podido leer la acción de la misión.',
  MISIONES_ACTION_REFUSED:
    'Esa misión no se puede cambiar ahora mismo. Actualiza el tablón y vuelve a mirar.',
  MISIONES_EVENT_NOT_FOUND: 'Ese evento ya no existe.',
  MISIONES_EVENT_QUESTS_OVERLAP:
    'Alguna de esas misiones ya está en otro evento abierto en esas fechas.',
  MISIONES_EVENT_QUESTS_UNKNOWN:
    'El servidor de misiones no conoce alguna de esas misiones.',
  MISIONES_FINISH_NOT_ALLOWED:
    'Esta misión no se puede terminar desde aquí. Si tiene un encargo, se entrega a quien te la dio.',
  MISIONES_PLAYER_OFFLINE:
    'Entra al servidor para gestionar tus misiones desde aquí.',
  MISIONES_QUEST_NOT_FOUND: 'Esa misión ya no existe.',
  MODERATION_AUTHOR_UNKNOWN:
    'No hemos podido identificar a quien publicó este contenido.',
  MODERATION_CONTENT_BANNED:
    'No puedes publicar contenido mientras dure tu sanción.',
  MODERATION_CONTENT_NOT_FOUND: 'Este contenido ya no existe.',
  MODERATION_CONTENT_TYPE_UNKNOWN:
    'Este tipo de contenido no se puede reportar.',
  MODERATION_NOT_HIDDEN: 'Este contenido no lo ocultó el equipo de moderación.',
  MODERATION_REPORT_NOT_FOUND:
    'No hay ningún reporte abierto sobre este contenido.',
  MODERATION_SELF_REPORT: 'No puedes reportar tu propio contenido.',
  PB_ALREADY_OWNED: 'Ya tienes esta prenda.',
  PB_GIFT_INVALID: 'No se puede regalar esta prenda a ese jugador.',
  PB_QUOTE_CHANGED: 'La cesta ha cambiado. Revísala antes de pagar.',
  RANK_INSUFFICIENT: 'Reservado a un rango superior.',
  SERVICE_DATABASE_UNAVAILABLE:
    'El servicio no está disponible ahora mismo. Vuelve a intentarlo en unos minutos.',
  TAXI_INSUFFICIENT_FUNDS: 'No tienes saldo suficiente para este viaje.',
  TAXI_INVITE_GONE: 'Esa invitación ya no está disponible.',
  TAXI_IN_DUNGEON_RUN: 'No puedes coger un taxi durante una mazmorra.',
  TAXI_PLAYER_OFFLINE: 'Tienes que estar conectado al servidor para viajar.',
  TAXI_SERVER_BUSY:
    'El servidor no ha respondido a tiempo. No se te ha cobrado nada.',
  TAXI_STOP_NOT_FOUND: 'Esa parada de taxi ya no existe.',
  TAXI_UNSAFE_ARRIVAL: 'No hay un sitio seguro donde dejarte en esa parada.',
  TOOL_ACCESS_UNKNOWN_TOOL: 'Esa herramienta no existe.',
  TOURNAMENT_CHECKIN_CLOSED: 'El check-in no está abierto.',
  TOURNAMENT_EVENT_MEMBERSHIP_REQUIRED:
    'Este torneo pertenece a un evento: únete al evento antes de inscribirte.',
  TOURNAMENT_PARTICIPANT_IN_BRACKET:
    'Ese participante ya está en el cuadro. Cambia su estado a retirado o descalificado en vez de borrarlo.',
  TOURNAMENT_PROPOSAL_ALREADY_EXISTS:
    'Ya hay un resultado propuesto para esta partida.',
  TOURNAMENT_PROPOSAL_AUTO_VERIFIED:
    'La propuesta ya se auto-verificó — pide a un juez que la corrija.',
  TOURNAMENT_PROPOSAL_INVALIDATED:
    'La propuesta quedó invalidada por un cambio en la partida.',
  TOURNAMENT_PROPOSAL_SETTLED_CONCURRENTLY:
    'La propuesta ya se resolvió mientras enviabas la disputa.',
  TOURNAMENT_REOPEN_BLOCKED_BY_COMPLETED_EVENT:
    'No se puede cambiar un torneo cuyo evento padre ya ha finalizado.',
  TOURNAMENT_TEAMSHEET_LOCKED:
    'Las listas de equipo están bloqueadas: el torneo ya ha empezado.',
  TOURNAMENT_TEAMSHEET_REQUIRED:
    'Envía tu lista de equipo antes de hacer check-in.',
  WP_ALREADY_LISTED: 'Este Pokémon ya está en otro anuncio o trato activo.',
  WP_AUCTION_BOUNDS:
    'Los datos de la subasta están fuera de los límites permitidos.',
  WP_AUCTION_ENDED: 'Esta subasta ya ha terminado.',
  WP_BID_TOO_LOW:
    'Tu puja es demasiado baja: alguien ha pujado antes o no alcanza el mínimo.',
  WP_CUSTODY_TAKE_FAILED:
    'No pudimos retirar el Pokémon del vendedor, así que no se te ha cobrado nada. Prueba con otro anuncio.',
  WP_INSUFFICIENT_FUNDS:
    'No tienes saldo suficiente en tu cuenta principal de Starbank para esta compra.',
  WP_LISTING_UNAVAILABLE: 'Este anuncio ya no está disponible.',
  WP_MON_GONE: 'El Pokémon de este anuncio ya no está en el PC del vendedor.',
  WP_OFFER_EXPIRED: 'Esta oferta ha caducado.',
  WP_ORDER_STATE_LOCKED:
    'Este trato ya no admite ese cambio en su estado actual.',
  WP_OWN_LISTING: 'No puedes comprar tu propio anuncio.',
  WP_SAVED_LIMIT:
    'Ya tienes 10 búsquedas guardadas. Borra alguna para guardar otra.',
  WP_STATUS_TRANSITION:
    'Este anuncio no admite ese cambio en su estado actual.',
  WP_TRADE_STATE_LOCKED:
    'Este intercambio ya no admite ese cambio en su estado actual.',
};
