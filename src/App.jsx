import { AuthProvider, useAuth } from './context/AuthContext'
import AuthPage from './pages/AuthPage'
import Home from './pages/Home'
import { Loader2 } from 'lucide-react'

function AppGate() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-full min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
          <p className="text-sm text-slate-500">Loading session…</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AuthPage />
  }

  return <Home />
}

/**
 * Root app shell with multi-user auth gate.
 */
export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  )
}
