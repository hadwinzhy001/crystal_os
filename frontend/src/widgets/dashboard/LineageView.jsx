import { useMemo, useState } from 'react'
import { Badge, Box, Button, Group, Paper, Select, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconGitBranch, IconNetwork, IconRoute } from '@tabler/icons-react'
import { lineageEdges, lineageNodes } from './dashboardMockData'
import styles from './Workspace.module.css'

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

function nodeLabel(nodeId) {
  return lineageNodes.find((node) => node.id === nodeId)?.label || nodeId
}

export default function LineageView() {
  const [selectedNodeId, setSelectedNodeId] = useState(lineageNodes[0].id)
  const [sourceId, setSourceId] = useState(lineageNodes[0].id)
  const [targetId, setTargetId] = useState(lineageNodes[lineageNodes.length - 1].id)
  const selectedNode = lineageNodes.find((node) => node.id === selectedNodeId)
  const selectedEdges = lineageEdges.filter((edge) => edge.from === selectedNodeId || edge.to === selectedNodeId)
  const path = useMemo(() => findPath(sourceId, targetId), [sourceId, targetId])
  const nodeOptions = lineageNodes.map((node) => ({ value: node.id, label: node.label }))

  return (
    <Box component="section" className={styles.lineageWorkspace} aria-label="Context">
      <Stack gap={16}>
        <Group className={styles.coreHero}>
          <ThemeIcon className={styles.coreHeroIcon} variant="light">
            <IconGitBranch size={28} stroke={1.8} />
          </ThemeIcon>
          <Stack gap={4}>
            <Title order={2} className={styles.coreTitle}>Context</Title>
            <Text className={styles.coreSubtitle}>Input、Thinking 和 Output 之间的上下文关系与血缘路径。</Text>
          </Stack>
        </Group>

        <Box className={styles.lineageLayout}>
          <Paper className={styles.lineageGraph} component="section">
            <svg className={styles.lineageSvg} viewBox="0 0 100 100" role="img" aria-label="Context graph">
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
                <span className={styles.lineageNodeLabel}>{node.label}</span>
              </button>
            ))}
          </Paper>

          <Stack className={styles.lineageSidePanel} gap={14}>
            <Paper className={styles.lineageTool} component="section">
              <Group className={styles.lineageToolHeader}>
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconRoute size={19} stroke={1.8} />
                </ThemeIcon>
                <Title order={3} className={styles.coreTaskTitle}>关系查询</Title>
              </Group>
              <Stack gap={10}>
                <Select data={nodeOptions} label="From" value={sourceId} onChange={(value) => value && setSourceId(value)} />
                <Select data={nodeOptions} label="To" value={targetId} onChange={(value) => value && setTargetId(value)} />
                <Text className={styles.lineagePath}>
                  {path.length > 0 ? path.map(nodeLabel).join(' -> ') : '暂无可达路径'}
                </Text>
              </Stack>
            </Paper>

            <Paper className={styles.lineageTool} component="section">
              <Group className={styles.lineageToolHeader}>
                <ThemeIcon className={styles.coreCardIcon} variant="light">
                  <IconNetwork size={19} stroke={1.8} />
                </ThemeIcon>
                <Stack gap={1}>
                  <Title order={3} className={styles.coreTaskTitle}>{selectedNode.label}</Title>
                  <Badge color={nodeTone[selectedNode.type]} variant="light">{selectedNode.type}</Badge>
                </Stack>
              </Group>
              <Stack gap={8}>
                {selectedEdges.map((edge) => {
                  const relatedId = edge.from === selectedNodeId ? edge.to : edge.from
                  return (
                    <Button
                      className={styles.lineageRelation}
                      key={`${edge.from}-${edge.to}`}
                      variant="subtle"
                      onClick={() => setSelectedNodeId(relatedId)}
                    >
                      <Text component="span">{edge.label}</Text>
                      <Text component="span">{nodeLabel(relatedId)}</Text>
                    </Button>
                  )
                })}
              </Stack>
            </Paper>
          </Stack>
        </Box>
      </Stack>
    </Box>
  )
}
