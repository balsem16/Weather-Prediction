
import { useCallback, useEffect, useState } from 'react'
import {
  CloudSun, CloudRain, Thermometer, CalendarDays,
  RefreshCw, BrainCircuit, CheckCircle2, AlertCircle,
  Database, MapPin, Sparkles, Wind, Gauge, Droplets,
  ArrowRight, LoaderCircle, History, Trash2,
  GitCompareArrows, TrendingUp, TrendingDown, Minus,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const HISTORY_KEY = 'weatherPredictionHistory'
const MAX_HISTORY = 10

const initialForm = {
  tavg: '27',
  tmin: '22',
  tmax: '33',
  prcp: '0',
  wspd: '15',
  pres: '1013',
}

const fields = [
  { name: 'tavg', label: 'Average Temperature', unit: '°C', icon: Thermometer },
  { name: 'tmin', label: 'Minimum Temperature', unit: '°C', icon: Thermometer },
  { name: 'tmax', label: 'Maximum Temperature', unit: '°C', icon: Thermometer },
  { name: 'prcp', label: 'Precipitation', unit: 'mm', icon: Droplets },
  { name: 'wspd', label: 'Wind Speed', unit: 'km/h', icon: Wind },
  { name: 'pres', label: 'Atmospheric Pressure', unit: 'hPa', icon: Gauge },
]

function formatDate(value) {
  if (!value) return 'N/A'

  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return 'N/A'

  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function MetricCard({ icon: Icon, label, value, description, accent }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>

        <div className={`rounded-xl p-3 ${accent}`}>
          <Icon size={21} />
        </div>
      </div>

      <h3 className="mt-5 text-3xl font-bold tracking-tight">
        {value}
      </h3>

      <p className="mt-2 text-xs text-slate-500">
        {description}
      </p>
    </div>
  )
}

function PredictionResults({ data, custom = false }) {
  const probability = data.rain_probability * 100

  return (
    <div className="mt-7 space-y-5">
      <div className="flex items-center gap-2">
        <Sparkles size={19} className="text-blue-400" />

        <h3 className="text-lg font-bold">
          {custom ? 'Custom Prediction Results' : 'Prediction Results'}
        </h3>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <MetricCard
          icon={Thermometer}
          label="Predicted Temperature"
          value={`${data.temperature.toFixed(1)} °C`}
          description="Predicted next-day average temperature"
          accent="bg-orange-400/10 text-orange-300"
        />

        <MetricCard
          icon={CloudRain}
          label="Rain Probability"
          value={`${probability.toFixed(1)}%`}
          description="Estimated probability of rainfall"
          accent="bg-blue-400/10 text-blue-300"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
          <h3 className="font-semibold">Rainfall Assessment</h3>

          <div className="mt-5 flex items-center gap-3">
            {data.rain
              ? <CloudRain size={34} className="text-blue-300" />
              : <CheckCircle2 size={34} className="text-emerald-400" />}

            <div>
              <p className={`text-xl font-bold ${
                data.rain ? 'text-blue-300' : 'text-emerald-400'
              }`}>
                {data.rain ? 'Rain Expected' : 'No Rain Expected'}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Based on the model classification threshold
              </p>
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-2 flex justify-between text-xs">
              <span className="text-slate-400">Rain probability</span>
              <span className="font-semibold">
                {probability.toFixed(1)}%
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-blue-400 transition-all duration-700"
                style={{
                  width: `${Math.min(100, Math.max(0, probability))}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
          <h3 className="font-semibold">Machine Learning Models</h3>

          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <p className="text-xs text-slate-500">Temperature</p>
                <p className="mt-1 font-semibold">
                  {data.temperature_model}
                </p>
              </div>

              <span className="rounded-lg bg-orange-400/10 px-3 py-2 text-xs text-orange-300">
                Regression
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Rainfall</p>
                <p className="mt-1 font-semibold">
                  {data.rain_model}
                </p>
              </div>

              <span className="rounded-lg bg-blue-400/10 px-3 py-2 text-xs text-blue-300">
                Classification
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#101b30] p-5">
        <div className="flex items-center gap-3">
          <Database size={20} className="text-blue-400" />

          <div>
            <p className="text-sm font-semibold">Prediction Data</p>
            <p className="text-xs text-slate-500">
              {data.data_source} · {data.station}
            </p>
          </div>
        </div>

        <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-300">
          {custom ? 'Custom simulation' : 'ML forecast'}
        </span>
      </div>

      <p className="text-xs leading-5 text-slate-500">
        Prediction date: {formatDate(data.prediction_date)}.{' '}
        {custom
          ? 'This result simulates the next day using your custom observation and does not represent an official weather forecast.'
          : 'This result uses the latest Meteostat observations in the dataset (run download_weather.py to update them). It is a machine learning estimate, not an official weather forecast.'}
      </p>
    </div>
  )
}

function HistoryCard({ item, index, total }) {
  const probability = item.result.rain_probability * 100

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 transition hover:border-blue-400/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">
            Simulation #{total - index}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {formatDateTime(item.createdAt)}
          </p>
        </div>

        <span className={`rounded-full px-3 py-2 text-xs ${
          item.result.rain
            ? 'bg-blue-400/10 text-blue-300'
            : 'bg-emerald-400/10 text-emerald-300'
        }`}>
          {item.result.rain ? 'Rain Expected' : 'No Rain Expected'}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">
            Predicted Temperature
          </p>

          <p className="mt-1 text-xl font-bold text-orange-300">
            {item.result.temperature.toFixed(1)} °C
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">
            Rain Probability
          </p>

          <p className="mt-1 text-xl font-bold text-blue-300">
            {probability.toFixed(1)}%
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">
            Average Input Temperature
          </p>

          <p className="mt-1 text-xl font-bold">
            {item.input.tavg} °C
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-white/[0.07] pt-4">
        <p className="mb-3 text-xs font-semibold text-slate-400">
          Submitted Weather Conditions
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fields.map(({ name, label, unit }) => (
            <div key={name}>
              <p className="text-xs text-slate-500">{label}</p>

              <p className="mt-1 text-sm font-medium">
                {item.input[name]} {unit}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------
   SIMULATION COMPARISON
-------------------------------------------------- */

function DifferenceIcon({ value }) {
  if (Math.abs(value) < 0.05) {
    return <Minus size={16} />
  }

  return value > 0
    ? <TrendingUp size={16} />
    : <TrendingDown size={16} />
}

function SimulationComparison({ history }) {
  const [simulationA, setSimulationA] = useState('')
  const [simulationB, setSimulationB] = useState('')

  useEffect(() => {
    if (history.length >= 2) {
      setSimulationA(String(history[1].id))
      setSimulationB(String(history[0].id))
    } else {
      setSimulationA('')
      setSimulationB('')
    }
  }, [history])

  if (history.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-[#101b30] p-8 text-center">
        <GitCompareArrows
          size={34}
          className="mx-auto text-slate-500"
        />

        <h3 className="mt-4 font-semibold text-slate-200">
          Simulation Comparison
        </h3>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Generate at least two custom weather simulations to compare their predictions, rainfall probabilities and weather conditions.
        </p>

        <p className="mt-4 text-xs text-blue-300">
          {history.length}/2 simulations available
        </p>
      </div>
    )
  }

  const itemA = history.find(item => String(item.id) === simulationA)
  const itemB = history.find(item => String(item.id) === simulationB)

  const validComparison = itemA && itemB && itemA.id !== itemB.id

  const temperatureDifference = validComparison
    ? itemB.result.temperature - itemA.result.temperature
    : 0

  const rainDifference = validComparison
    ? (itemB.result.rain_probability - itemA.result.rain_probability) * 100
    : 0

  const comparisonData = validComparison
    ? [
        {
          metric: 'Temperature (°C)',
          A: Number(itemA.result.temperature.toFixed(1)),
          B: Number(itemB.result.temperature.toFixed(1)),
        },
        {
          metric: 'Rain probability (%)',
          A: Number((itemA.result.rain_probability * 100).toFixed(1)),
          B: Number((itemB.result.rain_probability * 100).toFixed(1)),
        },
      ]
    : []

  const differenceLabel = (value, unit) => {
    if (Math.abs(value) < 0.05) return `No difference`

    return `${value > 0 ? '+' : ''}${value.toFixed(1)} ${unit}`
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-purple-400/10 p-3 text-purple-300">
          <GitCompareArrows size={22} />
        </div>

        <div>
          <h2 className="text-xl font-bold">
            Simulation Comparison
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Compare the results of two different weather simulations.
          </p>
        </div>
      </div>

      {/* SIMULATION SELECTORS */}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-blue-400/20 bg-[#101b30] p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-400/15 text-sm font-bold text-blue-300">
              A
            </span>

            <h3 className="font-semibold">Simulation A</h3>
          </div>

          <select
            value={simulationA}
            onChange={event => setSimulationA(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0b1427] px-4 py-3 text-sm text-white outline-none focus:border-blue-400/60"
          >
            {history.map((item, index) => (
              <option
                key={item.id}
                value={String(item.id)}
                className="bg-[#101b30]"
              >
                Simulation #{history.length - index} · {formatDateTime(item.createdAt)}
              </option>
            ))}
          </select>

          {itemA && (
            <p className="mt-3 text-xs text-slate-500">
              Predicted temperature: {itemA.result.temperature.toFixed(1)} °C
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-purple-400/20 bg-[#101b30] p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-400/15 text-sm font-bold text-purple-300">
              B
            </span>

            <h3 className="font-semibold">Simulation B</h3>
          </div>

          <select
            value={simulationB}
            onChange={event => setSimulationB(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0b1427] px-4 py-3 text-sm text-white outline-none focus:border-purple-400/60"
          >
            {history.map((item, index) => (
              <option
                key={item.id}
                value={String(item.id)}
                className="bg-[#101b30]"
              >
                Simulation #{history.length - index} · {formatDateTime(item.createdAt)}
              </option>
            ))}
          </select>

          {itemB && (
            <p className="mt-3 text-xs text-slate-500">
              Predicted temperature: {itemB.result.temperature.toFixed(1)} °C
            </p>
          )}
        </div>
      </div>

      {!validComparison ? (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm text-amber-300">
          <AlertCircle size={18} className="mr-2 inline" />
          Please select two different simulations to compare their results.
        </div>
      ) : (
        <>
          {/* DIFFERENCE CARDS */}

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">
                  Temperature Difference
                </p>

                <Thermometer size={20} className="text-orange-300" />
              </div>

              <p className="mt-4 text-3xl font-bold text-orange-300">
                {differenceLabel(temperatureDifference, '°C')}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Simulation B compared to Simulation A
              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                <DifferenceIcon value={temperatureDifference} />
                {Math.abs(temperatureDifference) < 0.05
                  ? 'Both predictions are equal'
                  : temperatureDifference > 0
                    ? 'Simulation B predicts a higher temperature'
                    : 'Simulation B predicts a lower temperature'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">
                  Rain Probability Difference
                </p>

                <CloudRain size={20} className="text-blue-300" />
              </div>

              <p className="mt-4 text-3xl font-bold text-blue-300">
                {differenceLabel(rainDifference, 'pp')}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Difference in percentage points (B - A)
              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                <DifferenceIcon value={rainDifference} />
                {Math.abs(rainDifference) < 0.05
                  ? 'Both probabilities are equal'
                  : rainDifference > 0
                    ? 'Simulation B has a higher rain probability'
                    : 'Simulation B has a lower rain probability'}
              </div>
            </div>
          </div>

          {/* CHART COMPARISON */}

          <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
            <div className="mb-6">
              <h3 className="font-semibold">
                Prediction Comparison Chart
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Visual comparison of temperature and rainfall probability.
              </p>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#263449"
                  />

                  <XAxis
                    dataKey="metric"
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                  />

                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                  />

                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1427',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      color: '#fff',
                    }}
                  />

                  <Legend />

                  <Bar
                    dataKey="A"
                    name="Simulation A"
                    fill="#3b82f6"
                    radius={[6, 6, 0, 0]}
                  />

                  <Bar
                    dataKey="B"
                    name="Simulation B"
                    fill="#a78bfa"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* RESULT COMPARISON */}

          <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
            <h3 className="mb-5 font-semibold">
              Prediction Results Overview
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-slate-400">
                    <th className="pb-4 font-medium">Metric</th>
                    <th className="pb-4 font-medium">Simulation A</th>
                    <th className="pb-4 font-medium">Simulation B</th>
                  </tr>
                </thead>

                <tbody>
                  <tr className="border-b border-white/[0.06]">
                    <td className="py-4 text-slate-300">
                      Predicted Temperature
                    </td>

                    <td className="py-4 font-semibold text-orange-300">
                      {itemA.result.temperature.toFixed(1)} °C
                    </td>

                    <td className="py-4 font-semibold text-orange-300">
                      {itemB.result.temperature.toFixed(1)} °C
                    </td>
                  </tr>

                  <tr className="border-b border-white/[0.06]">
                    <td className="py-4 text-slate-300">
                      Rain Probability
                    </td>

                    <td className="py-4 font-semibold text-blue-300">
                      {(itemA.result.rain_probability * 100).toFixed(1)}%
                    </td>

                    <td className="py-4 font-semibold text-blue-300">
                      {(itemB.result.rain_probability * 100).toFixed(1)}%
                    </td>
                  </tr>

                  <tr>
                    <td className="py-4 text-slate-300">
                      Rainfall Assessment
                    </td>

                    <td className="py-4">
                      <span className={itemA.result.rain ? 'text-blue-300' : 'text-emerald-300'}>
                        {itemA.result.rain ? 'Rain Expected' : 'No Rain Expected'}
                      </span>
                    </td>

                    <td className="py-4">
                      <span className={itemB.result.rain ? 'text-blue-300' : 'text-emerald-300'}>
                        {itemB.result.rain ? 'Rain Expected' : 'No Rain Expected'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* WEATHER INPUT COMPARISON */}

          <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
            <h3 className="mb-5 font-semibold">
              Weather Parameters Comparison
            </h3>

            <div className="space-y-5">
              {fields.map(({ name, label, unit }) => {
                const valueA = Number(itemA.input[name])
                const valueB = Number(itemB.input[name])
                const difference = valueB - valueA

                return (
                  <div
                    key={name}
                    className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr]"
                  >
                    <p className="text-sm text-slate-400">
                      {label}
                    </p>

                    <div>
                      <p className="text-xs text-slate-500">Simulation A</p>
                      <p className="mt-1 font-semibold text-blue-300">
                        {valueA} {unit}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Simulation B</p>
                      <p className="mt-1 font-semibold text-purple-300">
                        {valueB} {unit}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Difference (B - A)</p>
                      <p className="mt-1 font-semibold text-slate-200">
                        {difference > 0 ? '+' : ''}
                        {difference.toFixed(1)} {unit}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* SUMMARY */}

          <div className="rounded-2xl border border-blue-400/20 bg-blue-500/[0.05] p-5">
            <div className="flex items-start gap-3">
              <BrainCircuit
                size={22}
                className="mt-0.5 shrink-0 text-blue-300"
              />

              <div>
                <h3 className="font-semibold">
                  Comparison Summary
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Simulation B predicts a temperature of{' '}
                  <span className="font-semibold text-orange-300">
                    {itemB.result.temperature.toFixed(1)} °C
                  </span>
                  {' '}compared with{' '}
                  <span className="font-semibold text-orange-300">
                    {itemA.result.temperature.toFixed(1)} °C
                  </span>
                  {' '}in Simulation A. Its estimated rain probability is{' '}
                  <span className="font-semibold text-blue-300">
                    {(itemB.result.rain_probability * 100).toFixed(1)}%
                  </span>
                  {' '}versus{' '}
                  <span className="font-semibold text-blue-300">
                    {(itemA.result.rain_probability * 100).toFixed(1)}%
                  </span>
                  {' '}(Simulation A).
                </p>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  These are model-based simulations using the same trained models and historical dataset. Differences show how changing input conditions affects model outputs; they are not verified future weather observations.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

/* --------------------------------------------------
   MAIN PREDICTION PAGE
-------------------------------------------------- */

export default function Prediction() {
  const [prediction, setPrediction] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [form, setForm] = useState(initialForm)
  const [customResult, setCustomResult] = useState(null)
  const [customLoading, setCustomLoading] = useState(false)
  const [customError, setCustomError] = useState('')

  const [history, setHistory] = useState(() => {
    try {
      if (typeof window === 'undefined') return []

      const saved = JSON.parse(
        localStorage.getItem(HISTORY_KEY) || '[]'
      )

      return Array.isArray(saved)
        ? saved.slice(0, MAX_HISTORY)
        : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch (error) {
      console.error('Unable to save prediction history:', error)
    }
  }, [history])

  const fetchPrediction = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API}/api/prediction/next-day`)

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      setPrediction(await response.json())
    } catch {
      setError(
        'Unable to connect to the API. Make sure FastAPI is running on port 8000.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPrediction()
  }, [fetchPrediction])

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleCustomPrediction = async (event) => {
    event.preventDefault()

    setCustomError('')
    setCustomResult(null)

    const values = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        Number(value),
      ])
    )

    if (Object.values(values).some(value => !Number.isFinite(value))) {
      setCustomError('Please enter valid numeric values in all fields.')
      return
    }

    if (!(values.tmin <= values.tavg && values.tavg <= values.tmax)) {
      setCustomError(
        'Temperature values must satisfy: Minimum ≤ Average ≤ Maximum.'
      )
      return
    }

    setCustomLoading(true)

    try {
      const response = await fetch(`${API}/api/prediction/custom`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(values),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'Invalid weather values. Please check your inputs.'
        )
      }

      setCustomResult(data)

      const historyItem = {
        id: Date.now(),
        createdAt: new Date().toISOString(),
        input: values,
        result: data,
      }

      setHistory(previous => [
        historyItem,
        ...previous,
      ].slice(0, MAX_HISTORY))

    } catch (err) {
      setCustomError(
        err.message || 'Unable to generate prediction.'
      )
    } finally {
      setCustomLoading(false)
    }
  }

  const clearHistory = () => {
    const confirmed = window.confirm(
      'Are you sure you want to delete all prediction history?'
    )

    if (confirmed) {
      setHistory([])
    }
  }

  return (
    <div className="space-y-9">

      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-blue-400">
            <BrainCircuit size={17} />
            Machine Learning Forecast
          </div>

          <h1 className="text-2xl font-bold md:text-3xl">
            Weather Prediction
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Explore historical model predictions and generate your own weather simulation.
          </p>
        </div>

        <button
          onClick={fetchPrediction}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* NEXT DAY PREDICTION */}

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <CalendarDays size={19} className="text-blue-400" />

          <h2 className="text-lg font-bold">
            Next-Day Prediction
          </h2>
        </div>

        {loading && (
          <div className="flex min-h-40 items-center justify-center gap-3 text-slate-400">
            <LoaderCircle className="animate-spin text-blue-400" />
            Loading prediction...
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-5 text-sm text-red-300">
            <AlertCircle className="mb-2" size={20} />
            {error}

            <button
              onClick={fetchPrediction}
              className="ml-2 underline"
            >
              Retry
            </button>
          </div>
        )}

        {prediction && !loading && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-400/20 bg-gradient-to-r from-blue-500/15 to-indigo-500/10 p-6">
              <div>
                <p className="text-sm text-blue-300">
                  Prediction date
                </p>

                <h3 className="mt-2 text-2xl font-bold">
                  {formatDate(prediction.prediction_date)}
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  Based on observations up to{' '}
                  {formatDate(prediction.last_observation_date)}
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b1427]/70 p-4">
                <MapPin className="text-blue-400" />

                <div>
                  <p className="text-sm font-semibold">
                    Tunis-Carthage
                  </p>

                  <p className="text-xs text-slate-500">
                    Weather Station · 60715
                  </p>
                </div>
              </div>
            </div>

            <PredictionResults data={prediction} />
          </>
        )}
      </section>

      <div className="border-t border-white/[0.08]" />

      {/* CUSTOM WEATHER SIMULATION */}

      <section className="space-y-6">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-purple-300">
            <Sparkles size={17} />
            Interactive Machine Learning
          </div>

          <h2 className="text-2xl font-bold">
            Custom Weather Simulation
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Enter weather measurements to explore how the trained models respond to different conditions.
          </p>
        </div>

        <form
          onSubmit={handleCustomPrediction}
          className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-7"
        >
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-purple-400/10 p-3 text-purple-300">
              <CloudSun size={22} />
            </div>

            <div>
              <h3 className="font-semibold">
                Weather Parameters
              </h3>

              <p className="text-xs text-slate-500">
                All six fields are required
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(({ name, label, unit, icon: Icon }) => (
              <label key={name} className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-300">
                  <Icon size={16} className="text-blue-400" />
                  {label}
                </span>

                <div className="flex items-center rounded-xl border border-white/10 bg-[#0b1427] transition focus-within:border-blue-400/60">
                  <input
                    type="number"
                    name={name}
                    step="any"
                    required
                    value={form[name]}
                    onChange={handleChange}
                    className="w-full min-w-0 bg-transparent px-4 py-3 text-sm text-white outline-none"
                  />

                  <span className="px-4 text-xs text-slate-500">
                    {unit}
                  </span>
                </div>
              </label>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
            <button
              type="button"
              onClick={() => {
                setForm(initialForm)
                setCustomResult(null)
                setCustomError('')
              }}
              className="rounded-xl px-4 py-3 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              Reset values
            </button>

            <button
              type="submit"
              disabled={customLoading}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {customLoading ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  Generate Prediction
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </div>

          {customError && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              {customError}
            </div>
          )}
        </form>

        {/* CUSTOM PREDICTION RESULT */}

        {customResult && (
          <div className="rounded-2xl border border-blue-400/20 bg-blue-500/[0.04] p-5 md:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                  Simulation completed
                </p>

                <h3 className="mt-1 text-xl font-bold">
                  Your Prediction
                </h3>
              </div>

              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-300">
                <CheckCircle2 size={13} className="mr-1 inline" />
                Success
              </span>
            </div>

            <PredictionResults data={customResult} custom />

            <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#0b1427] p-5">
              <h4 className="mb-4 text-sm font-semibold">
                Submitted Weather Conditions
              </h4>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {fields.map(({ name, label, unit }) => (
                  <div key={name}>
                    <p className="text-xs text-slate-500">
                      {label}
                    </p>

                    <p className="mt-1 font-semibold">
                      {customResult.custom_observation[name]}{' '}
                      <span className="text-xs text-slate-500">
                        {unit}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PREDICTION HISTORY */}

        <div className="border-t border-white/[0.08] pt-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <History size={20} className="text-blue-400" />

                <h2 className="text-xl font-bold">
                  Prediction History
                </h2>
              </div>

              <p className="mt-2 text-sm text-slate-400">
                Your last {MAX_HISTORY} custom weather simulations.
              </p>
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="flex items-center gap-2 rounded-xl border border-red-400/20 px-4 py-2 text-sm text-red-300 transition hover:bg-red-400/10"
              >
                <Trash2 size={15} />
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#101b30] p-8 text-center">
              <Database
                size={32}
                className="mx-auto text-slate-500"
              />

              <p className="mt-3 font-medium text-slate-300">
                No predictions yet
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Generate a custom simulation to see it here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((item, index) => (
                <HistoryCard
                  key={item.id}
                  item={item}
                  index={index}
                  total={history.length}
                />
              ))}
            </div>
          )}

          <p className="mt-4 text-xs text-slate-500">
            History is saved locally in this browser. It is not stored in the project database.
          </p>
        </div>

        {/* SIMULATION COMPARISON */}

        <div className="border-t border-white/[0.08] pt-7">
          <SimulationComparison history={history} />
        </div>
      </section>
    </div>
  )
}
