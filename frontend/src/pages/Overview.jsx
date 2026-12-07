import { useEffect, useState } from 'react'
import {
  Sun, Wind, Gauge, Thermometer, CloudRain,
  BrainCircuit, MapPin
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

function formatNumber(value, decimals = 1) {
  const number = Number(value)
  return value === null || value === undefined || Number.isNaN(number)
    ? '—'
    : number.toFixed(decimals)
}

export default function Overview() {
  const [latest, setLatest] = useState(null)
  const [recent, setRecent] = useState([])
  const [modelMetrics, setModelMetrics] = useState(null)
  const [prediction, setPrediction] = useState(null)
  const [apiError, setApiError] = useState(false)

  useEffect(() => {
    // Latest historical observation (last row of the dataset)
    fetch('/data/tunis_weather.csv')
      .then((response) => response.text())
      .then((text) => {
        const rows = text.trim().split('\n')
        const headers = rows[0].split(',').map((h) => h.trim())
        const parseRow = (row) => {
          const values = row.split(',')
          const item = {}
          headers.forEach((header, index) => {
            const value = values[index]?.trim()
            item[header] = !value || value === 'NaN' ? null : value
          })
          return item
        }
        const lastRows = rows.slice(-30).map(parseRow)
        setLatest(lastRows[lastRows.length - 1])
        setRecent(lastRows.map((item) => ({
          date: new Date(item.time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
          tavg: item.tavg === null ? null : Number(item.tavg),
          tmin: item.tmin === null ? null : Number(item.tmin),
          tmax: item.tmax === null ? null : Number(item.tmax),
        })))
      })
      .catch(() => setLatest(null))

    // Next-day prediction from the FastAPI backend
    fetch(`${API}/api/prediction/next-day`)
      .then((response) => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(setPrediction)
      .catch(() => setApiError(true))

    // Test-set metrics of the selected models
    fetch(`${API}/api/metrics`)
      .then((response) => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(setModelMetrics)
      .catch(() => setModelMetrics(null))
  }, [])

  const probability = prediction ? prediction.rain_probability * 100 : null

  const t = modelMetrics?.temperature
  const r = modelMetrics?.rain
  const metrics = [
    { label: 'Temperature MAE', value: t ? `${t.mae.toFixed(3)}°C` : '—', detail: t ? `${t.model} · −${t.improvement_percent.toFixed(1)}% vs persistence` : 'Test performance', icon: Thermometer, color: 'text-orange-300', bg: 'bg-orange-400/10' },
    { label: 'Temperature R²', value: t ? t.r2.toFixed(3) : '—', detail: 'Test performance', icon: BrainCircuit, color: 'text-blue-300', bg: 'bg-blue-400/10' },
    { label: 'Rainfall F1 Score', value: r ? `${(r.f1 * 100).toFixed(1)}%` : '—', detail: r ? r.model : 'Test performance', icon: CloudRain, color: 'text-cyan-300', bg: 'bg-cyan-400/10' },
    { label: 'Rainfall ROC-AUC', value: r ? r.roc_auc.toFixed(3) : '—', detail: 'Test performance', icon: Gauge, color: 'text-violet-300', bg: 'bg-violet-400/10' },
  ]

  return (
    <div className="space-y-7">
      <section>
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-blue-400">
          <span className="h-2 w-2 rounded-full bg-blue-400" />
          WEATHER INTELLIGENCE
        </div>
        <h1 className="text-3xl font-bold md:text-4xl">
          Weather Overview<span className="text-blue-400">.</span>
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Historical weather insights and machine learning performance for Tunis.
        </p>
      </section>

      <section className="relative overflow-hidden rounded-3xl border border-blue-300/15 bg-gradient-to-br from-[#142e58] via-[#102447] to-[#111b34] p-6 md:p-9">
        <div className="grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
          <div>
            <div className="mb-5 flex items-center gap-2 text-xs text-blue-200">
              <MapPin size={15} /> TUNIS-CARTHAGE, TUNISIA
            </div>
            <p className="text-sm text-slate-300">Latest recorded temperature</p>
            <div className="mt-1 flex items-start gap-3">
              <span className="text-7xl font-light tracking-tighter">{formatNumber(latest?.tavg)}°</span>
              {Number(latest?.prcp) > 0
                ? <CloudRain className="mt-3 text-blue-300" size={42} />
                : <Sun className="mt-3 text-amber-300" size={42} />}
            </div>
            <p className="mt-2 text-sm text-slate-300">{formatDate(latest?.time)} · Latest observation</p>
            <div className="mt-7 flex flex-wrap gap-6">
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <Wind size={18} className="text-blue-300" /> {formatNumber(latest?.wspd)} km/h
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <Gauge size={18} className="text-blue-300" /> {formatNumber(latest?.pres)} hPa
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Next-day prediction</p>
              <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-[10px] font-semibold text-emerald-300">ML MODEL</span>
            </div>
            <p className="mt-6 text-xs text-slate-400">Predicted average temperature</p>
            <div className="mt-1 text-5xl font-semibold">
              {prediction ? formatNumber(prediction.temperature) : '—'}<span className="text-2xl text-blue-300">°C</span>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-xs text-slate-400">Rain probability</span>
              <span className="text-lg font-semibold">{probability === null ? '—' : `${formatNumber(probability)}%`}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-blue-400 transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, probability ?? 0))}%` }} />
            </div>
            {apiError ? (
              <p className="mt-4 text-xs text-amber-300">API unavailable · start FastAPI on port 8000</p>
            ) : prediction ? (
              <p className={`mt-4 text-xs ${prediction.rain ? 'text-blue-300' : 'text-emerald-300'}`}>
                {prediction.rain ? 'Rain Expected' : 'No Rain'} · {formatDate(prediction.prediction_date)}
              </p>
            ) : (
              <p className="mt-4 text-xs text-slate-400">Loading prediction…</p>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{item.label}</span>
                <span className={`rounded-xl p-2 ${item.bg} ${item.color}`}>
                  <Icon size={19} />
                </span>
              </div>
              <p className="mt-5 text-2xl font-bold">{item.value}</p>
              <p className="mt-1 text-[11px] text-slate-500">{item.detail}</p>
            </div>
          )
        })}
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
        <div className="mb-6">
          <h3 className="font-semibold">Last 30 Days</h3>
          <p className="mt-1 text-xs text-slate-500">Daily minimum, average and maximum temperature · Tunis-Carthage</p>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={recent}>
              <defs>
                <linearGradient id="overviewTemp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#ffffff0d" vertical={false} />
              <XAxis dataKey="date" stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} minTickGap={20} />
              <YAxis stroke="#64748b" tickLine={false} axisLine={false} fontSize={11} unit="°" domain={[(min) => Math.floor(min - 2), (max) => Math.ceil(max + 2)]} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#17243b', border: '1px solid #334155', borderRadius: 12, color: 'white' }} />
              <Area type="monotone" dataKey="tmax" name="Max °C" stroke="#fb923c" strokeWidth={1.5} fill="none" connectNulls />
              <Area type="monotone" dataKey="tavg" name="Average °C" stroke="#60a5fa" strokeWidth={3} fill="url(#overviewTemp)" connectNulls />
              <Area type="monotone" dataKey="tmin" name="Min °C" stroke="#22d3ee" strokeWidth={1.5} fill="none" connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <p className="text-[11px] text-slate-500">
        Dataset: Meteostat · Tunis-Carthage (station 60715) · 2015–2026.
      </p>
    </div>
  )
}
