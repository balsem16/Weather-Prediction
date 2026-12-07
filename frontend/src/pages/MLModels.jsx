import { useEffect, useState } from 'react'
import {
  BrainCircuit,
  Thermometer,
  CloudRain,
  Activity,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const percent = (value) =>
  value === null || value === undefined ? '—' : `${(value * 100).toFixed(1)}%`

const number = (value, decimals = 3, suffix = '') =>
  value === null || value === undefined ? '—' : `${value.toFixed(decimals)}${suffix}`

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function MetricCard({ label, value, description }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#0c1629] p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  )
}

export default function MLModels() {
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchMetrics = () =>
    fetch(`${API}/api/metrics`)
      .then((response) => {
        if (!response.ok) throw new Error(`API error: ${response.status}`)
        return response.json()
      })
      .then(setMetrics)
      .catch(() => {
        setError('Unable to load model metrics. Make sure FastAPI is running on port 8000.')
      })
      .finally(() => setLoading(false))

  const loadMetrics = () => {
    setLoading(true)
    setError(null)
    fetchMetrics()
  }

  useEffect(() => {
    fetchMetrics()
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <LoaderCircle className="animate-spin" />
        Loading model metrics...
      </div>
    )
  }

  if (error || !metrics) {
    return (
      <div className="rounded-2xl border border-red-400/20 bg-red-400/10 p-6 text-red-300">
        <AlertCircle className="mb-3" />
        <p>{error}</p>
        <button
          onClick={loadMetrics}
          className="mt-4 flex items-center gap-2 rounded-xl border border-red-300/30 px-4 py-2 text-sm hover:bg-red-400/10"
        >
          <RefreshCw size={16} /> Retry
        </button>
      </div>
    )
  }

  const { temperature, rain, dataset } = metrics
  const cm = rain.confusion_matrix

  const temperatureMetrics = [
    { label: 'MAE', value: number(temperature.mae, 3, ' °C'), description: 'Mean Absolute Error' },
    { label: 'RMSE', value: number(temperature.rmse, 3, ' °C'), description: 'Root Mean Squared Error' },
    { label: 'R² Score', value: number(temperature.r2), description: 'Coefficient of Determination' },
    {
      label: 'vs Persistence',
      value: `−${number(temperature.improvement_percent, 1, '%')}`,
      description: `MAE reduction (baseline ${number(temperature.baseline_mae, 3, ' °C')})`,
    },
  ]

  const rainfallMetrics = [
    { label: 'Accuracy', value: percent(rain.accuracy), description: `Baseline (always "no rain"): ${percent(rain.baseline_accuracy)}` },
    { label: 'Precision', value: percent(rain.precision), description: 'Rain alerts that were correct' },
    { label: 'Recall', value: percent(rain.recall), description: 'Rainy days detected' },
    { label: 'F1 Score', value: percent(rain.f1), description: 'Precision and recall balance' },
    { label: 'ROC-AUC', value: number(rain.roc_auc), description: 'Ranking quality (0.5 = random)' },
    { label: 'Threshold', value: number(rain.threshold, 2), description: 'Selected on validation data' },
  ]

  const confusionData = [
    { name: 'True Negative', value: cm.true_negative, color: '#22c55e' },
    { name: 'False Positive', value: cm.false_positive, color: '#f59e0b' },
    { name: 'False Negative', value: cm.false_negative, color: '#ef4444' },
    { name: 'True Positive', value: cm.true_positive, color: '#3b82f6' },
  ]

  return (
    <div className="space-y-7 pb-8">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-blue-400">
          <BrainCircuit size={17} />
          <span>MACHINE LEARNING</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          ML Models Performance
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Test-set evaluation of the selected models · Chronological split ·
          Dataset {formatDate(dataset.start_date)} – {formatDate(dataset.end_date)} ({dataset.observations.toLocaleString()} days)
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-400/10 p-3 text-orange-300">
              <Thermometer size={23} />
            </div>
            <div>
              <h2 className="font-bold">Temperature Prediction</h2>
              <p className="text-sm text-slate-400">{temperature.model} · Regression</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {temperatureMetrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} />
            ))}
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-xl bg-orange-400/[0.07] p-4">
            <CheckCircle2 className="mt-0.5 shrink-0 text-orange-300" size={19} />
            <p className="text-xs leading-5 text-slate-300">
              Predicts the next day's average temperature. On {temperature.test_samples} test days
              ({formatDate(temperature.test_start)} – {formatDate(temperature.test_end)}), the error is
              {' '}{number(temperature.improvement_percent, 1, '%')} lower than the persistence baseline
              ("tomorrow = today").
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
              <CloudRain size={23} />
            </div>
            <div>
              <h2 className="font-bold">Rainfall Prediction</h2>
              <p className="text-sm text-slate-400">{rain.model} · Classification</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {rainfallMetrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} />
            ))}
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-xl bg-cyan-400/[0.07] p-4">
            <CheckCircle2 className="mt-0.5 shrink-0 text-cyan-300" size={19} />
            <p className="text-xs leading-5 text-slate-300">
              Predicts whether it will rain the next day. Only ~23% of days are rainy, so accuracy
              alone is misleading: F1-score and ROC-AUC are the main metrics.
            </p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Rainfall Confusion Matrix</h2>
            <p className="mt-1 text-sm text-slate-400">
              Test period: {formatDate(rain.test_start)} – {formatDate(rain.test_end)}
            </p>
          </div>
          <span className="rounded-full bg-blue-400/10 px-3 py-1 text-xs font-semibold text-blue-300">
            {rain.test_samples} test observations
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            {confusionData.map((item) => (
              <div key={item.name} className="rounded-xl bg-[#0c1629] p-5">
                <div className="mb-3 h-1.5 w-10 rounded-full" style={{ backgroundColor: item.color }} />
                <p className="text-2xl font-bold">{item.value}</p>
                <p className="mt-1 text-xs text-slate-400">{item.name}</p>
              </div>
            ))}
          </div>

          <div className="h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confusionData} margin={{ top: 10, right: 10, left: -20, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" angle={-20} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{ background: '#0c1629', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Bar dataKey="value" name="Observations" radius={[6, 6, 0, 0]}>
                  {confusionData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-[#0c1629] p-4">
          <p className="text-sm font-semibold">How to read the results</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            True Positive: rainy days correctly detected. True Negative: dry days correctly
            detected. False Positive: rain predicted but did not occur. False Negative: rain
            occurred but was not detected.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-400/10 p-3 text-violet-300">
            <Activity size={22} />
          </div>
          <div>
            <h2 className="font-bold">Model Selection</h2>
            <p className="text-sm text-slate-400">
              Candidates compared on a validation period, best model retrained and evaluated once on the test period
            </p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] text-xs uppercase text-slate-500">
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Candidates</th>
                <th className="px-4 py-3">Selected</th>
                <th className="px-4 py-3">Main metric (test)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              <tr>
                <td className="px-4 py-4 font-medium">Temperature</td>
                <td className="px-4 py-4 text-slate-400">Linear, Ridge, Random Forest, HistGradientBoosting</td>
                <td className="px-4 py-4 text-slate-300">{temperature.model}</td>
                <td className="px-4 py-4 font-semibold">MAE {number(temperature.mae, 3, ' °C')}</td>
              </tr>
              <tr>
                <td className="px-4 py-4 font-medium">Rainfall</td>
                <td className="px-4 py-4 text-slate-400">Logistic Regression, Random Forest, HistGradientBoosting</td>
                <td className="px-4 py-4 text-slate-300">{rain.model}</td>
                <td className="px-4 py-4 font-semibold">F1 {percent(rain.f1)} · AUC {number(rain.roc_auc)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
