import WorkbenchView from '../../widgets/dashboard/WorkbenchView'

export default function WorkbenchPage({ token = '', spaces = [], onUploadSource }) {
  return <WorkbenchView token={token} spaces={spaces} onUploadSource={onUploadSource} />
}
