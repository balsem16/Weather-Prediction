
import { useEffect, useMemo, useState } from 'react'
import {
  Thermometer,
  TrendingUp,
  TrendingDown,
  CalendarDays,
  LoaderCircle,
  AlertCircle,
  Droplets,
} from 'lucide-react'

import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

function Temperature() {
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

            item[header] =
              !value || value === 'NaN' ? null : value
          })

          return {
            date: item.time,
            year: item.time?.slice(0, 4),
            month: item.time?.slice(0, 7),
            tavg: item.tavg === null ? null : Number(item.tavg),
            tmin: item.tmin === null ? null : Number(item.tmin),
            tmax: item.tmax === null ? null : Number(item.tmax),
          }
        }).filter((item) => item.date)

        setWeather(parsed)
      })
      .catch((err) => {
        console.error(err)
        setError(
          'Unable to load weather data. Please check the CSV file in public/data.'
        )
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

  const validTemps = filteredData.filter(
    (item) => Number.isFinite(item.tavg)
  )

  const stats = useMemo(() => {
    const averages = validTemps.map((item) => item.tavg)

    const minimums = filteredData
      .map((item) => item.tmin)
      .filter(Number.isFinite)

    const maximums = filteredData
      .map((item) => item.tmax)
      .filter(Number.isFinite)

    const average = averages.length
      ? averages.reduce((sum, value) => sum + value, 0) / averages.length
      : null

    return {
      average,
      minimum: minimums.length ? Math.min(...minimums) : null,
      maximum: maximums.length ? Math.max(...maximums) : null,
      records: filteredData.length,
    }
  }, [filteredData, validTemps])

  const monthlyData = useMemo(() => {
    const groups = {}

    validTemps.forEach((item) => {
      if (!groups[item.month]) {
        groups[item.month] = {
          total: 0,
          count: 0,
          min: [],
          max: [],
        }
      }

      groups[item.month].total += item.tavg
      groups[item.month].count += 1

      if (Number.isFinite(item.tmin)) {
        groups[item.month].min.push(item.tmin)
      }

      if (Number.isFinite(item.tmax)) {
        groups[item.month].max.push(item.tmax)
      }
    })

    return Object.entries(groups).map(([month, values]) => ({
      month,
      average: Number((values.total / values.count).toFixed(1)),
      minimum: values.min.length
        ? Number(Math.min(...values.min).toFixed(1))
        : null,
      maximum: values.max.length
        ? Number(Math.max(...values.max).toFixed(1))
        : null,
    }))
  }, [validTemps])

  const formatTemp = (value) =>
    value === null ? '—' : `${value.toFixed(1)}°C`

  const statCards = [
    {
      label: 'Average Temperature',
      value: formatTemp(stats.average),
      icon: Thermometer,
      description: 'Mean daily temperature',
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: 'Lowest Temperature',
      value: formatTemp(stats.minimum),
      icon: TrendingDown,
      description: 'Lowest recorded minimum',
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10',
    },
    {
      label: 'Highest Temperature',
      value: formatTemp(stats.maximum),
      icon: TrendingUp,
      description: 'Highest recorded maximum',
      color: 'text-orange-400',
      bg: 'bg-orange-500/10',
    },
    {
      label: 'Weather Records',
      value: stats.records.toLocaleString(),
      icon: CalendarDays,
      description: 'Daily observations',
      color: 'text-violet-400',
      bg: 'bg-violet-500/10',
    },
  ]

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <LoaderCircle className="animate-spin" />
        Loading temperature data...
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
          <div className="mb-2 flex items-center gap-2 text-sm text-blue-400">
            <Thermometer size={17} />
            <span>WEATHER INSIGHTS</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            Temperature Analysis
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Historical temperature trends for Tunis-Carthage, Tunisia.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101b30] px-4 py-3">
          <CalendarDays size={18} className="text-blue-400" />

          <select
            value={year}
            onChange={(event) => setYear(event.target.value)}
            className="bg-transparent text-sm font-medium text-white outline-none"
          >
            <option value="All" className="bg-[#101b30]">
              All years
            </option>

            {years.map((value) => (
              <option
                key={value}
                value={value}
                className="bg-[#101b30]"
              >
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

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6 xl:col-span-2">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">
              Monthly Average Temperature
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Average daily temperature grouped by month
            </p>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient
                    id="temperatureGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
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
                  unit="°"
                />

                <Tooltip
                  contentStyle={{
                    background: '#0b1427',
                    border: '1px solid #ffffff20',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                  formatter={(value) => [`${value} °C`, 'Average']}
                />

                <Area
                  type="monotone"
                  dataKey="average"
                  stroke="#60a5fa"
                  strokeWidth={2.5}
                  fill="url(#temperatureGradient)"
                  activeDot={{ r: 5, fill: '#60a5fa' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Temperature Range</h2>

            <p className="mt-1 text-xs text-slate-500">
              Monthly minimum and maximum temperatures
            </p>
          </div>

          <div className="mb-5 flex flex-wrap gap-4 text-xs">
            <span className="flex items-center gap-2 text-cyan-400">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Minimum
            </span>

            <span className="flex items-center gap-2 text-orange-400">
              <span className="h-2 w-2 rounded-full bg-orange-400" />
              Maximum
            </span>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid
                  stroke="#ffffff12"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 9 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={25}
                />

                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  unit="°"
                />

                <Tooltip
                  contentStyle={{
                    background: '#0b1427',
                    border: '1px solid #ffffff20',
                    borderRadius: '12px',
                  }}
                  formatter={(value) =>
                    value === null ? 'No data' : `${value} °C`
                  }
                />

                <Line
                  type="monotone"
                  dataKey="minimum"
                  name="Minimum"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />

                <Line
                  type="monotone"
                  dataKey="maximum"
                  name="Maximum"
                  stroke="#fb923c"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-blue-400/15 bg-blue-500/[0.06] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-500/10 p-2 text-blue-400">
            <Droplets size={20} />
          </div>

          <div>
            <h3 className="font-semibold">About this analysis</h3>

            <p className="mt-1 text-sm leading-6 text-slate-400">
              Statistics and charts are calculated from the historical
              Tunis-Carthage weather dataset. Missing temperature values
              are excluded from the corresponding calculations. Monthly
              values represent averages of available daily observations.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Source: Meteostat · Historical period: 2015–2026
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Temperature
