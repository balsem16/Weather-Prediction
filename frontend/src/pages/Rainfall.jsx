import { useEffect, useMemo, useState } from 'react'
import {
  CloudRain,
  Droplets,
  CalendarDays,
  TrendingUp,
  Umbrella,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

function Rainfall() {
  const [weather, setWeather] = useState([])
  const [year, setYear] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/data/tunis_weather.csv')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load weather dataset.')
        }
        return response.text()
      })
      .then((csv) => {
        const rows = csv.trim().split(/\r?\n/)
        const headers = rows[0].split(',').map((h) => h.trim())

        const parsed = rows.slice(1).map((row) => {
          const values = row.split(',')
          const item = {}

          headers.forEach((header, index) => {
            const value = values[index]?.trim()
            item[header] = !value || value === 'NaN' ? null : value
          })

          return {
            date: item.time,
            year: item.time?.slice(0, 4),
            month: item.time?.slice(0, 7),
            rainfall: item.prcp === null ? null : Number(item.prcp),
          }
        }).filter((item) => item.date)

        setWeather(parsed)
      })
      .catch((err) => {
        console.error(err)
        setError('Unable to load weather data. Please check the CSV file in public/data.')
      })
      .finally(() => setLoading(false))
  }, [])

  const years = useMemo(() => {
    return [...new Set(weather.map((item) => item.year))]
      .filter(Boolean)
      .sort()
  }, [weather])

  const filteredData = useMemo(() => {
    return year === 'All'
      ? weather
      : weather.filter((item) => item.year === year)
  }, [weather, year])

  const validRainfall = filteredData.filter(
    (item) => Number.isFinite(item.rainfall)
  )

  const stats = useMemo(() => {
    const values = validRainfall.map((item) => item.rainfall)

    const total = values.reduce((sum, value) => sum + value, 0)
    const rainyDays = values.filter((value) => value > 0).length
    const average = values.length ? total / values.length : null
    const maximum = values.length ? Math.max(...values) : null

    return {
      total,
      rainyDays,
      average,
      maximum,
      observations: values.length,
    }
  }, [validRainfall])

  const monthlyData = useMemo(() => {
    const groups = {}

    validRainfall.forEach((item) => {
      if (!groups[item.month]) {
        groups[item.month] = {
          total: 0,
          rainyDays: 0,
          observations: 0,
        }
      }

      groups[item.month].total += item.rainfall
      groups[item.month].observations += 1

      if (item.rainfall > 0) {
        groups[item.month].rainyDays += 1
      }
    })

    return Object.entries(groups).map(([month, values]) => ({
      month,
      total: Number(values.total.toFixed(1)),
      rainyDays: values.rainyDays,
      average: Number((values.total / values.observations).toFixed(2)),
    }))
  }, [validRainfall])

  const formatMm = (value) =>
    value === null ? '—' : `${value.toFixed(1)} mm`

  const statCards = [
    {
      label: 'Total Rainfall',
      value: formatMm(stats.total),
      icon: Droplets,
      description: 'Accumulated precipitation',
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: 'Rainy Days',
      value: stats.rainyDays.toLocaleString(),
      icon: CloudRain,
      description: 'Days with precipitation above 0 mm',
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10',
    },
    {
      label: 'Average Daily Rainfall',
      value: stats.average === null ? '—' : `${stats.average.toFixed(2)} mm`,
      icon: TrendingUp,
      description: 'Average across valid daily records',
      color: 'text-violet-400',
      bg: 'bg-violet-500/10',
    },
    {
      label: 'Maximum Daily Rainfall',
      value: formatMm(stats.maximum),
      icon: Umbrella,
      description: 'Highest daily precipitation',
      color: 'text-orange-400',
      bg: 'bg-orange-500/10',
    },
  ]

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <LoaderCircle className="animate-spin" />
        Loading rainfall data...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-400/20 bg-red-400/10 p-6 text-red-300">
        <AlertCircle className="mb-3" />
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-cyan-400">
            <CloudRain size={17} />
            <span>PRECIPITATION INSIGHTS</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            Rainfall Analysis
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Historical rainfall patterns for Tunis-Carthage, Tunisia.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101b30] px-4 py-3">
          <CalendarDays size={18} className="text-cyan-400" />

          <select
            value={year}
            onChange={(event) => setYear(event.target.value)}
            className="bg-transparent text-sm font-medium text-white outline-none"
          >
            <option value="All" className="bg-[#101b30]">
              All years
            </option>

            {years.map((value) => (
              <option key={value} value={value} className="bg-[#101b30]">
                {value}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon

          return (
            <div
              key={card.label}
              className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{card.label}</p>

                <div className={`rounded-xl p-2.5 ${card.bg} ${card.color}`}>
                  <Icon size={20} />
                </div>
              </div>

              <p className="mt-5 text-3xl font-bold tracking-tight">
                {card.value}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {card.description}
              </p>
            </div>
          )
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Monthly Rainfall</h2>
            <p className="mt-1 text-xs text-slate-500">
              Total precipitation recorded per month
            </p>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid
                  stroke="#ffffff12"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={25}
                />

                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  unit=" mm"
                />

                <Tooltip
                  contentStyle={{
                    background: '#0b1427',
                    border: '1px solid #ffffff20',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                  formatter={(value) => [`${value} mm`, 'Rainfall']}
                />

                <Bar
                  dataKey="total"
                  name="Rainfall"
                  fill="#38bdf8"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Rainy Days by Month</h2>
            <p className="mt-1 text-xs text-slate-500">
              Number of days with recorded precipitation
            </p>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="rainGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#ffffff12"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={25}
                />

                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />

                <Tooltip
                  contentStyle={{
                    background: '#0b1427',
                    border: '1px solid #ffffff20',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                  formatter={(value) => [value, 'Rainy days']}
                />

                <Area
                  type="monotone"
                  dataKey="rainyDays"
                  name="Rainy days"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fill="url(#rainGradient)"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/[0.06] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-cyan-500/10 p-2 text-cyan-400">
            <Droplets size={20} />
          </div>

          <div>
            <h3 className="font-semibold">About this analysis</h3>

            <p className="mt-1 text-sm leading-6 text-slate-400">
              Rainfall statistics and charts are calculated from the historical
              Tunis-Carthage dataset. Missing precipitation values are excluded.
              A rainy day is defined here as a day with recorded precipitation
              greater than 0 mm.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Source: Meteostat · Historical period: 2015–2026
              · Valid daily observations: {stats.observations.toLocaleString()}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Rainfall
