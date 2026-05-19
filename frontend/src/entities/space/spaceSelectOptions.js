function normalizeSpaceOption(space) {
  if (typeof space === 'string') {
    return { value: space, label: space }
  }

  const label = space.name || space.label || space.id || ''
  return {
    value: space.value || space.name || space.id || label,
    label,
  }
}

export function sortSpacesByCreatedAt(spaces) {
  return [...spaces].sort((left, right) => {
    const leftTime = Date.parse(left.created_at || '') || 0
    const rightTime = Date.parse(right.created_at || '') || 0
    return leftTime - rightTime
  })
}

export function createSpaceSelectOptions(spaces, leadingOptions = []) {
  const seenValues = new Set()
  return [...leadingOptions, ...sortSpacesByCreatedAt(spaces).map(normalizeSpaceOption)]
    .filter((option) => option.value && option.label)
    .filter((option) => {
      if (seenValues.has(option.value)) return false
      seenValues.add(option.value)
      return true
    })
}
