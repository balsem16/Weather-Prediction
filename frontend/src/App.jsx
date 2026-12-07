import { useEffect, useState } from 'react'
import {
  CloudSun, LayoutDashboard, CloudRain, Thermometer,
  BarChart3, BrainCircuit, Menu, X,
  Sparkles
} from 'lucide-react'

import Overview from './pages/Overview'
import Temperature from './pages/Temperature'
import Rainfall from './pages/Rainfall'
import Analytics from './pages/Analytics'
import MLModels from './pages/MLModels'
import Prediction from './pages/Prediction'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const navItems = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Prediction', icon: Sparkles },
  { label: 'Temperature', icon: Thermometer },
  { label: 'Rainfall', icon: CloudRain },
  { label: 'Analytics', icon: BarChart3 },
  { label: 'ML Models', icon: BrainCircuit },
]

function App() {
  const [active, setActive] = useState('Overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    const checkApi = () => {
      fetch(`${API}/api/health`)
        .then((response) => setApiStatus(response.ok ? 'online' : 'offline'))
        .catch(() => setApiStatus('offline'))
    }

    checkApi()
    const interval = setInterval(checkApi, 30000)
    return () => clearInterval(interval)
  }, [])

  const statusStyle = {
    online: { dot: 'bg-emerald-400', text: 'text-emerald-300', label: 'API online' },
    offline: { dot: 'bg-red-400', text: 'text-red-300', label: 'API offline' },
    checking: { dot: 'bg-slate-400', text: 'text-slate-400', label: 'Checking API' },
  }[apiStatus]

  const renderPage = () => {
    switch (active) {
      case 'Overview':
        return <Overview />
      case 'Prediction':
        return <Prediction />
      case 'Temperature':
        return <Temperature />
      case 'Rainfall':
        return <Rainfall />
      case 'Analytics':
        return <Analytics />
      case 'ML Models':
        return <MLModels />
      default:
        return <Overview />
    }
  }

  return (
    <div className="min-h-screen bg-[#080f20] text-white">
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/[0.07] bg-[#0b1427] px-5 py-7 transition-transform lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-12 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/30">
            <CloudSun size={25} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-wide">Weather<span className="text-blue-400">IQ</span></h1>
            <p className="text-[10px] uppercase tracking-[3px] text-slate-500">Intelligence platform</p>
          </div>
          <button onClick={() => setMenuOpen(false)} className="ml-auto lg:hidden"><X /></button>
        </div>

        <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">Workspace</p>
        <nav className="space-y-2">
          {navItems.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                onClick={() => { setActive(item.label); setMenuOpen(false) }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${active === item.label ? 'bg-blue-500/15 font-semibold text-blue-400' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Icon size={19} />
                {item.label}
                {active === item.label && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-400" />}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto">
          <div className="rounded-2xl border border-blue-400/15 bg-blue-500/[0.08] p-4">
            <div className="mb-3 flex items-center gap-2 text-blue-300">
              <BrainCircuit size={18} />
              <span className="text-xs font-semibold">AI Powered</span>
            </div>
            <p className="text-xs leading-5 text-slate-400">
              Machine learning models for temperature and rainfall prediction.
            </p>
          </div>
          <div className="mt-4 border-t border-white/[0.07] pt-5">
            <p className="text-xs font-semibold">Tunis Weather Prediction</p>
            <p className="mt-1 text-[10px] text-slate-500">Data Science & AI Project</p>
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-white/[0.07] bg-[#080f20]/90 px-5 backdrop-blur-xl md:px-9">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(true)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden">
              <Menu />
            </button>
            <div>
              <p className="text-xs text-slate-500">Workspace / {active}</p>
              <h2 className="text-lg font-semibold">{active}</h2>
            </div>
          </div>
          <div
            className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs"
            title={`FastAPI backend: ${API}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusStyle.dot} ${apiStatus === 'online' ? 'animate-pulse' : ''}`} />
            <span className={statusStyle.text}>{statusStyle.label}</span>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 md:p-9">
          {renderPage()}
        </div>
      </main>
    </div>
  )
}

export default App
