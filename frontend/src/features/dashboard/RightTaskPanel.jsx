import { Button } from '@mantine/core'
import { ChevronDownIcon, ChevronRightIcon, FileIcon } from '../../components/icons'
import { AppSkeleton, AppSkeletonBlock } from '../../components/ui/AppSkeleton'
import { taskGroups } from './dashboardMockData'
import styles from './RightTaskPanel.module.css'

function TaskItem({ task }) {
  return (
    <button className={styles.taskItem} type="button">
      <span className={styles.taskIcon}><FileIcon size={16} /></span>
      <span className={styles.taskCopy}>
        <span className={styles.taskTitle}>{task.title}</span>
        <span className={styles.taskSource}>{task.source}</span>
      </span>
      <span className={styles.taskTime}>{task.time}</span>
    </button>
  )
}

function TaskGroup({ group }) {
  return (
    <section className={styles.group}>
      <header className={styles.groupHeader}>
        <span className={`${styles.dot} ${styles[group.tone]}`} />
        <h3>{group.label}</h3>
        <strong>{group.count}</strong>
      </header>
      <div className={styles.taskList}>
        {group.tasks.map((task) => <TaskItem task={task} key={task.id} />)}
      </div>
      <button className={styles.groupFooter} type="button">
        查看全部 ({group.count})
        <ChevronRightIcon size={14} />
      </button>
    </section>
  )
}

function TaskPanelLoading() {
  return (
    <div className={styles.loadingList} aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <section className={styles.loadingGroup} key={index}>
          <AppSkeleton className={styles.loadingHeader} variant="line" />
          <AppSkeletonBlock rows={3} />
        </section>
      ))}
    </div>
  )
}

export default function RightTaskPanel({ loading = false }) {
  return (
    <aside className={styles.panel}>
      <header className={styles.header}>
        <h2>待我处理 <span>(15)</span></h2>
        <Button className={styles.filterButton} variant="subtle" rightSection={<ChevronDownIcon size={14} />}>
          全部
        </Button>
      </header>
      {loading ? (
        <TaskPanelLoading />
      ) : (
        <div className={styles.groupList}>
          {taskGroups.map((group) => <TaskGroup group={group} key={group.id} />)}
        </div>
      )}
    </aside>
  )
}
