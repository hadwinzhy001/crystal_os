import { useMemo, useState } from 'react'
import { Badge, Box, Button, Group, Select, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconGitBranch, IconNetwork, IconRoute } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import AppCard from '../../shared/ui/AppCard'
import { lineageEdges, lineageNodes } from '../workspace/demoData'
import { workspaceStyles as styles } from '../workspace/workspaceStyles'

const nodeTone = {
  Context: 'green',
  Input: 'blue',
  Output: 'violet',
  Thinking: 'orange',
}

function findPath(startId, endId) {
  if (startId === endId) return [startId]

  const queue = [[startId]]
  const visited = new Set([startId])

  while (queue.length > 0) {
    const path = queue.shift()
    const currentId = path[path.length - 1]
    const nextEdges = lineageEdges.filter((edge) => edge.from === currentId || edge.to === currentId)

    for (const edge of nextEdges) {
      const nextId = edge.from === currentId ? edge.to : edge.from
      if (visited.has(nextId)) continue

      const nextPath = [...path, nextId]
      if (nextId === endId) return nextPath

      visited.add(nextId)
      queue.push(nextPath)
    }
  }

  return []
}

function nodeLabel(nodeId, t) {
  const node = lineageNodes.find((item) => item.id === nodeId)
  return node ? t(node.labelKey) : nodeId
}

export default function LineageView() {
  const { t } = useTranslation()
  const [selectedNodeId, setSelectedNodeId] = useState(lineageNodes[0].id)
  const [sourceId, setSourceId] = useState(lineageNodes[0].id)
  const [targetId, setTargetId] = useState(lineageNodes[lineageNodes.length - 1].id)
  const selectedNode = lineageNodes.find((node) => node.id === selectedNodeId)
  const selectedEdges = lineageEdges.filter((edge) => edge.from === selectedNodeId || edge.to === selectedNodeId)
  const path = useMemo(() => findPath(sourceId, targetId), [sourceId, targetId])
  const nodeOptions = lineageNodes.map((node) => ({ value: node.id, label: t(node.labelKey) }))

  return (
    <Box component="section" className={styles.lineageWorkspace} aria-label="Context">
      <Stack gap={16}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconGitBranch size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>{t('core.hero.contextTitle')}</Title>
            <Text className={styles.coreSubtitle}>{t('core.hero.contextSubtitle')}</Text>
          </Stack>
        </Group>

        <Box className={styles.lineageLayout}>
          <AppCard
            className="min-h-[560px]"
            component="section"
            contentClassName="relative min-h-[500px]"
            title={t('lineage.graphTitle')}
          >
            <svg className={styles.lineageSvg} viewBox="0 0 100 100" role="img" aria-label={t('lineage.graphLabel')}>
              {lineageEdges.map((edge) => {
                const from = lineageNodes.find((node) => node.id === edge.from)
                const to = lineageNodes.find((node) => node.id === edge.to)
                const highlighted = path.includes(edge.from) && path.includes(edge.to)
                return (
                  <line
                    className={`${styles.lineageEdge} ${highlighted ? styles.lineageEdgeActive : ''}`}
                    key={`${edge.from}-${edge.to}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                  />
                )
              })}
            </svg>

            {lineageNodes.map((node) => (
              <button
                className={`${styles.lineageNode} ${selectedNodeId === node.id ? styles.lineageNodeSelected : ''}`}
                key={node.id}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                type="button"
                onClick={() => setSelectedNodeId(node.id)}
              >
                <span className={`${styles.lineageNodeDot} ${styles[`lineage${node.type}`]}`} />
                <span className={styles.lineageNodeLabel}>{t(node.labelKey)}</span>
              </button>
            ))}
          </AppCard>

          <Stack className={styles.lineageSidePanel} gap={14}>
            <AppCard
              component="section"
              leftSection={(
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconRoute size={19} stroke={1.8} />
                </ThemeIcon>
              )}
              title={t('lineage.queryTitle')}
            >
              <Stack className="p-4" gap={10}>
                <Select data={nodeOptions} label={t('lineage.from')} value={sourceId} onChange={(value) => value && setSourceId(value)} />
                <Select data={nodeOptions} label={t('lineage.to')} value={targetId} onChange={(value) => value && setTargetId(value)} />
                <Text className={styles.lineagePath}>
                  {path.length > 0 ? path.map((id) => nodeLabel(id, t)).join(' -> ') : t('lineage.noPath')}
                </Text>
              </Stack>
            </AppCard>

            <AppCard
              component="section"
              leftSection={(
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconNetwork size={19} stroke={1.8} />
                </ThemeIcon>
              )}
              rightSection={<Badge color={nodeTone[selectedNode.type]} variant="light">{selectedNode.type}</Badge>}
              title={t(selectedNode.labelKey)}
            >
              <Stack className="p-4" gap={8}>
                {selectedEdges.map((edge) => {
                  const relatedId = edge.from === selectedNodeId ? edge.to : edge.from
                  return (
                    <Button
                      className={styles.lineageRelation}
                      key={`${edge.from}-${edge.to}`}
                      variant="subtle"
                      onClick={() => setSelectedNodeId(relatedId)}
                    >
                      <Text component="span">{t(edge.labelKey)}</Text>
                      <Text component="span">{nodeLabel(relatedId, t)}</Text>
                    </Button>
                  )
                })}
              </Stack>
            </AppCard>
          </Stack>
        </Box>
      </Stack>
    </Box>
  )
}
