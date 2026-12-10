const {
  call, emoji, furretPhoto, photo, point, portPhoto, sticker, text, wingullPhoto,
} = require('./apps/api/src/seed/bofftest/social-media.ts');

const dialogue = [
  new Map([
    [0, text('Equipo, la crónica está lista. ¿Portada del faro o retrato de grupo?')],
    [1, photo(portPhoto, 'editorial-faro', 'Desde el mirador, justo antes del último ferry.')],
    [5, photo(furretPhoto, 'editorial-vineta', 'De las tres tomas, esta es la única con la cola entera.')],
    [7, sticker('pikachu_caterpie_patpat')],
    [9, text('Cerramos con la panorámica. Mañana reviso el pie de foto y sale el número 📸')],
  ]),
  new Map([
    [1, point('Puente nuevo del estuario', -112, 67, 418)],
    [3, text('La primera parada es junto a los juncos. Si veis un Wooper, avisad antes de acercaros.')],
    [6, photo(wingullPhoto, 'estuario-pasarela', 'Desde la curva de la pasarela se ve todo el puerto.')],
    [8, emoji('🗺️✅')],
  ]),
  new Map([
    [1, text('Cambio de plan: voy a guardar a Rotom para el último turno. A ver quién se da cuenta.')],
    [2, point('Grada de la pista de dobles', -156, 71, 336)],
    [4, sticker('psyduck_confused')],
    [6, call(132)],
    [7, text('Ahora sí lo entendí. Dejo anotadas las dos selecciones para compararlas mañana.')],
  ]),
  new Map([
    [1, text('¿Dónde cubrimos el plano si llueve? El que imprimí ya tiene una esquina mojada.')],
    [2, point('Mesa larga de la feria', -77, 65, 366)],
    [4, photo(portPhoto, 'feria-cartel-entrada', 'Ojo: ahora la flecha apunta hacia el pasillo.')],
    [6, emoji('🫐🙌')],
  ]),
  new Map([
    [1, point('Rampa de las redes', -96, 65, 388)],
    [2, photo(wingullPhoto, 'dm-yinarimi-mirador', 'Si la foto sale desde aquí, entra el faro entero.')],
    [3, sticker('eevee_wave')],
  ]),
  new Map([
    [1, point('Pista cubierta', -151, 68, 332)],
    [2, text('Primero repetimos la revancha. Luego probamos guardar a Rotom un turno más.')],
    [3, call(78)],
  ]),
  new Map([
    [1, point('Estante del taller', -80, 65, 357)],
    [2, sticker('pikachu_chill')],
    [3, text('Llévate las Aranja. Dejé la caja abierta al lado del plano de la feria.')],
  ]),
];

const ownerReplies = new Map([
  ['Lola', 'Lo tengo guardado. Salgo en el próximo ferry y te mando la foto desde el mirador.'],
  ['Nico', 'He visto la pista. Te aviso al llegar y probamos primero esa apertura.'],
  ['Vera', '¡Encontrada! Te dejo un café en la mesa del taller cuando pase.'],
]);

const postUpdates = new Map([
  [0, ['El faro vuelve a verse desde la plaza 🌊 Si subís al anochecer, este es el mejor ángulo. #RutaDelFaro', wingullPhoto]],
  [7, ['Ya está la mesa común: bayas al centro y objetos perdidos en el cajón de la entrada. #FeriaDeInvierno', portPhoto]],
  [8, ['Quisimos hacer una viñeta en silencio. El Wingull tenía otros planes 😂 #FurretToday', sticker('psyduck_confused').content]],
  [13, ['Dejo la toma del faro para que votéis. ¿Esta o la de la niebla? 📸 #FotoWingull', wingullPhoto]],
  [18, ['En la foto de equipo Furret se ha adueñado de todo el escalón. Hay pruebas. #FotoWingull', furretPhoto]],
]);

const replyUpdates = new Map([
  [2, ['Ese cambio se notó desde la grada. El segundo turno fue un susto 😅', null]],
  [3, ['La redacción aprueba esta foto. Por fin sale hasta la punta de la cola ✨', sticker('eevee_wave').content]],
]);

const newsResponses = [
  'La referencia del mirador me sirvió para encontrar la vuelta sin mirar coordenadas.',
  'Fuimos dos personas y paramos a anotar los cambios antes de la revancha.',
  'Me guardo la idea para la próxima salida del grupo.',
];

module.exports = { dialogue, ownerReplies, postUpdates, replyUpdates, newsResponses };
