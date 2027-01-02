/** Keys of the rows of «Mis vehículos» that are not a vehicle of the player's. A chassis code never looks like one. */
export const RENTAL_KEY = "alquiler"
export const loanKey = (ticket: string) => `servicio:${ticket}`
export const isOwnKey = (key: string | null): key is string => key !== null && key !== RENTAL_KEY && !key.startsWith("servicio:")
