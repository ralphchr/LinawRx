import { useRoute } from './route'
import { Room } from './screens/Room'
import { Start } from './screens/Start'
import { Workspace } from './screens/Workspace'
import { Frame } from './ui/Frame'

export default function App() {
  const route = useRoute()
  switch (route.page) {
    case 'demo':
      return <Room key={route.token} token={route.token} role={route.role} demo />
    case 'patient':
      return <Room key={route.token} token={route.token} role="patient" />
    case 'clinic':
      return <Workspace key={route.clinic} clinic={route.clinic} token={route.token} />
    default:
      return <Frame note="The example is invented. LinawRx is a prototype and hasn’t been clinically reviewed."><Start /></Frame>
  }
}
