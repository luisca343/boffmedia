export const GRID_SIZE = 9
export const BOX_SIZE = 3
export const TYPES = [
  "Normal",
  "Fire",
  "Water",
  "Electric",
  "Grass",
  "Ice",
  "Fairy",
  "Poison",
  "Ground",
]

export type Cell = {
  value: string
  isGiven: boolean
  notes: string[]
}

/** A source of numbers in [0, 1): `Math.random`, or `mulberry32(seed)` for the day's board. */
export type Rng = () => number

export const generateSolvedGrid = (rng: Rng = Math.random): string[][] => {
  const grid: string[][] = Array(GRID_SIZE)
    .fill(null)
    .map(() => Array(GRID_SIZE).fill(""))

  const shuffle = (array: string[]) => {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[array[i], array[j]] = [array[j], array[i]]
    }
    return array
  }

  const isValid = (row: number, col: number, value: string) => {
    for (let i = 0; i < GRID_SIZE; i++) {
      if (grid[row][i] === value || grid[i][col] === value) {
        return false
      }
    }

    const boxRow = Math.floor(row / BOX_SIZE) * BOX_SIZE
    const boxCol = Math.floor(col / BOX_SIZE) * BOX_SIZE
    for (let i = 0; i < BOX_SIZE; i++) {
      for (let j = 0; j < BOX_SIZE; j++) {
        if (grid[boxRow + i][boxCol + j] === value) {
          return false
        }
      }
    }

    return true
  }

  const solve = (row: number, col: number): boolean => {
    if (col === GRID_SIZE) {
      col = 0
      row++
      if (row === GRID_SIZE) {
        return true
      }
    }

    if (grid[row][col] !== "") {
      return solve(row, col + 1)
    }

    const types = shuffle([...TYPES])
    for (const type of types) {
      if (isValid(row, col, type)) {
        grid[row][col] = type
        if (solve(row, col + 1)) {
          return true
        }
        grid[row][col] = ""
      }
    }

    return false
  }

  solve(0, 0)
  return grid
}

export const generatePuzzle = (solvedGrid: string[][], rng: Rng = Math.random): Cell[][] => {
  const puzzle: Cell[][] = solvedGrid.map((row) =>
    row.map((cell) => ({ value: cell, isGiven: true, notes: [] })),
  )

  const cellsToRemove = 45 // Adjust this number to change difficulty
  for (let i = 0; i < cellsToRemove; i++) {
    let row, col
    do {
      row = Math.floor(rng() * GRID_SIZE)
      col = Math.floor(rng() * GRID_SIZE)
    } while (!puzzle[row][col].isGiven)
    puzzle[row][col] = { value: "", isGiven: false, notes: [] }
  }

  return puzzle
}

/** Every type still legal in a cell — its row, its column and its box agree. */
export const getPossibilities = (row: number, col: number, currentGrid: Cell[][]) => {
  const usedTypes = new Set<string>()

  for (let i = 0; i < GRID_SIZE; i++) {
    if (currentGrid[row][i].value) usedTypes.add(currentGrid[row][i].value)
  }

  for (let i = 0; i < GRID_SIZE; i++) {
    if (currentGrid[i][col].value) usedTypes.add(currentGrid[i][col].value)
  }

  const boxRow = Math.floor(row / BOX_SIZE) * BOX_SIZE
  const boxCol = Math.floor(col / BOX_SIZE) * BOX_SIZE
  for (let i = 0; i < BOX_SIZE; i++) {
    for (let j = 0; j < BOX_SIZE; j++) {
      if (currentGrid[boxRow + i][boxCol + j].value) {
        usedTypes.add(currentGrid[boxRow + i][boxCol + j].value)
      }
    }
  }

  return TYPES.filter((type) => !usedTypes.has(type))
}

/** The clock of a round as mm:ss (a mark of 4:12 reads «04:12»). */
export const formatTime = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

// One lacquer colour per type, with the ink that reads on it. Full literal classes: the
// cell picks one by lookup, never by interpolation.
export const TYPE_SKIN: Record<string, string> = {
  Normal: "border-[#6e6d4c] bg-[#a8a77a] text-[#2a1403]",
  Fire: "border-[#7a2a08] bg-[#c2410c] text-white",
  Water: "border-[#0e3a82] bg-[#1d5fc4] text-white",
  Electric: "border-[#8a6a00] bg-[#f5c518] text-[#2a1403]",
  Grass: "border-[#124a22] bg-[#1f7a3a] text-white",
  Ice: "border-[#3d8a8c] bg-[#7fd4d6] text-[#2a1403]",
  Fairy: "border-[#a14f7c] bg-[#e29ac0] text-[#2a1403]",
  Poison: "border-[#561f6a] bg-[#8e3fa8] text-white",
  Ground: "border-[#6e4c1c] bg-[#b8894a] text-[#2a1403]",
}
