// AUTO-EXTRACTED from apps/web/locales/{es,en}/smartrotom/mewgenics.json.
// This package OWNS these keys — the web catalog no longer carries them.
//
// One file, and one plain object literal, deliberately: `scripts/check-i18n.mjs`
// reads this catalog by slicing the text between the assignment and `as const`
// and running it through JSON.parse, so it can verify key parity without
// executing TypeScript. A catalog assembled from parts at runtime type-checks
// and then makes that check crash — which is why this is one file rather than
// one per tool.
//
// Spanish is the source of truth; English is the translation.

export const messages = {
  "es": {
    "tools": {
      "mewgenics": {
        "actions": {
          "reset": "Reiniciar"
        },
        "loading": "Desenterrando el códice de Mewgenics…",
        "error": {
          "title": "No se pudo cargar el códice",
          "lead": "Los datos del juego no han llegado. Tus favoritos siguen guardados en este dispositivo.",
          "retry": "Reintentar"
        },
        "chrome": {
          "gameVersion": "versión {name}",
          "gameVersionDated": "versión {name} · {date}",
          "tabsAriaLabel": "Secciones de Mewgenics",
          "kindsAriaLabel": "Categorías"
        },
        "roster": {
          "searchPlaceholder": "Buscar en {category}…",
          "clearSearch": "Limpiar búsqueda",
          "sortLabel": "Orden",
          "favoritesLabel": "★ Favoritos ({count})",
          "clearFilters": "Quitar filtros",
          "kbdCategory": "categoría",
          "kbdSearch": "buscar",
          "loadingAbilities": "Cargando habilidades…",
          "abilitiesErrorTitle": "Habilidades no disponibles",
          "abilitiesErrorLead": "Los datos de habilidades no han llegado. El resto del códice funciona.",
          "emptyTitle": "Nada coincide con tu búsqueda",
          "emptyLead": "Prueba con menos letras o quita algún filtro.",
          "mutationShowAll": "Mostrar numeradas",
          "searchAll": "Busca una habilidad, objeto, enemigo…",
          "everything": "Todo",
          "seeAll": "Ver los {n}",
          "results": "{n, plural, one {resultado} other {resultados}}",
          "filterAllOf": "{label}: todo",
          "viewLabel": "Vista",
          "view": {
            "cards": "Cartas",
            "icons": "Iconos",
            "rows": "Filas"
          },
          "loadMoreOf": "Mostrar más · {shown} de {total}",
          "kbdStep": "anterior / siguiente",
          "kbdClose": "cerrar",
          "versionLabel": "Versión",
          "base": "Base",
          "upgraded": "Mejorada"
        },
        "panel": {
          "combat": "Combate",
          "traitsPassives": "Rasgos y pasivas",
          "equipment": "Equipo",
          "variantOf": "Variante de",
          "appearsIn": "Aparece en",
          "chainsWith": "Encadena con",
          "grantsPassives": "Otorga pasivas",
          "tags": "Etiquetas",
          "usedBy": "La usan",
          "passivesGranted": "Pasivas que otorga",
          "use": "Uso",
          "setMembers": "Piezas del conjunto",
          "carriers": "Lo llevan",
          "baseEffect": "Efecto base",
          "innateWeapon": "Arma innata",
          "starterAbilities": "Habilidades iniciales",
          "abilityPool": "Reserva de habilidades",
          "bosses": "Jefes",
          "whereToGet": "Dónde conseguirlo",
          "classCharacters": "Personajes",
          "effects": "Efectos",
          "sheet": "Ficha",
          "setBonus": "Bonificación",
          "grantedBy": "Lo otorgan",
          "appliedBy": "Lo aplican"
        },
        "label": {
          "id": "ID",
          "type": "Tipo",
          "rarity": "Rareza",
          "faction": "Facción",
          "hp": "Salud",
          "move": "Movimiento",
          "canBeChamp": "Puede ser campeón",
          "yes": "Sí",
          "no": "No",
          "attack": "Ataque",
          "spells": "Hechizos",
          "actPoints": "Puntos de acción",
          "movePoints": "Puntos de movimiento",
          "hpThreshold": "Umbral de salud",
          "target": "Objetivo",
          "range": "Alcance",
          "area": "Área",
          "damage": "Daño",
          "heal": "Cura",
          "selfDmg": "Daño propio",
          "splash": "Salpicadura",
          "template": "Plantilla",
          "shield": "Escudo",
          "durability": "Durabilidad",
          "consumable": "Consumible",
          "cursed": "Maldito",
          "parasite": "Parásito",
          "questItem": "Objeto de misión",
          "indestructible": "Indestructible",
          "divineShield": "Escudo divino",
          "class": "Clase",
          "general": "General",
          "rule": "Regla",
          "stackPos": "Acumulación positiva",
          "stackNeg": "Acumulación negativa",
          "stackNegNamed": "{name} (negativo)",
          "stackNone": "Sin acumulación",
          "statusBadge": "Estado",
          "noStatusDesc": "Este estado no expone una descripción en el conjunto de datos.",
          "act": "Acto",
          "chapter": "Capítulo",
          "tileset": "Tileset",
          "music": "Música",
          "minibosses": "Minijefes",
          "poolSmall": "Pequeños",
          "poolMedium": "Medianos",
          "poolLarge": "Grandes",
          "mapBadge": "Acto {act} · capítulo {chapter}",
          "abilities": "Habilidades",
          "classes": "Clases",
          "characters": "Personajes",
          "applies": "Aplica",
          "check": "Chequeo",
          "success": "Éxito",
          "failure": "Fallo",
          "result": "Resultado",
          "noRef": "Sin ficha en la base de datos",
          "bossLabel": "Jefes",
          "data": "Datos",
          "special": "Especial",
          "removed": "Eliminado",
          "bodyPart": "Parte del cuerpo",
          "properties": "Propiedades",
          "comfort": "Comodidad",
          "appeal": "Atractivo",
          "stimulation": "Estimulación",
          "evolution": "Evolución",
          "champion": "Campeón",
          "setFamily": "Familia de muebles",
          "health": "Salud",
          "ability": "Habilidad",
          "cost": "Coste",
          "group": "Grupo",
          "viewFull": "Ver a tamaño completo",
          "noData": "El juego no expone más datos para esta entrada.",
          "unique": "Único",
          "eliteValue": "Valor de élite",
          "name": "Nombre",
          "mana": "Maná",
          "boss": "Jefe",
          "enemyAbility": "De enemigos",
          "rank": "Rango {n}",
          "lookOnly": "Variante común: solo cambia el aspecto.",
          "yourCat": "tu gato",
          "upgraded": "Mejorada",
          "starter": "Inicial",
          "elements": "Elementos"
        },
        "targetMode": {
          "none": "Sin objetivo",
          "self": "Sí mismo",
          "single": "Un objetivo",
          "tile": "Una casilla",
          "direction": "Dirección",
          "line": "Línea",
          "cone": "Cono",
          "all": "Todos",
          "aoe": "Área"
        },
        "stat": {
          "str": "FUE",
          "dex": "DES",
          "con": "CON",
          "int": "INT",
          "spd": "VEL",
          "cha": "CAR",
          "lck": "SUE"
        },
        "reward": {
          "getItemFromPool": "Objeto de reserva",
          "getItem": "Objeto",
          "getParasite": "Parásito",
          "partyHeal": "Cura al grupo",
          "gainFood": "Comida",
          "gainGold": "Oro",
          "loseGold": "Pierde oro",
          "selfStatusNextFight": "Estado propio (próx. combate)",
          "allyAmbushNextFights": "Emboscada aliada",
          "spawnUnitNextFight": "Invoca unidad",
          "gainDisorderFromPool": "Trastorno",
          "randomPool": "Recompensa aleatoria",
          "setFlag": "Activa bandera",
          "heal": "Cura",
          "gainXp": "Experiencia",
          "addCat": "Añade gato",
          "removeCat": "Pierde gato",
          "line": {
            "gainCoins": "Gana {n} monedas",
            "gainFood": "Gana {n} de comida",
            "gainXp": "Gana {n} de experiencia",
            "loseCoins": "Pierde {n} monedas",
            "getItem": "Consigue un objeto",
            "getItemFromPool": "Consigue un objeto aleatorio de",
            "equipItem": "Consigue y equipa",
            "equipItemFromPool": "Consigue y equipa un objeto de",
            "getParasite": "Recibe un parásito",
            "getParasiteFromPool": "Recibe un parásito de",
            "loseItem": "Pierde un objeto",
            "loseAllItems": "Pierde todo el equipo",
            "damage": "Recibe {n} de daño",
            "selfDamage": "Se hace {n} de daño",
            "partyDamage": "El grupo recibe {n} de daño",
            "kill": "Muere",
            "heal": "Se cura {n}",
            "partyHeal": "El grupo se cura {n}",
            "fullHeal": "Se cura por completo",
            "injury": "Sufre una lesión",
            "gainDisorder": "Adquiere un trastorno",
            "gainDisorderFromPool": "Adquiere un trastorno de",
            "randomMutation": "Recibe una mutación aleatoria",
            "mutation": "Recibe la mutación",
            "permanentStats": "Cambio permanente de estadísticas",
            "selfStatusNextFight": "Empieza el siguiente combate con",
            "partyStatusNextFight": "El grupo empieza el siguiente combate con",
            "gainFamiliar": "Consigue un familiar",
            "addCat": "Se une un gato",
            "removeCat": "Pierdes un gato",
            "spawnUnitNextFight": "Aparece en el siguiente combate",
            "allyAmbush": "Emboscada aliada en los próximos combates",
            "ambush": "Emboscada en los próximos combates",
            "battle": "Comienza un combate",
            "shopNow": "Se abre una tienda",
            "eventNow": "Ocurre otro evento",
            "eventNowSameCat": "Ocurre otro evento con el mismo gato",
            "nextEventBonus": "Bonificación en el siguiente evento",
            "counterUp": "Contador +{n}",
            "counterDown": "Contador −{n}"
          }
        },
        "pop": {
          "setFlag": "Conjunto",
          "setPieces": "{n, plural, one {# pieza} other {# piezas}}"
        },
        "inline": {
          "rangeAbbr": "Alc",
          "damageAbbr": "Daño",
          "healAbbr": "Cura",
          "appliesAbbr": "Aplica"
        },
        "classGroup": {
          "attack": "Ataque",
          "defense": "Defensa",
          "move": "Movimiento",
          "misc": "Apoyo"
        },
        "filter": {
          "kind": {
            "label": "Tipo",
            "weapon": "Arma",
            "head": "Cabeza",
            "face": "Cara",
            "neck": "Cuello",
            "trinket": "Abalorio"
          },
          "rarity": "Rareza",
          "faction": "Facción",
          "type": "Tipo",
          "cls": {
            "label": "Clase",
            "general": "General",
            "enemies": "Solo enemigos",
            "disorders": "Trastornos"
          },
          "subject": "Asunto",
          "act": "Acto",
          "furniture": {
            "stat": "Estadística principal",
            "special": "Especial",
            "comfort": "Comodidad",
            "appeal": "Atractivo",
            "stimulation": "Estimulación",
            "health": "Salud",
            "evolution": "Evolución",
            "removed": "Eliminado",
            "normal": "Normal"
          },
          "mutations": {
            "bodyPart": "Parte del cuerpo",
            "body": "Cuerpo",
            "ears": "Orejas",
            "eyes": "Ojos",
            "eyebrows": "Cejas",
            "head": "Cabeza",
            "legs": "Piernas",
            "mouth": "Boca",
            "tail": "Cola",
            "texture": "Textura"
          },
          "statuses": {
            "kind": "Tipo",
            "weather": "Clima",
            "injuries": "Lesiones",
            "elite_buffs": "Mejoras de élite"
          }
        },
        "browse": {
          "act": "Acto"
        },
        "sort": {
          "default": "Orden original",
          "name": "A–Z",
          "rarity": "Rareza",
          "kind": "Tipo",
          "hp": "Salud",
          "faction": "Facción",
          "furniture": {
            "comfort": "Comodidad",
            "appeal": "Atractivo",
            "stimulation": "Estimulación"
          },
          "mana": "Maná",
          "damage": "Daño"
        },
        "cat": {
          "items": {
            "label": "Objetos",
            "singular": "objeto",
            "desc": "Armas, cabeza, cara, cuello, abalorios, consumibles, malditos y parásitos."
          },
          "characters": {
            "label": "Enemigos",
            "singular": "enemigo",
            "desc": "Enemigos, jefes, minijefes, kaijus, aliados y familiares."
          },
          "abilities": {
            "label": "Habilidades",
            "singular": "habilidad",
            "desc": "Ataques y hechizos: coste, alcance, daño y efectos."
          },
          "passives": {
            "label": "Pasivas",
            "singular": "pasiva",
            "desc": "Pasivas de clase y trastornos, con sus rangos."
          },
          "keywords": {
            "label": "Palabras clave",
            "singular": "palabra clave",
            "desc": "Efectos de estado y palabras clave con sus reglas."
          },
          "events": {
            "label": "Eventos",
            "singular": "evento",
            "desc": "Eventos de mapa: elecciones, chequeos de estadística y recompensas."
          },
          "classes": {
            "label": "Clases",
            "singular": "clase",
            "desc": "Clases y clases avanzadas con sus reservas de habilidades."
          },
          "maps": {
            "label": "Mapas",
            "singular": "mapa",
            "desc": "Áreas por acto y capítulo: enemigos, jefes, objetos y eventos."
          },
          "furniture": {
            "label": "Muebles",
            "singular": "mueble",
            "desc": "Decoraciones de sala con bonificaciones de comodidad, atractivo, estimulación, salud y evolución."
          },
          "mutations": {
            "label": "Mutaciones",
            "singular": "mutación",
            "desc": "Mutaciones de partes del cuerpo con modificadores de estadística y efectos pasivos."
          },
          "sets": {
            "label": "Conjuntos",
            "singular": "conjunto",
            "desc": "Conjuntos de equipo con bonificaciones por llevar múltiples piezas."
          },
          "story_cats": {
            "label": "Gatos de historia",
            "singular": "gato",
            "desc": "Gatos con nombre de la historia, jefes y variantes campeonas."
          },
          "statuses": {
            "label": "Estados",
            "singular": "estado",
            "desc": "Clima, lesiones y mejoras de élite con sus efectos."
          }
        },
        "fiche": {
          "prev": "Entrada anterior",
          "next": "Entrada siguiente",
          "share": "Copiar enlace",
          "shareCopied": "Enlace copiado",
          "favAdd": "Añadir a favoritos",
          "favRemove": "Quitar de favoritos",
          "panel": "Ficha",
          "goBack": "Volver",
          "close": "Cerrar ficha",
          "copyId": "Copiar ID",
          "openClass": "Ver la clase: {name}",
          "upgraded": "Al mejorarla",
          "pickOne": "Elige una entrada",
          "pickLead": "Su ficha se queda aquí mientras sigues mirando la lista."
        },
        "common": {
          "moreCount": "{n} más",
          "openLightbox": "Ver imagen",
          "copied": "Copiado"
        },
        "data": {
          "rarity": {
            "common": "Común",
            "uncommon": "Poco común",
            "rare": "Raro",
            "very_rare": "Muy raro",
            "consumable_common": "Consumible",
            "consumable_uncommon": "Consumible+",
            "consumable_rare": "Consumible★",
            "consumable_very_rare": "Consumible★★",
            "quest": "Misión",
            "sidequest": "Sub-misión",
            "cursed": "Maldito"
          },
          "faction": {
            "enemies": "Enemigo",
            "solitary_enemies": "Solitario",
            "allies": "Aliado",
            "birds": "Pájaro",
            "cavemen": "Cavernícola",
            "mammoths": "Mamut",
            "sabertooths": "Dientes de sable",
            "kaiju1": "Kaiju",
            "kaiju2": "Kaiju",
            "third_party": "Neutral",
            "none": "Objeto"
          },
          "statName": {
            "strength": "Fuerza",
            "dexterity": "Destreza",
            "constitution": "Constitución",
            "intelligence": "Inteligencia",
            "speed": "Velocidad",
            "charisma": "Carisma",
            "luck": "Suerte"
          },
          "statMod": {
            "str": "Fuerza",
            "dex": "Destreza",
            "con": "Constitución",
            "int": "Inteligencia",
            "spd": "Velocidad",
            "cha": "Carisma",
            "lck": "Suerte",
            "speed": "Velocidad",
            "shield": "Escudo",
            "max_health": "Salud máx.",
            "durability": "Durabilidad",
            "max_durability": "Durabilidad máx."
          },
          "kind": {
            "weapon": "Arma",
            "head": "Cabeza",
            "face": "Cara",
            "neck": "Cuello",
            "trinket": "Abalorio",
            "modifier": "Modificador",
            "armor": "Armadura"
          },
          "token": {
            "shield": "Escudo",
            "divineshield": "Escudo divino",
            "str": "FUE",
            "dex": "DES",
            "con": "CON",
            "int": "INT",
            "spd": "VEL",
            "cha": "CAR",
            "lck": "SUE",
            "health": "Salud",
            "mana": "Maná",
            "crit": "Crít",
            "block": "Bloqueo",
            "exhaustion": "Agotamiento"
          },
          "statAbbr": {
            "pa": "PA",
            "pm": "PM",
            "pv": "PV"
          },
          "unit": {
            "boss": "Jefe",
            "cat": "Gato",
            "object": "Objeto",
            "small": "Pequeño"
          }
        },
        "builder": {
          "equipment": "Equipo",
          "export": "Exportar PNG",
          "exporting": "Exportando...",
          "palette": "Color",
          "parts": {
            "body": "Cuerpo",
            "claws": "Garras",
            "ears": "Orejas",
            "eyebrows": "Cejas",
            "eyes": "Ojos",
            "head": "Cabeza",
            "legs": "Patas",
            "mouth": "Boca",
            "tail": "Cola",
            "texture": "Textura",
            "arms": "Brazos"
          },
          "partsTitle": "Partes",
          "pose": {
            "eyes": {
              "closed": "Cerrados",
              "open": "Abiertos"
            },
            "mouth": {
              "normal": "Normal",
              "open": "Abierta",
              "smile": "Sonrisa"
            }
          },
          "poseEyesLabel": "Ojos",
          "poseMouthLabel": "Boca",
          "presets": "Gatos de historia",
          "randomize": "Aleatorio",
          "title": "Constructor de gatos",
          "search": "Buscar partes…",
          "none": "Ninguno",
          "noResults": "No hay partes que coincidan",
          "partOf": "{n} de {total}",
          "equipHead": "Objeto de cabeza",
          "equipFace": "Objeto de cara",
          "equipNeck": "Objeto de cuello",
          "equipWeapon": "Arma",
          "equipTrinket": "Abalorio",
          "equipOnCat": "Puesto en el gato",
          "equipSideOnly": "Mostrado junto al gato",
          "loadingParts": "Cargando partes…",
          "paletteStandard": "Estándar (genética)",
          "paletteSpecial": "Historia y especiales",
          "stageBg": "Fondo",
          "stageBgOption": {
            "night": "Noche",
            "paper": "Papel",
            "grid": "Cuadrícula"
          },
          "zoomIn": "Acercar",
          "zoomOut": "Alejar",
          "zoomFit": "Ajustar al escenario",
          "searchPresets": "Buscar gatos…",
          "searchItems": "Buscar objetos…",
          "presetCustom": "Gato personalizado",
          "undo": "Deshacer",
          "copyLink": "Copiar enlace",
          "copied": "¡Copiado!",
          "presetPick": "Elegir entre {n}",
          "paletteMore": "Colores especiales",
          "done": "Hecho"
        },
        "event": {
          "calc": {
            "difficulty": "Dificultad",
            "difficultyNote": "El juego no publica la dificultad; súbela si el evento avisa de que es difícil.",
            "reset": "Reiniciar",
            "fixed": "Probabilidad fija",
            "checkOf": "Prueba de {stat}",
            "luckOnly": "Solo suerte",
            "noRoll": "Sin tirada",
            "isLowest": "Es su peor estadística: −2",
            "isHighest": "Es su mejor estadística: +2"
          },
          "outcome": {
            "goodRare": "Bien · raro",
            "goodCommon": "Bien · común",
            "badCommon": "Mal · común",
            "badRare": "Mal · raro"
          },
          "tier": {
            "common": "común",
            "rare": "raro",
            "weight": "peso"
          },
          "intro": {
            "title": "Textos de introducción",
            "counter": "Contador"
          },
          "req": {
            "title": "Requisitos",
            "counterMax": "contador ≤ {n}",
            "counterMin": "contador ≥ {n}",
            "counterRange": "contador {a}–{b}",
            "slotEquipped": "lleva equipado: {slot}"
          },
          "cost": "Cuesta {n} {what}"
        },
        "source": {
          "shop": "Tienda",
          "pool": "Botín",
          "classLoot": "Botín de {name} · nivel {tier}",
          "none": "Sin fuente conocida en los datos del juego."
        },
        "storyCat": {
          "appearance": "Apariencia",
          "voice": "Voz",
          "pitch": "Tono",
          "openInBuilder": "Abrir en el constructor"
        },
        "manifest": {
          "codex": {
            "name": "Códice Mewgenics",
            "description": "Base de datos completa de Mewgenics",
            "category": "Referencia"
          },
          "builder": {
            "name": "Constructor de Gatos",
            "description": "Personaliza tu propio gato",
            "category": "Herramienta"
          }
        },
        "area": {
          "codex": "Códice",
          "classes": "Clases",
          "run": "Aventura",
          "cats": "Gatos"
        },
        "home": {
          "kicker": "Códice de Mewgenics",
          "title": "¿Qué hace eso?",
          "lead": "Habilidades, objetos, mutaciones y enemigos, con sus números y efectos. Busca lo que tienes delante y sigue jugando.",
          "first": "Escribe arriba o entra por una categoría. Lo que abras aparecerá aquí la próxima vez.",
          "recents": "Vistos hace poco",
          "favourites": "Favoritos",
          "explore": "Todo el códice",
          "sections": "{n} secciones",
          "collars": "Elige un collar",
          "spells": "{n} hechizos"
        },
        "classes": {
          "index": "Las 14 clases",
          "averageMana": "Maná medio",
          "free": "Gratis",
          "collarStats": "Estadísticas del collar",
          "grows": "sube al subir de nivel",
          "curve": "Curva de maná",
          "filterCodex": "Filtrar en el códice"
        },
        "run": {
          "tabs": "Qué hay en esta zona",
          "enemies": "Enemigos",
          "zoneNote": "{events} eventos · {enemies} enemigos",
          "anywhere": "En cualquier zona",
          "findEvent": "Buscar un evento…",
          "noOwnEvents": "Esta zona no tiene eventos propios; solo los comunes.",
          "who": "¿Quién lo intenta?",
          "setStats": "Pon las estadísticas de tu gato y cada opción calcula sus probabilidades.",
          "always": "Siempre"
        },
        "element": {
          "Fire": "Fuego",
          "Ice": "Hielo",
          "Electric": "Eléctrico",
          "Gravity": "Gravedad",
          "Explosion": "Explosión",
          "Wind": "Viento",
          "Grass": "Hierba",
          "Napalm": "Napalm",
          "Water": "Agua",
          "Holy": "Sagrado",
          "Poison": "Veneno",
          "Earth": "Tierra",
          "Rock": "Roca",
          "Bloom": "Floración",
          "Conducted": "Conducido"
        }
      }
    }
  },
  "en": {
    "tools": {
      "mewgenics": {
        "actions": {
          "reset": "Reset"
        },
        "loading": "Unearthing the Mewgenics codex…",
        "error": {
          "title": "The codex could not be loaded",
          "lead": "The game data did not arrive. Your favourites are still saved on this device.",
          "retry": "Retry"
        },
        "chrome": {
          "gameVersion": "version {name}",
          "gameVersionDated": "version {name} · {date}",
          "tabsAriaLabel": "Mewgenics sections",
          "kindsAriaLabel": "Categories"
        },
        "roster": {
          "searchPlaceholder": "Search in {category}…",
          "clearSearch": "Clear search",
          "sortLabel": "Sort",
          "favoritesLabel": "★ Favorites ({count})",
          "clearFilters": "Clear filters",
          "kbdCategory": "category",
          "kbdSearch": "search",
          "loadingAbilities": "Loading abilities…",
          "abilitiesErrorTitle": "Abilities unavailable",
          "abilitiesErrorLead": "The ability data did not arrive. The rest of the codex works.",
          "emptyTitle": "Nothing matches your search",
          "emptyLead": "Try fewer letters or remove a filter.",
          "mutationShowAll": "Show numbered",
          "searchAll": "Search an ability, item, enemy…",
          "everything": "All",
          "seeAll": "See all {n}",
          "results": "{n, plural, one {result} other {results}}",
          "filterAllOf": "{label}: all",
          "viewLabel": "View",
          "view": {
            "cards": "Cards",
            "icons": "Icons",
            "rows": "Rows"
          },
          "loadMoreOf": "Show more · {shown} of {total}",
          "kbdStep": "previous / next",
          "kbdClose": "close",
          "versionLabel": "Version",
          "base": "Base",
          "upgraded": "Upgraded"
        },
        "panel": {
          "combat": "Combat",
          "traitsPassives": "Traits & Passives",
          "equipment": "Equipment",
          "variantOf": "Variant of",
          "appearsIn": "Appears in",
          "chainsWith": "Chains with",
          "grantsPassives": "Grants Passives",
          "tags": "Tags",
          "usedBy": "Used by",
          "passivesGranted": "Passives granted",
          "use": "Use",
          "setMembers": "Set pieces",
          "carriers": "Carried by",
          "baseEffect": "Base Effect",
          "innateWeapon": "Innate Weapon",
          "starterAbilities": "Starter Abilities",
          "abilityPool": "Ability Pool",
          "bosses": "Bosses",
          "whereToGet": "Where to Get It",
          "classCharacters": "Characters",
          "effects": "Effects",
          "sheet": "Record",
          "setBonus": "Bonus",
          "grantedBy": "Granted by",
          "appliedBy": "Applied by"
        },
        "label": {
          "id": "ID",
          "type": "Type",
          "rarity": "Rarity",
          "faction": "Faction",
          "hp": "Health",
          "move": "Move",
          "canBeChamp": "Can be champion",
          "yes": "Yes",
          "no": "No",
          "attack": "Attack",
          "spells": "Spells",
          "actPoints": "Action points",
          "movePoints": "Move points",
          "hpThreshold": "HP threshold",
          "target": "Target",
          "range": "Range",
          "area": "Area",
          "damage": "Damage",
          "heal": "Heal",
          "selfDmg": "Self damage",
          "splash": "Splash",
          "template": "Template",
          "shield": "Shield",
          "durability": "Durability",
          "consumable": "Consumable",
          "cursed": "Cursed",
          "parasite": "Parasite",
          "questItem": "Quest item",
          "indestructible": "Indestructible",
          "divineShield": "Divine Shield",
          "class": "Class",
          "general": "General",
          "rule": "Rule",
          "stackPos": "Positive stacking",
          "stackNeg": "Negative stacking",
          "stackNegNamed": "{name} (negative)",
          "stackNone": "No stacking",
          "statusBadge": "Status",
          "noStatusDesc": "This status has no description in the dataset.",
          "act": "Act",
          "chapter": "Chapter",
          "tileset": "Tileset",
          "music": "Music",
          "minibosses": "Minibosses",
          "poolSmall": "Small",
          "poolMedium": "Medium",
          "poolLarge": "Large",
          "mapBadge": "Act {act} · chapter {chapter}",
          "abilities": "Abilities",
          "classes": "Classes",
          "characters": "Characters",
          "applies": "Applies",
          "check": "Check",
          "success": "Success",
          "failure": "Failure",
          "result": "Result",
          "noRef": "No card in the database",
          "bossLabel": "Bosses",
          "data": "Data",
          "special": "Special",
          "removed": "Removed",
          "bodyPart": "Body Part",
          "properties": "Properties",
          "comfort": "Comfort",
          "appeal": "Appeal",
          "stimulation": "Stimulation",
          "evolution": "Evolution",
          "champion": "Champion",
          "setFamily": "Furniture Family",
          "health": "Health",
          "ability": "Ability",
          "cost": "Cost",
          "group": "Group",
          "viewFull": "View full size",
          "noData": "The game data holds nothing more for this entry.",
          "unique": "Unique",
          "eliteValue": "Elite value",
          "name": "Name",
          "mana": "Mana",
          "boss": "Boss",
          "enemyAbility": "Enemy only",
          "rank": "Rank {n}",
          "lookOnly": "A common variant: it changes the look only.",
          "yourCat": "your cat",
          "upgraded": "Upgraded",
          "starter": "Starter",
          "elements": "Elements"
        },
        "targetMode": {
          "none": "No target",
          "self": "Self",
          "single": "Single target",
          "tile": "Tile",
          "direction": "Direction",
          "line": "Line",
          "cone": "Cone",
          "all": "All",
          "aoe": "Area"
        },
        "stat": {
          "str": "STR",
          "dex": "DEX",
          "con": "CON",
          "int": "INT",
          "spd": "SPD",
          "cha": "CHA",
          "lck": "LCK"
        },
        "reward": {
          "getItemFromPool": "Pool item",
          "getItem": "Item",
          "getParasite": "Parasite",
          "partyHeal": "Party heal",
          "gainFood": "Food",
          "gainGold": "Gold",
          "loseGold": "Lose gold",
          "selfStatusNextFight": "Self status (next fight)",
          "allyAmbushNextFights": "Ally ambush",
          "spawnUnitNextFight": "Spawn unit",
          "gainDisorderFromPool": "Disorder",
          "randomPool": "Random reward",
          "setFlag": "Set flag",
          "heal": "Heal",
          "gainXp": "Experience",
          "addCat": "Add cat",
          "removeCat": "Remove cat",
          "line": {
            "gainCoins": "Gain {n} coins",
            "gainFood": "Gain {n} food",
            "gainXp": "Gain {n} XP",
            "loseCoins": "Lose {n} coins",
            "getItem": "Get an item",
            "getItemFromPool": "Get a random item from",
            "equipItem": "Get and equip",
            "equipItemFromPool": "Get and equip an item from",
            "getParasite": "Get a parasite",
            "getParasiteFromPool": "Get a parasite from",
            "loseItem": "Lose an item",
            "loseAllItems": "Lose all equipped items",
            "damage": "Take {n} damage",
            "selfDamage": "Take {n} self damage",
            "partyDamage": "The party takes {n} damage",
            "kill": "Dies",
            "heal": "Heal {n}",
            "partyHeal": "The party heals {n}",
            "fullHeal": "Fully healed",
            "injury": "Receive an injury",
            "gainDisorder": "Gain a disorder",
            "gainDisorderFromPool": "Gain a disorder from",
            "randomMutation": "Gain a random mutation",
            "mutation": "Gain the mutation",
            "permanentStats": "Permanent stat change",
            "selfStatusNextFight": "Starts the next fight with",
            "partyStatusNextFight": "The party starts the next fight with",
            "gainFamiliar": "Gain a familiar",
            "addCat": "A cat joins",
            "removeCat": "Lose a cat",
            "spawnUnitNextFight": "Spawns in the next fight",
            "allyAmbush": "Allied ambush in the next fights",
            "ambush": "Ambush in the next fights",
            "battle": "Start a battle",
            "shopNow": "A shop opens",
            "eventNow": "Another event happens",
            "eventNowSameCat": "Another event with the same cat",
            "nextEventBonus": "Bonus on the next event",
            "counterUp": "Counter +{n}",
            "counterDown": "Counter −{n}"
          }
        },
        "pop": {
          "setFlag": "Set",
          "setPieces": "{n, plural, one {# piece} other {# pieces}}"
        },
        "inline": {
          "rangeAbbr": "Rng",
          "damageAbbr": "Dmg",
          "healAbbr": "Heal",
          "appliesAbbr": "Applies"
        },
        "classGroup": {
          "attack": "Attack",
          "defense": "Defense",
          "move": "Move",
          "misc": "Utility"
        },
        "filter": {
          "kind": {
            "label": "Type",
            "weapon": "Weapon",
            "head": "Head",
            "face": "Face",
            "neck": "Neck",
            "trinket": "Trinket"
          },
          "rarity": "Rarity",
          "faction": "Faction",
          "type": "Type",
          "cls": {
            "label": "Class",
            "general": "General",
            "enemies": "Enemies only",
            "disorders": "Disorders"
          },
          "subject": "Subject",
          "act": "Act",
          "furniture": {
            "stat": "Primary Stat",
            "special": "Special",
            "comfort": "Comfort",
            "appeal": "Appeal",
            "stimulation": "Stimulation",
            "health": "Health",
            "evolution": "Evolution",
            "removed": "Removed",
            "normal": "Normal"
          },
          "mutations": {
            "bodyPart": "Body Part",
            "body": "Body",
            "ears": "Ears",
            "eyes": "Eyes",
            "eyebrows": "Eyebrows",
            "head": "Head",
            "legs": "Legs",
            "mouth": "Mouth",
            "tail": "Tail",
            "texture": "Texture"
          },
          "statuses": {
            "kind": "Type",
            "weather": "Weather",
            "injuries": "Injuries",
            "elite_buffs": "Elite Buffs"
          }
        },
        "browse": {
          "act": "Act"
        },
        "sort": {
          "default": "Original order",
          "name": "A–Z",
          "rarity": "Rarity",
          "kind": "Type",
          "hp": "Health",
          "faction": "Faction",
          "furniture": {
            "comfort": "Comfort",
            "appeal": "Appeal",
            "stimulation": "Stimulation"
          },
          "mana": "Mana",
          "damage": "Damage"
        },
        "cat": {
          "items": {
            "label": "Items",
            "singular": "item",
            "desc": "Weapons, head, face, neck, trinkets, consumables, cursed items and parasites."
          },
          "characters": {
            "label": "Enemies",
            "singular": "enemy",
            "desc": "Enemies, bosses, mini-bosses, kaiju, allies and familiars."
          },
          "abilities": {
            "label": "Abilities",
            "singular": "ability",
            "desc": "Attacks and spells: cost, range, damage and effects."
          },
          "passives": {
            "label": "Passives",
            "singular": "passive",
            "desc": "Class passives and disorders, with their ranks."
          },
          "keywords": {
            "label": "Keywords",
            "singular": "keyword",
            "desc": "Status effects and keywords with their rules."
          },
          "events": {
            "label": "Events",
            "singular": "event",
            "desc": "Map events: choices, stat checks and rewards."
          },
          "classes": {
            "label": "Classes",
            "singular": "class",
            "desc": "Classes and advanced classes with their ability pools."
          },
          "maps": {
            "label": "Maps",
            "singular": "map",
            "desc": "Areas by act and chapter: enemies, bosses, items and events."
          },
          "furniture": {
            "label": "Furniture",
            "singular": "furniture",
            "desc": "Room decorations with comfort, appeal, stimulation, health and evolution bonuses."
          },
          "mutations": {
            "label": "Mutations",
            "singular": "mutation",
            "desc": "Body part mutations with stat modifiers and passive effects."
          },
          "sets": {
            "label": "Sets",
            "singular": "set",
            "desc": "Equipment sets with bonuses for wearing multiple pieces."
          },
          "story_cats": {
            "label": "Story cats",
            "singular": "cat",
            "desc": "Named story cats, bosses and champion variants."
          },
          "statuses": {
            "label": "Statuses",
            "singular": "status",
            "desc": "Weather, injuries and elite buffs with their effects."
          }
        },
        "fiche": {
          "prev": "Previous entry",
          "next": "Next entry",
          "share": "Copy link",
          "shareCopied": "Link copied",
          "favAdd": "Add to favorites",
          "favRemove": "Remove from favorites",
          "panel": "Record",
          "goBack": "Back",
          "close": "Close record",
          "copyId": "Copy ID",
          "openClass": "Open the class: {name}",
          "upgraded": "When upgraded",
          "pickOne": "Pick an entry",
          "pickLead": "Its record stays here while you keep browsing the list."
        },
        "common": {
          "moreCount": "{n} more",
          "openLightbox": "View image",
          "copied": "Copied"
        },
        "data": {
          "rarity": {
            "common": "Common",
            "uncommon": "Uncommon",
            "rare": "Rare",
            "very_rare": "Very Rare",
            "consumable_common": "Consumable",
            "consumable_uncommon": "Consumable+",
            "consumable_rare": "Consumable★",
            "consumable_very_rare": "Consumable★★",
            "quest": "Quest",
            "sidequest": "Side Quest",
            "cursed": "Cursed"
          },
          "faction": {
            "enemies": "Enemy",
            "solitary_enemies": "Solitary",
            "allies": "Ally",
            "birds": "Bird",
            "cavemen": "Caveman",
            "mammoths": "Mammoth",
            "sabertooths": "Saber-tooth",
            "kaiju1": "Kaiju",
            "kaiju2": "Kaiju",
            "third_party": "Neutral",
            "none": "Object"
          },
          "statName": {
            "strength": "Strength",
            "dexterity": "Dexterity",
            "constitution": "Constitution",
            "intelligence": "Intelligence",
            "speed": "Speed",
            "charisma": "Charisma",
            "luck": "Luck"
          },
          "statMod": {
            "str": "Strength",
            "dex": "Dexterity",
            "con": "Constitution",
            "int": "Intelligence",
            "spd": "Speed",
            "cha": "Charisma",
            "lck": "Luck",
            "speed": "Speed",
            "shield": "Shield",
            "max_health": "Max Health",
            "durability": "Durability",
            "max_durability": "Max Durability"
          },
          "kind": {
            "weapon": "Weapon",
            "head": "Head",
            "face": "Face",
            "neck": "Neck",
            "trinket": "Trinket",
            "modifier": "Modifier",
            "armor": "Armor"
          },
          "token": {
            "shield": "Shield",
            "divineshield": "Divine Shield",
            "str": "STR",
            "dex": "DEX",
            "con": "CON",
            "int": "INT",
            "spd": "SPD",
            "cha": "CHA",
            "lck": "LCK",
            "health": "Health",
            "mana": "Mana",
            "crit": "Crit",
            "block": "Block",
            "exhaustion": "Exhaustion"
          },
          "statAbbr": {
            "pa": "AP",
            "pm": "MP",
            "pv": "HP"
          },
          "unit": {
            "boss": "Boss",
            "cat": "Cat",
            "object": "Object",
            "small": "Small"
          }
        },
        "builder": {
          "equipment": "Equipment",
          "export": "Export PNG",
          "exporting": "Exporting...",
          "palette": "Coat",
          "parts": {
            "body": "Body",
            "claws": "Claws",
            "ears": "Ears",
            "eyebrows": "Eyebrows",
            "eyes": "Eyes",
            "head": "Head",
            "legs": "Legs",
            "mouth": "Mouth",
            "tail": "Tail",
            "texture": "Texture",
            "arms": "Arms"
          },
          "partsTitle": "Parts",
          "pose": {
            "eyes": {
              "closed": "Closed",
              "open": "Open"
            },
            "mouth": {
              "normal": "Normal",
              "open": "Open",
              "smile": "Smile"
            }
          },
          "poseEyesLabel": "Eyes",
          "poseMouthLabel": "Mouth",
          "presets": "Story cats",
          "randomize": "Randomize",
          "title": "Cat builder",
          "search": "Search parts…",
          "none": "None",
          "noResults": "No parts match",
          "partOf": "{n} of {total}",
          "equipHead": "Head item",
          "equipFace": "Face item",
          "equipNeck": "Neck item",
          "equipWeapon": "Weapon",
          "equipTrinket": "Trinket",
          "equipOnCat": "Worn on the cat",
          "equipSideOnly": "Shown beside the cat",
          "loadingParts": "Loading parts…",
          "paletteStandard": "Standard (genetics)",
          "paletteSpecial": "Story & special",
          "stageBg": "Backdrop",
          "stageBgOption": {
            "night": "Night",
            "paper": "Paper",
            "grid": "Checker"
          },
          "zoomIn": "Zoom in",
          "zoomOut": "Zoom out",
          "zoomFit": "Fit to stage",
          "searchPresets": "Search story cats…",
          "searchItems": "Search items…",
          "presetCustom": "Custom cat",
          "undo": "Undo",
          "copyLink": "Copy link",
          "copied": "Copied!",
          "presetPick": "Pick from {n}",
          "paletteMore": "Special coats",
          "done": "Done"
        },
        "event": {
          "calc": {
            "difficulty": "Difficulty",
            "difficultyNote": "The game does not publish difficulty; raise it if the event warns it is hard.",
            "reset": "Reset",
            "fixed": "Fixed chance",
            "checkOf": "{stat} check",
            "luckOnly": "Luck only",
            "noRoll": "No roll",
            "isLowest": "Their worst stat: −2",
            "isHighest": "Their best stat: +2"
          },
          "outcome": {
            "goodRare": "Good · rare",
            "goodCommon": "Good · common",
            "badCommon": "Bad · common",
            "badRare": "Bad · rare"
          },
          "tier": {
            "common": "common",
            "rare": "rare",
            "weight": "weight"
          },
          "intro": {
            "title": "Intro text",
            "counter": "Counter"
          },
          "req": {
            "title": "Requirements",
            "counterMax": "counter ≤ {n}",
            "counterMin": "counter ≥ {n}",
            "counterRange": "counter {a}–{b}",
            "slotEquipped": "has equipped: {slot}"
          },
          "cost": "Costs {n} {what}"
        },
        "source": {
          "shop": "Shop",
          "pool": "Loot",
          "classLoot": "{name} loot · tier {tier}",
          "none": "No known source in the game data."
        },
        "storyCat": {
          "appearance": "Appearance",
          "voice": "Voice",
          "pitch": "Pitch",
          "openInBuilder": "Open in the builder"
        },
        "manifest": {
          "codex": {
            "name": "Mewgenics Codex",
            "description": "The complete Mewgenics database",
            "category": "Reference"
          },
          "builder": {
            "name": "Cat Builder",
            "description": "Customize your own cat",
            "category": "Tool"
          }
        },
        "area": {
          "codex": "Codex",
          "classes": "Classes",
          "run": "Adventure",
          "cats": "Cats"
        },
        "home": {
          "kicker": "Mewgenics codex",
          "title": "What does that do?",
          "lead": "Abilities, items, mutations and enemies, with their numbers and effects. Look up what is in front of you and keep playing.",
          "first": "Type above or enter through a category. What you open will show up here next time.",
          "recents": "Recently viewed",
          "favourites": "Favourites",
          "explore": "The whole codex",
          "sections": "{n} sections",
          "collars": "Pick a collar",
          "spells": "{n} spells"
        },
        "classes": {
          "index": "The 14 classes",
          "averageMana": "Average mana",
          "free": "Free",
          "collarStats": "Collar stats",
          "grows": "grows on level-up",
          "curve": "Mana curve",
          "filterCodex": "Filter in the codex"
        },
        "run": {
          "tabs": "What is in this zone",
          "enemies": "Enemies",
          "zoneNote": "{events} events · {enemies} enemies",
          "anywhere": "In any zone",
          "findEvent": "Find an event…",
          "noOwnEvents": "This zone has no events of its own; only the common ones.",
          "who": "Who attempts it?",
          "setStats": "Set your cat's stats and every option works out its odds.",
          "always": "Always"
        },
        "element": {
          "Fire": "Fire",
          "Ice": "Ice",
          "Electric": "Electric",
          "Gravity": "Gravity",
          "Explosion": "Explosion",
          "Wind": "Wind",
          "Grass": "Grass",
          "Napalm": "Napalm",
          "Water": "Water",
          "Holy": "Holy",
          "Poison": "Poison",
          "Earth": "Earth",
          "Rock": "Rock",
          "Bloom": "Bloom",
          "Conducted": "Conducted"
        }
      }
    }
  }
} as const;

export type ToolsMewgenicsLocale = typeof messages;
