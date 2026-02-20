'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useScheduler, getScheduleLogs, cronToHuman, type Schedule, type ExecutionLog } from '@/lib/scheduler'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiTarget,
  FiBell,
  FiSettings,
  FiPlus,
  FiTrash2,
  FiEdit2,
  FiCheck,
  FiTrendingUp,
  FiTrendingDown,
  FiMinus,
  FiExternalLink,
  FiClock,
  FiRefreshCw,
  FiAlertCircle,
  FiShoppingCart,
  FiTag,
  FiPause,
  FiPlay,
  FiZap,
  FiPackage,
  FiX,
  FiLink,
  FiDollarSign
} from 'react-icons/fi'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PRODUCT_PARSER_AGENT_ID = '6998ad37367af243ce71629f'
const PRICE_MONITOR_AGENT_ID = '6998ad37367af243ce7162a1'
const SCHEDULE_ID = '6998ad3e399dfadeac37d304'
const STORAGE_KEY_WISHLIST = 'pricehawk_wishlist'
const STORAGE_KEY_SETTINGS = 'pricehawk_settings'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WishlistItem {
  id: string
  product_name: string
  current_price: number
  original_price: number
  currency: string
  image_url: string
  retailer: string
  is_on_sale: boolean
  discount_percentage: number
  product_url: string
  category: string
  target_price: number | null
  added_at: string
  status: 'tracking' | 'purchased' | 'removed'
  price_history: { price: number; checked_at: string }[]
}

interface AppSettings {
  phone: string
  notificationFrequency: 'every' | 'daily'
  discountThreshold: number
}

interface PriceAlert {
  product_url: string
  product_name: string
  previous_price: number
  current_price: number
  target_price: number
  price_change: number
  price_change_percentage: number
  is_below_target: boolean
  is_on_sale: boolean
  should_alert: boolean
  alert_reason: string
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------

const SAMPLE_WISHLIST: WishlistItem[] = [
  {
    id: 'sample-1',
    product_name: 'Nike Air Max 90 Essential',
    current_price: 89.97,
    original_price: 129.99,
    currency: 'USD',
    image_url: '',
    retailer: 'Nike',
    is_on_sale: true,
    discount_percentage: 31,
    product_url: 'https://www.nike.com/t/air-max-90-mens-shoes-abc123',
    category: 'Shoes',
    target_price: 100.0,
    added_at: '2026-02-18T10:00:00Z',
    status: 'tracking',
    price_history: [
      { price: 129.99, checked_at: '2026-02-18T10:00:00Z' },
      { price: 119.99, checked_at: '2026-02-19T06:00:00Z' },
      { price: 89.97, checked_at: '2026-02-20T06:00:00Z' },
    ],
  },
  {
    id: 'sample-2',
    product_name: 'Sony WH-1000XM5 Wireless Headphones',
    current_price: 278.0,
    original_price: 399.99,
    currency: 'USD',
    image_url: '',
    retailer: 'Amazon',
    is_on_sale: true,
    discount_percentage: 30,
    product_url: 'https://www.amazon.com/dp/B09XSDM5R8',
    category: 'Electronics',
    target_price: 250.0,
    added_at: '2026-02-15T14:30:00Z',
    status: 'tracking',
    price_history: [
      { price: 399.99, checked_at: '2026-02-15T14:30:00Z' },
      { price: 349.99, checked_at: '2026-02-17T06:00:00Z' },
      { price: 278.0, checked_at: '2026-02-20T06:00:00Z' },
    ],
  },
  {
    id: 'sample-3',
    product_name: 'Zara Oversized Blazer',
    current_price: 89.9,
    original_price: 89.9,
    currency: 'USD',
    image_url: '',
    retailer: 'Zara',
    is_on_sale: false,
    discount_percentage: 0,
    product_url: 'https://www.zara.com/us/en/oversized-blazer-p04661050.html',
    category: 'Clothing',
    target_price: 70.0,
    added_at: '2026-02-16T09:15:00Z',
    status: 'tracking',
    price_history: [
      { price: 89.9, checked_at: '2026-02-16T09:15:00Z' },
      { price: 89.9, checked_at: '2026-02-20T06:00:00Z' },
    ],
  },
  {
    id: 'sample-4',
    product_name: 'LEGO Star Wars Millennium Falcon',
    current_price: 149.95,
    original_price: 169.99,
    currency: 'USD',
    image_url: '',
    retailer: 'Target',
    is_on_sale: true,
    discount_percentage: 12,
    product_url: 'https://www.target.com/p/lego-star-wars-millennium-falcon',
    category: 'Toys',
    target_price: 140.0,
    added_at: '2026-02-14T11:00:00Z',
    status: 'tracking',
    price_history: [
      { price: 169.99, checked_at: '2026-02-14T11:00:00Z' },
      { price: 149.95, checked_at: '2026-02-19T12:00:00Z' },
    ],
  },
]

const SAMPLE_ALERTS: PriceAlert[] = [
  {
    product_url: 'https://www.nike.com/t/air-max-90-mens-shoes-abc123',
    product_name: 'Nike Air Max 90 Essential',
    previous_price: 119.99,
    current_price: 89.97,
    target_price: 100.0,
    price_change: -30.02,
    price_change_percentage: -25.02,
    is_below_target: true,
    is_on_sale: true,
    should_alert: true,
    alert_reason: 'Price dropped 25% and is below your target of $100.00',
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  )
}

function formatCurrency(amount: number, currency?: string): string {
  const cur = currency ?? 'USD'
  if (cur === 'USD' || cur === '$') return `$${amount.toFixed(2)}`
  return `${cur} ${amount.toFixed(2)}`
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function formatDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return dateStr
  }
}

function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(initialValue)
  const initialized = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const item = window.localStorage.getItem(key)
      if (item) {
        setStoredValue(JSON.parse(item))
      }
    } catch {
      // ignore
    }
    initialized.current = true
  }, [key])

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const newValue = typeof value === 'function' ? (value as (prev: T) => T)(prev) : value
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(key, JSON.stringify(newValue))
          } catch {
            // ignore
          }
        }
        return newValue
      })
    },
    [key]
  )

  return [storedValue, setValue]
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub Components
// ---------------------------------------------------------------------------

function ProductImagePlaceholder({ category, name }: { category: string; name: string }) {
  const initial = (name ?? 'P').charAt(0).toUpperCase()
  const bgMap: Record<string, string> = {
    Shoes: 'from-emerald-400 to-teal-500',
    Electronics: 'from-blue-400 to-indigo-500',
    Clothing: 'from-pink-400 to-rose-500',
    Toys: 'from-amber-400 to-orange-500',
    General: 'from-emerald-400 to-teal-500',
  }
  const bg = bgMap[category] ?? 'from-emerald-400 to-teal-500'
  return (
    <div className={`w-full h-full bg-gradient-to-br ${bg} flex items-center justify-center`}>
      <span className="text-white text-3xl font-bold opacity-80">{initial}</span>
    </div>
  )
}

function PriceTrendIcon({ priceHistory }: { priceHistory: { price: number; checked_at: string }[] }) {
  if (!Array.isArray(priceHistory) || priceHistory.length < 2) {
    return <FiMinus className="w-4 h-4 text-muted-foreground" />
  }
  const latest = priceHistory[priceHistory.length - 1]?.price ?? 0
  const prev = priceHistory[priceHistory.length - 2]?.price ?? 0
  if (latest < prev) return <FiTrendingDown className="w-4 h-4 text-emerald-600" />
  if (latest > prev) return <FiTrendingUp className="w-4 h-4 text-red-500" />
  return <FiMinus className="w-4 h-4 text-muted-foreground" />
}

function WishlistCardSkeleton() {
  return (
    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md overflow-hidden">
      <div className="aspect-[5/3]">
        <Skeleton className="w-full h-full rounded-none" />
      </div>
      <CardContent className="p-4 space-y-3">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-16" />
        </div>
        <Skeleton className="h-4 w-2/3" />
      </CardContent>
    </Card>
  )
}

function AlertBanner({ alerts, onDismiss }: { alerts: PriceAlert[]; onDismiss: () => void }) {
  const actionAlerts = Array.isArray(alerts) ? alerts.filter((a) => a?.should_alert) : []
  if (actionAlerts.length === 0) return null

  return (
    <div className="mb-6 rounded-xl border border-emerald-300/50 bg-emerald-50/80 backdrop-blur-[16px] p-4 shadow-md">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <FiZap className="w-5 h-5 text-emerald-600" />
          <span className="font-semibold text-emerald-800">
            {actionAlerts.length} Deal Alert{actionAlerts.length > 1 ? 's' : ''}!
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss} className="h-7 w-7 p-0">
          <FiX className="w-4 h-4" />
        </Button>
      </div>
      <div className="space-y-2">
        {actionAlerts.map((alert, idx) => (
          <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-white/60">
            <div>
              <p className="text-sm font-medium text-foreground">{alert?.product_name ?? 'Unknown'}</p>
              <p className="text-xs text-muted-foreground">{alert?.alert_reason ?? ''}</p>
            </div>
            <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 border-emerald-200">
              {formatCurrency(alert?.current_price ?? 0)}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  // Wishlist & settings via localStorage
  const [wishlist, setWishlist] = useLocalStorage<WishlistItem[]>(STORAGE_KEY_WISHLIST, [])
  const [settings, setSettings] = useLocalStorage<AppSettings>(STORAGE_KEY_SETTINGS, {
    phone: '',
    notificationFrequency: 'every',
    discountThreshold: 10,
  })

  // UI state
  const [productUrl, setProductUrl] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  const [isAddingItem, setIsAddingItem] = useState(false)
  const [addStatus, setAddStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [detailItem, setDetailItem] = useState<WishlistItem | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null)
  const [editTargetValue, setEditTargetValue] = useState('')
  const [isPriceChecking, setIsPriceChecking] = useState(false)
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([])
  const [showAlerts, setShowAlerts] = useState(false)
  const [monitorSummary, setMonitorSummary] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [executionLogs, setExecutionLogs] = useState<ExecutionLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('wishlist')

  // Scheduler hook
  const { schedules, loading: schedulerLoading, fetchSchedules, toggleSchedule, trigger } = useScheduler()

  // Derived data
  const activeItems = showSampleData
    ? SAMPLE_WISHLIST
    : wishlist.filter((item) => item.status === 'tracking')

  const onSaleItems = activeItems.filter(
    (item) => item.is_on_sale || (item.target_price !== null && item.current_price <= item.target_price)
  )

  const alertCount = showSampleData
    ? SAMPLE_ALERTS.filter((a) => a?.should_alert).length
    : Array.isArray(priceAlerts)
      ? priceAlerts.filter((a) => a?.should_alert).length
      : 0

  const currentSchedule = Array.isArray(schedules)
    ? schedules.find((s) => s?.id === SCHEDULE_ID)
    : undefined

  // Load schedules on mount
  useEffect(() => {
    fetchSchedules()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Handlers
  const handleAddItem = async () => {
    if (!productUrl.trim()) {
      setAddStatus({ type: 'error', message: 'Please paste a product link to start tracking.' })
      return
    }
    setIsAddingItem(true)
    setAddStatus({ type: 'info', message: 'Parsing product details...' })
    setActiveAgentId(PRODUCT_PARSER_AGENT_ID)

    try {
      const result = await callAIAgent(productUrl.trim(), PRODUCT_PARSER_AGENT_ID)

      if (result?.success && result?.response?.status === 'success') {
        let data = result.response.result
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data)
          } catch {
            // leave as is
          }
        }

        const productName = data?.product_name ?? data?.name ?? 'Unknown Product'
        const currentPrice = Number(data?.current_price) || 0
        const originalPrice = Number(data?.original_price) || currentPrice
        const currency = data?.currency ?? 'USD'
        const imageUrl = data?.image_url ?? ''
        const retailer = data?.retailer ?? 'Unknown'
        const isOnSale = Boolean(data?.is_on_sale)
        const discountPct = Number(data?.discount_percentage) || 0
        const productUrlResult = data?.product_url ?? productUrl.trim()
        const category = data?.category ?? 'General'

        const tp = targetPrice.trim() ? parseFloat(targetPrice.trim()) : null

        const newItem: WishlistItem = {
          id: generateId(),
          product_name: productName,
          current_price: currentPrice,
          original_price: originalPrice,
          currency,
          image_url: imageUrl,
          retailer,
          is_on_sale: isOnSale,
          discount_percentage: discountPct,
          product_url: productUrlResult,
          category,
          target_price: tp,
          added_at: new Date().toISOString(),
          status: 'tracking',
          price_history: [{ price: currentPrice, checked_at: new Date().toISOString() }],
        }

        setWishlist((prev) => [...prev, newItem])
        setProductUrl('')
        setTargetPrice('')
        setAddStatus({ type: 'success', message: `Added "${productName}" to your wishlist!` })
      } else {
        const errMsg =
          result?.response?.message ?? result?.error ?? 'Could not parse product. Please try a different URL.'
        setAddStatus({ type: 'error', message: errMsg })
      }
    } catch {
      setAddStatus({ type: 'error', message: 'Network error. Please try again.' })
    } finally {
      setIsAddingItem(false)
      setActiveAgentId(null)
    }
  }

  const handleCheckPrices = async () => {
    const items = showSampleData ? SAMPLE_WISHLIST : activeItems
    if (items.length === 0) {
      setAddStatus({ type: 'info', message: 'Add items to your wishlist first.' })
      return
    }
    setIsPriceChecking(true)
    setActiveAgentId(PRICE_MONITOR_AGENT_ID)
    setAddStatus({ type: 'info', message: 'Checking prices across all retailers...' })

    try {
      const payload = items.map((i) => ({
        product_url: i.product_url,
        stored_price: i.current_price,
        target_price: i.target_price ?? i.current_price * 0.8,
      }))
      const message = JSON.stringify(payload)
      const result = await callAIAgent(message, PRICE_MONITOR_AGENT_ID)

      if (result?.success && result?.response?.status === 'success') {
        let data = result.response.result
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data)
          } catch {
            // leave as is
          }
        }

        const alerts: PriceAlert[] = Array.isArray(data?.alerts) ? data.alerts : []
        const summary: string = typeof data?.summary === 'string' ? data.summary : ''

        setPriceAlerts(alerts)
        setMonitorSummary(summary)
        setShowAlerts(true)

        // Update wishlist items with new prices
        if (!showSampleData && alerts.length > 0) {
          setWishlist((prev) =>
            prev.map((item) => {
              const alert = alerts.find((a: PriceAlert) => a?.product_url === item.product_url)
              if (!alert) return item
              const newPrice = Number(alert.current_price) || item.current_price
              return {
                ...item,
                current_price: newPrice,
                is_on_sale: Boolean(alert.is_on_sale),
                price_history: [
                  ...item.price_history,
                  { price: newPrice, checked_at: new Date().toISOString() },
                ],
              }
            })
          )
        }

        const foundAlertCount = alerts.filter((a: PriceAlert) => a?.should_alert).length
        setAddStatus({
          type: foundAlertCount > 0 ? 'success' : 'info',
          message:
            summary ||
            `Checked ${items.length} items. ${foundAlertCount} deal alert${foundAlertCount !== 1 ? 's' : ''} found.`,
        })
      } else {
        const errMsg =
          result?.response?.message ?? result?.error ?? 'Price check failed. Please try again.'
        setAddStatus({ type: 'error', message: errMsg })
      }
    } catch {
      setAddStatus({ type: 'error', message: 'Network error during price check.' })
    } finally {
      setIsPriceChecking(false)
      setActiveAgentId(null)
    }
  }

  const handleRemoveItem = (itemId: string) => {
    setWishlist((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, status: 'removed' as const } : item))
    )
    if (detailItem?.id === itemId) {
      setDetailOpen(false)
      setDetailItem(null)
    }
  }

  const handleMarkPurchased = (itemId: string) => {
    setWishlist((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, status: 'purchased' as const } : item))
    )
    if (detailItem?.id === itemId) {
      setDetailOpen(false)
      setDetailItem(null)
    }
  }

  const handleSaveTargetPrice = (itemId: string) => {
    const newTarget = parseFloat(editTargetValue)
    if (isNaN(newTarget) || newTarget <= 0) {
      setEditingTargetId(null)
      return
    }
    setWishlist((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, target_price: newTarget } : item))
    )
    if (detailItem?.id === itemId) {
      setDetailItem((prev) => (prev ? { ...prev, target_price: newTarget } : prev))
    }
    setEditingTargetId(null)
    setEditTargetValue('')
  }

  const handleOpenDetail = (item: WishlistItem) => {
    setDetailItem(item)
    setDetailOpen(true)
  }

  const handleFetchLogs = async () => {
    setLogsLoading(true)
    try {
      const result = await getScheduleLogs(SCHEDULE_ID, { limit: 10 })
      if (result?.success) {
        setExecutionLogs(Array.isArray(result.executions) ? result.executions : [])
      }
    } catch {
      // ignore
    } finally {
      setLogsLoading(false)
    }
  }

  const handleToggleSchedule = async () => {
    if (!currentSchedule) return
    await toggleSchedule(currentSchedule)
    await fetchSchedules()
  }

  const handleTriggerNow = async () => {
    await trigger(SCHEDULE_ID)
    setAddStatus({ type: 'info', message: 'Price check triggered. Results will appear shortly.' })
  }

  const displayAlerts = showSampleData ? SAMPLE_ALERTS : priceAlerts

  return (
    <InlineErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-[hsl(160,40%,94%)] via-[hsl(180,35%,93%)] to-[hsl(140,40%,94%)]">
        {/* ---- Header ---- */}
        <header className="sticky top-0 z-40 backdrop-blur-[16px] bg-white/75 border-b border-white/[0.18] shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-md">
                <FiTarget className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">PriceHawk</h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground hidden sm:inline">
                  Sample Data
                </Label>
                <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
              </div>

              <Button
                variant="ghost"
                size="sm"
                className="relative h-9 w-9 p-0"
                onClick={() => setShowAlerts(!showAlerts)}
              >
                <FiBell className="w-5 h-5" />
                {alertCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                    {alertCount}
                  </span>
                )}
              </Button>

              <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => setSettingsOpen(true)}>
                <FiSettings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </header>

        {/* ---- Main Content ---- */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* ---- Add Item Bar ---- */}
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 relative">
                  <FiLink className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Paste product link..."
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    className="pl-10 h-11 bg-white/60 border-border"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !isAddingItem) handleAddItem()
                    }}
                  />
                </div>
                <div className="relative w-full sm:w-36">
                  <FiDollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="number"
                    placeholder="Target price"
                    value={targetPrice}
                    onChange={(e) => setTargetPrice(e.target.value)}
                    className="pl-10 h-11 bg-white/60 border-border"
                    min={0}
                    step={0.01}
                  />
                </div>
                <Button
                  onClick={handleAddItem}
                  disabled={isAddingItem}
                  className="h-11 px-6 bg-primary text-primary-foreground shadow-md hover:opacity-90"
                >
                  {isAddingItem ? (
                    <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <FiPlus className="w-4 h-4 mr-2" />
                  )}
                  Track Item
                </Button>
              </div>

              {/* Status Message */}
              {addStatus && (
                <div
                  className={`mt-3 flex items-center gap-2 text-sm rounded-lg px-3 py-2 ${addStatus.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : addStatus.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}
                >
                  {addStatus.type === 'success' && <FiCheck className="w-4 h-4 flex-shrink-0" />}
                  {addStatus.type === 'error' && <FiAlertCircle className="w-4 h-4 flex-shrink-0" />}
                  {addStatus.type === 'info' && <FiRefreshCw className="w-4 h-4 flex-shrink-0 animate-spin" />}
                  <span>{addStatus.message}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto h-6 w-6 p-0 opacity-50 hover:opacity-100"
                    onClick={() => setAddStatus(null)}
                  >
                    <FiX className="w-3 h-3" />
                  </Button>
                </div>
              )}

              {isAddingItem && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <WishlistCardSkeleton />
                </div>
              )}
            </CardContent>
          </Card>

          {/* ---- Deal Alerts Banner ---- */}
          {showAlerts && <AlertBanner alerts={displayAlerts} onDismiss={() => setShowAlerts(false)} />}

          {/* ---- Tabs ---- */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <TabsList className="bg-white/50 backdrop-blur-sm">
                <TabsTrigger value="wishlist" className="gap-1.5">
                  <FiShoppingCart className="w-4 h-4" />
                  Wishlist
                  {activeItems.length > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs h-5">
                      {activeItems.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="schedule" className="gap-1.5">
                  <FiClock className="w-4 h-4" />
                  Schedule
                </TabsTrigger>
              </TabsList>

              {activeTab === 'wishlist' && activeItems.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCheckPrices}
                  disabled={isPriceChecking}
                  className="backdrop-blur-[16px] bg-white/75 border-white/[0.18]"
                >
                  {isPriceChecking ? (
                    <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <FiRefreshCw className="w-4 h-4 mr-2" />
                  )}
                  Check Prices Now
                </Button>
              )}
            </div>

            {/* ---- Wishlist Tab ---- */}
            <TabsContent value="wishlist" className="mt-4 space-y-6">
              {/* On Sale Now */}
              {onSaleItems.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <FiTag className="w-4 h-4 text-emerald-600" />
                    <h2 className="text-sm font-semibold text-emerald-700 uppercase tracking-wide">On Sale Now</h2>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
                    {onSaleItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex-shrink-0 w-56 cursor-pointer"
                        onClick={() => handleOpenDetail(item)}
                      >
                        <Card className="backdrop-blur-[16px] bg-white/75 border border-emerald-200/50 shadow-[0_0_15px_rgba(16,185,129,0.2)] overflow-hidden transition-all duration-300 hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:scale-[1.02]">
                          <div className="h-28 overflow-hidden relative">
                            {item.image_url ? (
                              <img
                                src={item.image_url}
                                alt={item.product_name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ProductImagePlaceholder category={item.category} name={item.product_name} />
                            )}
                            {item.discount_percentage > 0 && (
                              <Badge className="absolute top-2 right-2 bg-emerald-600 text-white border-0 text-xs">
                                -{item.discount_percentage}%
                              </Badge>
                            )}
                          </div>
                          <CardContent className="p-3">
                            <p className="text-sm font-semibold truncate">{item.product_name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-base font-bold text-primary">
                                {formatCurrency(item.current_price, item.currency)}
                              </span>
                              {item.original_price > item.current_price && (
                                <span className="text-xs text-muted-foreground line-through">
                                  {formatCurrency(item.original_price, item.currency)}
                                </span>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                  <Separator className="mt-4" />
                </div>
              )}

              {/* Wishlist Grid or Empty State */}
              {activeItems.length === 0 ? (
                <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                  <CardContent className="py-16 text-center">
                    <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-secondary flex items-center justify-center">
                      <FiPackage className="w-10 h-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Your wishlist is empty</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      Paste your first product link above to start tracking deals. PriceHawk monitors prices every 6 hours so you never miss a deal.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div>
                  {monitorSummary && !showSampleData && (
                    <Card className="mb-4 backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-sm">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-2">
                          <FiAlertCircle className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                          <div className="text-sm text-foreground">{renderMarkdown(monitorSummary)}</div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeItems.map((item) => (
                      <Card
                        key={item.id}
                        className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md overflow-hidden transition-all duration-300 hover:shadow-lg hover:scale-[1.01] cursor-pointer group"
                        onClick={() => handleOpenDetail(item)}
                      >
                        <div className="aspect-[5/3] overflow-hidden relative bg-muted">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.product_name}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <ProductImagePlaceholder category={item.category} name={item.product_name} />
                          )}
                          {item.is_on_sale && item.discount_percentage > 0 && (
                            <Badge className="absolute top-2.5 right-2.5 bg-emerald-600 text-white border-0">
                              -{item.discount_percentage}%
                            </Badge>
                          )}
                          <Badge variant="secondary" className="absolute top-2.5 left-2.5 text-xs">
                            {item.retailer}
                          </Badge>
                        </div>

                        <CardContent className="p-4">
                          <h3 className="font-semibold text-sm leading-tight mb-2 line-clamp-2">{item.product_name}</h3>

                          <div className="flex items-baseline gap-2 mb-2">
                            <span className="text-lg font-bold text-primary">
                              {formatCurrency(item.current_price, item.currency)}
                            </span>
                            {item.original_price > item.current_price && (
                              <span className="text-sm text-muted-foreground line-through">
                                {formatCurrency(item.original_price, item.currency)}
                              </span>
                            )}
                            <PriceTrendIcon priceHistory={item.price_history} />
                          </div>

                          {editingTargetId === item.id ? (
                            <div className="flex items-center gap-2 mb-2" onClick={(e) => e.stopPropagation()}>
                              <Input
                                type="number"
                                value={editTargetValue}
                                onChange={(e) => setEditTargetValue(e.target.value)}
                                className="h-7 text-xs w-24"
                                placeholder="Target"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveTargetPrice(item.id)
                                  if (e.key === 'Escape') setEditingTargetId(null)
                                }}
                              />
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0"
                                onClick={() => handleSaveTargetPrice(item.id)}
                              >
                                <FiCheck className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0"
                                onClick={() => setEditingTargetId(null)}
                              >
                                <FiX className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 mb-3">
                              <span className="text-xs text-muted-foreground">
                                Target:{' '}
                                {item.target_price !== null
                                  ? formatCurrency(item.target_price, item.currency)
                                  : 'Not set'}
                              </span>
                              {item.target_price !== null && item.current_price <= item.target_price && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] h-4 px-1.5 bg-emerald-100 text-emerald-700 border-emerald-200"
                                >
                                  Below target
                                </Badge>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between">
                            <Badge variant="outline" className="text-xs">
                              {item.category}
                            </Badge>
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  setEditingTargetId(item.id)
                                  setEditTargetValue(item.target_price?.toString() ?? '')
                                }}
                              >
                                <FiEdit2 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-emerald-600"
                                onClick={() => handleMarkPurchased(item.id)}
                              >
                                <FiCheck className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                onClick={() => handleRemoveItem(item.id)}
                              >
                                <FiTrash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ---- Schedule Tab ---- */}
            <TabsContent value="schedule" className="mt-4 space-y-4">
              <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FiClock className="w-5 h-5 text-primary" />
                    Price Monitor Schedule
                  </CardTitle>
                  <CardDescription>Automatic price checks run on a schedule to keep your wishlist up to date.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl bg-secondary/50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Frequency</p>
                        <p className="text-xs text-muted-foreground">
                          {currentSchedule?.cron_expression
                            ? cronToHuman(currentSchedule.cron_expression)
                            : cronToHuman('0 */6 * * *')}
                        </p>
                      </div>
                      <Badge
                        variant={currentSchedule?.is_active !== false ? 'default' : 'secondary'}
                        className={currentSchedule?.is_active !== false ? 'bg-emerald-600 border-0' : ''}
                      >
                        {currentSchedule?.is_active !== false ? 'Active' : 'Paused'}
                      </Badge>
                    </div>

                    {currentSchedule?.next_run_time && (
                      <div>
                        <p className="text-sm font-medium">Next Run</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(currentSchedule.next_run_time)}</p>
                      </div>
                    )}

                    {currentSchedule?.last_run_at && (
                      <div>
                        <p className="text-sm font-medium">Last Run</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(currentSchedule.last_run_at)}
                          {currentSchedule.last_run_success !== null && (
                            <span className={currentSchedule.last_run_success ? ' text-emerald-600' : ' text-destructive'}>
                              {currentSchedule.last_run_success ? ' -- Success' : ' -- Failed'}
                            </span>
                          )}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleToggleSchedule}
                        disabled={schedulerLoading}
                        className="gap-1.5"
                      >
                        {currentSchedule?.is_active !== false ? (
                          <>
                            <FiPause className="w-3.5 h-3.5" />
                            Pause
                          </>
                        ) : (
                          <>
                            <FiPlay className="w-3.5 h-3.5" />
                            Resume
                          </>
                        )}
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleTriggerNow} disabled={schedulerLoading} className="gap-1.5">
                        <FiZap className="w-3.5 h-3.5" />
                        Run Now
                      </Button>
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold">Run History</h3>
                      <Button variant="ghost" size="sm" onClick={handleFetchLogs} disabled={logsLoading} className="h-7 gap-1 text-xs">
                        {logsLoading ? (
                          <FiRefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <FiRefreshCw className="w-3 h-3" />
                        )}
                        Load Logs
                      </Button>
                    </div>

                    {Array.isArray(executionLogs) && executionLogs.length > 0 ? (
                      <ScrollArea className="h-64">
                        <div className="space-y-2 pr-3">
                          {executionLogs.map((log) => (
                            <div
                              key={log?.id ?? String(Math.random())}
                              className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 text-sm"
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-2 h-2 rounded-full flex-shrink-0 ${log?.success ? 'bg-emerald-500' : 'bg-red-500'}`}
                                />
                                <div>
                                  <p className="text-xs font-medium">
                                    {log?.executed_at ? formatDateTime(log.executed_at) : 'Unknown time'}
                                  </p>
                                  {log?.error_message && (
                                    <p className="text-xs text-destructive mt-0.5">{log.error_message}</p>
                                  )}
                                </div>
                              </div>
                              <Badge
                                variant={log?.success ? 'default' : 'destructive'}
                                className={log?.success ? 'bg-emerald-600 border-0 text-xs' : 'text-xs'}
                              >
                                {log?.success ? 'OK' : 'Fail'}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    ) : (
                      <div className="text-center py-8 text-sm text-muted-foreground">
                        Click &quot;Load Logs&quot; to view execution history.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* ---- Agent Status ---- */}
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-sm">
            <CardContent className="p-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Agents</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/30">
                  <div
                    className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${activeAgentId === PRODUCT_PARSER_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`}
                  />
                  <div>
                    <p className="text-xs font-medium">Product Parser Agent</p>
                    <p className="text-[10px] text-muted-foreground">Extracts product details from URLs</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/30">
                  <div
                    className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${activeAgentId === PRICE_MONITOR_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`}
                  />
                  <div>
                    <p className="text-xs font-medium">Price Monitor Agent</p>
                    <p className="text-[10px] text-muted-foreground">Checks prices and detects deals</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>

        {/* ---- Item Detail Dialog ---- */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-lg backdrop-blur-[16px] bg-white/95 border border-white/[0.18] shadow-xl">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold pr-6">
                {detailItem?.product_name ?? 'Product Details'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {detailItem?.retailer ?? ''} {detailItem?.category ? `/ ${detailItem.category}` : ''}
              </DialogDescription>
            </DialogHeader>

            {detailItem && (
              <div className="space-y-4">
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-muted">
                  {detailItem.image_url ? (
                    <img src={detailItem.image_url} alt={detailItem.product_name} className="w-full h-full object-cover" />
                  ) : (
                    <ProductImagePlaceholder category={detailItem.category} name={detailItem.product_name} />
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-primary">
                      {formatCurrency(detailItem.current_price, detailItem.currency)}
                    </p>
                    {detailItem.original_price > detailItem.current_price && (
                      <p className="text-sm text-muted-foreground line-through">
                        {formatCurrency(detailItem.original_price, detailItem.currency)}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Target</p>
                    <p className="text-sm font-semibold">
                      {detailItem.target_price !== null
                        ? formatCurrency(detailItem.target_price, detailItem.currency)
                        : 'Not set'}
                    </p>
                  </div>
                </div>

                {detailItem.is_on_sale && detailItem.discount_percentage > 0 && (
                  <Badge className="bg-emerald-600 text-white border-0">{detailItem.discount_percentage}% OFF</Badge>
                )}

                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Target Price</Label>
                  <Input
                    type="number"
                    placeholder="Set target"
                    defaultValue={detailItem.target_price ?? ''}
                    className="h-8 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = parseFloat((e.target as HTMLInputElement).value)
                        if (!isNaN(val) && val > 0 && detailItem) {
                          setWishlist((prev) =>
                            prev.map((item) => (item.id === detailItem.id ? { ...item, target_price: val } : item))
                          )
                          setDetailItem((prev) => (prev ? { ...prev, target_price: val } : prev))
                        }
                      }
                    }}
                  />
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Price History</p>
                  <ScrollArea className="h-32">
                    <div className="space-y-1.5">
                      {Array.isArray(detailItem.price_history) && detailItem.price_history.length > 0 ? (
                        [...detailItem.price_history].reverse().map((entry, idx) => (
                          <div key={idx} className="flex items-center justify-between text-sm px-2 py-1.5 rounded-md bg-secondary/30">
                            <span className="text-xs text-muted-foreground">
                              {entry?.checked_at ? formatDateTime(entry.checked_at) : 'Unknown'}
                            </span>
                            <span className="font-medium text-sm">
                              {formatCurrency(entry?.price ?? 0, detailItem.currency)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-4">No price history yet</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>

                {detailItem.product_url && (
                  <a
                    href={detailItem.product_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                  >
                    <FiExternalLink className="w-3.5 h-3.5" />
                    View on {detailItem.retailer}
                  </a>
                )}

                <Separator />

                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => handleMarkPurchased(detailItem.id)}>
                    <FiCheck className="w-4 h-4" />
                    Mark Purchased
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => handleRemoveItem(detailItem.id)}
                  >
                    <FiTrash2 className="w-4 h-4" />
                    Remove Item
                  </Button>
                </div>

                <p className="text-[10px] text-muted-foreground text-center">Added {formatDate(detailItem.added_at)}</p>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ---- Settings Sheet ---- */}
        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetContent className="backdrop-blur-[16px] bg-white/95 border-l border-white/[0.18]">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <FiSettings className="w-5 h-5" />
                Settings
              </SheetTitle>
              <SheetDescription>Configure your PriceHawk preferences.</SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="phone" className="text-sm">
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={settings.phone}
                  onChange={(e) => setSettings((prev) => ({ ...prev, phone: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">For SMS deal alerts (optional).</p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label className="text-sm">Notification Frequency</Label>
                <Select
                  value={settings.notificationFrequency}
                  onValueChange={(val) =>
                    setSettings((prev) => ({ ...prev, notificationFrequency: val as 'every' | 'daily' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="every">Every alert</SelectItem>
                    <SelectItem value="daily">Daily digest</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Minimum Discount Alert</Label>
                  <span className="text-sm font-semibold text-primary">{settings.discountThreshold}%</span>
                </div>
                <Slider
                  value={[settings.discountThreshold]}
                  onValueChange={(val) => setSettings((prev) => ({ ...prev, discountThreshold: val[0] ?? 10 }))}
                  min={5}
                  max={50}
                  step={5}
                />
                <p className="text-xs text-muted-foreground">
                  Only alert for price drops of {settings.discountThreshold}% or more.
                </p>
              </div>

              <Separator />

              <Button className="w-full bg-primary text-primary-foreground" onClick={() => setSettingsOpen(false)}>
                Save Settings
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </InlineErrorBoundary>
  )
}
