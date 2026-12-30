import { allServices, Service } from '@/lib/services';

export const SUPPORT_PHONE_TEL = '+919682645127';
export const SUPPORT_PHONE_DISPLAY = '+91 9682645127';
export const SUPPORT_EMAIL = 'Quickservices114@gmail.com';
export const WHATSAPP_URL =
  'https://wa.me/919682645127?text=' +
  encodeURIComponent('Hi QuickServices, I need help booking a home service.');

export interface LiveOffer {
  _id?: string;
  title: string;
  code: string;
  text?: string;
  discount?: number;
  discountType?: string;
  service?: string;
  href?: string;
  expiryDate?: string | null;
}

export interface ProviderAggregateStats {
  totalApproved: number;
  onlineCount: number;
  cities: Array<{ name: string; count: number }>;
  categories: Array<{ name: string; count: number }>;
}

export interface AssistantLiveContext {
  services: Service[];
  offers: LiveOffer[];
  providerStats?: ProviderAggregateStats | null;
  userRole?: 'customer' | 'provider' | 'admin' | null;
  isAuthenticated?: boolean;
  isLiveSynced?: boolean;
}

export interface ActionLink {
  label: string;
  href?: string;
  external?: boolean;
  event?: 'qs:show-install';
}

export interface AssistantReply {
  text: string;
  services?: Service[];
  offers?: LiveOffer[];
  actions?: ActionLink[];
  followUps?: string[];
}

// Comprehensive English + Hinglish + Hindi + Urdu transliteration keywords for ALL 20 services
export const SERVICE_KEYWORDS: Record<string, string[]> = {
  plumber: [
    'plumber', 'plumbing', 'pipe', 'leak', 'leaking', 'leakage', 'tap', 'faucet', 'drain', 'blocked drain',
    'nal', 'nalka', 'paani', 'pani', 'tank', 'tanki', 'sink', 'commode', 'toilet', 'flush', 'shower', 'pipeline',
    'geyser pipe', 'bathroom leak', 'motor', 'water leak', 'seepage pipe', 'washbasin',
  ],
  electrician: [
    'electrician', 'electric', 'electrical', 'wire', 'wiring', 'fan', 'pankha', 'switch', 'switchboard',
    'light', 'bulb', 'tube light', 'bijli', 'mcb', 'fuse', 'socket', 'short circuit', 'power', 'current',
    'breaker', 'voltage', 'regulator', 'earthing', 'spark', 'shock', 'chandelier', 'exhaust fan',
  ],
  cleaner: [
    'clean', 'cleaning', 'cleaner', 'safai', 'saaf', 'maid', 'housekeeping', 'deep clean', 'full home',
    'floor', 'dust', 'dusting', 'jhadoo', 'jhadu', 'pochha', 'pocha', 'mop', 'sanitize', 'sanitization',
    'office cleaning', 'flat clean', 'room clean', 'move in clean',
  ],
  ac: [
    'ac', 'air conditioner', 'air conditioning', 'cooling', 'gas refill', 'ac gas', 'split ac', 'window ac',
    'hvac', 'wet service', 'ac service', 'ac install', 'ac repair', 'thanda nahi', 'cooling nahi', 'compressor',
    'ac leaking', 'ac remote', 'ac clean',
  ],
  carpenter: [
    'carpenter', 'carpentry', 'wood', 'wooden', 'woodwork', 'door', 'darwaza', 'lock', 'latch', 'furniture',
    'almari', 'almirah', 'cupboard', 'wardrobe', 'window', 'khidki', 'lakdi', 'lakri', 'bed', 'chair', 'table',
    'hinge', 'shelf', 'drill', 'wall mount', 'curtain rod', 'assembly', 'cabinet', 'mistri',
  ],
  painter: [
    'paint', 'painter', 'painting', 'wall', 'deewar', 'rang', 'putty', 'polish', 'ceiling', 'primer',
    'texture', 'waterproofing', 'seepage', 'damp', 'distemper', 'emulsion', 'touch up', 'whitewash', 'safedi',
  ],
  kitchen: [
    'kitchen', 'rasoi', 'chimney', 'oil stain', 'grease', 'tile cleaning', 'kitchen sink', 'slab', 'stove area',
    'cabinet clean', 'kitchen safai', 'deep kitchen', 'modular kitchen',
  ],
  bathroom: [
    'bathroom', 'washroom', 'toilet clean', 'hard water', 'scale', 'tile scrub', 'bathroom safai',
    'bathroom clean', 'gutter', 'tiles', 'stain bathroom', 'acid wash',
  ],
  sofa: [
    'sofa', 'upholstery', 'shampoo', 'shampooing', 'couch', 'carpet', 'mattress', 'curtain', 'chair clean',
    'fabric', 'food stain', 'sofa clean', 'sofa safai', 'vacuum',
  ],
  appliance: [
    'appliance', 'appliances', 'fridge', 'refrigerator', 'washing machine', 'washer', 'microwave', 'oven',
    'mixer', 'grinder', 'geyser', 'heater', 'water heater', 'tv', 'led', 'machine', 'freezer', 'cooler',
    'juicer', 'dishwasher', 'chimney repair',
  ],
  inverter: [
    'inverter', 'battery', 'ups', 'backup', 'distilled water', 'battery charge', 'power backup',
    'inverter repair', 'light chali', 'inverter wire', 'solar inverter', 'load check',
  ],
  pest: [
    'pest', 'pest control', 'cockroach', 'ant', 'ants', 'termite', 'deemak', 'dimak', 'bedbug', 'bed bug',
    'khatmal', 'mosquito', 'machhar', 'rat', 'mouse', 'chuha', 'insect', 'keede', 'spray', 'fogging',
    'fumigation', 'extermination', 'chipkali', 'lizard',
  ],
  mechanic: [
    'mechanic', 'car', 'bike', 'scooty', 'scooter', 'automobile', 'vehicle', 'gadi', 'gaadi', 'engine',
    'jumpstart', 'battery jumpstart', 'brake', 'tyre', 'puncture', 'clutch', 'breakdown', 'car repair',
    'bike repair', 'servicing', 'oil change',
  ],
  gardener: [
    'gardener', 'garden', 'gardening', 'lawn', 'grass', 'ghaas', 'plant', 'plants', 'paudhe', 'tree',
    'pruning', 'hedge', 'trimming', 'mali', 'landscaping', 'weed', 'soil', 'pot', 'yard',
  ],
  salon: [
    'salon', 'grooming', 'haircut', 'hair cut', 'baal', 'beard', 'dadhi', 'shave', 'facial', 'massage',
    'beauty', 'parlour', 'parlor', 'wax', 'waxing', 'manicure', 'pedicure', 'makeup', 'bridal', 'barber', 'nai',
  ],
  moving: [
    'moving', 'mover', 'movers', 'packers', 'packing', 'shift', 'shifting', 'house shift', 'relocation',
    'loading', 'unloading', 'transport', 'truck', 'samaan', 'luggage', 'ghar shift', 'tempo',
  ],
  waterpurifier: [
    'waterpurifier', 'water purifier', 'ro', 'ro service', 'ro filter', 'aquaguard', 'kent', 'tds',
    'membrane', 'uv lamp', 'filter change', 'filter', 'purifier', 'paani saaf', 'drinking water',
  ],
  cctv: [
    'cctv', 'camera', 'security camera', 'dvr', 'nvr', 'night vision', 'surveillance', 'home security',
    'camera install', 'cctv setup', 'ip camera', 'hd camera',
  ],
  tutor: [
    'tutor', 'tutoring', 'teacher', 'tuition', 'tution', 'coaching', 'padhai', 'homework', 'exam',
    'math', 'maths', 'science', 'board exam', 'class', 'study', 'home teacher', 'english tutor',
  ],
  babysitter: [
    'babysitter', 'babysitting', 'baby', 'nanny', 'child care', 'childcare', 'kids', 'kid', 'bacche',
    'bacha', 'bachon', 'caretaker', 'ayah', 'aaya', 'toddler', 'event child care',
  ],
};

const SERVED_CITIES = [
  'srinagar', 'handwara', 'kupwara', 'baramulla', 'sopore',
  'budgam', 'anantnag', 'pulwama', 'ganderbal', 'jammu', 'kashmir',
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(lowerText: string, keyword: string): boolean {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return false;
  // Use strict word boundaries for short terms (prevents "ac" matching "account", "ro" matching "from")
  if (kw.length <= 3 || !kw.includes(' ')) {
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(kw)}(?![a-z0-9])`, 'i');
    return pattern.test(lowerText);
  }
  return lowerText.includes(kw);
}

function matchesAny(lowerText: string, keywords: string[]): boolean {
  return keywords.some((kw) => matchesKeyword(lowerText, kw));
}

function extractBudgetMax(lower: string): number | null {
  const match =
    lower.match(/(?:under|below|less than|within|max|upto|up to|budget|tak|around)\s*₹?\s*(\d{3,5})/) ||
    lower.match(/₹\s*(\d{3,5})\s*(?:se kam|under|tak|below|max|ke andar)/) ||
    lower.match(/(\d{3,5})\s*(?:rupees|rs|inr)?\s*(?:se kam|ke andar|tak|under|budget)/);
  if (match?.[1]) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 100) return val;
  }
  return null;
}

function detectCityMention(lower: string): string | null {
  for (const city of SERVED_CITIES) {
    if (city === 'kashmir') continue;
    if (matchesKeyword(lower, city)) {
      return city.charAt(0).toUpperCase() + city.slice(1);
    }
  }
  return null;
}

export function normalizeLiveServices(rawServices: Array<Record<string, unknown>>): Service[] {
  const baseById = new Map(allServices.map((s) => [s.id.toLowerCase(), s]));
  const merged = new Map<string, Service>(allServices.map((s) => [s.id.toLowerCase(), s]));

  for (const raw of rawServices) {
    const id = String(raw.id || raw._id || '').trim();
    if (!id) continue;
    const key = id.toLowerCase();
    const fallback = baseById.get(key);
    const numPrice = Number(raw.totalEstimatedPrice ?? raw.basePrice ?? raw.price ?? fallback?.numericPrice ?? 499);
    const safePrice = Number.isFinite(numPrice) && numPrice > 0 ? Math.round(numPrice) : 499;
    const unit = String(raw.priceUnit || fallback?.priceUnit || 'visit');

    merged.set(key, {
      _id: raw._id ? String(raw._id) : fallback?._id,
      id,
      name: String(raw.name || fallback?.name || id),
      icon: String(raw.icon || fallback?.icon || '🔧'),
      description: String(raw.description || fallback?.description || 'Verified doorstep home service.'),
      details: Array.isArray(raw.details) ? raw.details.map(String).filter(Boolean) : (fallback?.details || []),
      price: `₹${safePrice}`,
      numericPrice: safePrice,
      priceUnit: unit,
      eta: fallback?.eta || 'Fast doorstep dispatch',
      color: fallback?.color || 'from-blue-500 to-indigo-700',
      category: String(raw.category || fallback?.category || 'General Maintenance'),
      popular: fallback?.popular ?? Boolean(raw.isProviderSubmitted),
      image: String(raw.image || fallback?.image || ''),
      isProviderSubmitted: Boolean(raw.isProviderSubmitted),
      submittedBy: raw.submittedBy ? String(raw.submittedBy) : undefined,
      basePrice: Number(raw.basePrice ?? safePrice),
      pricingUnit: raw.pricingUnit ? String(raw.pricingUnit) : undefined,
      hourlyRate: raw.hourlyRate ? Number(raw.hourlyRate) : undefined,
      minDurationHours: raw.minDurationHours ? Number(raw.minDurationHours) : undefined,
      visitingCharges: raw.visitingCharges ? Number(raw.visitingCharges) : undefined,
      materialCharges: raw.materialCharges ? Number(raw.materialCharges) : undefined,
      totalEstimatedPrice: raw.totalEstimatedPrice ? Number(raw.totalEstimatedPrice) : safePrice,
    });
  }

  return Array.from(merged.values());
}

export function findMatchingServices(lower: string, catalog: Service[]): Service[] {
  const scored: Array<{ service: Service; score: number }> = [];
  const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);

  for (const service of catalog) {
    let score = 0;
    const idLower = service.id.toLowerCase();
    const nameLower = service.name.toLowerCase();
    const catLower = service.category.toLowerCase();
    const descLower = service.description.toLowerCase();

    if (matchesKeyword(lower, idLower)) score += 7;
    if (matchesKeyword(lower, catLower)) score += 4;
    if (nameLower.split(/[^a-z0-9]+/).some((w) => w.length > 3 && matchesKeyword(lower, w))) {
      score += 5;
    }
    if (service.details.some((d) => d.length > 2 && lower.includes(d.toLowerCase()))) score += 4;

    const synonyms = SERVICE_KEYWORDS[idLower] || [];
    for (const kw of synonyms) {
      if (matchesKeyword(lower, kw)) score += kw.includes(' ') ? 8 : 6;
    }

    // Extra category-based synonyms for custom provider-submitted services
    if (service.isProviderSubmitted) {
      for (const [key, kwList] of Object.entries(SERVICE_KEYWORDS)) {
        if (catLower.includes(key) || nameLower.includes(key)) {
          if (matchesAny(lower, kwList)) score += 4;
        }
      }
    }

    if (score === 0) {
      for (const w of words) {
        if (nameLower.includes(w) || catLower.includes(w)) score += 3;
        else if (descLower.includes(w)) score += 1;
      }
    }

    if (score > 0) scored.push({ service, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.service.numericPrice - b.service.numericPrice)
    .slice(0, 3)
    .map((item) => item.service);
}

export function buildAssistantReply(
  query: string,
  ctx: AssistantLiveContext = { services: allServices, offers: [] }
): AssistantReply {
  const catalog = ctx.services.length > 0 ? ctx.services : allServices;
  const offers = ctx.offers || [];
  const minPrice = Math.min(...catalog.map((s) => s.numericPrice));
  const lower = query.toLowerCase().trim();
  const mentionedCity = detectCityMention(lower);

  // 1. Thank you / bye
  if (/^(thanks|thank you|shukriya|dhanyawad|thx|ok|okay|theek|thik hai|bye|allah hafiz|khuda hafiz)\b/.test(lower)) {
    return {
      text: `You're welcome! Anytime you need a verified technician in Kashmir, just ask here or call **${SUPPORT_PHONE_DISPLAY}**.`,
      actions: [
        { label: 'Browse Services', href: '/services' },
        { label: 'Book Now', href: '/booking' },
      ],
      followUps: ['Find a plumber', 'Offers & coupons', 'Install QuickServices app'],
    };
  }

  // 2. Greetings
  if (/^(hi|hello|hey|salaam|salam|assalam|asalamualaikum|namaste|good morning|good afternoon|good evening|kaise ho|kya haal)\b/.test(lower) && lower.split(/\s+/).length <= 5) {
    const provCountLine = ctx.providerStats?.totalApproved
      ? `\n\nRight now **${ctx.providerStats.totalApproved}** verified specialist${ctx.providerStats.totalApproved === 1 ? '' : 's'} and **${catalog.length}** services are ready across Kashmir.`
      : '';
    return {
      text: `Wa-alaikum-salaam! How can I help with your home or account today?${provCountLine}`,
      services: catalog.filter((s) => s.popular).slice(0, 3),
      followUps: ['Services under ₹500', 'Offers & coupons', 'Become a provider (₹100)', 'Track my booking'],
    };
  }

  // 3. Provider ₹100 Registration Fee & Upfront Payment rules (high priority before generic "fee"/"price")
  if (
    /(100|one time|onboarding|registration fee|pay later|utr|bank transfer|screenshot|become a provider|register as|provider register|provider signup|partner|join quickservices|mujhe kaam|kaam chahiye)/.test(lower) ||
    (matchesAny(lower, ['provider', 'technician']) && matchesAny(lower, ['register', 'join', 'fee', 'signup', 'sign up', 'apply', 'form', 'payment', 'kaise', 'how']))
  ) {
    return {
      text:
        `To register as a **Service Provider** on QuickServices (3 steps):\n\n` +
        `1. **Personal & Account** — name, phone, email, strong password.\n` +
        `2. **Trade & Pricing** — pick your trade, services, experience, city, working days & starting rate.\n` +
        `3. **₹100 One-Time Fee & Review** — pay **₹100 upfront** via **UPI App / QR** or **Bank Transfer** and add your UTR or payment screenshot (*Pay Later is not available*).\n\n` +
        `Once Admin verifies your profile & ₹100 fee, your **Provider Dashboard** goes live!`,
      actions: [
        { label: 'Register as Provider', href: '/providers/register' },
        { label: 'Provider Info', href: '/providers' },
        { label: 'WhatsApp for UPI QR', href: WHATSAPP_URL, external: true },
      ],
      followUps: ['Provider earnings & payouts', 'Areas covered', 'Call support'],
    };
  }

  // 4. Provider Earnings / Payouts / Dashboard
  if (/(my earnings|earnings|payout|revenue|paid amount|pending amount|provider dashboard|my jobs|add service|custom service|assigned booking)/.test(lower)) {
    return {
      text:
        `In your **Provider Dashboard**, you can view:\n\n` +
        `• **Assigned Bookings** (service amount, your earnings, and Paid/Pending status)\n` +
        `• **Revenue Summary** (Total, Completed, Paid & Pending earnings — **cancelled bookings are excluded**)\n` +
        `• **Payout History** synced live with QuickServices Admin\n` +
        `• **Add/Edit Services** with hourly, visit, day, or job pricing.`,
      actions: [
        { label: 'Open Provider Dashboard', href: '/dashboard/provider' },
        { label: 'Contact Admin Support', href: '/contact' },
      ],
      followUps: ['Become a provider (₹100)', 'Call support'],
    };
  }

  // 5. Offers / Coupons / Discounts / Loyalty
  if (/(offer|offers|coupon|coupons|discount|promo|code|deal|deals|loyalty|50%|sasta|bachat|chhoot)/.test(lower)) {
    if (offers.length > 0) {
      return {
        text: `Here ${offers.length === 1 ? 'is' : 'are'} **${offers.length}** live active offer${offers.length === 1 ? '' : 's'} right now! Tap **Copy Code** on any card and apply it while booking:`,
        offers: offers.slice(0, 3),
        actions: [
          { label: 'View All Offers', href: '/offers' },
          { label: 'My Coupons', href: '/dashboard/coupons' },
          { label: 'Book Now', href: '/booking' },
        ],
        followUps: ['Services under ₹500', 'How to book?'],
      };
    }
    return {
      text:
        `Right now there are no public promo codes listed — check the **Offers** page for newly published deals, and earn **50% Loyalty Coupons** automatically by completing bookings!\n\n` +
        `Plus, every booking already includes **₹0 advance payment**.`,
      actions: [
        { label: 'Check Offers Page', href: '/offers' },
        { label: 'My Coupons', href: '/dashboard/coupons' },
      ],
      followUps: ['Services under ₹500', 'How to book?'],
    };
  }

  // 6. Admin panel access help
  if (matchesAny(lower, ['admin', 'admin panel', 'admin dashboard'])) {
    return {
      text: `The **Admin Panel** is restricted to authorized admins. If you are not signed in, you'll be taken straight to the **Login page** first.`,
      actions: [
        { label: 'Go to Login', href: '/login' },
        { label: 'Open Admin Panel', href: '/admin' },
      ],
      followUps: ['Contact support', 'Provider earnings & payouts'],
    };
  }

  // 7. Install / PWA / App
  if (matchesAny(lower, ['install', 'download', 'app', 'home screen', 'pwa', 'iphone', 'ipad', 'android', 'mobile app', 'apk'])) {
    return {
      text: `Install **QuickServices** straight from your browser (fast, lightweight, standalone app — no Play Store needed):\n\n• **Android / Desktop Chrome:** Tap **Install App** and confirm.\n• **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen → Add**.`,
      actions: [{ label: 'Install QuickServices App', event: 'qs:show-install' }],
      followUps: ['Find a plumber', 'How does OTP work?', 'Areas covered'],
    };
  }

  // 8. Cancel / Reschedule / Refund / Complaint / Support
  if (/(cancel|cancellation|reschedule|refund|complaint|complain|issue|problem|bad service|support|contact|call|phone|number|whatsapp|madad|helpdesk)/.test(lower)) {
    return {
      text:
        `Our Handwara helpdesk can assist with **cancellations, rescheduling, refunds, spare-part quotes, or complaints**.\n\n` +
        `• Cancelled bookings are never charged (**₹0 advance payment**) and are excluded from provider revenue.\n` +
        `• **Phone:** ${SUPPORT_PHONE_DISPLAY}\n` +
        `• **Email:** ${SUPPORT_EMAIL}`,
      actions: [
        { label: `Call ${SUPPORT_PHONE_DISPLAY}`, href: `tel:${SUPPORT_PHONE_TEL}`, external: true },
        { label: 'WhatsApp Support', href: WHATSAPP_URL, external: true },
        { label: 'My Bookings', href: '/dashboard/history' },
        { label: 'Support Form', href: '/contact' },
      ],
      followUps: ['Track my booking', 'How does OTP work?'],
    };
  }

  // 9. OTP Help
  if (matchesAny(lower, ['otp', 'verification', 'verify', 'code', 'spam', 'resend', 'email code'])) {
    return {
      text:
        `QuickServices uses a **6-digit email OTP** for both account verification and doorstep booking safety:\n\n` +
        `1. Check your inbox **and Spam / Promotions** folder.\n` +
        `2. Codes stay valid for **10 minutes**.\n` +
        `3. Never share your OTP unless confirming your real booking or technician arrival.`,
      actions: [
        { label: 'Open Login', href: '/login' },
        { label: 'Contact Support', href: '/contact' },
      ],
      followUps: ['How to book?', 'Track my booking', 'Call support'],
    };
  }

  // 10. Track booking / history
  if (/(track|status|my booking|bookings|history|live location|kahan hai|kahan pahuncha|mera order|mera booking)/.test(lower)) {
    return {
      text:
        `To track your specialist live:\n\n` +
        `1. Sign in and open **My Bookings**.\n` +
        `2. Tap your active booking.\n` +
        `3. View the **4-step progress tracker**, **live GPS radar map**, and call/WhatsApp buttons.`,
      actions: [
        { label: 'My Bookings', href: '/dashboard/history' },
        { label: 'Customer Dashboard', href: '/dashboard' },
      ],
      followUps: ['Cancel or support help', 'Offers & coupons'],
    };
  }

  // 11. Account / Login / Google / Password / Dark mode / Delete account
  if (/(delete account|remove account|privacy|terms|policy)/.test(lower)) {
    return {
      text: `You can manage your data or submit an **account deletion request** anytime from **Account Settings**. Read our full policies below.`,
      actions: [
        { label: 'Account Settings', href: '/dashboard/settings' },
        { label: 'Privacy Policy', href: '/privacy' },
        { label: 'Terms', href: '/terms' },
      ],
    };
  }

  if (/(dark mode|light mode|theme|night mode|offline|no internet)/.test(lower)) {
    return {
      text:
        `• **Theme:** Tap the **Sun / Moon** icon in the top bar anytime to switch between Light and Dark mode.\n` +
        `• **Offline:** You can browse cached pages offline, but bookings, OTPs, and payments pause until you reconnect.`,
      actions: [{ label: 'Install QuickServices App', event: 'qs:show-install' }],
      followUps: ['Browse services', 'How to book?'],
    };
  }

  if (/(login|sign in|signin|signup|sign up|password|forgot|google|account|register)/.test(lower)) {
    return {
      text: `Sign in with your **email & password** or **Continue with Google**. Forgot your password? Reset it securely with a 6-digit email OTP.`,
      actions: [
        { label: 'Go to Login', href: '/login' },
        { label: 'Create Account', href: '/register' },
        { label: 'Forgot Password', href: '/forgot-password' },
      ],
      followUps: ['How does OTP work?', 'Become a provider (₹100)'],
    };
  }

  // 12. Budget query
  const maxBudget = extractBudgetMax(lower);
  if (maxBudget !== null) {
    const matches = catalog
      .filter((s) => s.numericPrice <= maxBudget)
      .sort((a, b) => a.numericPrice - b.numericPrice)
      .slice(0, 3);
    if (matches.length > 0) {
      return {
        text: `Here are verified QuickServices starting at or under **₹${maxBudget}** (**₹0 advance payment**):`,
        services: matches,
        actions: [{ label: 'See All Services', href: '/services' }],
        followUps: ['Offers & coupons', 'How to book?', 'Areas covered'],
      };
    }
    return {
      text: `Services currently start from **₹${minPrice}** (no advance payment). Here are our lowest-priced options:`,
      services: [...catalog].sort((a, b) => a.numericPrice - b.numericPrice).slice(0, 3),
      actions: [{ label: 'See All Services', href: '/services' }],
    };
  }

  // 13. Service match (ALL 20 services + live custom MongoDB services, with optional city awareness!)
  const matchedServices = findMatchingServices(lower, catalog);
  if (matchedServices.length > 0) {
    const cityNote = mentionedCity
      ? ` in **${mentionedCity}**`
      : '';
    const liveNote = ctx.isLiveSynced ? ' (live verified rates)' : '';
    return {
      text: `I found **${matchedServices.length}** matching verified service${matchedServices.length > 1 ? 's' : ''}${cityNote}${liveNote} with **₹0 advance payment**:`,
      services: matchedServices,
      actions: [
        { label: 'Browse All Services', href: '/services' },
        ...(offers.length > 0 ? [{ label: `${offers.length} Active Offer${offers.length === 1 ? '' : 's'}`, href: '/offers' }] : []),
      ],
      followUps: ['Offers & coupons', 'How to book?', 'Areas covered'],
    };
  }

  // 14. Coverage / areas (with live city provider count when available!)
  if (mentionedCity || /(area|areas|city|cities|district|location|kashmir|srinagar|handwara|kupwara|baramulla|sopore|budgam|anantnag|pulwama|ganderbal|jammu|milega|available hai)/.test(lower)) {
    const cityMatch = mentionedCity
      ? ctx.providerStats?.cities.find((c) => c.name.toLowerCase() === mentionedCity.toLowerCase())
      : null;
    const cityDetail = cityMatch
      ? `\n\nIn **${cityMatch.name}**, **${cityMatch.count}** verified provider${cityMatch.count === 1 ? ' is' : 's are'} approved right now.`
      : '';
    return {
      text:
        `QuickServices serves **Srinagar, Handwara, Kupwara, Baramulla, Sopore, Budgam, Anantnag, Pulwama, and Ganderbal** — expanding to Jammu.` +
        cityDetail +
        `\n\nAverage urgent dispatch time is **30 minutes**!`,
      actions: [
        { label: 'Book a Service', href: '/booking' },
        { label: 'Browse Services', href: '/services' },
      ],
      followUps: ['Find a plumber', 'Services under ₹500', 'Offers & coupons'],
    };
  }

  // 15. Pricing / payment / advance
  if (/(price|pricing|rate|cost|charge|charges|kitna|paisa|fee|pay|payment|upi|cash|advance)/.test(lower)) {
    return {
      text:
        `QuickServices rates are upfront starting from **₹${minPrice}**.\n\n` +
        `• **₹0 Advance Payment** for customers — pay Cash or UPI only after job completion.\n` +
        `• Spare parts (if needed) are quoted before work begins.\n` +
        `• *Note:* New **Service Providers** pay a one-time **₹100** registration fee via UPI or Bank Transfer.`,
      services: [...catalog].sort((a, b) => a.numericPrice - b.numericPrice).slice(0, 3),
      actions: [
        { label: 'Explore Prices', href: '/services' },
        { label: 'Offers & Coupons', href: '/offers' },
      ],
      followUps: ['Services under ₹500', 'How to book?', 'Become a provider (₹100)'],
    };
  }

  // 16. Booking guide / "all services"
  if (/(all service|list service|show service|browse|service list|kya kya|kya milta)/.test(lower)) {
    return {
      text: `We offer **${catalog.length}** verified doorstep services including Plumbing, Electrical, AC, Deep Cleaning, Carpentry, Painting, Appliances, Pest Control, RO, CCTV, Salon, Moving, Tutoring & Babysitting — starting at **₹${minPrice}**.`,
      services: catalog.filter((s) => s.popular).slice(0, 3),
      actions: [
        { label: 'View All Services', href: '/services' },
        { label: 'Start Booking', href: '/booking' },
      ],
      followUps: ['Services under ₹500', 'Offers & coupons', 'Areas covered'],
    };
  }

  if (/(book|booking|schedule|kaise|slot|gps|dispatch|order)/.test(lower)) {
    return {
      text:
        `Booking takes under **60 seconds**:\n\n` +
        `1. Choose your service.\n` +
        `2. Tap **Detect My Location** (1-click GPS) & pick a slot.\n` +
        `3. Confirm with your **6-digit email OTP** and track your specialist live!`,
      actions: [
        { label: 'Start Booking', href: '/booking' },
        { label: 'Explore Services', href: '/services' },
      ],
      followUps: ['Find a plumber', 'Offers & coupons', 'How does OTP work?'],
    };
  }

  // 17. Helpful smart fallback
  return {
    text: `I didn't quite catch that — try asking like *"Find a plumber"*, *"Offers"*, *"Services under ₹500"*, *"Pest control"*, or *"Provider ₹100 fee"*. Here are popular services to start:`,
    services: catalog.filter((s) => s.popular).slice(0, 3),
    actions: [
      { label: 'Browse All Services', href: '/services' },
      { label: 'WhatsApp Help', href: WHATSAPP_URL, external: true },
    ],
    followUps: ['Offers & coupons', 'Become a provider (₹100)', 'Track my booking'],
  };
}
