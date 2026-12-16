# HisaabPro

A mobile-friendly business management starter for small businesses in India.

## Included in this first build
- Responsive dashboard with sales, purchases, expenses, estimated profit and stock value
- Add and view sales, purchase and expense entries
- Product catalogue and customer list
- Search transaction records
- Export transaction records to CSV
- Browser localStorage persistence for this demo

## Run locally
```bash
npm install
npm run dev
```

## Important limitations
This is an early demo, not production accounting software. Records are stored only in the current browser on this device; they do not sync across devices and there is no cloud backup or login yet. Stock quantities are not automatically reconciled from sales and purchases yet. Profit is an estimate based on the cost entered with each sale and recorded expenses. Tax/GST, invoices, payment reconciliation, multi-user access and secure backups still need implementation and testing.

Built with React and Vite.