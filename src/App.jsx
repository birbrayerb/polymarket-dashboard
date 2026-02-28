import { useState, useEffect, useCallback, useRef } from 'react'

const GATEWAY = 'https://gateway.polymarket.us'
const REFRESH_MS = 5000

function formatPrice(val) {
  if (!val) return '—'
  const n = typeof val === 'object' ? val.value : val
  if (!n || n === '0') return '—'
  return `${(parseFloat(n) * 100).toFixed(1)}¢`
}

function formatUSD(val) {
  if (!val) return '$0'
  const n = parseFloat(val)
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}

function SportBadge({ slug }) {
  const sport = getSport(slug)
  const colors = {
    NBA: 'bg-orange-600', CBB: 'bg-blue-600', NHL: 'bg-cyan-700',
    MLS: 'bg-green-700', NFL: 'bg-red-700', UFC: 'bg-red-900',
    MLB: 'bg-blue-800', OTHER: 'bg-gray-600',
  }
  return <span className={`${colors[sport]} text-[10px] font-bold px-1.5 py-0.5 rounded`}>{sport}</span>
}

function getSport(slug) {
  if (slug?.includes('-nba-')) return 'NBA'
  if (slug?.includes('-cbb-')) return 'CBB'
  if (slug?.includes('-nhl-')) return 'NHL'
  if (slug?.includes('-mls-')) return 'MLS'
  if (slug?.includes('-nfl-')) return 'NFL'
  if (slug?.includes('-ufc-')) return 'UFC'
  if (slug?.includes('-mlb-')) return 'MLB'
  return 'OTHER'
}

function LiveDot() {
  return <span className="live-pulse inline-block w-2 h-2 rounded-full bg-green-500 mr-1.5" />
}

function PriceCell({ value, prevValue }) {
  const [flash, setFlash] = useState('')
  const prev = useRef(prevValue)

  useEffect(() => {
    const cur = parseFloat(typeof value === 'object' ? value?.value : value) || 0
    const old = parseFloat(typeof prev.current === 'object' ? prev.current?.value : prev.current) || 0
    if (cur > old) setFlash('flash-green')
    else if (cur < old) setFlash('flash-red')
    prev.current = value
    if (cur !== old) {
      const t = setTimeout(() => setFlash(''), 500)
      return () => clearTimeout(t)
    }
  }, [value])

  return <span className={`font-mono ${flash}`}>{formatPrice(value)}</span>
}

// ── Order Book Depth Chart ──────────────────────────────────────────
function OrderBook({ book, loading: bookLoading }) {
  if (bookLoading) {
    return (
      <div className="flex items-center justify-center py-6 text-[var(--text-secondary)] text-sm">
        <div className="animate-spin w-4 h-4 border-2 border-cyan-500 border-t-transparent rounded-full mr-2" />
        Loading order book...
      </div>
    )
  }
  if (!book) return null

  const bids = (book.bids || []).map(b => ({
    price: parseFloat(b.px?.value || 0),
    qty: parseFloat(b.qty || 0),
  })).sort((a, b) => b.price - a.price)

  const offers = (book.offers || []).map(o => ({
    price: parseFloat(o.px?.value || 0),
    qty: parseFloat(o.qty || 0),
  })).sort((a, b) => a.price - b.price)

  const maxQty = Math.max(
    ...bids.map(b => b.qty),
    ...offers.map(o => o.qty),
    1
  )

  // Cumulative depth
  let bidCum = 0, offerCum = 0
  const bidsWithCum = bids.map(b => { bidCum += b.qty; return { ...b, cumQty: bidCum } })
  const offersWithCum = offers.map(o => { offerCum += o.qty; return { ...o, cumQty: offerCum } })
  const maxCum = Math.max(bidCum, offerCum, 1)

  const spread = offers.length && bids.length
    ? ((offers[0].price - bids[0].price) * 100).toFixed(1)
    : '—'

  return (
    <div className="px-4 pb-4">
      {/* Spread indicator */}
      <div className="flex items-center justify-center gap-4 mb-3">
        <span className="text-xs text-[var(--text-secondary)]">
          Spread: <span className="text-yellow-400 font-mono">{spread}¢</span>
        </span>
        <span className="text-xs text-[var(--text-secondary)]">
          Bid Depth: <span className="text-green-400 font-mono">{bids.length}</span>
        </span>
        <span className="text-xs text-[var(--text-secondary)]">
          Ask Depth: <span className="text-red-400 font-mono">{offers.length}</span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Bids (left) */}
        <div>
          <div className="text-xs font-bold text-green-400 mb-1.5 uppercase tracking-wider">Bids</div>
          <div className="space-y-0.5">
            <div className="flex text-[10px] text-[var(--text-secondary)] uppercase tracking-wider mb-1 px-1">
              <span className="w-16">Price</span>
              <span className="flex-1 text-right">Size</span>
              <span className="w-20 text-right">Total</span>
            </div>
            {bidsWithCum.map((b, i) => (
              <div key={i} className="relative flex items-center text-xs font-mono px-1 py-0.5 rounded">
                <div
                  className="absolute inset-0 bg-green-500/10 rounded"
                  style={{ width: `${(b.cumQty / maxCum) * 100}%` }}
                />
                <span className="relative w-16 text-green-400">{(b.price * 100).toFixed(1)}¢</span>
                <span className="relative flex-1 text-right text-[var(--text-primary)]">
                  {b.qty.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
                <span className="relative w-20 text-right text-[var(--text-secondary)]">
                  {b.cumQty.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            ))}
            {bids.length === 0 && (
              <div className="text-xs text-[var(--text-secondary)] py-2 text-center">No bids</div>
            )}
          </div>
        </div>

        {/* Offers (right) */}
        <div>
          <div className="text-xs font-bold text-red-400 mb-1.5 uppercase tracking-wider">Asks</div>
          <div className="space-y-0.5">
            <div className="flex text-[10px] text-[var(--text-secondary)] uppercase tracking-wider mb-1 px-1">
              <span className="w-16">Price</span>
              <span className="flex-1 text-right">Size</span>
              <span className="w-20 text-right">Total</span>
            </div>
            {offersWithCum.map((o, i) => (
              <div key={i} className="relative flex items-center text-xs font-mono px-1 py-0.5 rounded">
                <div
                  className="absolute inset-0 bg-red-500/10 rounded"
                  style={{ width: `${(o.cumQty / maxCum) * 100}%`, right: 0, left: 'auto' }}
                />
                <span className="relative w-16 text-red-400">{(o.price * 100).toFixed(1)}¢</span>
                <span className="relative flex-1 text-right text-[var(--text-primary)]">
                  {o.qty.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
                <span className="relative w-20 text-right text-[var(--text-secondary)]">
                  {o.cumQty.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            ))}
            {offers.length === 0 && (
              <div className="text-xs text-[var(--text-secondary)] py-2 text-center">No asks</div>
            )}
          </div>
        </div>
      </div>

      {/* Stats row */}
      {book.stats && (
        <div className="flex gap-4 mt-3 pt-2 border-t border-[var(--border)] text-xs text-[var(--text-secondary)]">
          <span>Open Interest: <span className="text-[var(--text-primary)] font-mono">{parseFloat(book.stats.openInterest || 0).toLocaleString()}</span></span>
          {book.stats.closePx && <span>Close: <span className="font-mono">{formatPrice(book.stats.closePx)}</span></span>}
          <span>State: <span className={`font-mono ${book.state === 'MARKET_STATE_OPEN' ? 'text-green-400' : 'text-yellow-400'}`}>
            {(book.state || '').replace('MARKET_STATE_', '')}
          </span></span>
        </div>
      )}
    </div>
  )
}

// ── Market Row (clickable → expands to show order book) ─────────────
function MarketRow({ market, bbo, prevBbo }) {
  const [expanded, setExpanded] = useState(false)
  const [book, setBook] = useState(null)
  const [bookLoading, setBookLoading] = useState(false)
  const bookRef = useRef(null)

  const sides = market.marketSides || []
  const longSide = sides.find(s => s.long) || sides[0]
  const longTeam = longSide?.team

  // Fetch order book when expanded
  useEffect(() => {
    if (!expanded || !market.slug) return
    let cancelled = false
    const fetchBook = async () => {
      setBookLoading(true)
      try {
        const r = await fetch(`${GATEWAY}/v1/markets/${market.slug}/book`)
        const d = await r.json()
        if (!cancelled) setBook(d.marketData || d)
      } catch {} finally {
        if (!cancelled) setBookLoading(false)
      }
    }
    fetchBook()
    // Auto-refresh book while expanded
    const iv = setInterval(fetchBook, REFRESH_MS)
    return () => { cancelled = true; clearInterval(iv) }
  }, [expanded, market.slug])

  return (
    <>
      <tr
        className="border-b border-[var(--border)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer select-none"
        onClick={() => setExpanded(e => !e)}
      >
        <td className="px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] transition-transform ${expanded ? 'rotate-90' : ''}`}>▶</span>
            <SportBadge slug={market.slug} />
            {market._live && <LiveDot />}
            <span className="text-sm font-medium truncate max-w-[300px]">{market.question}</span>
          </div>
          {market._score && (
            <div className="text-xs text-[var(--text-secondary)] mt-0.5 ml-16">
              {market._score} {market._period && `• ${market._period}`}
            </div>
          )}
        </td>
        <td className="px-3 py-2.5 text-center">
          <div className="flex items-center justify-center gap-1.5">
            {longTeam?.logo && <img src={longTeam.logo} className="w-5 h-5 rounded-full" alt="" />}
            <span className="text-sm">{longSide?.description || 'YES'}</span>
          </div>
        </td>
        <td className="px-3 py-2.5 text-center font-mono text-green-400">
          <PriceCell value={bbo?.bestBid} prevValue={prevBbo?.bestBid} />
        </td>
        <td className="px-3 py-2.5 text-center font-mono text-red-400">
          <PriceCell value={bbo?.bestAsk} prevValue={prevBbo?.bestAsk} />
        </td>
        <td className="px-3 py-2.5 text-center font-mono text-cyan-400">
          <PriceCell value={bbo?.currentPx} prevValue={prevBbo?.currentPx} />
        </td>
        <td className="px-3 py-2.5 text-center text-xs text-[var(--text-secondary)]">
          {formatUSD(market.volumeNum || bbo?.sharesTraded)}
        </td>
        <td className="px-3 py-2.5 text-center">
          <span className={`text-xs px-2 py-0.5 rounded-full ${
            market.closed ? 'bg-gray-700 text-gray-400'
            : market._live ? 'bg-green-900/50 text-green-400'
            : 'bg-blue-900/50 text-blue-400'
          }`}>
            {market.closed ? 'Closed' : market._live ? 'LIVE' : 'Open'}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-[var(--bg-primary)]">
          <td colSpan={7}>
            <OrderBook book={book} loading={bookLoading} />
          </td>
        </tr>
      )}
    </>
  )
}

function AccountPanel({ account, positions }) {
  if (!account) return null
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4 mb-6">
      <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
        <span className="text-purple-400">💰</span> Account
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Cash Balance</div>
          <div className="text-xl font-bold text-green-400">
            ${parseFloat(account.cashBalance?.value || 0).toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Buying Power</div>
          <div className="text-xl font-bold text-cyan-400">
            ${parseFloat(account.buyingPower?.value || 0).toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Position Value</div>
          <div className="text-xl font-bold text-purple-400">
            ${parseFloat(account.positionValue?.value || 0).toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-secondary)]">Open Positions</div>
          <div className="text-xl font-bold">{positions?.length || 0}</div>
        </div>
      </div>
      {positions?.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[var(--text-secondary)] text-xs border-b border-[var(--border)]">
                <th className="text-left px-2 py-1">Market</th>
                <th className="text-center px-2 py-1">Side</th>
                <th className="text-center px-2 py-1">Qty</th>
                <th className="text-center px-2 py-1">Avg Price</th>
                <th className="text-center px-2 py-1">Current</th>
                <th className="text-center px-2 py-1">P&L</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((p, i) => {
                const avgPrice = parseFloat(p.averagePrice?.value || 0)
                const curPrice = parseFloat(p.currentPrice?.value || 0)
                const qty = parseFloat(p.quantity || 0)
                const pnl = (curPrice - avgPrice) * qty
                return (
                  <tr key={i} className="border-b border-[var(--border)]/50">
                    <td className="px-2 py-1.5 truncate max-w-[200px]">{p.marketSlug || p.title || '—'}</td>
                    <td className="px-2 py-1.5 text-center">
                      <span className={p.side === 'long' ? 'text-green-400' : 'text-red-400'}>
                        {p.side === 'long' ? 'YES' : 'NO'}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono">{qty.toFixed(0)}</td>
                    <td className="px-2 py-1.5 text-center font-mono">{(avgPrice * 100).toFixed(1)}¢</td>
                    <td className="px-2 py-1.5 text-center font-mono">{(curPrice * 100).toFixed(1)}¢</td>
                    <td className={`px-2 py-1.5 text-center font-mono ${pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FilterBar({ filter, setFilter, sportFilter, setSportFilter, sports }) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      <button
        onClick={() => setFilter('all')}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
          filter === 'all' ? 'bg-blue-600 text-white' : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white'
        }`}
      >All Markets</button>
      <button
        onClick={() => setFilter('live')}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
          filter === 'live' ? 'bg-green-600 text-white' : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white'
        }`}
      >🔴 Live</button>
      <button
        onClick={() => setFilter('open')}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
          filter === 'open' ? 'bg-cyan-600 text-white' : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white'
        }`}
      >Open</button>
      <div className="h-6 w-px bg-[var(--border)] self-center mx-1" />
      {sports.map(s => (
        <button
          key={s}
          onClick={() => setSportFilter(sportFilter === s ? null : s)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            sportFilter === s ? 'bg-purple-600 text-white' : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white'
          }`}
        >{s}</button>
      ))}
    </div>
  )
}

export default function App() {
  const [markets, setMarkets] = useState([])
  const [bbos, setBbos] = useState({})
  const [prevBbos, setPrevBbos] = useState({})
  const [account, setAccount] = useState(null)
  const [positions, setPositions] = useState([])
  const [filter, setFilter] = useState('all')
  const [sportFilter, setSportFilter] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [error, setError] = useState(null)
  const refreshRef = useRef(null)
  const bbosRef = useRef({})

  const fetchData = useCallback(async () => {
    try {
      // Fetch active events (includes live game state)
      const evRes = await fetch(`${GATEWAY}/v1/events?active=true&closed=false&limit=100`)
      const evData = await evRes.json()
      const evts = evData.events || []

      // Extract all markets from events, annotate with live state
      const allMarkets = []
      for (const ev of evts) {
        for (const m of (ev.markets || [])) {
          m._live = ev.live
          m._score = ev.score
          m._period = ev.period
          m._gameStart = ev.startTime
          allMarkets.push(m)
        }
      }

      // Also fetch standalone markets
      const mkRes = await fetch(`${GATEWAY}/v1/markets?active=true&closed=false&limit=50`)
      const mkData = await mkRes.json()
      const existingSlugs = new Set(allMarkets.map(m => m.slug))
      for (const m of (mkData.markets || [])) {
        if (!existingSlugs.has(m.slug)) allMarkets.push(m)
      }

      setMarkets(allMarkets)

      // Fetch BBOs in parallel batches of 10
      const bboResults = {}
      const slugs = allMarkets.map(m => m.slug).filter(Boolean)
      const chunks = []
      for (let i = 0; i < slugs.length; i += 10) chunks.push(slugs.slice(i, i + 10))

      for (const chunk of chunks) {
        const results = await Promise.allSettled(
          chunk.map(slug =>
            fetch(`${GATEWAY}/v1/markets/${slug}/bbo`)
              .then(r => r.json())
              .then(d => ({ slug, data: d.marketData || d.marketDataLite || d }))
          )
        )
        for (const r of results) {
          if (r.status === 'fulfilled') bboResults[r.value.slug] = r.value.data
        }
      }

      setPrevBbos({ ...bbosRef.current })
      setBbos(bboResults)
      bbosRef.current = bboResults
      setLastUpdate(new Date())
      setError(null)

      // Account data (via proxy — only works on Vercel with env vars set)
      try {
        const accRes = await fetch('/api/account')
        if (accRes.ok) setAccount(await accRes.json())
      } catch {}
      try {
        const posRes = await fetch('/api/positions')
        if (posRes.ok) {
          const posData = await posRes.json()
          setPositions(posData.positions || [])
        }
      } catch {}

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    refreshRef.current = setInterval(fetchData, REFRESH_MS)
    return () => clearInterval(refreshRef.current)
  }, [fetchData])

  const sports = [...new Set(markets.map(m => getSport(m.slug)))].sort()

  const filtered = markets.filter(m => {
    if (filter === 'live' && !m._live) return false
    if (filter === 'open' && m.closed) return false
    if (sportFilter && getSport(m.slug) !== sportFilter) return false
    return true
  }).sort((a, b) => {
    if (a._live && !b._live) return -1
    if (!a._live && b._live) return 1
    return 0
  })

  const liveCount = markets.filter(m => m._live).length

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <span className="text-3xl">📊</span>
            Polymarket US Dashboard
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {markets.length} markets • {liveCount} live
            {lastUpdate && ` • Updated ${lastUpdate.toLocaleTimeString()}`}
          </p>
        </div>
        <button
          onClick={fetchData}
          className="bg-[var(--bg-card)] border border-[var(--border)] px-4 py-2 rounded-lg text-sm hover:bg-[var(--bg-secondary)] transition"
        >↻ Refresh</button>
      </div>

      {error && (
        <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 mb-4 text-sm text-red-400">{error}</div>
      )}

      <AccountPanel account={account} positions={positions} />

      <FilterBar filter={filter} setFilter={setFilter} sportFilter={sportFilter} setSportFilter={setSportFilter} sports={sports} />

      <div className="bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-[var(--text-secondary)]">
            <div className="animate-spin w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full mr-3" />
            Loading markets...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs uppercase tracking-wider">
                  <th className="text-left px-3 py-3">Market</th>
                  <th className="text-center px-3 py-3">Favorite</th>
                  <th className="text-center px-3 py-3">Best Bid</th>
                  <th className="text-center px-3 py-3">Best Ask</th>
                  <th className="text-center px-3 py-3">Mid Price</th>
                  <th className="text-center px-3 py-3">Volume</th>
                  <th className="text-center px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(m => (
                  <MarketRow key={m.slug} market={m} bbo={bbos[m.slug] || {}} prevBbo={prevBbos[m.slug] || {}} />
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-8 text-[var(--text-secondary)]">No markets match filter</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="text-center text-xs text-[var(--text-secondary)] mt-4">
        Click any row for full order book depth • Auto-refreshes every {REFRESH_MS / 1000}s
      </div>
    </div>
  )
}
