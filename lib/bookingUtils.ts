export interface StructuredAddress {
  district?: string;
  area?: string;
  houseNumber?: string;
  streetAddress?: string;
  fullAddress?: string;
  city?: string;
  pincode?: string;
  landmark?: string;
  location?: { lat?: number; lng?: number };
}

export interface PriceBreakdown {
  labour?: number;
  visiting?: number;
  material?: number;
  additional?: number;
  discount?: number;
  total?: number;
}

export interface AdditionalChargeInfo {
  reason?: string;
  material?: number;
  labour?: number;
  amount?: number;
  status?: 'pending' | 'approved' | 'rejected';
  customerNote?: string;
  requestedAt?: string;
  resolvedAt?: string;
}

export interface StatusHistoryEntry {
  status: string;
  note?: string;
  updatedByRole?: string;
  updatedAt?: string;
}

export interface ReceiptBooking {
  _id: string;
  serviceType: string;
  status: string;
  customerName?: string;
  customerPhone?: string;
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  createdAt?: string;
  completedAt?: string;
  amount?: number;
  originalAmount?: number;
  discountAmount?: number;
  paymentStatus?: string;
  appliedCoupon?: string | null;
  priceBreakdown?: PriceBreakdown;
  additionalCharge?: AdditionalChargeInfo;
  address?: StructuredAddress;
  provider?: {
    name?: string;
    phone?: string;
    whatsappNumber?: string;
  };
}

export const BOOKING_STEPS = [
  { key: 'pending', label: 'Requested' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'on-the-way', label: 'On the Way' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
] as const;

export const STANDARD_TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
  '06:00 PM - 08:00 PM',
];

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: 'Requested',
    accepted: 'Accepted',
    'on-the-way': 'On the Way',
    arrived: 'Arrived',
    'in-progress': 'In Progress',
    completed: 'Completed',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    rescheduled: 'Rescheduled',
  };
  return map[status] || status;
}

export function getStatusBadgeClass(status: string): string {
  const colors: Record<string, string> = {
    pending: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    accepted: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
    'on-the-way': 'bg-indigo-600 text-white border border-indigo-500',
    arrived: 'bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60',
    'in-progress': 'bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60',
    completed: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    rejected: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    cancelled: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    rescheduled: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  };
  return colors[status] || 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

export function formatBookingAddress(address?: StructuredAddress): string {
  if (!address) return 'Address not available';
  const lm = String(address.landmark || '').trim();
  const formattedLandmark = lm ? (/^near\b/i.test(lm) ? lm : `Near ${lm}`) : '';
  const parts = [
    address.houseNumber,
    address.streetAddress || address.fullAddress,
    address.area,
    formattedLandmark,
    address.city,
    address.district,
    address.pincode,
  ]
    .map((s) => String(s || '').trim())
    .filter((v, idx, arr) => v && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx);
  return parts.length > 0 ? parts.join(', ') : (address.fullAddress || 'Address not available');
}

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export function downloadBookingReceipt(booking: ReceiptBooking, serviceLabel?: string): void {
  if (typeof window === 'undefined') return;
  const shortId = booking._id.slice(-6).toUpperCase();
  const pb = booking.priceBreakdown || {};
  const total = Number(booking.amount ?? pb.total ?? booking.originalAmount ?? 0);
  const labour = Number(pb.labour ?? booking.originalAmount ?? total);
  const visiting = Number(pb.visiting ?? 0);
  const material = Number(pb.material ?? 0);
  const additional = Number(pb.additional ?? 0);
  const discount = Number(pb.discount ?? booking.discountAmount ?? 0);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>QuickServices Receipt #${escapeHtml(shortId)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 720px; margin: 32px auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 16px; }
    h1 { margin: 0; color: #0f62c9; font-size: 24px; }
    .meta { color: #64748b; font-size: 13px; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 20px 0; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .total td { font-weight: 800; font-size: 16px; border-top: 2px solid #0f172a; border-bottom: none; }
    .footer { margin-top: 28px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <h1>QuickServices</h1>
      <div class="meta">Home Services Receipt · Jammu &amp; Kashmir</div>
    </div>
    <div style="text-align:right;font-size:13px;">
      <strong>Receipt #${escapeHtml(shortId)}</strong><br/>
      Status: ${escapeHtml(getStatusLabel(booking.status))}<br/>
      Booked: ${escapeHtml(booking.createdAt ? new Date(booking.createdAt).toLocaleString('en-IN') : '—')}
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <strong>Customer Details</strong><br/>
      ${escapeHtml(booking.customerName || '—')}<br/>
      ${escapeHtml(booking.customerPhone || '—')}<br/>
      <div style="margin-top:6px;color:#475569;">${escapeHtml(formatBookingAddress(booking.address))}</div>
    </div>
    <div class="box">
      <strong>Service &amp; Provider</strong><br/>
      ${escapeHtml(serviceLabel || booking.serviceType)}<br/>
      Provider: ${escapeHtml(booking.provider?.name || 'Pending assignment')}<br/>
      ${booking.provider?.phone ? `Phone: ${escapeHtml(booking.provider.phone)}<br/>` : ''}
      Schedule: ${escapeHtml(booking.preferredDate ? new Date(booking.preferredDate).toLocaleDateString('en-IN') : '—')} ${escapeHtml(booking.preferredTime || '')}
    </div>
  </div>
  <table>
    <thead><tr><th>Charge Description</th><th style="text-align:right;">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Labour Charges</td><td class="num">₹${labour.toFixed(2)}</td></tr>
      <tr><td>Visiting / Inspection Charges</td><td class="num">₹${visiting.toFixed(2)}</td></tr>
      <tr><td>Estimated Material Charges</td><td class="num">₹${material.toFixed(2)}</td></tr>
      ${additional > 0 ? `<tr><td>Approved Additional Work / Materials</td><td class="num">₹${additional.toFixed(2)}</td></tr>` : ''}
      ${discount > 0 ? `<tr><td>Loyalty / Coupon Discount${booking.appliedCoupon ? ` (${escapeHtml(booking.appliedCoupon)})` : ''}</td><td class="num">-₹${discount.toFixed(2)}</td></tr>` : ''}
      <tr class="total"><td>Total Amount (${escapeHtml((booking.paymentStatus || 'pending').toUpperCase())})</td><td class="num">₹${total.toFixed(2)}</td></tr>
    </tbody>
  </table>
  ${booking.description ? `<div class="box" style="margin-top:16px;"><strong>Work Instructions:</strong><br/>${escapeHtml(booking.description)}</div>` : ''}
  <div class="footer">Thank you for choosing QuickServices Kashmir. Keep this receipt for your records.</div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `QuickServices-Receipt-${shortId}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
