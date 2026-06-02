import SpaceEmptyView from '../../widgets/dashboard/SpaceEmptyView'

export default function SpacePage({ selectedSpace, onNavigateBack }) {
  return <SpaceEmptyView space={selectedSpace} onBack={onNavigateBack} />
}
