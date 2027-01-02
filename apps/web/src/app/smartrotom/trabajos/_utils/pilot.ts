/** The land-only pilot of the development server has no boats, cargo, buses or contracts. */
export const landPilot = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_WINGULL_LAND_PILOT === "1"
