import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  LayoutDashboard, ReceiptText, ShoppingCart, Wallet, Package, Users,
  ChartNoAxesCombined, Settings, Plus, Search, Download, Bell, Menu, X, FileText, Percent,
  Trash2, Boxes, TrendingUp, ArrowUpRight, IndianRupee, MoreHorizontal,
  CircleAlert, FileDown, RotateCcw, ChevronRight, House, ScanLine, CirclePlus, Mail
} from 'lucide-react'

const STORAGE_KEY = 'hisaabpro-v1'
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null
const blankData = {
  sales: [], purchases: [], expenses: [],
  products: [], customers: [], businessName: 'My Business'
}
const readStore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return saved && typeof saved === 'object' ? { ...blankData, ...saved } : blankData
  } catch { return blankData }
}
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0)
const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const nav = [
  ['Overview', LayoutDashboard], ['Sales', ReceiptText], ['Purchases', ShoppingCart],
  ['Expenses', Wallet], ['Products & Stock', Package], ['Customers', Users],
  ['Reports', ChartNoAxesCombined], ['GST Reports', Percent], ['Settings', Settings]
]
const formTitle = { sales: 'New sale', purchases: 'New purchase', expenses: 'New expense', product: 'Add product', customer: 'Add customer', stock: 'Adjust stock' }

export default function App() {
  const [data, setData] = useState(readStore)
  const [page, setPage] = useState('Overview')
  const [showForm, setShowForm] = useState(false)
  const [formType, setFormType] = useState('sales')
  const [query, setQuery] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [emailSale, setEmailSale] = useState(null)
  const [emailRecipient, setEmailRecipient] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)

  useEffect(() => {
    const applyCloudUpdate = event => {
      const incoming = event.detail
      if (!incoming || typeof incoming !== 'object') return
      setData(current => JSON.stringify(current) === JSON.stringify(incoming) ? current : incoming)
    }
    window.addEventListener('hisaabpro:cloud-updated', applyCloudUpdate)
    return () => window.removeEventListener('hisaabpro:cloud-updated', applyCloudUpdate)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); window.dispatchEvent(new CustomEvent('hisaabpro:data-updated', { detail: data })) } catch { setNotice('Storage is full. Export a backup and clear old data.') }
  }, [data])

  const salesTotal = data.sales.reduce((s, x) => s + Number(x.amount || 0), 0)
  const purchaseTotal = data.purchases.reduce((s, x) => s + Number(x.amount || 0), 0)
  const expenseTotal = data.expenses.reduce((s, x) => s + Number(x.amount || 0), 0)
  const costTotal = data.sales.reduce((s, x) => s + Number(x.cost || 0), 0)
  const profit = salesTotal - costTotal - expenseTotal
  const stockValue = data.products.reduce((s, p) => s + Number(p.cost || 0) * Number(p.stock || 0), 0)
  const lowProducts = data.products.filter(p => Number(p.stock) <= 5)
  const lowStock = lowProducts.length
  const units = data.products.reduce((s, p) => s + Number(p.stock || 0), 0)

  const openForm = type => { setFormType(type); setShowForm(true); setMoreOpen(false); setNotificationsOpen(false) }
  const flash = msg => { setNotice(msg); window.clearTimeout(window.__hpToast); window.__hpToast = window.setTimeout(() => setNotice(''), 2600) }
  const go = next => { setPage(next); setMobileNav(false); setMoreOpen(false); setNotificationsOpen(false); setQuery('') }
  const removeItem = (key, id) => {
    if (!window.confirm('Delete this record? This cannot be undone.')) return
    setData(d => ({ ...d, [key]: d[key].filter(x => x.id !== id) }))
    flash('Record deleted')
  }

  const addRecord = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const productId = Number(f.get('productId')) || 0
    const qty = Math.max(1, Number(f.get('qty')) || 1)
    const product = data.products.find(p => p.id === productId)
    const amount = Number(f.get('amount'))
    const record = {
      id: Date.now(), date: f.get('date') || today(),
      name: String(f.get('name') || '').trim() || (product ? product.name : ''),
      amount, note: String(f.get('note') || '').trim(),
      productId: productId || null, qty,
      gstRate: Number(f.get('gstRate')) || 0
    }
    if (!record.name || !Number.isFinite(amount) || amount <= 0) { flash('Please enter a valid name and amount'); return }
    if (formType === 'sales') {
      if (product && Number(product.stock) < qty) { flash('Not enough stock available'); return }
      record.cost = product ? Number(product.cost || 0) * qty : Math.max(0, Number(f.get('cost')) || 0)
      setData(d => ({
        ...d, sales: [record, ...d.sales],
        products: product ? d.products.map(p => p.id === productId ? { ...p, stock: Number(p.stock) - qty } : p) : d.products
      }))
    } else if (formType === 'purchases') {
      record.cost = amount
      setData(d => ({
        ...d, purchases: [record, ...d.purchases],
        products: product ? d.products.map(p => p.id === productId ? { ...p, stock: Number(p.stock) + qty, cost: amount / qty } : p) : d.products
      }))
    } else {
      setData(d => ({ ...d, expenses: [record, ...d.expenses] }))
    }
    setShowForm(false)
    flash(formType === 'sales' && product ? 'Sale saved · stock reduced' : formType === 'purchases' && product ? 'Purchase saved · stock updated' : 'Entry saved on this device')
  }

  const printInvoice = sale => {
    const gst = Number(sale.amount || 0) * Number(sale.gstRate || 0) / 100
    const total = Number(sale.amount || 0) + gst
    const w = window.open('', '_blank', 'width=800,height=900')
    if (!w) { flash('Allow pop-ups to print the invoice'); return }
    w.document.write(`<!doctype html><html><head><title>Invoice ${escapeHtml(sale.id)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px Arial,sans-serif;color:#172437;padding:36px;max-width:760px;margin:auto}h1{margin:0;color:#159b76}.muted{color:#667487}.head{display:flex;justify-content:space-between;border-bottom:2px solid #159b76;padding-bottom:18px}.box{margin:24px 0;padding:14px;background:#f5f8fa;border-radius:8px}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:13px;border-bottom:1px solid #e5ebef;text-align:left}.right{text-align:right}.total{font-size:20px;font-weight:bold}.print{padding:10px 16px;background:#159b76;color:white;border:0;border-radius:8px}@media print{.print{display:none}body{padding:0}}</style></head><body><div class="head"><div><h1>HisaabPro</h1><p class="muted">BUSINESS INVOICE</p></div><div><b>Invoice #${escapeHtml(sale.id)}</b><p>${escapeHtml(sale.date)}</p></div></div><div class="box"><b>Bill to</b><p>${escapeHtml(sale.name)}</p></div><table><thead><tr><th>Description</th><th class="right">Taxable value</th></tr></thead><tbody><tr><td>${escapeHtml(sale.note || 'Business sale')}</td><td class="right">${money(sale.amount)}</td></tr></tbody></table><table><tbody><tr><td>GST (${Number(sale.gstRate || 0)}%)</td><td class="right">${money(gst)}</td></tr><tr class="total"><td>Grand total</td><td class="right">${money(total)}</td></tr></tbody></table><p class="muted">This is a generated sales invoice draft. Add verified business GSTIN, address and invoice numbering before using it as a tax invoice.</p><button class="print" onclick="window.print()">Print / Save PDF</button></body></html>`)
    w.document.close()
    w.focus()
  }
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
  const outputGst = data.sales.reduce((sum, row) => sum + Number(row.amount || 0) * Number(row.gstRate || 0) / 100, 0)
  const inputGst = data.purchases.reduce((sum, row) => sum + Number(row.amount || 0) * Number(row.gstRate || 0) / 100, 0)
  const gstPayable = outputGst - inputGst

  const addProduct = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const p = { id: Date.now(), name: String(f.get('name') || '').trim(), sku: String(f.get('sku') || '').trim(), price: Number(f.get('price')) || 0, cost: Number(f.get('cost')) || 0, stock: Number(f.get('stock')) || 0 }
    if (!p.name || p.price < 0 || p.cost < 0 || p.stock < 0) { flash('Check the product details'); return }
    setData(d => ({ ...d, products: [p, ...d.products] }))
    setShowForm(false); flash('Product added')
  }
  const addCustomer = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const c = { id: Date.now(), name: String(f.get('name') || '').trim(), phone: String(f.get('phone') || '').trim(), email: String(f.get('email') || '').trim(), due: Number(f.get('due')) || 0 }
    if (!c.name || c.due < 0) { flash('Enter a valid customer name and due'); return }
    setData(d => ({ ...d, customers: [c, ...d.customers] }))
    setShowForm(false); flash('Customer added')
  }
  const adjustStock = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const id = Number(f.get('productId'))
    const change = Number(f.get('change'))
    const product = data.products.find(p => p.id === id)
    if (!product || !Number.isFinite(change) || change === 0 || Number(product.stock) + change < 0) { flash('Check the stock adjustment'); return }
    setData(d => ({ ...d, products: d.products.map(p => p.id === id ? { ...p, stock: Number(p.stock) + change } : p) }))
    setShowForm(false); flash('Stock updated')
  }

  const exportCsv = () => {
    const rows = [['Type','Date','Name','Amount before GST','GST rate %','GST amount','Cost','Quantity','Note']]
    for (const [key, label] of [['sales','Sale'],['purchases','Purchase'],['expenses','Expense']]) {
      data[key].forEach(x => rows.push([label,x.date,x.name,x.amount,x.gstRate || 0,Number(x.amount || 0) * Number(x.gstRate || 0) / 100,x.cost || '',x.qty || '',x.note || '']))
    }
    const csvCell = value => {
      const text = String(value ?? '')
      const safe = /^[=+@-]/.test(text.trimStart()) ? "'" + text : text
      return '"' + safe.replaceAll('"', '""') + '"'
    }
    const csv = rows.map(r => r.map(csvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'hisaabpro-transactions.csv'; a.click(); URL.revokeObjectURL(url)
    flash('CSV export downloaded')
  }
  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'hisaabpro-backup.json'; a.click(); URL.revokeObjectURL(url)
    flash('Backup downloaded')
  }
  const importBackup = e => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { flash('Backup file is too large (maximum 10 MB)'); e.target.value = ''; return }
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (!parsed || !['sales','purchases','expenses','products','customers'].every(key => Array.isArray(parsed[key]))) throw new Error('Invalid backup')
        if (!window.confirm('Replace the current data with this backup?')) return
        setData({ ...blankData, ...parsed }); flash('Backup restored')
      } catch { flash('Could not read this backup file') }
      e.target.value = ''
    }
    reader.readAsText(file)
  }
  const sendInvoiceEmail = async () => {
    if (!emailSale || !supabase) { flash('Email service is not configured'); return }
    const recipient = emailRecipient.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) { flash('Enter a valid customer email address'); return }
    setEmailBusy(true)
    try {
      const { data: result, error } = await supabase.functions.invoke('send-business-email', {
        body: {
          type: 'invoice', recipientEmail: recipient, recipientName: emailSale.name,
          businessName: (data.businessName || 'My Business').trim().slice(0, 120), invoiceNumber: String(emailSale.id),
          amount: Number(emailSale.amount || 0), message: emailSale.note || 'Thank you for your business.',
          items: [{ description: emailSale.note || emailSale.name || 'Business sale', quantity: Number(emailSale.qty || 1), total: Number(emailSale.amount || 0) }]
        }
      })
      if (error) throw error
      if (!result?.sent) throw new Error(result?.error || 'Email was not accepted')
      setEmailSale(null); setEmailRecipient(''); flash('Invoice email accepted by provider')
    } catch (error) {
      flash(error?.message || 'Could not send invoice email')
    } finally { setEmailBusy(false) }
  }

  const clearData = () => {
    if (!window.confirm('Clear all HisaabPro records on this device? Export a backup first if needed.')) return
    setData({ sales: [], purchases: [], expenses: [], products: [], customers: [] })
    flash('Local records cleared')
  }

  const transactions = useMemo(() => [
    ...data.sales.map(x => ({ ...x, type: 'Sale', key: 'sales' })),
    ...data.purchases.map(x => ({ ...x, type: 'Purchase', key: 'purchases' })),
    ...data.expenses.map(x => ({ ...x, type: 'Expense', key: 'expenses' }))
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), [data])
  const filteredTransactions = transactions.filter(x => (x.name + ' ' + x.type + ' ' + x.date).toLowerCase().includes(query.toLowerCase()))
  const pageTransactions = filteredTransactions.filter(x =>
    page === 'Sales' ? x.key === 'sales' : page === 'Purchases' ? x.key === 'purchases' : page === 'Expenses' ? x.key === 'expenses' : true
  )
  const addForPage = () => openForm(page === 'Sales' ? 'sales' : page === 'Purchases' ? 'purchases' : page === 'Expenses' ? 'expenses' : 'sales')
  const monthlyRows = Array.from({ length: 6 }, (_, index) => {
    const month = new Date()
    month.setDate(1)
    month.setMonth(month.getMonth() - (5 - index))
    const key = month.getFullYear() + '-' + String(month.getMonth() + 1).padStart(2, '0')
    const sales = data.sales.filter(x => String(x.date || '').startsWith(key))
    const expenses = data.expenses.filter(x => String(x.date || '').startsWith(key))
    const revenue = sales.reduce((sum, x) => sum + Number(x.amount || 0), 0)
    const cost = sales.reduce((sum, x) => sum + Number(x.cost || 0), 0)
    const spending = expenses.reduce((sum, x) => sum + Number(x.amount || 0), 0)
    return { label: month.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }), revenue, cost, expenses: spending, profit: revenue - cost - spending }
  })

  return <div className="app-shell">
    <aside className={mobileNav ? 'sidebar open' : 'sidebar'}>
      <div className="brand"><div className="brand-mark">H</div><div><b>Hisaab<span>Pro</span></b><small>BUSINESS MANAGER</small></div><button className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={19}/></button></div>
      <button className="workspace" onClick={() => go('Settings')}><div className="workspace-icon">S</div><div><b>My Business</b><small>India · INR ₹</small></div><span className="dot"/></button>
      <div className="nav-label">YOUR WORKSPACE</div>
      <nav>{nav.map(([label, Icon]) => <button key={label} className={page === label ? 'nav-item active' : 'nav-item'} onClick={() => go(label)}><Icon size={18}/><span>{label}</span>{label === 'Products & Stock' && lowStock > 0 && <em>{lowStock}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><b>Small steps. Clear books.</b><p>Record every sale, purchase and expense to understand your business.</p></div><div className="profile"><div className="avatar">HP</div><div><b>Business owner</b><small>Local device account</small></div><button onClick={() => go('Settings')} aria-label="Open settings"><MoreHorizontal size={18}/></button></div></div>
    </aside>
    {mobileNav && <button className="scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}

    <main className="main-area">
      <header className="topbar">
        <button className="menu-btn" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu/></button>
        <div className="crumb">Workspace <span>/</span> <b>{page}</b></div>
        <div className="top-actions">
          {showSearch && <input className="top-search" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transactions..."/>}
          <button className="icon-btn" onClick={() => { setShowSearch(v => !v); setQuery('') }} aria-label="Search"><Search size={18}/></button>
          <button className="icon-btn notification-trigger" onClick={() => setNotificationsOpen(v => !v)} aria-label="Notifications"><Bell size={18}/>{lowStock > 0 && <i/>}</button>
          <button className="avatar small avatar-button" onClick={() => go('Settings')} aria-label="Business settings">HP</button>
        </div>
        {notificationsOpen && <div className="notification-pop"><div className="notification-head"><b>Notifications</b><button onClick={() => setNotificationsOpen(false)}><X size={16}/></button></div>{lowProducts.length ? lowProducts.map(p => <div className="notification-item" key={p.id}><CircleAlert size={17}/><span><b>{p.name}</b><small>Only {p.stock} units left in stock</small></span></div>) : <div className="notification-empty">You're all caught up. No low-stock alerts.</div>}<button className="notification-link" onClick={() => go('Products & Stock')}>View stock <ChevronRight size={15}/></button></div>}
      </header>

      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">{page === 'Overview' ? 'YOUR BUSINESS AT A GLANCE' : 'HISAABPRO WORKSPACE'}</div><h1>{page === 'Overview' ? 'Good business starts with clarity.' : page}</h1><p>{page === 'Overview' ? 'A clearer view of your business, every day.' : page === 'Reports' ? 'Understand your business performance at a glance.' : 'Everything organised in one simple place.'}</p></div><div className="heading-actions"><button className="btn secondary" onClick={exportCsv}><Download size={16}/> Export</button><button className="btn primary" onClick={addForPage}><Plus size={17}/> Add entry</button></div></div>

        {page === 'Overview' && <>
          <div className="welcome-strip"><div className="welcome-symbol">✦</div><div><b>Your business, in one view</b><span>Here's your latest snapshot. Add records to keep it up to date.</span></div><button onClick={() => openForm('sales')}>Record a sale <ArrowUpRight size={15}/></button></div>
          <div className="stats-grid">
            <Stat label="Total sales" value={money(salesTotal)} icon={TrendingUp} tone="green" sub={data.sales.length + ' recorded sales'}/>
            <Stat label="Purchases" value={money(purchaseTotal)} icon={ShoppingCart} tone="blue" sub={data.purchases.length + ' purchase entries'}/>
            <Stat label="Expenses" value={money(expenseTotal)} icon={Wallet} tone="orange" sub={data.expenses.length + ' expense entries'}/>
            <Stat label="Estimated net profit" value={money(profit)} icon={IndianRupee} tone="purple" sub="Sales − cost of goods − expenses"/>
          </div>
          <div className="quick-actions">
            <button onClick={() => openForm('sales')}><span className="quick-icon sale"><ReceiptText size={18}/></span><b>New sale</b><small>Record income</small></button>
            <button onClick={() => openForm('purchases')}><span className="quick-icon purchase"><ShoppingCart size={18}/></span><b>New purchase</b><small>Add stock</small></button>
            <button onClick={() => openForm('expenses')}><span className="quick-icon expense"><Wallet size={18}/></span><b>Add expense</b><small>Track spending</small></button>
            <button onClick={() => openForm('product')}><span className="quick-icon product"><Package size={18}/></span><b>Add product</b><small>Manage items</small></button>
          </div>
          <div className="overview-grid">
            <section className="panel performance"><div className="panel-head"><div><h2>Business performance</h2><p>Your recorded totals so far</p></div><span className="period">All time</span></div><div className="profit-banner"><div><small>ESTIMATED NET PROFIT</small><strong>{money(profit)}</strong><span className={profit >= 0 ? 'positive' : 'negative'}>{profit >= 0 ? 'Positive balance' : 'Currently negative'}</span></div><div className="profit-art"><ChartNoAxesCombined size={42}/></div></div><div className="bar-list"><Bar label="Sales" value={salesTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="green"/><Bar label="Purchases" value={purchaseTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="blue"/><Bar label="Expenses" value={expenseTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="orange"/></div></section>
            <section className="panel stock-panel"><div className="panel-head"><div><h2>Stock summary</h2><p>Current inventory snapshot</p></div><div className="round-icon"><Boxes size={18}/></div></div><div className="stock-value">{money(stockValue)}<small>Estimated stock value at cost</small></div><div className="stock-foot"><div><b>{data.products.length}</b><span>Products</span></div><div><b>{units}</b><span>Units in stock</span></div><div><b className={lowStock ? 'warning-text' : ''}>{lowStock}</b><span>Low stock</span></div></div><button className="stock-link" onClick={() => go('Products & Stock')}>Manage inventory <ChevronRight size={15}/></button></section>
          </div>
          <section className="panel recent-panel"><div className="panel-head"><div><h2>Recent activity</h2><p>Your latest business entries</p></div><button className="text-btn" onClick={() => go('Reports')}>View reports <ArrowUpRight size={15}/></button></div><TransactionTable rows={transactions.slice(0,5)} onDelete={removeItem} onInvoice={printInvoice} onEmail={sale => { const customer = data.customers.find(c => c.name.trim().toLowerCase() === sale.name.trim().toLowerCase()); setEmailSale(sale); setEmailRecipient(customer?.email || '') }}/></section>
        </>}

        {['Sales','Purchases','Expenses'].includes(page) && <section className="panel list-panel"><div className="panel-head"><div><h2>{page} records</h2><p>{pageTransactions.length} matching entries</p></div><div className="searchbox"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search records"/></div></div><TransactionTable rows={pageTransactions} onDelete={removeItem} onInvoice={printInvoice} onEmail={sale => { const customer = data.customers.find(c => c.name.trim().toLowerCase() === sale.name.trim().toLowerCase()); setEmailSale(sale); setEmailRecipient(customer?.email || '') }}/></section>}

        {page === 'Products & Stock' && <section className="panel list-panel"><div className="panel-head"><div><h2>Product catalogue</h2><p>{data.products.length} products · {units} units available</p></div><div className="panel-actions"><button className="btn secondary" onClick={() => openForm('stock')}><RotateCcw size={15}/> Adjust stock</button><button className="btn primary" onClick={() => openForm('product')}><Plus size={16}/> Add product</button></div></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>SKU</th><th>SELLING PRICE</th><th>COST PRICE</th><th>STOCK</th><th>ACTION</th></tr></thead><tbody>{data.products.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>{p.sku || '—'}</td><td>{money(p.price)}</td><td>{money(p.cost)}</td><td><span className={p.stock <= 5 ? 'stock-low' : 'stock-ok'}>{p.stock} units</span></td><td><button className="delete-btn" onClick={() => removeItem('products',p.id)} aria-label={'Delete ' + p.name}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!data.products.length && <Empty text="No products yet. Add your first product to start tracking stock."/>}</div></section>}

        {page === 'Customers' && <section className="panel list-panel"><div className="panel-head"><div><h2>Customers</h2><p>Keep customer details together</p></div><button className="btn primary" onClick={() => openForm('customer')}><Plus size={16}/> Add customer</button></div><div className="table-wrap"><table><thead><tr><th>NAME</th><th>PHONE</th><th>EMAIL</th><th>OUTSTANDING DUE</th><th>ACTION</th></tr></thead><tbody>{data.customers.map(c=><tr key={c.id}><td><b>{c.name}</b></td><td>{c.phone || '—'}</td><td>{c.email || '—'}</td><td>{money(c.due)}</td><td><button className="delete-btn" onClick={() => removeItem('customers',c.id)} aria-label={'Delete ' + c.name}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!data.customers.length && <Empty text="No customers added yet."/>}</div></section>}

        {page === 'Reports' && <><div className="stats-grid"><Stat label="Revenue" value={money(salesTotal)} icon={TrendingUp} tone="green" sub="Total recorded sales"/><Stat label="Cost of goods" value={money(costTotal)} icon={Boxes} tone="blue" sub="Cost attached to sales"/><Stat label="Expenses" value={money(expenseTotal)} icon={Wallet} tone="orange" sub="Operating expenses"/><Stat label="Estimated net profit" value={money(profit)} icon={IndianRupee} tone="purple" sub="Revenue − costs − expenses"/></div><section className="panel report-panel monthly-report"><div className="panel-head"><div><h2>Monthly profit analytics</h2><p>Last six calendar months · based on recorded sales, sale costs and expenses</p></div></div><div className="table-wrap"><table><thead><tr><th>MONTH</th><th>REVENUE</th><th>SALE COST</th><th>EXPENSES</th><th>EST. PROFIT</th></tr></thead><tbody>{monthlyRows.map(row => <tr key={row.label}><td><b>{row.label}</b></td><td>{money(row.revenue)}</td><td>{money(row.cost)}</td><td>{money(row.expenses)}</td><td className="amount-cell">{money(row.profit)}</td></tr>)}</tbody></table></div></section><section className="panel report-panel"><div className="panel-head"><div><h2>Transaction summary</h2><p>All recorded activity · all time</p></div><button className="btn secondary" onClick={exportCsv}><FileDown size={15}/> Download CSV</button></div><TransactionTable rows={transactions} onDelete={removeItem} onInvoice={printInvoice} onEmail={sale => { const customer = data.customers.find(c => c.name.trim().toLowerCase() === sale.name.trim().toLowerCase()); setEmailSale(sale); setEmailRecipient(customer?.email || '') }}/></section></>}

        {page === 'GST Reports' && <>
          <div className="stats-grid"><Stat label="Output GST · Sales" value={money(outputGst)} icon={Percent} tone="green" sub="Calculated from sales GST rates"/><Stat label="Input GST · Purchases" value={money(inputGst)} icon={ShoppingCart} tone="blue" sub="Calculated from purchase GST rates"/><Stat label="Estimated GST balance" value={money(gstPayable)} icon={IndianRupee} tone="purple" sub={gstPayable >= 0 ? 'Output GST minus input GST' : 'Input GST is higher'}/><Stat label="GST-tagged records" value={data.sales.filter(x=>x.gstRate).length + data.purchases.filter(x=>x.gstRate).length} icon={FileText} tone="orange" sub="Sales and purchases with a rate"/></div>
          <section className="panel report-panel"><div className="panel-head"><div><h2>GST summary</h2><p>Tax estimate based on GST rates entered in each record</p></div><button className="btn secondary" onClick={exportCsv}><FileDown size={15}/> Export transactions</button></div><div className="gst-note"><b>Important:</b> This is an estimate, not a GST return. Older records without a GST rate count as 0%. Verify tax classification, place of supply, credit eligibility and return figures with a qualified accountant before filing.</div><div className="gst-breakdown"><div><span>Taxable sales</span><b>{money(salesTotal)}</b></div><div><span>Taxable purchases</span><b>{money(purchaseTotal)}</b></div><div><span>Estimated net GST</span><b>{money(gstPayable)}</b></div></div></section>
        </>}

        {page === 'Settings' && <section className="panel settings-panel"><div className="settings-title"><div className="settings-mark">H</div><div><h2>Business settings</h2><p>Manage your HisaabPro data and preferences</p></div></div><div className="setting-row"><div><b>Currency</b><small>Indian Rupee (INR ₹)</small></div><span className="setting-value">INR ₹</span></div><div className="setting-row"><div><b>Business name</b><small>Shown on customer invoice emails</small></div><input className="setting-input" aria-label="Business name" maxLength={120} value={data.businessName || 'My Business'} onChange={e => setData(d => ({ ...d, businessName: e.target.value }))}/></div><div className="setting-row"><div><b>Storage</b><small>Local cache on this device · cloud sync when account is configured</small></div><span className="status-local">Local cache</span></div><div className="setting-row"><div><b>Export transaction report</b><small>Download sales, purchases and expenses as CSV</small></div><button className="btn secondary" onClick={exportCsv}><Download size={15}/> Export CSV</button></div><div className="setting-row"><div><b>Backup all data</b><small>Save a restorable JSON copy of your records</small></div><button className="btn secondary" onClick={exportBackup}><FileDown size={15}/> Backup</button></div><div className="setting-row"><div><b>Restore backup</b><small>Replace current local data with a saved backup</small></div><label className="btn secondary file-button"><RotateCcw size={15}/> Choose file<input type="file" accept="application/json,.json" onChange={importBackup}/></label></div><div className="setting-row danger-row"><div><b>Clear local data</b><small>Delete all records stored on this device</small></div><button className="btn danger" onClick={clearData}><Trash2 size={15}/> Clear data</button></div><div className="notice-box"><b>Important:</b> Cloud sync requires the Supabase setup and a signed-in account. GST figures are estimates, not tax returns. Invoice drafts still need verified business details and tax validation before statutory use. Keep regular backups.</div></section>}

        <footer className="footer">HisaabPro <span>·</span> Simple accounts for growing businesses <span className="footer-right">Version 4.2 · Resilient cloud sync</span></footer>
      </div>
    </main>

    <nav className="mobile-dock" aria-label="Quick navigation">
      <button className={page === 'Overview' ? 'dock-item selected' : 'dock-item'} onClick={() => go('Overview')}><House size={20}/><span>Home</span></button>
      <button className={page === 'Sales' ? 'dock-item selected' : 'dock-item'} onClick={() => go('Sales')}><ReceiptText size={20}/><span>Sales</span></button>
      <button className="dock-add" onClick={() => openForm('sales')} aria-label="Add new sale"><CirclePlus size={29}/></button>
      <button className={page === 'Products & Stock' ? 'dock-item selected' : 'dock-item'} onClick={() => go('Products & Stock')}><Boxes size={20}/><span>Stock</span></button>
      <button className={moreOpen ? 'dock-item selected' : 'dock-item'} onClick={() => setMoreOpen(v => !v)}><MoreHorizontal size={21}/><span>More</span></button>
    </nav>
    {moreOpen && <div className="more-sheet"><div className="more-head"><b>More sections</b><button onClick={() => setMoreOpen(false)}><X size={17}/></button></div>{nav.filter(x => !['Overview','Sales','Products & Stock'].includes(x[0])).map(([label, Icon]) => <button key={label} onClick={() => go(label)}><Icon size={18}/>{label}<ChevronRight size={16}/></button>)}</div>}

    {showForm && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowForm(false)}><div className="modal"><div className="modal-head"><div><div className="eyebrow">HISAABPRO · NEW RECORD</div><h2>{formTitle[formType]}</h2></div><button className="icon-btn" onClick={() => setShowForm(false)} aria-label="Close form"><X size={18}/></button></div>
      {formType === 'product' ? <form onSubmit={addProduct} className="form-grid"><Field label="Product name" name="name" required placeholder="e.g. Cotton shirt"/><Field label="SKU / Code" name="sku" placeholder="Optional"/><Field label="Selling price (₹)" name="price" type="number" required min="0"/><Field label="Cost price (₹)" name="cost" type="number" required min="0"/><Field label="Opening stock (units)" name="stock" type="number" required min="0"/><FormActions close={() => setShowForm(false)} save="Save product"/></form>
      : formType === 'customer' ? <form onSubmit={addCustomer} className="form-grid"><Field label="Customer name" name="name" required/><Field label="Phone number" name="phone" type="tel"/><Field label="Email address" name="email" type="email"/><Field label="Opening due (₹)" name="due" type="number" min="0"/><FormActions close={() => setShowForm(false)} save="Save customer"/></form>
      : formType === 'stock' ? <form onSubmit={adjustStock} className="form-grid"><label className="field full">Select product<select name="productId" required defaultValue=""><option value="" disabled>Choose product</option>{data.products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.stock} in stock</option>)}</select></label><Field label="Stock change (+ add / − remove)" name="change" type="number" required placeholder="e.g. 10 or -2"/><p className="form-hint">Use a positive number to add stock or a negative number to remove it.</p><FormActions close={() => setShowForm(false)} save="Update stock"/></form>
      : <form onSubmit={addRecord} className="form-grid"><Field label={formType === 'sales' ? 'Customer / Sale title' : formType === 'purchases' ? 'Supplier / Purchase title' : 'Expense title'} name="name" placeholder="Enter a name or description"/>{(formType === 'sales' || formType === 'purchases') && <label className="field full">Link product (optional)<select name="productId" defaultValue=""><option value="">No product selected</option>{data.products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.stock} in stock</option>)}</select></label>}{(formType === 'sales' || formType === 'purchases') && <Field label="Quantity (units)" name="qty" type="number" required min="1" defaultValue="1"/>}{(formType === 'sales' || formType === 'purchases') && <label className="field">GST rate<select name="gstRate" defaultValue="0"><option value="0">No GST / not set</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></label>}<Field label="Amount (₹) · before GST" name="amount" type="number" required min="1"/><Field label="Date" name="date" type="date" defaultValue={today()}/>{formType === 'sales' && <Field label="Cost of goods sold (₹)" name="cost" type="number" min="0" placeholder="If no product is linked"/>}<label className="field full">Note (optional)<textarea name="note" rows="2" placeholder="Add a short note"/></label><FormActions close={() => setShowForm(false)} save="Save entry"/></form>}
    </div></div>}
    {emailSale && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && !emailBusy && setEmailSale(null)}><div className="modal"><div className="modal-head"><div><div className="eyebrow">HISAABPRO · CUSTOMER EMAIL</div><h2>Email invoice</h2></div><button className="icon-btn" onClick={() => !emailBusy && setEmailSale(null)} aria-label="Close email form"><X size={18}/></button></div><div className="form-grid"><label className="field full">Recipient email<input type="email" required value={emailRecipient} onChange={e => setEmailRecipient(e.target.value)} placeholder="customer@example.com"/></label><div className="field full"><span>Invoice summary</span><div className="email-summary"><b>{emailSale.name}</b><span>Invoice #{emailSale.id} · {emailSale.date}</span><strong>{money(emailSale.amount)}</strong></div></div><p className="form-hint full">The message will be sent through your configured email provider. Check the recipient and amount before sending.</p><div className="form-actions"><button type="button" className="btn secondary" disabled={emailBusy} onClick={() => setEmailSale(null)}>Cancel</button><button type="button" className="btn primary" disabled={emailBusy || !emailRecipient.trim()} onClick={sendInvoiceEmail}>{emailBusy ? 'Sending…' : 'Send invoice email'}</button></div></div></div></div>}
    {notice && <div className="toast">✓ {notice}</div>}
  </div>
}

function Stat({ label, value, icon: Icon, tone, sub }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={'stat-icon ' + tone}><Icon size={18}/></div></div><strong>{value}</strong><small>{sub}</small></div> }
function Bar({ label, value, max, color }) { return <div className="bar-row"><div><span>{label}</span><b>{money(value)}</b></div><div className="bar-track"><i className={color} style={{ width: (value / max * 100) + '%' }}/></div></div> }
function Field({ label, name, type = 'text', required = false, placeholder = '', defaultValue, min }) { return <label className="field">{label}<input name={name} type={type} required={required} min={min} placeholder={placeholder} defaultValue={defaultValue}/></label> }
function FormActions({ close, save }) { return <div className="form-actions"><button type="button" className="btn secondary" onClick={close}>Cancel</button><button className="btn primary">{save}</button></div> }
function Empty({ text }) { return <div className="empty"><div className="empty-icon"><Boxes size={23}/></div><b>Nothing here yet</b><p>{text}</p></div> }
function TransactionTable({ rows, onDelete, onInvoice, onEmail }) {
  if (!rows.length) return <Empty text="No transactions recorded yet. Add your first entry to see it here."/>
  return <div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>TYPE</th><th>DATE</th><th>AMOUNT</th><th>ACTION</th></tr></thead><tbody>{rows.map(x => <tr key={x.id}><td><b>{x.name}</b><small className="cell-note">{x.note || (x.qty ? x.qty + ' units' : 'Business entry')}</small></td><td><span className={'type-pill ' + x.type.toLowerCase()}>{x.type}</span></td><td>{new Date(x.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td className="amount-cell">{money(x.amount)}</td><td className="table-actions">{x.key === 'sales' && <><button className="invoice-btn" onClick={() => onInvoice?.(x)} aria-label="Generate invoice"><FileText size={15}/></button><button className="invoice-btn" onClick={() => onEmail?.(x)} aria-label="Email invoice"><Mail size={15}/></button></>}<button className="delete-btn" aria-label="Delete entry" onClick={() => onDelete(x.key, x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>
}
