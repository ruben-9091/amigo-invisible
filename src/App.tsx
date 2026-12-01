import { useEffect, useState } from 'react'
import { AdminPage } from './pages/AdminPage'
import { HomePage } from './pages/HomePage'
import { RoomPage } from './pages/RoomPage'
import { SetupPage } from './pages/SetupPage'
import { isSupabaseConfigured } from './lib/supabase'
import './App.css'

type Route =
  | { name: 'home' }
  | { name: 'room'; code: string }
  | { name: 'admin'; code: string; token: string }

function decode(value: string | undefined): string {
  if (!value) return ''
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)

  if (parts[0] === 'sala' && parts[1]) {
    return { name: 'room', code: decode(parts[1]).toUpperCase() }
  }

  if (parts[0] === 'admin' && parts[1]) {
    return {
      name: 'admin',
      code: decode(parts[1]).toUpperCase(),
      token: decode(parts[2]),
    }
  }

  return { name: 'home' }
}

function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (!isSupabaseConfigured) {
    return <SetupPage />
  }

  if (route.name === 'room') {
    return <RoomPage key={route.code} code={route.code} />
  }

  if (route.name === 'admin') {
    return <AdminPage key={route.code} code={route.code} token={route.token} />
  }

  return <HomePage />
}

export default App
