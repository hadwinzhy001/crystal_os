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
    <div className={className} style={{ display: 'grid', gap: 8 }} aria-hidden="true">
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
