import { ChevronRightIcon } from '../../components/icons'
import { AppSkeleton, AppSkeletonBlock } from '../../components/ui/AppSkeleton'
import styles from './DashboardSectionPlaceholder.module.css'

export default function DashboardSectionPlaceholder({ section }) {
  const isLarge = section.height === 'large'

  return (
    <article className={`${styles.section} ${styles[section.height]}`}>
      <header className={styles.header}>
        <div className={styles.headingGroup}>
          <span className={styles.index}>{section.index}</span>
          <h2 className={styles.title}>{section.title}</h2>
          <p className={styles.description}>{section.description}</p>
        </div>
        <button className={styles.action} type="button">
          {section.actionLabel}
          <ChevronRightIcon size={15} />
        </button>
      </header>

      <div className={`${styles.body} ${isLarge ? styles.bodyLarge : styles.bodyCompact}`} aria-hidden="true">
        <AppSkeleton className={styles.barSkeleton} height="100%" variant="bar" />
        <div className={styles.skeletonGrid}>
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
          <AppSkeleton className={styles.tileSkeleton} height="100%" variant="tile" />
        </div>
        {isLarge && <AppSkeletonBlock className={styles.skeletonBlock} rows={3} />}
      </div>
    </article>
  )
}
