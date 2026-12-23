import { useRoute } from './route'
import { Room } from './screens/Room'
import { Start } from './screens/Start'
import { Frame } from './ui/Frame'

export default function App() {
  const route = useRoute()
  return route.page === 'room' ? <Room key={route.token} token={route.token} role={route.role} /> : <Frame><Start /></Frame>
}
