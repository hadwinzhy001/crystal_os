export function CrystalIcon({ size = 32 }) {
  // Inline SVG avoids an extra asset request for the mark used in persistent navigation.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2.8 27 9.2v13.6L16 29.2 5 22.8V9.2L16 2.8Z" fill="#6f7cff" />
      <path d="M16 2.8v26.4L5 22.8V9.2L16 2.8Z" fill="#4b5bea" />
      <path d="M16 2.8 27 9.2 16 15.6 5 9.2 16 2.8Z" fill="#9aa4ff" />
      <path d="M16 15.6 27 9.2v13.6L16 29.2V15.6Z" fill="#7887ff" />
    </svg>
  )
}
