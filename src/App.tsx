import { useRoute } from './route'

export default function App() {
  const route = useRoute()
  return (
    <main>
      <h1>LinawRx</h1>
      <p>{route.page === 'room' ? route.role : 'Know what to buy first'}</p>
      <p>Sample only, not clinically reviewed</p>
    </main>
  )
}
