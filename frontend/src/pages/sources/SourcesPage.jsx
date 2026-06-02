import SourcesView from '../../widgets/dashboard/SourcesView'

export default function SourcesPage({
  onDeleteSource,
  onDeleteSources,
  onDownloadSource,
  onDownloadSources,
  onListSources,
  onUploadSource,
  spaces = [],
}) {
  return (
    <SourcesView
      onDownloadSource={onDownloadSource}
      onDownloadSources={onDownloadSources}
      onDeleteSource={onDeleteSource}
      onDeleteSources={onDeleteSources}
      onListSources={onListSources}
      onUploadSource={onUploadSource}
      spaces={spaces}
    />
  )
}
