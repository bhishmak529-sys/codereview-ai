export type DiffLineType = 'unchanged' | 'added' | 'removed'

export interface DiffLine {
  type: DiffLineType
  oldLine: number | null
  newLine: number | null
  text: string
}

export interface DiffResult {
  lines: DiffLine[]
  addedCount: number
  removedCount: number
  hasChanges: boolean
}

const MAX_LCS_CELLS = 250_000

export function computeLineDiff(original: string, updated: string): DiffResult {
  const oldLines = original.replace(/\r\n/g, '\n').split('\n')
  const newLines = updated.replace(/\r\n/g, '\n').split('\n')
  const m = oldLines.length
  const n = newLines.length

  const lines: DiffLine[] = []

  if (m * n > MAX_LCS_CELLS) {
    oldLines.forEach((text, index) => {
      lines.push({ type: 'removed', oldLine: index + 1, newLine: null, text })
    })
    newLines.forEach((text, index) => {
      lines.push({ type: 'added', oldLine: null, newLine: index + 1, text })
    })
    return {
      lines,
      addedCount: n,
      removedCount: m,
      hasChanges: original !== updated,
    }
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  )

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  let i = 0
  let j = 0
  let addedCount = 0
  let removedCount = 0

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({
        type: 'unchanged',
        oldLine: i + 1,
        newLine: j + 1,
        text: oldLines[i],
      })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: 'removed',
        oldLine: i + 1,
        newLine: null,
        text: oldLines[i],
      })
      removedCount++
      i++
    } else {
      lines.push({
        type: 'added',
        oldLine: null,
        newLine: j + 1,
        text: newLines[j],
      })
      addedCount++
      j++
    }
  }

  while (i < m) {
    lines.push({
      type: 'removed',
      oldLine: i + 1,
      newLine: null,
      text: oldLines[i],
    })
    removedCount++
    i++
  }

  while (j < n) {
    lines.push({
      type: 'added',
      oldLine: null,
      newLine: j + 1,
      text: newLines[j],
    })
    addedCount++
    j++
  }

  return {
    lines,
    addedCount,
    removedCount,
    hasChanges: addedCount > 0 || removedCount > 0,
  }
}