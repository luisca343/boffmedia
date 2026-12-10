import {
  call,
  emoji,
  furretPhoto,
  photo,
  point,
  portPhoto,
  sticker,
  text,
  wingullPhoto,
} from './social-media';

// Each line replaces the old fixture at the same sender and position.
export const groupDialogue = new Map([
  [
    'Gremio Aventureros',
    [
      text(
        '¿Quién se viene al faro? A ver si hoy el puente deja de estar inundado.',
      ),
      text('Yo llevo repelentes. Si me olvido otra vez, no me esperéis.'),
      point('Sendero de vuelta por el mirador', -112, 70, 394),
      photo(wingullPhoto, 'gremio-mirador', '¡Se ve el faro desde aquí!'),
      sticker('eevee_wave'),
      text('Ya estamos todos. Guardo ese punto para la próxima salida.'),
    ],
  ],
  [
    'Policía de Puerto Wingull',
    [
      text('Salgo del mercado y empiezo la ronda por el embarcadero.'),
      point('Entrada del mercado', -76, 65, 360),
      text(
        'Todo despejado en el faro. La caja de bayas ya está en información.',
      ),
      emoji('✅👍'),
    ],
  ],
  [
    'Taller de Artistas',
    [
      text('Prima, ¿probamos a dejar más margen a la izquierda del cartel?'),
      photo(
        furretPhoto,
        'taller-boceto-furret',
        'Así cabe Furret sin cortar la cola.',
      ),
      sticker('pikachu_caterpie_patpat'),
      text('Ese es. Le pongo la fecha y lo mando mañana a la redacción.'),
    ],
  ],
  [
    'Equipo Rocket de Teras',
    [
      text(
        'Para el ensayo: yo hago de guardia. Cuando llegue el ferry empezamos la escena.',
      ),
      point('Punto de encuentro para el ensayo', -99, 65, 372),
      text(
        'Me llevo a Meowth. Si se sube a una caja en mitad del diálogo, improvisad.',
      ),
      sticker('quagsire_stare'),
    ],
  ],
]);

export const directDialogue = [
  // Luisca y seventvt ya tienen su conversación con todos los widgets.
  undefined,
  [
    text('¿Siguen las Poké Balls en el cofre de la entrada? Voy justísimo.'),
    point('Cofre del centro Pokémon', -63, 66, 351),
    text('Las encontré. Te dejo dos Bayas Aranja a cambio.'),
    sticker('pikachu_chill'),
  ],
  [
    text('¿Probamos la revancha a las seis? Esta vez quiero abrir con Rotom.'),
    point('Pista de entrenamiento pequeña', -154, 68, 332),
    call(96),
    text(
      'Quedamos allí. Llevo el equipo de la primera partida por si nos atascamos.',
    ),
  ],
  [
    text('Mira lo que acaban de colgar en el mercado.'),
    photo(
      portPhoto,
      'shu-cartel-puerto',
      'Nuevo cartel junto al puesto de Janet.',
    ),
    emoji('🤩✨'),
    text('Se lo paso a Hammer. El Wingull del cartel quedó genial.'),
  ],
  [
    text('¿Llegas antes de que levanten el puente?'),
    point('Rampa de las redes', -96, 65, 388),
    sticker('torchic_run'),
    text('Te he visto correr desde la barca. Sí, has llegado.'),
  ],
  [
    text('Vi al Furret que buscabas. Se instaló al lado de la fuente.'),
    photo(furretPhoto, 'redaccion-furret-fuente', 'Por fin se quedó quieto.'),
    emoji('🥹📸'),
    text('Esta sí va al álbum. ¡Gracias por avisar!'),
  ],
  [
    text('He visto libre la pista de detrás del almacén. ¿Probamos allí?'),
    point('Pista detrás del almacén', -141, 65, 373),
    call(0),
    text('No podía cogerlo. Voy en cinco minutos.'),
  ],
  [
    text(
      'Hay un Wingull en el tejado que no se mueve ni con el ruido del ferry.',
    ),
    photo(wingullPhoto, 'tejado-wingull', 'Se quedó ahí toda la tarde.'),
    sticker('psyduck_confused'),
    text('Volví a mirar y sigue en el mismo sitio. Ya es del barrio.'),
  ],
  [
    text('La pasarela baja está llena de agua. ¿Por dónde volvemos?'),
    point('Vuelta por el almacén', -129, 68, 398),
    emoji('🙏🏃'),
    text('Saldrás cerca del puesto de bayas. Te espero ahí.'),
  ],
  [
    text('La ronda acabó. ¿Viste dónde dejaron el tablón nuevo?'),
    photo(
      portPhoto,
      'ronda-entrada-ferry',
      'Está justo a la izquierda del ferry.',
    ),
    text('Ahí era. Ya colgué el aviso del sábado.'),
    sticker('squirtle_glasses'),
  ],
];
