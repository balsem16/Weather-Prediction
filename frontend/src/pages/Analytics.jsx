import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Thermometer,
  CloudRain,
  CalendarDays,
  LoaderCircle,
  AlertCircle,
  Activity,
} from 'lucide-react'

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

function Analytics() {
  const [weather, setWeather] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/data/tunis_weather.csv')
      .then((response) => {
        if (!response.ok) throw new Error('Dataset not found')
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

          const date = item.time

          return {
            date,
            year: date?.slice(0, 4),
            month: date?.slice(5, 7),
            tavg: item.tavg === null ? null : Number(item.tavg),
            prcp: item.prcp === null ? null : Number(item.prcp),
          }
        }).filter((item) => item.date)

        setWeather(parsed)
      })
      .catch((err) => {
        console.error(err)
        setError('Unable to load the weather dataset.')
      })
      .finally(() => setLoading(false))
  }, [])

  const yearlyData = useMemo(() => {
    const groups = {}

    weather.forEach((item) => {
      if (!groups[item.year]) {
        groups[item.year] = {
          temperatureTotal: 0,
          temperatureCount: 0,
          rainfallTotal: 0,
          rainfallCount: 0,
          rainyDays: 0,
        }
      }

      const group = groups[item.year]

      if (Number.isFinite(item.tavg)) {
        group.temperatureTotal += item.tavg
        group.temperatureCount += 1
      }

      if (Number.isFinite(item.prcp)) {
        group.rainfallTotal += item.prcp
        group.rainfallCount += 1

        if (item.prcp > 0) group.rainyDays += 1
      }
    })

    return Object.entries(groups).map(([year, values]) => ({
      year,
      temperature: values.temperatureCount
        ? Number((values.temperatureTotal / values.temperatureCount).toFixed(1))
        : null,
      rainfall: values.rainfallCount
        ? Number(values.rainfallTotal.toFixed(1))
        : null,
      rainyDays: values.rainyDays,
    })).sort((a, b) => a.year.localeCompare(b.year))
  }, [weather])

  const seasonalData = useMemo(() => {
    const seasons = {
      Winter: { months: ['12', '01', '02'], color: '#60a5fa' },
      Spring: { months: ['03', '04', '05'], color: '#34d399' },
      Summer: { months: ['06', '07', '08'], color: '#fb923c' },
      Autumn: { months: ['09', '10', '11'], color: '#c084fc' },
    }

    return Object.entries(seasons).map(([season, config]) => {
      const records = weather.filter((item) =>
        config.months.includes(item.month)
      )

      const temperatures = records
        .map((item) => item.tavg)
        .filter(Number.isFinite)

      const rainfall = records
        .map((item) => item.prcp)
        .filter(Number.isFinite)

      return {
        season,
        temperature: temperatures.length
          ? Number((
              temperatures.reduce((sum, value) => sum + value, 0) /
              temperatures.length
            ).toFixed(1))
          : null,
        rainfall: rainfall.length
          ? Number(rainfall.reduce((sum, value) => sum + value, 0).toFixed(1))
          : null,
        records: records.length,
      }
    })
  }, [weather])

  const totals = useMemo(() => {
    const temperatures = weather
      .map((item) => item.tavg)
      .filter(Number.isFinite)

    const rainfall = weather
      .map((item) => item.prcp)
      .filter(Number.isFinite)

    return {
      averageTemperature: temperatures.length
        ? temperatures.reduce((sum, value) => sum + value, 0) / temperatures.length
        : null,
      totalRainfall: rainfall.length
        ? rainfall.reduce((sum, value) => sum + value, 0)
        : null,
      rainyDays: rainfall.filter((value) => value > 0).length,
      years: yearlyData.length,
    }
  }, [weather, yearlyData])

  const cards = [
    {
      label: 'Average Temperature',
      value: totals.averageTemperature === null
        ? '—'
        : `${totals.averageTemperature.toFixed(1)}°C`,
      icon: Thermometer,
      color: 'text-orange-400',
      bg: 'bg-orange-500/10',
    },
    {
      label: 'Total Rainfall',
      value: totals.totalRainfall === null
        ? '—'
        : `${totals.totalRainfall.toFixed(1)} mm`,
      icon: CloudRain,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: 'Rainy Days',
      value: totals.rainyDays.toLocaleString(),
      icon: Activity,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10',
    },
    {
      label: 'Years Analyzed',
      value: totals.years,
      icon: CalendarDays,
      color: 'text-violet-400',
      bg: 'bg-violet-500/10',
    },
  ]

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <LoaderCircle className="animate-spin" />
        Loading analytics...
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
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-violet-400">
          <BarChart3 size={17} />
          <span>ADVANCED WEATHER INSIGHTS</span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          Weather Analytics
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Explore historical climate patterns and seasonal variations in Tunis.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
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

              <p className="mt-5 text-3xl font-bold">{card.value}</p>
              <p className="mt-2 text-xs text-slate-500">
                Historical dataset overview
              </p>
            </div>
          )
        })}
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold">Yearly Temperature Trend</h2>
          <p className="mt-1 text-xs text-slate-500">
            Average daily temperature for each year
          </p>
        </div>

        <div className="h-[330px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={yearlyData}>
              <CartesianGrid stroke="#ffffff12" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="year" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} unit="°" />
              <Tooltip contentStyle={{ background: '#0b1427', border: '1px solid #ffffff20', borderRadius: '12px' }} formatter={(value) => value === null ? 'No data' : `${value} °C`} />
              <Line type="monotone" dataKey="temperature" name="Average temperature" stroke="#fb923c" strokeWidth={3} dot={{ r: 4, fill: '#fb923c' }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Annual Rainfall</h2>
            <p className="mt-1 text-xs text-slate-500">
              Total precipitation by year
            </p>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyData}>
                <CartesianGrid stroke="#ffffff12" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="year" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} unit=" mm" />
                <Tooltip contentStyle={{ background: '#0b1427', border: '1px solid #ffffff20', borderRadius: '12px' }} formatter={(value) => value === null ? 'No data' : `${value} mm`} />
                <Bar dataKey="rainfall" name="Rainfall" fill="#38bdf8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">Seasonal Temperature</h2>
            <p className="mt-1 text-xs text-slate-500">
              Average temperature across meteorological seasons
            </p>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seasonalData}>
                <CartesianGrid stroke="#ffffff12" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="season" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} unit="°" />
                <Tooltip contentStyle={{ background: '#0b1427', border: '1px solid #ffffff20', borderRadius: '12px' }} formatter={(value) => value === null ? 'No data' : `${value} °C`} />
                <Bar dataKey="temperature" name="Temperature" fill="#a78bfa" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#101b30] p-5 md:p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold">Seasonal Climate Summary</h2>
          <p className="mt-1 text-xs text-slate-500">
            Temperature and precipitation statistics by season
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[550px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-500">
                <th className="pb-4 font-medium">Season</th>
                <th className="pb-4 font-medium">Average Temp.</th>
                <th className="pb-4 font-medium">Total Rainfall</th>
                <th className="pb-4 font-medium">Records</th>
              </tr>
            </thead>

            <tbody>
              {seasonalData.map((item) => (
                <tr key={item.season} className="border-b border-white/[0.05] last:border-0">
                  <td className="py-4 font-semibold">{item.season}</td>
                  <td className="py-4 text-orange-300">
                    {item.temperature === null ? '—' : `${item.temperature} °C`}
                  </td>
                  <td className="py-4 text-blue-300">
                    {item.rainfall === null ? '—' : `${item.rainfall.toFixed(1)} mm`}
                  </td>
                  <td className="py-4 text-slate-400">{item.records.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-violet-400/15 bg-violet-500/[0.06] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-violet-500/10 p-2 text-violet-400">
            <Activity size={20} />
          </div>

          <div>
            <h3 className="font-semibold">Analytics methodology</h3>
            <p className="mt-1 text-sm leading-6 text-slate-400">
              Annual and seasonal indicators are calculated from available daily
              observations. Missing temperature and precipitation values are
              excluded from their respective calculations. Winter includes
              December, January and February; seasons are grouped by calendar
              month across the complete dataset.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Source: Meteostat · Tunis-Carthage · 2015–2026
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Analytics
