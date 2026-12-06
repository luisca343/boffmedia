import type { UsageMap } from "./index"

export const USAGE_PRIMITIVAS: UsageMap = {
  botones: { tier: "A", text: "Voz alta en páginas, estados vacíos y llamadas principales; voz baja en barras de herramienta, cabeceras de panel y filas densas. No mezcles las dos en un mismo grupo; para una acción solo de icono, IconButton.", contract: ["voices", "heights"] },
  chips: { tier: "A", text: "Chip para filtrar y seleccionar; Badge inclinado solo para estados. No uses un Badge como botón o filtro, ni live para algo que no ocurre en tiempo real; para acciones, Button.", contract: ["badge", "status"] },
  marcas: { tier: "A", text: "Nunca marques la selección solo con el color de fondo. Chip selected lleva la barra; OptionCard lleva la barra y el check.", contract: ["selection"] },
  formularios: { tier: "A", text: "En un formulario la etiqueta va arriba, con el error en icono y color. Dentro solo en barras de filtros y de herramienta, con una o dos palabras; la búsqueda usa su icono, sin etiqueta.", contract: ["forms", "heights"] },
  seleccion: { tier: "A", text: "No uses Checkbox para opciones que se excluyen; para 2 a 5 vistas, Seg.", contract: ["selection"] },
  optioncard: { tier: "A", text: "No la uses para opciones de una palabra: RadioGroup o Seg.", contract: ["selection"] },
  navegacion: { tier: "A", text: "Tabs cambia de sección con panel propio y Seg alterna 2 a 5 vistas. Pagination recorre páginas y Stepper muestra el paso de un proceso. Para filtrar datos no uses Tabs sino Chip.", contract: ["selection"] },
  navdrop: { tier: "A", text: "" },
  navbar: { tier: "A", text: "" },
  pie: { tier: "A", text: "" },
  acceso: { tier: "A", text: "Van en voz alta: no mezcles los proveedores con acciones de voz baja en el mismo grupo.", contract: ["voices"] },
  menus: { tier: "A", text: "Banner para avisos persistentes. El Modal se monta en document.body, así que no recibe las variables de la herramienta.", contract: ["modal", "alerts"] },
  hovercard: { tier: "A", text: "No recibe las variables de la herramienta, porque se monta en document.body. Si el contenido se abre con clic, usa Popover.", contract: ["modal"] },
  indicadores: { tier: "A", text: "" },
  imagefallback: { tier: "A", text: "" },
  ayudas: { tier: "A", text: "" },
  scrollbar: { tier: "A", text: "" },
}
