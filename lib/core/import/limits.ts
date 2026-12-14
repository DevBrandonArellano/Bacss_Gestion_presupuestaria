/**
 * Límites de una importación: protegen la transacción (todo o nada) y la
 * memoria del servidor. El texto viaja dentro de una Server Action, cuyo cuerpo
 * está limitado a 1 MB por defecto (`serverActions.bodySizeLimit`): 500 KB deja
 * margen para el resto del formulario sin tocar `next.config`.
 */
export const MAX_IMPORT_BYTES = 500_000;
export const MAX_IMPORT_ROWS = 2000;
/** Largo máximo de la descripción guardada; la vista previa recorta igual para que la huella de duplicados coincida. */
export const MAX_DESCRIPTION_LENGTH = 200;
