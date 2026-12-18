import { createClient } from "npm:@supabase/supabase-js@2"

const supabaseUrl = Deno.env.get("SUPABASE_URL")!
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!
const resendKey = Deno.env.get("RESEND_API_KEY")
const fromEmail = Deno.env.get("MAIL_FROM")
const appOrigin = Deno.env.get("APP_ORIGIN")

const headers = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin === appOrigin ? origin : (appOrigin ?? "null"),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
})
const reply = (status: number, body: Record<string, unknown>, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: headers(origin) })
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c))
const validEmail = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

Deno.serve(async req => {
  const origin = req.headers.get("origin")
  if (req.method === "OPTIONS") {
    if (!appOrigin || origin !== appOrigin) return new Response("Forbidden", { status: 403 })
    return new Response("ok", { headers: headers(origin) })
  }
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin)
  if (!appOrigin || origin !== appOrigin) return reply(403, { error: "Origin not allowed" }, origin)
  if (!resendKey || !fromEmail) return reply(503, { error: "Email service is not configured" }, origin)
  if (Number(req.headers.get("content-length") ?? 0) > 32000) return reply(413, { error: "Request too large" }, origin)

  const authorization = req.headers.get("authorization") ?? ""
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : ""
  if (!token) return reply(401, { error: "Sign in required" }, origin)

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const authResult = await supabase.auth.getUser(token)
  if (authResult.error || !authResult.data.user) return reply(401, { error: "Session invalid or expired" }, origin)

  let data: any
  try {
    const rawBody = await req.text()
    if (new TextEncoder().encode(rawBody).byteLength > 32000) return reply(413, { error: "Request too large" }, origin)
    data = JSON.parse(rawBody)
  } catch { return reply(400, { error: "Invalid JSON" }, origin) }
  const allowedTypes = ["invoice", "payment_reminder", "statement"]
  if (!data || !allowedTypes.includes(data.type) || !validEmail(data.recipientEmail) ||
      typeof data.businessName !== "string" || data.businessName.trim().length < 1 || data.businessName.length > 120 ||
      typeof data.recipientName !== "string" || data.recipientName.length > 120 ||
      (data.message !== undefined && (typeof data.message !== "string" || data.message.length > 2000)) ||
      (data.amount !== undefined && (!Number.isFinite(data.amount) || data.amount < 0 || data.amount > 1000000000)) ||
      (data.items !== undefined && (!Array.isArray(data.items) || data.items.length > 50 ||
        data.items.some((x: any) => !x || typeof x.description !== "string" || x.description.length > 200 ||
          !Number.isFinite(x.quantity) || x.quantity <= 0 || x.quantity > 1000000 ||
          !Number.isFinite(x.total) || x.total < 0 || x.total > 1000000000)))) {
    return reply(400, { error: "Email details are invalid" }, origin)
  }

  const quota = await supabase.rpc("consume_business_email_quota")
  if (quota.error) return reply(503, { error: "Email sending protection unavailable" }, origin)
  if (!quota.data) return reply(429, { error: "Hourly email limit reached" }, origin)

  const title = data.type === "invoice" ? "Invoice" : data.type === "payment_reminder" ? "Payment reminder" : "Account statement"
  const currency = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n)
  const rows = (data.items ?? []).map((x: any) =>
    "<tr><td>" + esc(x.description) + "</td><td>" + x.quantity + "</td><td>" + currency(x.total) + "</td></tr>").join("")
  const details = (data.invoiceNumber ? "<p><b>Reference:</b> " + esc(data.invoiceNumber) + "</p>" : "") +
    (data.dueDate ? "<p><b>Due date:</b> " + esc(data.dueDate) + "</p>" : "") +
    (data.amount !== undefined ? "<p><b>Amount: " + currency(data.amount) + "</b></p>" : "")
  const html = "<!doctype html><html><body style='font-family:Arial,sans-serif;color:#243247;line-height:1.6'><main style='max-width:620px;margin:auto;padding:24px'><h2>" +
    esc(data.businessName) + "</h2><h1>" + title + "</h1><p>Hello " + esc(data.recipientName || "Customer") +
    ",</p>" + (data.message ? "<p>" + esc(data.message) + "</p>" : "") + details +
    (rows ? "<table cellpadding='8' cellspacing='0' width='100%'><thead><tr><th align='left'>Description</th><th>Qty</th><th align='right'>Total</th></tr></thead><tbody>" + rows + "</tbody></table>" : "") +
    "<p>Regards,<br>" + esc(data.businessName) + "</p><hr><small>Sent using HisaabPro.</small></main></body></html>"
  const text = ["Hello " + (data.recipientName || "Customer"), title, data.message || "", data.invoiceNumber ? "Reference: " + data.invoiceNumber : "",
    data.dueDate ? "Due date: " + data.dueDate : "", data.amount !== undefined ? "Amount: " + currency(data.amount) : "", "Regards, " + data.businessName].filter(Boolean).join("\n\n")

  try {
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
      body: JSON.stringify({ from: fromEmail, to: [data.recipientEmail], subject: title + " from " + data.businessName, html, text }),
    })
    if (!sent.ok) return reply(502, { error: "Email provider could not accept the message" }, origin)
    const result = await sent.json()
    return reply(200, { sent: true, messageId: result.id ?? null }, origin)
  } catch {
    return reply(502, { error: "Email delivery could not be completed" }, origin)
  }
})
