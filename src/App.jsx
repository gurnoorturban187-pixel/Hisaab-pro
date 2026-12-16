import { useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, ReceiptText, ShoppingCart, Wallet, Package, Users, ChartNoAxesCombined, Settings, Plus, Search, Download, Bell, ArrowUpRight, ArrowDownRight, IndianRupee, Menu, X, Trash2, Boxes, TrendingUp } from 'lucide-react'

const seed = {
  sales: [], purchases: [], expenses: [],
  products: [
    { id: 1, name: 'Sample product', sku: 'SKU-001', price: 499, cost: 320, stock: 18 }
  ],
  customers: [{ id: 1, name: 'Walk-in customer', phone: '', due: 0 }]
}
const readStore = () => {
  try { return JSON.parse(localStorage.getItem('hisaabpro-v1')) || seed } catch { return seed }
}
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0)
const today = () => new Date().toISOString().slice(0, 10)
const nav = [
  ['Overview', LayoutDashboard], ['Sales', ReceiptText], ['Purchases', ShoppingCart],
  ['Expenses', Wallet], ['Products & Stock', Package], ['Customers', Users],
  ['Reports', ChartNoAxesCombined], ['Settings', Settings]
]

export default function App() {
  const [data, setData] = useState(readStore)
  const [page, setPage] = useState('Overview')
  const [showForm, setShowForm] = useState(false)
  const [formType, setFormType] = useState('sales')
  const [query, setQuery] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => { localStorage.setItem('hisaabpro-v1', JSON.stringify(data)) }, [data])
  const salesTotal = data.sales.reduce((s, x) => s + Number(x.amount || 0), 0)
  const purchaseTotal = data.purchases.reduce((s, x) => s + Number(x.amount || 0), 0)
  const expenseTotal = data.expenses.reduce((s, x) => s + Number(x.amount || 0), 0)
  const costTotal = data.sales.reduce((s, x) => s + Number(x.cost || 0), 0)
  const profit = salesTotal - costTotal - expenseTotal
  const stockValue = data.products.reduce((s, p) => s + Number(p.cost || 0) * Number(p.stock || 0), 0)
  const lowStock = data.products.filter(p => Number(p.stock) <= 5).length

  const openForm = type => { setFormType(type); setShowForm(true) }
  const addRecord = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const amount = Number(f.get('amount'))
    const record = { id: Date.now(), date: f.get('date') || today(), name: String(f.get('name') || '').trim(), amount, note: String(f.get('note') || '').trim() }
    if (!record.name || !Number.isFinite(amount) || amount <= 0) return
    if (formType === 'sales') {
      record.cost = Math.max(0, Number(f.get('cost')) || 0)
      setData(d => ({ ...d, sales: [record, ...d.sales] }))
    } else if (formType === 'purchases') {
      setData(d => ({ ...d, purchases: [record, ...d.purchases] }))
    } else {
      setData(d => ({ ...d, expenses: [record, ...d.expenses] }))
    }
    setShowForm(false)
    setNotice('Entry saved on this device')
    setTimeout(() => setNotice(''), 2500)
  }
  const addProduct = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const p = { id: Date.now(), name: String(f.get('name')).trim(), sku: String(f.get('sku') || '').trim(), price: Number(f.get('price')) || 0, cost: Number(f.get('cost')) || 0, stock: Number(f.get('stock')) || 0 }
    if (!p.name) return
    setData(d => ({ ...d, products: [p, ...d.products] }))
    setShowForm(false)
  }
  const addCustomer = e => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const c = { id: Date.now(), name: String(f.get('name')).trim(), phone: String(f.get('phone') || ''), due: Number(f.get('due')) || 0 }
    if (!c.name) return
    setData(d => ({ ...d, customers: [c, ...d.customers] }))
    setShowForm(false)
  }
  const removeItem = (key, id) => setData(d => ({ ...d, [key]: d[key].filter(x => x.id !== id) }))
  const exportCsv = () => {
    const rows = [['Type','Date','Name','Amount','Cost','Note'], ...['sales','purchases','expenses'].flatMap(k => data[k].map(x => [k,x.date,x.name,x.amount,x.cost || '',x.note || '']))]
    const csv = rows.map(r => r.map(v => '"' + String(v ?? '').replaceAll('"','""') + '"').join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'hisaabpro-transactions.csv'; a.click(); URL.revokeObjectURL(url)
  }
  const transactions = useMemo(() => [...data.sales.map(x => ({...x,type:'Sale'})), ...data.purchases.map(x => ({...x,type:'Purchase'})), ...data.expenses.map(x => ({...x,type:'Expense'}))].sort((a,b) => b.date.localeCompare(a.date)), [data])
  const filtered = transactions.filter(x => (x.name + x.type + x.date).toLowerCase().includes(query.toLowerCase()))

  const title = page
  return <div className="app-shell">
    <aside className={mobileNav ? 'sidebar open' : 'sidebar'}>
      <div className="brand"><div className="brand-mark">H</div><div><b>Hisaab<span>Pro</span></b><small>BUSINESS MANAGER</small></div><button className="mobile-close" onClick={() => setMobileNav(false)}><X size={19}/></button></div>
      <div className="workspace"><div className="workspace-icon">S</div><div><b>My Business</b><small>India · INR ₹</small></div><span className="dot"/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(([label, Icon]) => <button key={label} className={page === label ? 'nav-item active' : 'nav-item'} onClick={() => { setPage(label); setMobileNav(false) }}><Icon size={18}/><span>{label}</span>{label === 'Products & Stock' && lowStock > 0 && <em>{lowStock}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><b>Keep your books clear</b><p>Record every sale and expense to understand your business.</p></div><div className="profile"><div className="avatar">GS</div><div><b>Business owner</b><small>Local demo account</small></div><span>•••</span></div></div>
    </aside>
    {mobileNav && <button className="scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><button className="menu-btn" onClick={() => setMobileNav(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{title}</b></div><div className="top-actions"><span className="today-pill">{new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</span><button className="icon-btn" aria-label="Notifications"><Bell size={18}/></button><div className="avatar small">GS</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">BUSINESS OVERVIEW</div><h1>{title === 'Overview' ? 'Good business starts with clarity.' : title}</h1><p>{title === 'Overview' ? 'Here’s what’s happening with your business today.' : page === 'Reports' ? 'Understand your business performance at a glance.' : 'Manage your business records in one simple place.'}</p></div><div className="heading-actions"><button className="btn secondary" onClick={exportCsv}><Download size={16}/> Export</button><button className="btn primary" onClick={() => openForm(page === 'Sales' ? 'sales' : page === 'Purchases' ? 'purchases' : page === 'Expenses' ? 'expenses' : 'sales')}><Plus size={17}/> Add entry</button></div></div>
        {page === 'Overview' || page === 'Reports' ? <>
          <div className="stats-grid">
            <Stat label="Total sales" value={money(salesTotal)} icon={TrendingUp} tone="green" sub="Recorded sales"/>
            <Stat label="Purchases" value={money(purchaseTotal)} icon={ShoppingCart} tone="blue" sub="Stock & supplies"/>
            <Stat label="Expenses" value={money(expenseTotal)} icon={Wallet} tone="orange" sub="Business spending"/>
            <Stat label="Estimated net profit" value={money(profit)} icon={IndianRupee} tone="purple" sub="Sales − cost − expenses"/>
          </div>
          <div className="overview-grid">
            <section className="panel performance"><div className="panel-head"><div><h2>Business performance</h2><p>Your recorded totals so far</p></div><span className="period">All time⌄</span></div><div className="profit-banner"><div><small>ESTIMATED NET PROFIT</small><strong>{money(profit)}</strong><span className={profit >= 0 ? 'positive' : 'negative'}>{profit >= 0 ? 'Positive balance' : 'Currently negative'}</span></div><div className="profit-art"><ChartNoAxesCombined size={42}/></div></div><div className="bar-list"><Bar label="Sales" value={salesTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="green"/><Bar label="Purchases" value={purchaseTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="blue"/><Bar label="Expenses" value={expenseTotal} max={Math.max(salesTotal,purchaseTotal,expenseTotal,1)} color="orange"/></div></section>
            <section className="panel stock-panel"><div className="panel-head"><div><h2>Stock summary</h2><p>Current inventory snapshot</p></div><div className="round-icon"><Boxes size={18}/></div></div><div className="stock-value">{money(stockValue)}<small>Estimated stock value at cost</small></div><div className="stock-foot"><div><b>{data.products.length}</b><span>Products</span></div><div><b>{data.products.reduce((s,p)=>s+Number(p.stock||0),0)}</b><span>Units in stock</span></div><div><b className={lowStock ? 'warning-text' : ''}>{lowStock}</b><span>Low stock</span></div></div></section>
          </div>
          <section className="panel recent-panel"><div className="panel-head"><div><h2>Recent transactions</h2><p>Your latest business entries</p></div><button className="text-btn" onClick={() => setPage('Sales')}>View records <ArrowUpRight size={15}/></button></div><TransactionTable rows={transactions.slice(0,6)} onDelete={removeItem}/></section>
        </> : null}
        {['Sales','Purchases','Expenses'].includes(page) && <section className="panel list-panel"><div className="panel-head"><div><h2>{page} records</h2><p>{filtered.length} entries recorded</p></div><div className="searchbox"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search records"/></div></div><TransactionTable rows={filtered.filter(x => x.type.toLowerCase() === page.slice(0,-1).toLowerCase() || (page === 'Sales' && x.type === 'Sale') || (page === 'Purchases' && x.type === 'Purchase') || (page === 'Expenses' && x.type === 'Expense'))} onDelete={removeItem}/></section>}
        {page === 'Products & Stock' && <section className="panel list-panel"><div className="panel-head"><div><h2>Product catalogue</h2><p>Track your items and available stock</p></div><button className="btn primary" onClick={() => openForm('product')}><Plus size={16}/> Add product</button></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>SKU</th><th>SELLING PRICE</th><th>COST PRICE</th><th>STOCK</th><th></th></tr></thead><tbody>{data.products.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>{p.sku || '—'}</td><td>{money(p.price)}</td><td>{money(p.cost)}</td><td><span className={p.stock <= 5 ? 'stock-low' : 'stock-ok'}>{p.stock} units</span></td><td><button className="delete-btn" onClick={()=>removeItem('products',p.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!data.products.length && <Empty text="No products yet. Add your first product to start tracking stock."/>}</div></section>}
        {page === 'Customers' && <section className="panel list-panel"><div className="panel-head"><div><h2>Customers</h2><p>Keep customer details together</p></div><button className="btn primary" onClick={() => openForm('customer')}><Plus size={16}/> Add customer</button></div><div className="table-wrap"><table><thead><tr><th>NAME</th><th>PHONE</th><th>OUTSTANDING DUE</th><th></th></tr></thead><tbody>{data.customers.map(c=><tr key={c.id}><td><b>{c.name}</b></td><td>{c.phone || '—'}</td><td>{money(c.due)}</td><td><button className="delete-btn" onClick={()=>removeItem('customers',c.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!data.customers.length && <Empty text="No customers added yet."/>}</div></section>}
        {page === 'Settings' && <section className="panel settings-panel"><h2>Business settings</h2><p className="muted">This demo currently saves records only in this browser on this device.</p><div className="setting-row"><div><b>Currency</b><small>Indian Rupee (INR ₹)</small></div><span className="setting-value">INR ₹</span></div><div className="setting-row"><div><b>Storage</b><small>Browser local storage · Not cloud synced</small></div><span className="status-local">Local demo</span></div><div className="setting-row"><div><b>Export your records</b><small>Download sales, purchases and expenses as CSV</small></div><button className="btn secondary" onClick={exportCsv}><Download size={15}/> Export CSV</button></div><div className="notice-box">Before using this for real business accounts, add secure login, cloud database, automatic backups and verified tax/accounting workflows.</div></section>}
        <footer className="footer">HisaabPro <span>·</span> Simple accounts for growing businesses <span className="footer-right">Demo version 1.0</span></footer>
      </div>
    </main>
    {showForm && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowForm(false)}><div className="modal"><div className="modal-head"><div><div className="eyebrow">NEW RECORD</div><h2>{formType === 'product' ? 'Add product' : formType === 'customer' ? 'Add customer' : 'Add ' + (formType === 'sales' ? 'sale' : formType === 'purchases' ? 'purchase' : 'expense')}</h2></div><button className="icon-btn" onClick={() => setShowForm(false)}><X size={18}/></button></div>
      {formType === 'product' ? <form onSubmit={addProduct} className="form-grid"><Field label="Product name" name="name" required placeholder="e.g. Cotton shirt"/><Field label="SKU / Code" name="sku" placeholder="Optional"/><Field label="Selling price (₹)" name="price" type="number" required/><Field label="Cost price (₹)" name="cost" type="number" required/><Field label="Opening stock (units)" name="stock" type="number" required/><div className="form-actions"><button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn primary">Save product</button></div></form>
      : formType === 'customer' ? <form onSubmit={addCustomer} className="form-grid"><Field label="Customer name" name="name" required/><Field label="Phone number" name="phone"/><Field label="Opening due (₹)" name="due" type="number"/><div className="form-actions"><button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn primary">Save customer</button></div></form>
      : <form onSubmit={addRecord} className="form-grid"><Field label={formType === 'sales' ? 'Customer / Sale title' : formType === 'purchases' ? 'Supplier / Purchase title' : 'Expense title'} name="name" required placeholder="Enter a name or description"/><Field label="Amount (₹)" name="amount" type="number" required/><Field label="Date" name="date" type="date" defaultValue={today()} />{formType === 'sales' && <Field label="Cost of goods sold (₹)" name="cost" type="number" placeholder="Optional, for profit estimate"/>}<label className="field full">Note (optional)<textarea name="note" rows="2" placeholder="Add a short note"/></label><div className="form-actions"><button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn primary">Save entry</button></div></form>}
    </div></div>}
    {notice && <div className="toast">✓ {notice}</div>}
  </div>
}

function Stat({label,value,icon:Icon,tone,sub}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={'stat-icon '+tone}><Icon size={18}/></div></div><strong>{value}</strong><small>{sub}</small></div> }
function Bar({label,value,max,color}) { return <div className="bar-row"><div><span>{label}</span><b>{money(value)}</b></div><div className="bar-track"><i className={color} style={{width: (value/max*100)+'%'}}/></div></div> }
function Field({label,name,type='text',required=false,placeholder='',defaultValue}) { return <label className="field">{label}<input name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue}/></label> }
function Empty({text}) { return <div className="empty"><div className="empty-icon"><Boxes size={23}/></div><b>Nothing here yet</b><p>{text}</p></div> }
function TransactionTable({rows,onDelete}) {
  if (!rows.length) return <Empty text="No transactions recorded yet. Add your first entry to see it here."/>
  const keyFor = type => type === 'Sale' ? 'sales' : type === 'Purchase' ? 'purchases' : 'expenses'
  return <div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>TYPE</th><th>DATE</th><th>AMOUNT</th><th></th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><b>{x.name}</b><small className="cell-note">{x.note || 'Business entry'}</small></td><td><span className={'type-pill '+x.type.toLowerCase()}>{x.type}</span></td><td>{new Date(x.date+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</td><td className="amount-cell">{money(x.amount)}</td><td><button className="delete-btn" aria-label="Delete entry" onClick={()=>onDelete(keyFor(x.type),x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>
}
