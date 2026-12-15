/**
 * The 3×3 sliding puzzle as a pure board: `board[position]` is the id of the piece that
 * sits there, and the piece with the highest id (`EMPTY`) is the hole. Solved is
 * `[0, 1, …, 8]`. A shuffle walks legal moves back from solved, so every board it deals
 * can be solved by walking them forward again.
 */
export const WIDTH = 3
/** Rows of the grid: it is square. */
export const HEIGHT = WIDTH
export const SIZE = WIDTH * HEIGHT
/** The bottom-right piece is the hole: it is cut like the rest, then never drawn. */
export const EMPTY = SIZE - 1

/** A source of numbers in [0, 1): `Math.random`, or `mulberry32(seed)` for the day's layout. */
export type Rng = () => number

export type Board = readonly number[]

const SHUFFLE_STEPS = 1000

export const solvedBoard = (): number[] => Array.from({ length: SIZE }, (_, i) => i)

export const isSolved = (board: Board): boolean => board.every((id, position) => id === position)

export const holeOf = (board: Board): number => board.indexOf(EMPTY)

/** Two squares that share an edge. */
export const isAdjacent = (a: number, b: number): boolean => {
  const rowA = Math.floor(a / WIDTH)
  const colA = a % WIDTH
  const rowB = Math.floor(b / WIDTH)
  const colB = b % WIDTH
  return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1
}

/** Slides the piece at `position` into the hole, or `null` when it does not touch it. */
export const slide = (board: Board, position: number): number[] | null => {
  const hole = holeOf(board)
  if (position < 0 || position >= SIZE || !isAdjacent(position, hole)) return null
  const next = [...board]
  next[hole] = next[position]
  next[position] = EMPTY
  return next
}

/**
 * A solvable layout that is never already solved. The walk never steps straight back where
 * it came from, and keeps walking in the unlikely case it ends on the solved board.
 */
export const shuffleBoard = (rng: Rng = Math.random): number[] => {
  const board = solvedBoard()
  let hole = EMPTY
  let previous = -1
  let steps = 0

  while (steps < SHUFFLE_STEPS || isSolved(board)) {
    const options: number[] = []
    if (hole % WIDTH > 0) options.push(hole - 1)
    if (hole % WIDTH < WIDTH - 1) options.push(hole + 1)
    if (hole - WIDTH >= 0) options.push(hole - WIDTH)
    if (hole + WIDTH < SIZE) options.push(hole + WIDTH)
    const choices = options.filter((position) => position !== previous)
    const target = choices[Math.floor(rng() * choices.length)]

    board[hole] = board[target]
    board[target] = EMPTY
    previous = hole
    hole = target
    steps += 1
  }
  return board
}
