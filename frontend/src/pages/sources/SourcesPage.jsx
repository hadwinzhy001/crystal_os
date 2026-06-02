import SourcesView from '../../widgets/sources/SourcesView'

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
