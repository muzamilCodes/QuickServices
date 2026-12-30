'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  IndianRupee,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
  Wallet,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiBaseUrl } from '@/lib/apiBase';
import UserAvatar from '@/components/UserAvatar';
import Breadcrumbs from '@/components/Breadcrumbs';
import { usePwa } from '@/components/PwaProvider';

const REGISTRATION_FEE_INR = 100;
const DRAFT_KEY = 'qs_provider_reg_draft_v3';
const SUPPORT_PHONE = '919682645127';
const SUPPORT_PHONE_DISPLAY = '+91 96826 45127';

// Configured strictly via environment variables so no fake payment details are ever shown
const OFFICIAL_UPI_ID = (process.env.NEXT_PUBLIC_PROVIDER_FEE_UPI_ID || '').trim();
const OFFICIAL_UPI_NAME = (process.env.NEXT_PUBLIC_PROVIDER_FEE_UPI_NAME || 'QuickServices Kashmir').trim();
const OFFICIAL_QR_URL = (process.env.NEXT_PUBLIC_PROVIDER_FEE_QR_URL || '').trim();
const OFFICIAL_BANK_NAME = (process.env.NEXT_PUBLIC_PROVIDER_FEE_BANK_NAME || '').trim();
const OFFICIAL_BANK_ACC_NAME = (process.env.NEXT_PUBLIC_PROVIDER_FEE_BANK_ACCOUNT_NAME || '').trim();
const OFFICIAL_BANK_ACC_NO = (process.env.NEXT_PUBLIC_PROVIDER_FEE_BANK_ACCOUNT_NO || '').trim();
const OFFICIAL_BANK_IFSC = (process.env.NEXT_PUBLIC_PROVIDER_FEE_BANK_IFSC || '').trim();

const CATEGORIES = [
  'Plumbing',
  'Electrical works',
  'Home Cleaning',
  'Appliances',
  'Carpentry',
  'Painting',
  'General Maintenance',
  'Landscaping',
  'Personal Care',
  'Delivery & Shifting',
];

const AVAILABLE_SERVICES = [
  { id: 'plumber', label: 'Plumbing & Leak Repair', icon: '🔧' },
  { id: 'electrician', label: 'Electrical Wiring & Fittings', icon: '⚡' },
  { id: 'ac', label: 'AC Cooling & Servicing', icon: '❄️' },
  { id: 'cleaner', label: 'Deep Cleaning & Sanitization', icon: '🧹' },
  { id: 'carpenter', label: 'Carpentry & Woodwork', icon: '🔨' },
  { id: 'painter', label: 'Painting & Wall Patching', icon: '🎨' },
  { id: 'mechanic', label: 'Automobile & Bike Repair', icon: '🛠️' },
  { id: 'appliance', label: 'Home Appliances Repair', icon: '🧺' },
  { id: 'waterpurifier', label: 'Water Purifier & RO', icon: '💧' },
  { id: 'inverter', label: 'Inverter & Battery Setup', icon: '🔋' },
  { id: 'pest', label: 'Pest Control & Spray', icon: '🛡️' },
  { id: 'cctv', label: 'CCTV Security Setup', icon: '📷' },
  { id: 'moving', label: 'House Packing & Moving', icon: '🚚' },
  { id: 'gardener', label: 'Garden Care & Pruning', icon: '🌿' },
  { id: 'salon', label: 'Doorstep Grooming & Salon', icon: '💇' },
  { id: 'tutor', label: 'Home Coaching & Tutoring', icon: '📚' },
];

const KASHMIR_CITIES = [
  'Srinagar',
  'Handwara',
  'Kupwara',
  'Baramulla',
  'Sopore',
  'Budgam',
  'Anantnag',
  'Pulwama',
  'Ganderbal',
];

const ALL_DAYS = [
  { full: 'Monday', short: 'Mon' },
  { full: 'Tuesday', short: 'Tue' },
  { full: 'Wednesday', short: 'Wed' },
  { full: 'Thursday', short: 'Thu' },
  { full: 'Friday', short: 'Fri' },
  { full: 'Saturday', short: 'Sat' },
  { full: 'Sunday', short: 'Sun' },
];

const LANGUAGE_OPTIONS = ['Kashmiri', 'Urdu', 'Hindi', 'English', 'Pahari', 'Dogri'];
const HOUR_PRESETS = ['08:00 AM - 08:00 PM', '09:00 AM - 06:00 PM', '07:00 AM - 10:00 PM', '24×7 Flexible'];
const PRICE_PRESETS = [299, 399, 499, 699, 999];

type PaymentMethod = 'upi' | 'bank_transfer';

interface SubmittedReceipt {
  providerId: string;
  name: string;
  category: string;
  phone: string;
  email: string;
  city: string;
  amount: number;
  method: PaymentMethod;
  utr: string;
  status: string;
  submittedAt: string;
}

const INITIAL_FORM = {
  name: '',
  email: '',
  password: '',
  phone: '',
  whatsappNumber: '',
  sameAsPhone: true,
  profilePicture: '',
  languages: [] as string[],
  description: '',

  category: '',
  services: [] as string[],
  experience: '',
  qualifications: '',
  skills: '',
  pricePerHour: '',
  pricingDetails: '',
  workingDays: [] as string[],
  workingHours: '',
  emergencyAvailable: false,
  city: '',
  serviceArea: '',
  address: '',
  portfolioLinks: '',
  identityDocument: '',
  identityDocName: '',
  identityDocData: '',

  paymentMethod: 'upi' as PaymentMethod,
  utr: '',
  payerName: '',
  paymentScreenshot: '',
  paymentScreenshotName: '',
  agreedTerms: false,
};

const STEPS = [
  { num: 1, title: 'Personal & Account', subtitle: 'Profile & login details', icon: User },
  { num: 2, title: 'Trade & Pricing', subtitle: 'Skills, area & ID proof', icon: Wrench },
  { num: 3, title: '₹100 Fee & Review', subtitle: 'Payment & submit', icon: CreditCard },
] as const;

export default function ProviderRegisterPage() {
  const API_URL = getApiBaseUrl();
  const { isOnline } = usePwa();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState(INITIAL_FORM);
  const [customServiceName, setCustomServiceName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewOpenMobile, setPreviewOpenMobile] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  // Restore saved draft (non-sensitive fields only) after mount to avoid hydration mismatches
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<typeof INITIAL_FORM>;
        if (!parsed || typeof parsed !== 'object') return;
        const safeMethod: PaymentMethod = parsed.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'upi';
        setForm((prev) => ({
          ...prev,
          ...parsed,
          experience: parsed.experience !== undefined && parsed.experience !== null ? String(parsed.experience) : '',
          pricePerHour: parsed.pricePerHour !== undefined && parsed.pricePerHour !== null ? String(parsed.pricePerHour) : '',
          paymentMethod: safeMethod,
          password: '',
          identityDocData: '',
          paymentScreenshot: '',
          paymentScreenshotName: '',
          agreedTerms: false,
        }));
        setDraftRestored(true);
      } catch {
        // ignore corrupted draft
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-save draft (strictly excluding password, Aadhaar file, and payment screenshot)
  useEffect(() => {
    if (receipt) return;
    const timer = window.setTimeout(() => {
      try {
        const safeDraft = {
          name: form.name,
          email: form.email,
          phone: form.phone,
          whatsappNumber: form.whatsappNumber,
          sameAsPhone: form.sameAsPhone,
          languages: form.languages,
          description: form.description,
          category: form.category,
          services: form.services,
          experience: form.experience,
          qualifications: form.qualifications,
          skills: form.skills,
          pricePerHour: form.pricePerHour,
          pricingDetails: form.pricingDetails,
          workingDays: form.workingDays,
          workingHours: form.workingHours,
          emergencyAvailable: form.emergencyAvailable,
          city: form.city,
          serviceArea: form.serviceArea,
          address: form.address,
          portfolioLinks: form.portfolioLinks,
          identityDocument: form.identityDocument,
          paymentMethod: form.paymentMethod,
          utr: form.utr,
          payerName: form.payerName,
        };
        if (safeDraft.name || safeDraft.email || safeDraft.phone || safeDraft.address) {
          localStorage.setItem(DRAFT_KEY, JSON.stringify(safeDraft));
        }
      } catch {
        // ignore storage quota errors
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [form, receipt]);

  // Password validation & strength
  const passwordChecks = useMemo(() => {
    const p = form.password;
    return {
      length: p.length >= 8,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      number: /[0-9]/.test(p),
      special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(p),
    };
  }, [form.password]);

  const passwordScore = Object.values(passwordChecks).filter(Boolean).length;
  const isPasswordValid = passwordScore === 5;

  const strengthMeta =
    passwordScore <= 1
      ? { label: 'Very weak', bar: 'bg-rose-500', width: 'w-1/5', text: 'text-rose-600 dark:text-rose-400' }
      : passwordScore === 2
        ? { label: 'Weak', bar: 'bg-orange-500', width: 'w-2/5', text: 'text-orange-600 dark:text-orange-400' }
        : passwordScore === 3
          ? { label: 'Fair', bar: 'bg-amber-500', width: 'w-3/5', text: 'text-amber-600 dark:text-amber-400' }
          : passwordScore === 4
            ? { label: 'Almost there', bar: 'bg-blue-500', width: 'w-4/5', text: 'text-blue-600 dark:text-blue-400' }
            : { label: 'Strong password', bar: 'bg-emerald-500', width: 'w-full', text: 'text-emerald-600 dark:text-emerald-400' };

  const portfolioList = useMemo(
    () =>
      form.portfolioLinks
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s)),
    [form.portfolioLinks]
  );

  const hasBankDetails = Boolean(OFFICIAL_BANK_ACC_NO && OFFICIAL_BANK_IFSC);
  const upiDeepLink = OFFICIAL_UPI_ID
    ? `upi://pay?pa=${encodeURIComponent(OFFICIAL_UPI_ID)}&pn=${encodeURIComponent(OFFICIAL_UPI_NAME)}&am=${REGISTRATION_FEE_INR}&cu=INR&tn=${encodeURIComponent(`QuickServices Pro Registration - ${form.name || form.phone || 'New Provider'}`)}`
    : '';

  const serviceLabel = (id: string) => AVAILABLE_SERVICES.find((s) => s.id === id)?.label || id;

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied!`);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const readImageFile = (file: File, onLoad: (dataUrl: string) => void) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => onLoad(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleProfileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      setForm((prev) => ({ ...prev, profilePicture: dataUrl }));
      toast.success('Profile photo loaded!');
    });
  };

  const handleIdDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      setForm((prev) => ({
        ...prev,
        identityDocData: dataUrl,
        identityDocName: file.name,
      }));
      toast.success('ID proof attached for admin verification.');
    });
  };

  const handlePaymentScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      setForm((prev) => ({
        ...prev,
        paymentScreenshot: dataUrl,
        paymentScreenshotName: file.name,
      }));
      toast.success('Payment screenshot attached!');
    });
  };

  const toggleService = (serviceId: string) => {
    setForm((prev) => {
      const exists = prev.services.includes(serviceId);
      return {
        ...prev,
        services: exists ? prev.services.filter((s) => s !== serviceId) : [...prev.services, serviceId],
      };
    });
  };

  const addCustomService = () => {
    const clean = customServiceName.trim();
    if (!clean) return;
    if (form.services.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      toast.error('This service is already added.');
      return;
    }
    setForm((prev) => ({ ...prev, services: [...prev.services, clean] }));
    setCustomServiceName('');
    toast.success(`"${clean}" added!`);
  };

  const toggleDay = (day: string) => {
    setForm((prev) => {
      const exists = prev.workingDays.includes(day);
      return {
        ...prev,
        workingDays: exists ? prev.workingDays.filter((d) => d !== day) : [...prev.workingDays, day],
      };
    });
  };

  const toggleLanguage = (lang: string) => {
    setForm((prev) => {
      const exists = prev.languages.includes(lang);
      return {
        ...prev,
        languages: exists ? prev.languages.filter((l) => l !== lang) : [...prev.languages, lang],
      };
    });
  };

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setForm(INITIAL_FORM);
    setDraftRestored(false);
    setStep(1);
    setErrorMsg('');
    toast.success('Draft cleared.');
  };

  const validateStep1 = (): string => {
    const cleanPhone = form.phone.replace(/\D/g, '');
    if (form.name.trim().length < 2) return 'Please enter your full name.';
    if (cleanPhone.length !== 10) return 'Please enter a valid 10-digit mobile number.';
    if (!form.sameAsPhone && form.whatsappNumber.trim() && form.whatsappNumber.replace(/\D/g, '').length !== 10) {
      return 'Please enter a valid 10-digit WhatsApp number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid email address.';
    if (!isPasswordValid) {
      return 'Password must be at least 8 characters with uppercase (A), lowercase (a), number (1), and symbol (@).';
    }
    return '';
  };

  const validateStep2 = (): string => {
    if (!form.category.trim()) return 'Please select or enter your primary trade category.';
    if (form.services.length === 0) return 'Please select at least one service you provide.';
    if (form.experience === '' || Number(form.experience) < 1) return 'Please enter your years of experience (at least 1).';
    if (!form.city.trim()) return 'Please enter your base city or town.';
    if (form.workingDays.length === 0) return 'Please select at least one working day.';
    if (form.pricePerHour === '' || Number(form.pricePerHour) < 100) return 'Starting visit price must be at least ₹100.';
    return '';
  };

  const validateStep3 = (): string => {
    if (!isOnline) return 'You are currently offline. Please reconnect to submit your registration.';
    const cleanUtr = form.utr.trim().replace(/[^a-zA-Z0-9-]/g, '');
    if (cleanUtr.length < 8 && !form.paymentScreenshot) {
      return 'Please complete the ₹100 payment and enter your UTR / transaction reference (min 8 chars) OR upload the payment screenshot.';
    }
    if (!form.agreedTerms) return 'Please confirm that your details are accurate and accept the Terms & Privacy Policy.';
    return '';
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goNext = () => {
    setErrorMsg('');
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setErrorMsg(err);
        toast.error(err);
        return;
      }
      setStep(2);
      scrollToTop();
    } else if (step === 2) {
      const err = validateStep2();
      if (err) {
        setErrorMsg(err);
        toast.error(err);
        return;
      }
      setStep(3);
      scrollToTop();
    }
  };

  const goToStep = (target: 1 | 2 | 3) => {
    setErrorMsg('');
    if (target < step) {
      setStep(target);
      scrollToTop();
      return;
    }
    if (target === 2) {
      const err = validateStep1();
      if (err) {
        setErrorMsg(err);
        toast.error(err);
        return;
      }
      setStep(2);
      scrollToTop();
    } else if (target === 3) {
      const err1 = validateStep1();
      if (err1) {
        setStep(1);
        setErrorMsg(err1);
        toast.error(err1);
        return;
      }
      const err2 = validateStep2();
      if (err2) {
        setStep(2);
        setErrorMsg(err2);
        toast.error(err2);
        return;
      }
      setStep(3);
      scrollToTop();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const err1 = validateStep1();
    if (err1) {
      setStep(1);
      setErrorMsg(err1);
      toast.error(err1);
      return;
    }
    const err2 = validateStep2();
    if (err2) {
      setStep(2);
      setErrorMsg(err2);
      toast.error(err2);
      return;
    }
    const err3 = validateStep3();
    if (err3) {
      setErrorMsg(err3);
      toast.error(err3);
      return;
    }

    setLoading(true);
    try {
      const skillsArray = form.skills
        ? form.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);
      const cleanWhatsApp = form.sameAsPhone
        ? cleanPhone
        : (form.whatsappNumber || form.phone).replace(/\D/g, '').slice(-10);

      const documents: Array<{ name: string; url: string }> = [];
      if (form.identityDocData) {
        documents.push({ name: form.identityDocName || 'Government ID Proof', url: form.identityDocData });
      }
      if (form.identityDocument.trim()) {
        documents.push({ name: 'ID / Aadhaar Reference', url: form.identityDocument.trim() });
      }
      if (documents.length === 0) {
        documents.push({ name: 'Government ID', url: 'To be verified during admin onboarding' });
      }

      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        phone: cleanPhone,
        whatsappNumber: cleanWhatsApp,
        category: form.category.trim(),
        services: form.services,
        experience: Number(form.experience),
        qualifications: form.qualifications.trim(),
        skills: skillsArray,
        languages: form.languages,
        emergencyAvailable: form.emergencyAvailable,
        serviceArea: form.serviceArea.trim() || form.city.trim(),
        address: form.address.trim() || form.city.trim(),
        city: form.city.trim(),
        pricePerHour: Number(form.pricePerHour),
        pricingDetails: form.pricingDetails.trim(),
        availability: {
          days: form.workingDays,
          hours: form.workingHours.trim(),
        },
        description: form.description.trim(),
        profilePicture: form.profilePicture || '',
        portfolio: portfolioList,
        documents,
        registrationPayment: {
          amount: REGISTRATION_FEE_INR,
          currency: 'INR',
          method: form.paymentMethod,
          utr: form.utr.trim(),
          payerName: form.payerName.trim() || form.name.trim(),
          screenshot: form.paymentScreenshot,
        },
      };

      const res = await fetch(`${API_URL}/providers/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          // ignore
        }
        setReceipt({
          providerId: data.provider?._id || 'PENDING',
          name: data.provider?.name || form.name.trim(),
          category: data.provider?.category || form.category.trim(),
          phone: cleanPhone,
          email: form.email.trim().toLowerCase(),
          city: form.city.trim(),
          amount: data.provider?.registrationPayment?.amount ?? REGISTRATION_FEE_INR,
          method: (data.provider?.registrationPayment?.method as PaymentMethod) || form.paymentMethod,
          utr: data.provider?.registrationPayment?.utr || form.utr.trim(),
          status: data.provider?.registrationPayment?.status || 'pending_verification',
          submittedAt: data.provider?.registrationPayment?.submittedAt || new Date().toISOString(),
        });
        toast.success('Registration submitted successfully!');
        scrollToTop();
      } else {
        const msg = data.message || 'Registration failed. Please review your details and try again.';
        setErrorMsg(msg);
        toast.error(msg);
      }
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Network error connecting to backend.';
      setErrorMsg(msg);
      toast.error('Network error. Please check your internet and try again.');
    } finally {
      setLoading(false);
    }
  };

  const whatsappPaymentMsg = encodeURIComponent(
    `Hi QuickServices, I am registering as a Service Provider.\nName: ${form.name || 'New Provider'}\nPhone: ${form.phone || '-'}\nCategory: ${form.category}\nPlease share the official ₹${REGISTRATION_FEE_INR} UPI QR / payment details.`
  );

  const renderLivePreview = () => (
    <div className="min-w-0 rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] shadow-xl overflow-hidden">
      <div className="h-1.5 w-full bg-[linear-gradient(90deg,#0f62c9,#2563eb,#ff8a3d)]" />
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#60a5fa]">
            <Sparkles className="h-3 w-3" /> Live Profile Preview
          </span>
          {form.emergencyAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-2 py-0.5 text-[10px] font-black text-rose-600 dark:text-rose-400">
              <Zap className="h-3 w-3" /> Urgent Ready
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 min-w-0">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-2 ring-[#0f62c9]/20">
            <UserAvatar
              src={form.profilePicture}
              name={form.name || 'Your Name'}
              className="h-14 w-14 rounded-2xl"
              rounded="rounded-2xl"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
              <span className="truncate">{form.name.trim() || 'Your Full Name'}</span>
              <ShieldCheck className="h-4 w-4 text-[#0f62c9] dark:text-[#60a5fa] shrink-0" />
            </p>
            <p className="text-xs font-bold text-[#ea580c] dark:text-[#ff9f5a] truncate">
              {form.category || 'Your Trade'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate mt-0.5">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{form.city || 'Your City'}</span>
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
          {form.description.trim() ||
            'Your short professional bio will appear here to build customer trust.'}
        </p>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/8 p-2.5 text-center">
          <div className="min-w-0">
            <p className="text-xs font-black text-slate-900 dark:text-white">{form.experience ? `${form.experience} yrs` : '—'}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Experience</p>
          </div>
          <div className="min-w-0 border-x border-slate-200 dark:border-white/10">
            <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">{form.pricePerHour ? `₹${form.pricePerHour}` : '—'}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Starting</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black text-amber-500 flex items-center justify-center gap-0.5">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> New
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Verified</p>
          </div>
        </div>

        {form.services.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Services ({form.services.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {form.services.slice(0, 5).map((s) => (
                <span
                  key={s}
                  className="rounded-full bg-blue-50 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-500/25 px-2.5 py-0.5 text-[10px] font-bold text-[#0f62c9] dark:text-[#60a5fa]"
                >
                  {serviceLabel(s)}
                </span>
              ))}
              {form.services.length > 5 && (
                <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  +{form.services.length - 5} more
                </span>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-white/8 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <Clock3 className="h-3.5 w-3.5" /> Hours
            </span>
            <span className="font-bold truncate">{form.workingHours || 'Not set'}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <CalendarDays className="h-3.5 w-3.5" /> Days
            </span>
            <span className="font-bold truncate">{form.workingDays.length} days / week</span>
          </div>
          {form.languages.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                <Globe className="h-3.5 w-3.5" /> Languages
              </span>
              <span className="font-bold truncate">{form.languages.join(', ')}</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] p-3.5 text-white flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">One-Time Onboarding Fee</p>
            <p className="text-lg font-black leading-tight">₹{REGISTRATION_FEE_INR} Only</p>
          </div>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-black whitespace-nowrap">
            Lifetime Listing
          </span>
        </div>
      </div>
    </div>
  );

  // ======================== SUBMISSION RECEIPT SCREEN ========================
  if (receipt) {
    const methodLabel =
      receipt.method === 'bank_transfer' ? 'Bank Transfer (IMPS/NEFT)' : 'UPI Transfer';
    const verifyMsg = encodeURIComponent(
      `Hi QuickServices Admin, I just submitted my Provider Registration!\nApplication ID: ${receipt.providerId}\nName: ${receipt.name}\nPhone: ${receipt.phone}\nFee: ₹${receipt.amount} (${methodLabel})\nUTR / Ref: ${receipt.utr || 'Screenshot attached'}\nPlease verify & approve my account.`
    );

    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--background)] px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] shadow-2xl">
            <div className="bg-[linear-gradient(135deg,#0b192c,#0f62c9,#2563eb)] p-6 sm:p-8 text-center text-white">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-xl shadow-emerald-950/30 mb-4">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                Application Received
              </span>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
                Welcome to QuickServices, {receipt.name}!
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-blue-100 max-w-md mx-auto">
                Your 3-step provider application has been submitted. Our Handwara verification team will review your profile and ₹{receipt.amount} fee status shortly.
              </p>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              {/* Receipt Details */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-white/10">
                  <span className="font-black uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">
                    Registration Receipt
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                    Pending Payment Verification
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Application ID</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white break-all text-right">
                    {receipt.providerId}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Trade &amp; City</span>
                  <span className="font-bold text-slate-900 dark:text-white text-right">
                    {receipt.category} · {receipt.city}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Registration Fee</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">₹{receipt.amount} INR</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Payment Method</span>
                  <span className="font-bold text-slate-900 dark:text-white text-right">{methodLabel}</span>
                </div>
                {receipt.utr && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">UTR / Reference</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white break-all text-right">
                      {receipt.utr}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Submitted On</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">
                    {new Date(receipt.submittedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Next Steps */}
              <div className="space-y-3">
                <p className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  What Happens Next
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-1">
                    <p className="font-black text-[#0f62c9] dark:text-[#60a5fa]">1. Fee &amp; ID Check</p>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug">
                      Admin verifies your ₹{receipt.amount} fee &amp; profile details.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-1">
                    <p className="font-black text-[#ea580c] dark:text-[#ff9f5a]">2. Approval Email</p>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug">
                      Sent to <span className="break-all font-semibold">{receipt.email}</span>.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-1">
                    <p className="font-black text-emerald-600 dark:text-emerald-400">3. Get Bookings</p>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug">
                      Log in to your Pro Dashboard &amp; accept local jobs.
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 print:hidden">
                <a
                  href={`https://wa.me/${SUPPORT_PHONE}?text=${verifyMsg}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md hover:brightness-95 transition"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Fast-Track on WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-3 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition"
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span>Print Receipt</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-white/10 text-xs print:hidden">
                <Link href="/" className="font-bold text-slate-600 dark:text-slate-400 hover:underline">
                  ← Back to Home
                </Link>
                <Link
                  href="/login?pending=pro"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-5 py-2.5 font-extrabold text-white shadow-md hover:opacity-95 transition"
                >
                  <span>Go to Login</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ======================== MAIN 3-STEP REGISTRATION WIZARD ========================
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--background)] pb-24 sm:pb-16">
      {/* Compact Hero Banner */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] text-white px-4 pt-5 pb-12 sm:px-6 lg:px-8 border-b border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#ff8a3d]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#0f62c9]/30 blur-3xl" />

        <div className="relative mx-auto max-w-6xl space-y-4">
          <div className="[&_nav]:text-blue-200/80 [&_a]:text-blue-200/80 [&_a:hover]:text-white [&_span.font-semibold]:text-white">
            <Breadcrumbs items={[{ name: 'Providers', href: '/providers' }, { name: 'Register' }]} />
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-3xl min-w-0">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-bold text-orange-200 backdrop-blur">
                <BriefcaseBusiness className="h-3.5 w-3.5 text-[#ff8a3d] shrink-0" />
                <span>QuickServices Pro Network • 3-Step Registration</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                Become a Verified Provider in{' '}
                <span className="bg-[linear-gradient(90deg,#60a5fa,#ff9f5a)] bg-clip-text text-transparent whitespace-nowrap">
                  3 Easy Steps
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                List your skills across Kashmir Valley and get direct customer bookings with OTP security &amp; live GPS tracking.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] font-bold shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-3 py-1.5 text-emerald-200">
                <IndianRupee className="h-3.5 w-3.5" /> ₹{REGISTRATION_FEE_INR} One-Time Fee
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1.5 text-white">
                <ShieldCheck className="h-3.5 w-3.5 text-[#60a5fa]" /> Verified Badge
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1.5 text-white">
                <Award className="h-3.5 w-3.5 text-[#ff9f5a]" /> Zero Monthly Fee
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Overlapping Hero Slightly */}
      <div className="relative mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 -mt-7 space-y-5">
        {/* 3-Step Interactive Progress Stepper */}
        <div className="rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-3 sm:p-4 shadow-xl shadow-slate-900/8">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {STEPS.map(({ num, title, subtitle, icon: Icon }) => {
              const isCurrent = step === num;
              const isCompleted = step > num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => goToStep(num as 1 | 2 | 3)}
                  className={`flex min-w-0 flex-col sm:flex-row items-center gap-1.5 sm:gap-3 rounded-2xl border p-2.5 sm:p-3 text-center sm:text-left transition ${
                    isCurrent
                      ? 'border-[#0f62c9] bg-blue-50/90 dark:bg-blue-500/15 dark:border-[#4f9cff] ring-2 ring-[#0f62c9]/15'
                      : isCompleted
                        ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/10'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black transition ${
                      isCurrent
                        ? 'bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] text-white shadow-md'
                        : isCompleted
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[10px] sm:text-xs font-black leading-tight ${
                        isCurrent
                          ? 'text-[#0f62c9] dark:text-[#60a5fa]'
                          : isCompleted
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="sm:hidden">Step {num}</span>
                      <span className="hidden sm:inline">
                        {num}. {title}
                      </span>
                    </p>
                    <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {subtitle}
                    </p>
                    <p className="sm:hidden text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                      {num === 1 ? 'Account' : num === 2 ? 'Trade' : '₹100 Pay'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Slim Gradient Progress Track */}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/8">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#0f62c9,#2563eb,#ff8a3d)] transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Draft Notice / Offline Alert */}
        {draftRestored && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/12 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200">
            <span className="font-semibold">
              Saved draft restored (please re-enter your password &amp; attachments for security).
            </span>
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex items-center gap-1 font-extrabold text-blue-700 dark:text-blue-300 hover:underline shrink-0"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-800 dark:text-rose-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You&apos;re offline. You can fill the form now, and submit once internet is back.</span>
          </div>
        )}

        {/* Mobile Preview Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setPreviewOpenMobile((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] px-4 py-2.5 text-xs font-extrabold text-slate-800 dark:text-slate-100 shadow-xs"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#ff8a3d]" />
              {previewOpenMobile ? 'Hide Live Profile Preview' : 'Preview How Customers See You'}
            </span>
            <span className="text-[#0f62c9] dark:text-[#60a5fa]">{previewOpenMobile ? 'Hide' : 'Show'}</span>
          </button>
          {previewOpenMobile && <div className="mt-3">{renderLivePreview()}</div>}
        </div>

        {/* Two-Column Layout: Form + Sticky Live Preview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          {/* LEFT: 3-Step Form Card */}
          <form
            onSubmit={handleSubmit}
            className="w-full min-w-0 rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161b22] p-4 sm:p-7 shadow-xl shadow-slate-900/5 space-y-6"
          >
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/12 p-3.5 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span className="min-w-0 break-words">{errorMsg}</span>
              </div>
            )}

            {/* ===================== STEP 1: PERSONAL & ACCOUNT ===================== */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-white/10 pb-3.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#0f62c9] dark:text-[#60a5fa]">
                    Step 1 of 3
                  </p>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                    Personal &amp; Account Details
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Your login credentials and basic profile shown to customers.
                  </p>
                </div>

                {/* Profile Photo Upload */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0">
                    <UserAvatar
                      src={form.profilePicture}
                      name={form.name || 'P'}
                      className="h-20 w-20 rounded-2xl border-2 border-white dark:border-white/15 shadow-md"
                      rounded="rounded-2xl"
                    />
                  </div>
                  <div className="min-w-0 flex-1 w-full space-y-2 text-center sm:text-left">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Profile Photo <span className="text-slate-400 font-medium">(recommended)</span>
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#0f62c9] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Photo</span>
                        <input type="file" accept="image/*" className="hidden" onChange={handleProfileUpload} />
                      </label>
                      {form.profilePicture && (
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, profilePicture: '' }))}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={form.profilePicture.startsWith('data:') ? '' : form.profilePicture}
                      onChange={(e) => setForm((prev) => ({ ...prev, profilePicture: e.target.value }))}
                      placeholder="Or paste image URL (https://...)"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Core Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Muzamil War"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="e.g. provider@gmail.com"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Mobile Number (10 digits) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                        }))
                      }
                      placeholder="9682645127"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm font-mono text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        WhatsApp Number
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0f62c9] dark:text-[#60a5fa] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.sameAsPhone}
                          onChange={(e) => setForm((prev) => ({ ...prev, sameAsPhone: e.target.checked }))}
                          className="rounded accent-[#0f62c9]"
                        />
                        Same as mobile
                      </label>
                    </div>
                    <input
                      type="tel"
                      maxLength={10}
                      disabled={form.sameAsPhone}
                      value={form.sameAsPhone ? form.phone : form.whatsappNumber}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          whatsappNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                        }))
                      }
                      placeholder="10-digit WhatsApp number"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm font-mono text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Password + Strength Meter */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Create Strong Password <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Min 8 chars: A-Z, a-z, 0-9, @ symbol"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 pr-11 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>

                  {form.password && (
                    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-500 dark:text-slate-400">Password Strength</span>
                        <span className={strengthMeta.text}>{strengthMeta.label}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div className={`h-full rounded-full transition-all duration-300 ${strengthMeta.bar} ${strengthMeta.width}`} />
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px]">
                        <span className={passwordChecks.length ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>
                          {passwordChecks.length ? '✓' : '○'} 8+ characters
                        </span>
                        <span className={passwordChecks.upper ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>
                          {passwordChecks.upper ? '✓' : '○'} Uppercase (A-Z)
                        </span>
                        <span className={passwordChecks.lower ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>
                          {passwordChecks.lower ? '✓' : '○'} Lowercase (a-z)
                        </span>
                        <span className={passwordChecks.number ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>
                          {passwordChecks.number ? '✓' : '○'} Number (0-9)
                        </span>
                        <span className={`col-span-2 ${passwordChecks.special ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                          {passwordChecks.special ? '✓' : '○'} Special symbol (@, #, $, !, %)
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Languages Spoken */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Languages You Speak
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGE_OPTIONS.map((lang) => {
                      const active = form.languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleLanguage(lang)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                            active
                              ? 'border-[#0f62c9] bg-blue-50 dark:bg-blue-500/20 text-[#0f62c9] dark:text-[#60a5fa]'
                              : 'border-slate-200 dark:border-white/12 bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          {active ? `✓ ${lang}` : lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Short Bio */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-slate-700 dark:text-slate-200">
                      Short Professional Bio
                    </label>
                    <span className="text-[11px] text-slate-400">{form.description.length}/350</span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={350}
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Briefly describe your experience, tools used, and work guarantee..."
                    className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] p-3.5 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* ===================== STEP 2: TRADE, PRICING & DOCUMENTS ===================== */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-white/10 pb-3.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#ea580c] dark:text-[#ff9f5a]">
                    Step 2 of 3
                  </p>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                    Trade, Pricing, Area &amp; Verification Proof
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Choose services you offer, set starting rates, and upload ID proof.
                  </p>
                </div>

                {/* Primary Category */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Primary Trade Category <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    placeholder="e.g. Plumbing, Electrical works, Carpet Repair..."
                    className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm font-bold text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, category: cat }))}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                          form.category === cat
                            ? 'border-[#ff8a3d] bg-orange-50 dark:bg-orange-500/20 text-[#ea580c] dark:text-[#ff9f5a]'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Services Multi-Select */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Specific Services You Provide <span className="text-rose-500">*</span>
                    </label>
                    <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-black text-[#0f62c9] dark:text-[#60a5fa]">
                      {form.services.length} selected
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {AVAILABLE_SERVICES.map((srv) => {
                      const active = form.services.includes(srv.id);
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => toggleService(srv.id)}
                          className={`flex min-w-0 items-center gap-2.5 rounded-2xl border p-2.5 text-left text-xs font-bold transition ${
                            active
                              ? 'border-[#0f62c9] bg-blue-50/90 dark:bg-blue-500/18 text-[#0f62c9] dark:text-[#60a5fa] ring-1 ring-[#0f62c9]/20'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] text-slate-700 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <span className="text-base shrink-0">{srv.icon}</span>
                          <span className="flex-1 min-w-0 truncate">{srv.label}</span>
                          {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0f62c9] dark:text-[#60a5fa]" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Service Adder */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customServiceName}
                      onChange={(e) => setCustomServiceName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomService();
                        }
                      }}
                      placeholder="Add custom service (e.g. Kashmiri Wood Carving, Geyser Fitting)..."
                      className="w-full min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCustomService}
                      className="w-full sm:w-auto rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-4 py-2.5 text-xs font-extrabold hover:opacity-90 transition shrink-0"
                    >
                      + Add Service
                    </button>
                  </div>

                  {/* Removable Custom Chips */}
                  {form.services.filter((s) => !AVAILABLE_SERVICES.some((a) => a.id === s)).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {form.services
                        .filter((s) => !AVAILABLE_SERVICES.some((a) => a.id === s))
                        .map((custom) => (
                          <span
                            key={custom}
                            className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 dark:bg-orange-500/18 border border-orange-200 dark:border-orange-500/30 px-3 py-1 text-[11px] font-bold text-orange-700 dark:text-orange-300"
                          >
                            {custom}
                            <button
                              type="button"
                              onClick={() => toggleService(custom)}
                              aria-label={`Remove ${custom}`}
                              className="hover:text-rose-600"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                {/* Experience, Qualifications & Skills */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Years of Experience <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      placeholder="e.g. 3"
                      value={form.experience}
                      onChange={(e) => setForm((prev) => ({ ...prev, experience: e.target.value }))}
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Qualifications / Certificate
                    </label>
                    <input
                      type="text"
                      value={form.qualifications}
                      onChange={(e) => setForm((prev) => ({ ...prev, qualifications: e.target.value }))}
                      placeholder="e.g. ITI Certified Electrician"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Key Skills (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={form.skills}
                      onChange={(e) => setForm((prev) => ({ ...prev, skills: e.target.value }))}
                      placeholder="e.g. Leak repair, Pipe fitting, Switchboard wiring"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Pricing */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <IndianRupee className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Starting Visit Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRICE_PRESETS.map((price) => (
                        <button
                          key={price}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              pricePerHour: String(price),
                              pricingDetails: `₹${price} base inspection visit fee. Spare parts extra at actuals.`,
                            }))
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition ${
                            form.pricePerHour !== '' && Number(form.pricePerHour) === price
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          ₹{price}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="number"
                      min={100}
                      placeholder="e.g. 499"
                      value={form.pricePerHour}
                      onChange={(e) => setForm((prev) => ({ ...prev, pricePerHour: e.target.value }))}
                      className="rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={form.pricingDetails}
                      onChange={(e) => setForm((prev) => ({ ...prev, pricingDetails: e.target.value }))}
                      placeholder="Pricing note for customers"
                      className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Working Days & Hours & Emergency Toggle */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Working Days <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_DAYS.map((d) => {
                      const active = form.workingDays.includes(d.full);
                      return (
                        <button
                          key={d.full}
                          type="button"
                          onClick={() => toggleDay(d.full)}
                          className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                            active
                              ? 'border-[#0f62c9] bg-[#0f62c9] text-white shadow-xs'
                              : 'border-slate-200 dark:border-white/12 bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Daily Working Hours
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {HOUR_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, workingHours: preset }))}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                            form.workingHours === preset
                              ? 'border-[#0f62c9] bg-blue-50 dark:bg-blue-500/20 text-[#0f62c9] dark:text-[#60a5fa]'
                              : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={form.workingHours}
                      onChange={(e) => setForm((prev) => ({ ...prev, workingHours: e.target.value }))}
                      placeholder="08:00 AM - 08:00 PM"
                      className="w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200/70 dark:border-rose-500/25 bg-rose-50/50 dark:bg-rose-500/10 p-3.5">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                        <span>Available for Urgent / Same-Day Jobs</span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Adds an &ldquo;Urgent Ready&rdquo; badge for faster emergency bookings.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.emergencyAvailable}
                      onClick={() => setForm((prev) => ({ ...prev, emergencyAvailable: !prev.emergencyAvailable }))}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                        form.emergencyAvailable ? 'bg-rose-500' : 'bg-slate-300 dark:bg-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                          form.emergencyAvailable ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Base City / Town <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {KASHMIR_CITIES.map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, city }))}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                          form.city === city
                            ? 'border-[#0f62c9] bg-[#0f62c9] text-white'
                            : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                      placeholder="Base city"
                      className="rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={form.serviceArea}
                      onChange={(e) => setForm((prev) => ({ ...prev, serviceArea: e.target.value }))}
                      placeholder="Coverage areas (e.g. Kupwara, Sopore)"
                      className="rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                      placeholder="Shop / Base doorstep address (e.g. Main Market, Handwara)"
                      className="sm:col-span-2 rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                  </div>
                </div>

                {/* ID Proof & Portfolio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-white/10">
                  <div className="min-w-0 space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      ID / Aadhaar Proof <span className="text-[10px] font-medium text-slate-400">(Private — Admin only)</span>
                    </label>
                    <input
                      type="text"
                      value={form.identityDocument}
                      onChange={(e) => setForm((prev) => ({ ...prev, identityDocument: e.target.value }))}
                      placeholder="Last 4 digits / Trade ID / link"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#0f62c9]">
                        <Upload className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa]" />
                        <span>Attach ID Photo</span>
                        <input type="file" accept="image/*" className="hidden" onChange={handleIdDocUpload} />
                      </label>
                      {form.identityDocName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate max-w-[160px]">
                          <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{form.identityDocName}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Work Portfolio URLs <span className="text-[10px] font-medium text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.portfolioLinks}
                      onChange={(e) => setForm((prev) => ({ ...prev, portfolioLinks: e.target.value }))}
                      placeholder="https://...photo1.jpg, https://..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                    />
                    {portfolioList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {portfolioList.slice(0, 4).map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="relative h-10 w-10 overflow-hidden rounded-lg border border-slate-200 dark:border-white/12"
                          >
                            <Image src={url} alt={`Work ${idx + 1}`} fill unoptimized className="object-cover" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ===================== STEP 3: ₹100 PAYMENT & FINAL REVIEW ===================== */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-white/10 pb-3.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Step 3 of 3
                  </p>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                    ₹{REGISTRATION_FEE_INR} Registration Fee &amp; Final Review
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    One-time onboarding &amp; verification fee. No monthly commission or renewal charge.
                  </p>
                </div>

                {/* Compact Review Summary */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">
                      Application Summary
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button type="button" onClick={() => setStep(1)} className="font-bold whitespace-nowrap text-[#0f62c9] dark:text-[#60a5fa] hover:underline">
                        Edit 1
                      </button>
                      <button type="button" onClick={() => setStep(2)} className="font-bold whitespace-nowrap text-[#ea580c] dark:text-[#ff9f5a] hover:underline">
                        Edit 2
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-700 dark:text-slate-200">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 uppercase font-bold">Provider</p>
                      <p className="font-bold truncate">{[form.name.trim(), form.phone.trim()].filter(Boolean).join(' · ') || '—'}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{form.email.trim() || '—'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 uppercase font-bold">Trade &amp; Rate</p>
                      <p className="font-bold truncate">
                        {form.category.trim() || '—'}
                        {form.pricePerHour ? ` · ₹${form.pricePerHour}` : ''}
                        {form.experience ? ` (${form.experience} yrs)` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {form.city.trim() || '—'} · {form.services.length} service(s)
                      </p>
                    </div>
                  </div>
                </div>

                {/* ₹100 Fee Breakdown Banner */}
                <div className="rounded-3xl bg-[linear-gradient(135deg,#0b192c_0%,#0f274a_60%,#12315f_100%)] p-5 text-white border border-white/10 shadow-xl space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                        One-Time Provider Onboarding Fee
                      </p>
                      <h3 className="text-xl sm:text-2xl font-black mt-0.5 flex items-baseline gap-2">
                        <span>₹{REGISTRATION_FEE_INR}</span>
                        <span className="text-xs font-semibold text-blue-200">INR only · Lifetime</span>
                      </h3>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] shadow-md">
                      <Wallet className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/12 text-[11px] text-blue-100">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> ID &amp; profile check
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> Verified Pro badge
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> Refundable if rejected
                    </span>
                  </div>
                </div>

                {/* How Payment Works Mini Guide */}
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 text-center text-[11px]">
                  <div>
                    <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-[#0f62c9] text-[10px] font-black text-white">1</span>
                    <p className="mt-1.5 font-bold text-slate-900 dark:text-white leading-tight">Pay ₹{REGISTRATION_FEE_INR}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">UPI or Bank</p>
                  </div>
                  <div className="border-x border-slate-200 dark:border-white/10 px-1">
                    <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-[#ea580c] text-[10px] font-black text-white">2</span>
                    <p className="mt-1.5 font-bold text-slate-900 dark:text-white leading-tight">Add Proof</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">UTR or Screenshot</p>
                  </div>
                  <div>
                    <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">3</span>
                    <p className="mt-1.5 font-bold text-slate-900 dark:text-white leading-tight">Get Verified</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Admin approval</p>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Choose Payment Method <span className="text-rose-500">*</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        { id: 'upi', label: 'UPI App / QR', desc: 'GPay, PhonePe, Paytm, BHIM', icon: Smartphone },
                        { id: 'bank_transfer', label: 'Bank Transfer', desc: 'IMPS / NEFT bank deposit', icon: Building2 },
                      ] as const
                    ).map(({ id, label, desc, icon: Icon }) => {
                      const active = form.paymentMethod === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, paymentMethod: id }))}
                          className={`flex min-w-0 items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                            active
                              ? 'border-[#0f62c9] bg-blue-50/90 dark:bg-blue-500/18 dark:border-[#4f9cff] ring-2 ring-[#0f62c9]/15'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              active
                                ? 'bg-[#0f62c9] text-white shadow-sm'
                                : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">{label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f62c9] text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Method A: UPI Details */}
                {form.paymentMethod === 'upi' && (
                  <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/8 p-4 sm:p-5 space-y-4">
                    {OFFICIAL_UPI_ID ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0d1117] border border-blue-100 dark:border-white/10 p-3.5">
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            Official QuickServices UPI ID
                          </p>
                          <p className="text-sm font-mono font-black text-slate-900 dark:text-white break-all mt-0.5">
                            {OFFICIAL_UPI_ID}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{OFFICIAL_UPI_NAME}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void copyValue('upi', OFFICIAL_UPI_ID, 'UPI ID')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                          >
                            {copiedKey === 'upi' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{copiedKey === 'upi' ? 'Copied' : 'Copy'}</span>
                          </button>
                          <a
                            href={upiDeepLink}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>Pay ₹{REGISTRATION_FEE_INR}</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/12 p-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <p className="font-bold">
                          Get the official QuickServices ₹{REGISTRATION_FEE_INR} UPI ID / QR from our team before transferring:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`https://wa.me/${SUPPORT_PHONE}?text=${whatsappPaymentMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Request QR on WhatsApp</span>
                          </a>
                          <a
                            href={`tel:+${SUPPORT_PHONE}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-[#0d1117] px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            <span>{SUPPORT_PHONE_DISPLAY}</span>
                          </a>
                        </div>
                      </div>
                    )}

                    {OFFICIAL_QR_URL && (
                      <div className="flex justify-center">
                        <div className="rounded-2xl bg-white p-3 border border-slate-200 shadow-sm text-center space-y-1.5">
                          <div className="relative h-44 w-44 mx-auto">
                            <Image
                              src={OFFICIAL_QR_URL}
                              alt="Official QuickServices ₹100 UPI QR Code"
                              fill
                              unoptimized
                              className="object-contain"
                            />
                          </div>
                          <p className="text-[11px] font-bold text-slate-700">Scan to pay ₹{REGISTRATION_FEE_INR}</p>
                        </div>
                      </div>
                    )}

                    {/* Payment Proof Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          UTR / Transaction Ref No. <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={form.utr}
                          onChange={(e) => setForm((prev) => ({ ...prev, utr: e.target.value }))}
                          placeholder="e.g. 432198765432 (12 digits)"
                          className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Payer Account Name
                        </label>
                        <input
                          type="text"
                          value={form.payerName}
                          onChange={(e) => setForm((prev) => ({ ...prev, payerName: e.target.value }))}
                          placeholder={form.name || 'Name on UPI app'}
                          className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Payment Screenshot <span className="text-[10px] font-medium text-slate-400">(or required if UTR not entered)</span>
                      </label>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#0d1117] border border-slate-300 dark:border-white/15 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#0f62c9]">
                          <Upload className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa]" />
                          <span>Upload Screenshot</span>
                          <input type="file" accept="image/*" className="hidden" onChange={handlePaymentScreenshotUpload} />
                        </label>
                        {form.paymentScreenshotName && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <FileCheck2 className="h-4 w-4 shrink-0" />
                            <span className="truncate max-w-[160px]">{form.paymentScreenshotName}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  paymentScreenshot: '',
                                  paymentScreenshotName: '',
                                }))
                              }
                              className="text-rose-500 hover:underline text-[11px]"
                            >
                              Remove
                            </button>
                          </span>
                        )}
                      </div>
                      {form.paymentScreenshot && (
                        <div className="relative h-32 w-48 overflow-hidden rounded-xl border border-slate-200 dark:border-white/12 bg-white">
                          <Image
                            src={form.paymentScreenshot}
                            alt="Payment screenshot preview"
                            fill
                            unoptimized
                            className="object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Method B: Bank Transfer */}
                {form.paymentMethod === 'bank_transfer' && (
                  <div className="rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-white/[0.03] p-4 sm:p-5 space-y-4">
                    {hasBankDetails ? (
                      <div className="rounded-2xl bg-white dark:bg-[#0d1117] border border-slate-200 dark:border-white/10 p-3.5 space-y-1.5 text-xs">
                        {OFFICIAL_BANK_NAME && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Bank</span>
                            <span className="font-bold text-slate-900 dark:text-white">{OFFICIAL_BANK_NAME}</span>
                          </div>
                        )}
                        {OFFICIAL_BANK_ACC_NAME && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Account Name</span>
                            <span className="font-bold text-slate-900 dark:text-white">{OFFICIAL_BANK_ACC_NAME}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-2 items-center">
                          <span className="text-slate-500">Account No.</span>
                          <span className="font-mono font-black text-slate-900 dark:text-white">{OFFICIAL_BANK_ACC_NO}</span>
                        </div>
                        <div className="flex justify-between gap-2 items-center">
                          <span className="text-slate-500">IFSC Code</span>
                          <span className="font-mono font-black text-slate-900 dark:text-white">{OFFICIAL_BANK_IFSC}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/12 p-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <p className="font-bold">
                          Contact our Handwara desk to receive official bank transfer details for the ₹{REGISTRATION_FEE_INR} fee:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`https://wa.me/${SUPPORT_PHONE}?text=${whatsappPaymentMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-extrabold text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
                          </a>
                          <a
                            href={`tel:+${SUPPORT_PHONE}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-[#0d1117] px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white"
                          >
                            <Phone className="h-3.5 w-3.5" /> {SUPPORT_PHONE_DISPLAY}
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          IMPS / NEFT Reference No. <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={form.utr}
                          onChange={(e) => setForm((prev) => ({ ...prev, utr: e.target.value }))}
                          placeholder="Transaction / UTR number"
                          className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Account Holder Name
                        </label>
                        <input
                          type="text"
                          value={form.payerName}
                          onChange={(e) => setForm((prev) => ({ ...prev, payerName: e.target.value }))}
                          placeholder={form.name || 'Sender name'}
                          className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:border-[#0f62c9] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#0d1117] border border-slate-300 dark:border-white/15 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#0f62c9]">
                          <Upload className="h-3.5 w-3.5 text-[#0f62c9] dark:text-[#60a5fa]" />
                          <span>Upload Transfer Receipt</span>
                          <input type="file" accept="image/*" className="hidden" onChange={handlePaymentScreenshotUpload} />
                        </label>
                        {form.paymentScreenshotName && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <FileCheck2 className="h-4 w-4 shrink-0" />
                            <span className="truncate max-w-[160px]">{form.paymentScreenshotName}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  paymentScreenshot: '',
                                  paymentScreenshotName: '',
                                }))
                              }
                              className="text-rose-500 hover:underline text-[11px]"
                            >
                              Remove
                            </button>
                          </span>
                        )}
                      </div>
                      {form.paymentScreenshot && (
                        <div className="relative h-32 w-48 overflow-hidden rounded-xl border border-slate-200 dark:border-white/12 bg-white">
                          <Image
                            src={form.paymentScreenshot}
                            alt="Transfer receipt preview"
                            fill
                            unoptimized
                            className="object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Terms & Declaration */}
                <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.agreedTerms}
                    onChange={(e) => setForm((prev) => ({ ...prev, agreedTerms: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded accent-[#0f62c9] shrink-0"
                  />
                  <span className="leading-relaxed">
                    I confirm all details provided are accurate, I understand the{' '}
                    <strong>₹{REGISTRATION_FEE_INR} one-time registration fee</strong> is verified by QuickServices Admin before activation, and I agree to the{' '}
                    <Link href="/terms" target="_blank" className="font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline">
                      Terms
                    </Link>{' '}
                    &amp;{' '}
                    <Link href="/privacy" target="_blank" className="font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
              </div>
            )}

            {/* Navigation Footer Controls */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
              <div className="flex items-center justify-between sm:justify-start gap-3">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : 1));
                      scrollToTop();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-5 py-3 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Already registered?{' '}
                    <Link href="/login" className="font-bold text-[#0f62c9] dark:text-[#60a5fa] hover:underline">
                      Sign in
                    </Link>
                  </p>
                )}
              </div>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-500/25 hover:opacity-95 active:scale-[0.99] transition"
                >
                  <span>{step === 1 ? 'Next: Trade & Pricing' : `Next: ₹${REGISTRATION_FEE_INR} Fee & Review`}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading || !isOnline}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f62c9,#ff8a3d)] px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-500/25 hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50"
                >
                  <span>
                    {loading
                      ? 'Submitting Registration...'
                      : `Submit & Verify ₹${REGISTRATION_FEE_INR} Fee`}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>
          </form>

          {/* RIGHT: Sticky Live Profile Preview (Desktop) */}
          <aside className="hidden lg:block lg:sticky lg:top-24 min-w-0 space-y-4">
            {renderLivePreview()}

            <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-4 space-y-2.5 text-xs">
              <p className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Need help registering?
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Our Handwara team can help you fill your profile or verify your ₹{REGISTRATION_FEE_INR} payment.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`tel:+${SUPPORT_PHONE}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white/10 py-2 text-xs font-bold text-white"
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </a>
                <a
                  href={`https://wa.me/${SUPPORT_PHONE}?text=${whatsappPaymentMsg}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
