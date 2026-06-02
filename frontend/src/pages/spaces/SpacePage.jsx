import SpaceEmptyView from '../../widgets/spaces/SpaceEmptyView'

export default function SpacePage({ selectedSpace, onNavigateBack }) {
  return <SpaceEmptyView space={selectedSpace} onBack={onNavigateBack} />
}
