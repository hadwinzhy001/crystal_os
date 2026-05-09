export default function LoadingButton({
  loading = false,
  disabled = false,
  children,
  loadingText = '处理中...',
  className = 'btn',
  ...props
}) {
  const isDisabled = disabled || loading

  return (
    <button className={className} disabled={isDisabled} {...props}>
      {loading ? (
        <span className="btn-loading" aria-live="polite" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          <span>{loadingText}</span>
        </span>
      ) : (
        children
      )}
    </button>
  )
}
