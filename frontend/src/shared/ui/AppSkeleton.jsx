import { Skeleton } from '@mantine/core'

const variantSizes = {
  line: { height: 12, radius: 10 },
  bar: { height: 48, radius: 10 },
  tile: { height: 64, radius: 10 },
}

export function AppSkeleton({ className, height, variant = 'line', width = '100%' }) {
  // 统一骨架屏规格，保持 Dashboard 各面板 loading 状态一致。
  const size = variantSizes[variant] || variantSizes.line

  return (
    <Skeleton
      animate
      className={className}
      height={height || size.height}
      radius={size.radius}
      visible
      width={width}
    />
  )
}

export function AppSkeletonBlock({ className, rows = 3 }) {
  return (
    <div className={`grid gap-2 ${className || ''}`} aria-hidden="true">
      {/* 通过不同宽度模拟结构化内容，避免看起来只是重复条纹。 */}
      {Array.from({ length: rows }).map((_, index) => (
        <AppSkeleton
          key={index}
          variant="line"
          width={index === 1 ? '86%' : index === 2 ? '68%' : '100%'}
        />
      ))}
    </div>
  )
}

export function CardSkeletonContent({ className = '', columns = 4, minTileHeight = 80 }) {
  return (
    <div className={`grid h-full min-h-0 gap-3 ${className}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} aria-hidden="true">
      {Array.from({ length: columns }).map((_, index) => (
        <div className="min-h-0" key={index} style={{ minHeight: minTileHeight }}>
          <AppSkeleton
            className="h-full rounded-[10px]"
            height="100%"
            variant="tile"
            width="100%"
          />
        </div>
      ))}
    </div>
  )
}
