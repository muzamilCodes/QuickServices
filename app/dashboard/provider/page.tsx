'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  BriefcaseBusiness, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Navigation, 
  Phone, 
  Radio, 
  ShieldCheck, 
  Star, 
  User, 
  Wrench, 
  XCircle,
  LocateFixed,
  Save,
  MessageSquare,
  AlertCircle,
  Plus,
  Trash2,
  Layers,
  IndianRupee,
  Images,
  Upload,
  Timer,
  Calculator,
  Tag,
  Pencil,
  X,
  Sparkles,
  Check,
  RefreshCw,
  Wallet
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';
import { servicesById, allServices } from '@/lib/services';
import AccountDeletionSection from '@/components/AccountDeletionSection';
import UserAvatar from '@/components/UserAvatar';

type PricingUnit = 'per_hour' | 'per_visit' | 'per_day' | 'per_job';
type AdditionalTimeBilling = '30 minutes' | '1 hour';

const isPricingUnit = (val?: string): val is PricingUnit =>
  val === 'per_hour' || val === 'per_visit' || val === 'per_day' || val === 'per_job';

const isAdditionalTimeBilling = (val?: string): val is AdditionalTimeBilling =>
  val === '30 minutes' || val === '1 hour';

interface CustomService {
  name: string;
  category?: string;
  image?: string;
  price: number;
  priceUnit?: string;
  pricingUnit?: 'per_hour' | 'per_visit' | 'per_day' | 'per_job' | string;
  hourlyRate?: number;
  minDurationHours?: number;
  additionalTimeBilling?: '30 minutes' | '1 hour' | string;
  visitingCharges?: number;
  materialCharges?: number;
  estimatedLabourCost?: number;
  totalEstimatedPrice?: number;
  description?: string;
  details?: string[];
  status?: 'pending' | 'approved' | 'rejected';
  isApproved?: boolean;
  submissionId?: string;
}

interface ProviderProfile {
  _id: string;
  name: string;
  phone: string;
  email: string;
  category: string;
  services: string[];
  customServices?: CustomService[];
  experience: number;
  skills: string[];
  qualifications: string;
  serviceArea: string;
  location?: { city?: string; address?: string; lat?: number; lng?: number };
  pricePerHour: number;
  pricingDetails: string;
  availability?: { days?: string[]; hours?: string; timeSlots?: string[] };
  description: string;
  profilePicture: string;
  isApproved: boolean;
  isAvailable: boolean;
  rating: number;
  totalRatings: number;
  completedBookings: number;
}

interface PayoutRecord {
  _id?: string;
  amount: number;
  paymentDate?: string | null;
  status: 'paid' | 'pending';
  method?: string;
  notes?: string;
}

interface RevenueSummary {
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalEarnings: number;
  completedEarnings: number;
  dailyEarnings?: number;
  weeklyEarnings?: number;
  monthlyEarnings?: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: 'paid' | 'pending';
  lastPaymentDate?: string | null;
  payouts?: PayoutRecord[];
}

interface BookingItem {
  _id: string;
  serviceType: string;
  customerName: string;
  customerPhone: string;
  address?: { fullAddress?: string; city?: string; district?: string; area?: string; pincode?: string };
  addressLocked?: boolean;
  additionalCharge?: { amount?: number; status?: string; reason?: string };
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  status: string;
  amount?: number;
  providerEarnings?: number;
  isRevenueExcluded?: boolean;
  paymentStatus?: 'pending' | 'paid' | 'failed';
  createdAt: string;
}

const CATEGORY_OPTIONS = [
  'Plumbing',
  'Electrical works',
  'Home Cleaning',
  'Appliances',
  'Carpentry',
  'Painting',
  'General Maintenance',
  'Landscaping',
  'Personal Care',
  'Water Purifier & RO',
  'Pest Control'
];

export default function ProviderDashboardPage() {
  const router = useRouter();
  const API_URL = getApiBaseUrl();
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'bookings' | 'services' | 'profile'>('bookings');
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [assignedBookings, setAssignedBookings] = useState<BookingItem[]>([]);
  const [availableBookings, setAvailableBookings] = useState<BookingItem[]>([]);
  const [revenueSummary, setRevenueSummary] = useState<RevenueSummary | null>(null);
  const [showPayoutHistory, setShowPayoutHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [dismissedRequestIds, setDismissedRequestIds] = useState<string[]>([]);

  // New Service Form State with Dynamic Pricing Units (starts clean — no pre-filled fake defaults)
  const [newService, setNewService] = useState({
    name: '',
    icon: '🔧',
    category: '',
    image: '',
    pricingUnit: 'per_visit' as 'per_hour' | 'per_visit' | 'per_day' | 'per_job',
    hourlyRate: 0,
    minDurationHours: 1,
    additionalTimeBilling: '1 hour' as '30 minutes' | '1 hour',
    visitingCharges: 0,
    materialCharges: 0,
    basePrice: 0,
    description: '',
    details: ''
  });
  const [addingService, setAddingService] = useState(false);

  // Automatic labour and total cost calculation
  const calculatedLabourCost = newService.pricingUnit === 'per_hour'
    ? (Math.max(0, Number(newService.hourlyRate) || 0) * Math.max(1, Number(newService.minDurationHours) || 1))
    : Math.max(0, Number(newService.basePrice) || 0);

  const calculatedTotalEstimatedPrice = calculatedLabourCost +
    Math.max(0, Number(newService.visitingCharges) || 0) +
    Math.max(0, Number(newService.materialCharges) || 0);

  // Edit Service State & Modal
  const [editingServiceIndex, setEditingServiceIndex] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [savingEditService, setSavingEditService] = useState(false);
  const [selectedCatalogToAdd, setSelectedCatalogToAdd] = useState('');
  const [editServiceForm, setEditServiceForm] = useState({
    name: '',
    category: 'Plumbing',
    image: '',
    pricingUnit: 'per_hour' as 'per_hour' | 'per_visit' | 'per_day' | 'per_job',
    hourlyRate: 300,
    minDurationHours: 2,
    additionalTimeBilling: '1 hour' as '30 minutes' | '1 hour',
    visitingCharges: 0,
    materialCharges: 0,
    basePrice: 499,
    description: '',
    details: ''
  });

  // Calculate edited service total price
  const calculatedEditLabourCost = editServiceForm.pricingUnit === 'per_hour'
    ? (Math.max(0, Number(editServiceForm.hourlyRate) || 0) * Math.max(1, Number(editServiceForm.minDurationHours) || 1))
    : Math.max(0, Number(editServiceForm.basePrice) || 0);

  const calculatedEditTotalEstimatedPrice = calculatedEditLabourCost +
    Math.max(0, Number(editServiceForm.visitingCharges) || 0) +
    Math.max(0, Number(editServiceForm.materialCharges) || 0);

  // Edit profile state
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    category: '',
    experience: 2,
    qualifications: '',
    serviceArea: '',
    city: '',
    address: '',
    pricePerHour: 499,
    pricingDetails: '',
    workingHours: '',
    timeSlots: [
      '09:00 AM - 11:00 AM',
      '11:00 AM - 01:00 PM',
      '02:00 PM - 04:00 PM',
      '04:00 PM - 06:00 PM',
      '06:00 PM - 08:00 PM'
    ] as string[],
    description: '',
    profilePicture: '',
    isAvailable: true
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Revised Estimate (Additional Charge) Modal State
  const [estimateModal, setEstimateModal] = useState<{ open: boolean; bookingId: string; customerName: string }>({
    open: false,
    bookingId: '',
    customerName: '',
  });
  const [estimateForm, setEstimateForm] = useState({ reason: '', material: 0, labour: 0 });
  const [sendingEstimate, setSendingEstimate] = useState(false);

  const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      toast.error('Please upload a JPG, PNG, WebP, or GIF image');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      input.value = '';
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`${API_URL}/providers/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.url) {
        const fullUrl = data.url.startsWith('http') ? data.url : `${API_URL}${data.url}`;
        setEditForm((prev) => ({ ...prev, profilePicture: fullUrl }));
        toast.success('Profile photo uploaded! Click "Save Profile" to apply.');
      } else {
        toast.error(data.message || 'Failed to upload profile photo');
      }
    } catch {
      toast.error('Network error uploading profile photo');
    } finally {
      input.value = '';
    }
  };

  const handleServiceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      input.value = '';
      return;
    }

    // Immediate local preview for responsive UI
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewService((prev) => ({ ...prev, image: reader.result as string }));
    };
    reader.readAsDataURL(file);

    // Upload to server endpoint to keep payload light
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`${API_URL}/providers/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.url) {
        const fullUrl = data.url.startsWith('http') ? data.url : `${API_URL}${data.url}`;
        setNewService((prev) => ({ ...prev, image: fullUrl }));
        toast.success('Service photo uploaded successfully!');
        return;
      }
      throw new Error(data.message || 'Upload rejected');
    } catch {
      // A base64 placeholder would be rejected on save, so drop it and tell the provider
      setNewService((prev) => ({ ...prev, image: '' }));
      toast.error('Photo could not be uploaded. Please try a smaller image.');
    } finally {
      input.value = '';
    }
  };

  const fetchProviderData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      setLoadError(null);

      const [profRes, bookRes] = await Promise.all([
        fetch(`${API_URL}/providers/me`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${API_URL}/providers/my-bookings`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      const profData = await profRes.json();
      const bookData = await bookRes.json();

      if (profData.success && profData.provider) {
        setProvider(profData.provider);
        setEditForm({
          name: profData.provider.name || '',
          phone: profData.provider.phone || '',
          category: profData.provider.category || '',
          experience: profData.provider.experience || 2,
          qualifications: profData.provider.qualifications || '',
          serviceArea: profData.provider.serviceArea || '',
          city: profData.provider.location?.city || '',
          address: profData.provider.location?.address || '',
          pricePerHour: profData.provider.pricePerHour || 499,
          pricingDetails: profData.provider.pricingDetails || '',
          workingHours: profData.provider.availability?.hours || '08:00 AM - 08:00 PM',
          timeSlots: Array.isArray(profData.provider.availability?.timeSlots) && profData.provider.availability.timeSlots.length > 0
            ? profData.provider.availability.timeSlots
            : [
                '09:00 AM - 11:00 AM',
                '11:00 AM - 01:00 PM',
                '02:00 PM - 04:00 PM',
                '04:00 PM - 06:00 PM',
                '06:00 PM - 08:00 PM'
              ],
          description: profData.provider.description || '',
          profilePicture: profData.provider.profilePicture || '',
          isAvailable: profData.provider.isAvailable !== false
        });
      } else if (!profRes.ok) {
        setLoadError(profData.message || 'Could not load provider profile.');
      }

      if (bookData.success) {
        setAssignedBookings(bookData.assignedBookings || []);
        setAvailableBookings(bookData.availableBookings || []);
        if (bookData.revenueSummary) {
          setRevenueSummary(bookData.revenueSummary);
        }
      }
    } catch (err) {
      console.error(err);
      setLoadError('Network error while loading your dashboard. Please retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [API_URL]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    if (isAuthenticated) {
      if (user?.role !== 'provider' && !user?.isAdmin) {
        toast.error('Access Denied: Provider Workspace is reserved for verified Service Providers only.');
        router.push('/dashboard');
        return;
      }
      const timer = setTimeout(() => {
        void fetchProviderData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [authLoading, fetchProviderData, isAuthenticated, router, user]);

  // Handle Toggle Online / Offline
  const handleToggleOnline = async (newOnlineState: boolean) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/providers/me/availability`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isAvailable: newOnlineState })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(newOnlineState ? 'You are now ONLINE and ready for bookings!' : 'You are now OFFLINE.');
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to update availability');
      }
    } catch {
      toast.error('Network error');
    }
  };

  // Handle Accept or Reject
  const handleBookingAction = async (bookingId: string, action: 'accept' | 'reject') => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast.error('You are offline. Reconnect to respond to booking requests.');
      return;
    }
    let reason = '';
    if (action === 'reject') {
      const inputReason = window.prompt('Please provide a reason for declining this booking request (optional):', 'Scheduling conflict or outside service area');
      if (inputReason === null) return; // User cancelled prompt
      reason = inputReason;
    }

    setActionLoadingId(bookingId);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/providers/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action, reason })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(action === 'accept' ? 'Booking Accepted!' : 'Booking Declined');
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Action failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Provider Status Updates (on-the-way, in-progress, completed)
  const updateStatus = async (bookingId: string, newStatus: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast.error('You are offline. Reconnect to update booking status.');
      return;
    }
    setActionLoadingId(bookingId);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/bookings/${bookingId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Booking status changed to: ${newStatus}`);
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Status update failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Adding a New Custom Service
  const handleAddCustomService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast.error('You are offline. Reconnect before submitting a service.');
      return;
    }
    if (!newService.name.trim()) {
      toast.error('Please enter a service name.');
      return;
    }
    if (!newService.category.trim()) {
      toast.error('Please enter or choose a service category.');
      return;
    }
    if (!newService.description.trim()) {
      toast.error('Please write a short description of your service.');
      return;
    }

    if (newService.pricingUnit === 'per_hour') {
      if (!newService.hourlyRate || Number(newService.hourlyRate) <= 0) {
        toast.error('Please enter a valid Hourly Rate greater than ₹0.');
        return;
      }
      if (!newService.minDurationHours || Number(newService.minDurationHours) < 1) {
        toast.error('Minimum booking duration must be at least 1 hour.');
        return;
      }
    } else {
      if (!newService.basePrice || Number(newService.basePrice) <= 0) {
        toast.error('Please enter a valid Service Price greater than ₹0.');
        return;
      }
    }

    setAddingService(true);
    try {
      const token = localStorage.getItem('token');
      const detailsList = newService.details
        ? newService.details.split(',').map((s) => s.trim()).filter(Boolean)
        : [newService.description.trim()];

      // Send base labour price (NOT totalEstimatedPrice) — backend adds visitingCharges + materialCharges once
      const res = await fetch(`${API_URL}/providers/submit-service`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newService.name.trim(),
          icon: newService.icon || '🔧',
          category: newService.category.trim(),
          image: newService.image.trim(),
          pricingUnit: newService.pricingUnit,
          hourlyRate: Number(newService.hourlyRate) || 0,
          minDurationHours: Number(newService.minDurationHours) || 1,
          additionalTimeBilling: newService.additionalTimeBilling,
          visitingCharges: Math.max(0, Number(newService.visitingCharges) || 0),
          materialCharges: Math.max(0, Number(newService.materialCharges) || 0),
          price: newService.pricingUnit === 'per_hour' ? calculatedLabourCost : Math.max(0, Number(newService.basePrice) || 0),
          priceUnit: newService.pricingUnit === 'per_hour' ? 'hour' : (newService.pricingUnit === 'per_day' ? 'day' : (newService.pricingUnit === 'per_job' ? 'job' : 'visit')),
          description: newService.description.trim(),
          details: detailsList
        })
      });

      const data = await res.json();
      if (data.success) {
        toast.success('Service submitted to Admin for approval! Once approved, it goes live automatically.');
        setNewService({
          name: '',
          icon: '🔧',
          category: '',
          image: '',
          pricingUnit: 'per_visit',
          hourlyRate: 0,
          minDurationHours: 1,
          additionalTimeBilling: '1 hour',
          visitingCharges: 0,
          materialCharges: 0,
          basePrice: 0,
          description: '',
          details: ''
        });
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to submit service');
      }
    } catch {
      toast.error('Network error submitting service');
    } finally {
      setAddingService(false);
    }
  };

  // Image upload for editing a service
  const handleEditServiceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setEditServiceForm((prev) => ({ ...prev, image: reader.result as string }));
    };
    reader.readAsDataURL(file);

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`${API_URL}/providers/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.url) {
        const fullUrl = data.url.startsWith('http') ? data.url : `${API_URL}${data.url}`;
        setEditServiceForm((prev) => ({ ...prev, image: fullUrl }));
        toast.success('Service photo uploaded!');
        return;
      }
      throw new Error(data.message || 'Upload rejected');
    } catch {
      setEditServiceForm((prev) => ({ ...prev, image: '' }));
      toast.error('Photo could not be uploaded. Please try a smaller image.');
    } finally {
      input.value = '';
    }
  };

  // Open Edit Service Modal with prefilled values
  const handleOpenEditModal = (service: CustomService, index: number) => {
    setEditingServiceIndex(index);
    const isHourly = service.pricingUnit === 'per_hour' || service.priceUnit === 'hour';
    setEditServiceForm({
      name: service.name || '',
      category: service.category || 'General Maintenance',
      image: service.image || 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=600&q=80',
      pricingUnit: isPricingUnit(service.pricingUnit) ? service.pricingUnit : (isHourly ? 'per_hour' : 'per_visit'),
      hourlyRate: service.hourlyRate || (isHourly ? service.price : 300),
      minDurationHours: service.minDurationHours || 1,
      additionalTimeBilling: isAdditionalTimeBilling(service.additionalTimeBilling) ? service.additionalTimeBilling : '1 hour',
      visitingCharges: service.visitingCharges || 0,
      materialCharges: service.materialCharges || 0,
      basePrice: service.price || 499,
      description: service.description || '',
      details: Array.isArray(service.details) ? service.details.join(', ') : ''
    });
    setIsEditModalOpen(true);
  };

  // Save changes to edited service
  const handleSaveEditService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingServiceIndex === null) return;
    if (!editServiceForm.name.trim()) {
      toast.error('Please enter service name');
      return;
    }

    setSavingEditService(true);
    try {
      const token = localStorage.getItem('token');
      const detailsList = editServiceForm.details
        ? editServiceForm.details.split(',').map(s => s.trim()).filter(Boolean)
        : [editServiceForm.description || editServiceForm.name];

      const payload = {
        name: editServiceForm.name.trim(),
        category: editServiceForm.category || 'General Maintenance',
        image: editServiceForm.image,
        pricingUnit: editServiceForm.pricingUnit,
        hourlyRate: Number(editServiceForm.hourlyRate) || 0,
        minDurationHours: Number(editServiceForm.minDurationHours) || 1,
        additionalTimeBilling: editServiceForm.additionalTimeBilling,
        visitingCharges: Number(editServiceForm.visitingCharges) || 0,
        materialCharges: Number(editServiceForm.materialCharges) || 0,
        basePrice: Number(editServiceForm.basePrice) || 0,
        price: calculatedEditTotalEstimatedPrice,
        priceUnit: editServiceForm.pricingUnit === 'per_hour' ? 'hour' : (editServiceForm.pricingUnit === 'per_day' ? 'day' : (editServiceForm.pricingUnit === 'per_job' ? 'job' : 'visit')),
        description: editServiceForm.description || editServiceForm.name.trim(),
        details: detailsList
      };

      // Try dedicated endpoint first
      let res = await fetch(`${API_URL}/providers/custom-services/${editingServiceIndex}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      // Fallback to /providers/me if dedicated endpoint returns 404
      if (res.status === 404) {
        const existing = [...(provider?.customServices || [])];
        if (existing[editingServiceIndex]) {
          existing[editingServiceIndex] = {
            ...existing[editingServiceIndex],
            ...payload
          };
          res = await fetch(`${API_URL}/providers/me`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ customServices: existing })
          });
        }
      }

      const data = await res.json();
      if (data.success) {
        toast.success('Service updated successfully!');
        setIsEditModalOpen(false);
        setEditingServiceIndex(null);
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to update service');
      }
    } catch {
      toast.error('Network error saving service');
    } finally {
      setSavingEditService(false);
    }
  };

  // Handle Deleting a Custom Service
  const handleDeleteCustomService = async (index: number) => {
    if (!confirm('Are you sure you want to remove this service from your offerings?')) return;
    try {
      const token = localStorage.getItem('token');
      let res = await fetch(`${API_URL}/providers/custom-services/${index}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fallback to /providers/me
      if (res.status === 404) {
        const existing = provider?.customServices || [];
        const updated = existing.filter((_, i) => i !== index);
        res = await fetch(`${API_URL}/providers/me`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ customServices: updated })
        });
      }

      const data = await res.json();
      if (data.success) {
        toast.success('Service deleted successfully!');
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to delete service');
      }
    } catch {
      toast.error('Network error deleting service');
    }
  };

  // Remove a standard catalog service
  const handleRemoveStandardService = async (serviceId: string) => {
    if (!confirm(`Remove '${servicesById[serviceId]?.name || serviceId}' from your active offerings?`)) return;
    try {
      const token = localStorage.getItem('token');
      let res = await fetch(`${API_URL}/providers/standard-services/${encodeURIComponent(serviceId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fallback to updating provider.services via /providers/me
      if (res.status === 404) {
        const updated = (provider?.services || []).filter(s => s.toLowerCase() !== serviceId.toLowerCase());
        res = await fetch(`${API_URL}/providers/me`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ services: updated })
        });
      }

      const data = await res.json();
      if (data.success) {
        toast.success(`Removed ${servicesById[serviceId]?.name || serviceId}!`);
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to remove service');
      }
    } catch {
      toast.error('Network error removing service');
    }
  };

  // Add a standard catalog service
  const handleAddStandardService = async (serviceId: string) => {
    if (!serviceId) return;
    try {
      const token = localStorage.getItem('token');
      let res = await fetch(`${API_URL}/providers/standard-services/${encodeURIComponent(serviceId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fallback to updating provider.services via /providers/me
      if (res.status === 404) {
        const existing = provider?.services || [];
        if (!existing.some(s => s.toLowerCase() === serviceId.toLowerCase())) {
          res = await fetch(`${API_URL}/providers/me`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ services: [...existing, serviceId] })
          });
        }
      }

      const data = await res.json();
      if (data.success) {
        toast.success(`Added ${servicesById[serviceId]?.name || serviceId} to your services!`);
        setSelectedCatalogToAdd('');
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Failed to add service');
      }
    } catch {
      toast.error('Network error adding service');
    }
  };

  // Save profile edits
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/providers/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: editForm.name,
          phone: editForm.phone,
          category: editForm.category,
          experience: Number(editForm.experience),
          qualifications: editForm.qualifications,
          serviceArea: editForm.serviceArea,
          location: {
            city: editForm.city,
            address: editForm.address
          },
          pricePerHour: Number(editForm.pricePerHour),
          pricingDetails: editForm.pricingDetails,
          availability: {
            hours: editForm.workingHours,
            timeSlots: editForm.timeSlots
          },
          description: editForm.description,
          profilePicture: editForm.profilePicture,
          isAvailable: editForm.isAvailable
        })
      });

      const data = await res.json();
      if (data.success) {
        if (data.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
          useAuthStore.getState().checkAuth();
        }
        toast.success('Profile updated successfully!');
        void fetchProviderData();
      } else {
        toast.error(data.message || 'Update failed');
      }
    } catch {
      toast.error('Network error saving profile');
    } finally {
      setSavingProfile(false);
    }
  };

  // Strict Role Guard: Only providers and admin can view this dashboard
  if (!authLoading && user && user.role !== 'provider' && !user.isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 text-center shadow-xl border border-slate-200 space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <BriefcaseBusiness className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Yeh workspace sirf registered <strong>Service Providers (Pro)</strong> ke liye hai. Customer accounts yahan access nahi kar sakte.
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full rounded-2xl bg-slate-950 py-3 text-xs font-bold text-white hover:bg-slate-800 transition shadow-md"
          >
            Go to My Customer Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          <p className="text-xs font-bold text-slate-500">Loading Provider Workspace...</p>
        </div>
      </div>
    );
  }

  const activeStatuses = ['pending', 'accepted', 'on-the-way', 'arrived', 'in-progress', 'rescheduled'];
  const activeBookingsCount = assignedBookings.filter((b) => activeStatuses.includes(b.status)).length;
  const completedBookingsCount = assignedBookings.filter((b) => b.status === 'completed').length;
  const cancelledBookingsCount = assignedBookings.filter((b) => b.status === 'cancelled').length;
  const formatMoney = (val?: number) => `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;
  const effectiveRevenue: RevenueSummary = revenueSummary || (() => {
    const nonCancelled = assignedBookings.filter((b) => b.status !== 'cancelled');
    const totalEarnings = nonCancelled.reduce((sum, b) => sum + Math.max(0, Number(b.amount) || 0), 0);
    const completedEarnings = assignedBookings
      .filter((b) => b.status === 'completed')
      .reduce((sum, b) => sum + Math.max(0, Number(b.amount) || 0), 0);
    const paidAmount = nonCancelled
      .filter((b) => b.paymentStatus === 'paid')
      .reduce((sum, b) => sum + Math.max(0, Number(b.amount) || 0), 0);
    const pendingAmount = Math.max(0, totalEarnings - paidAmount);
    return {
      totalBookings: assignedBookings.length,
      activeBookings: activeBookingsCount,
      completedBookings: completedBookingsCount,
      cancelledBookings: cancelledBookingsCount,
      totalEarnings,
      completedEarnings,
      dailyEarnings: 0,
      weeklyEarnings: 0,
      monthlyEarnings: completedEarnings,
      paidAmount,
      pendingAmount,
      paymentStatus: totalEarnings > 0 && pendingAmount === 0 ? 'paid' : 'pending',
      lastPaymentDate: null,
      payouts: [],
    };
  })();
  const visibleAvailableBookings = availableBookings.filter((req) => !dismissedRequestIds.includes(req._id));
  const filteredAssignedBookings = assignedBookings.filter((b) => {
    if (bookingFilter === 'active') return activeStatuses.includes(b.status);
    if (bookingFilter === 'completed') return b.status === 'completed';
    if (bookingFilter === 'cancelled') return b.status === 'cancelled';
    return true;
  });
  const displayPhone = provider?.phone || user?.mobile || '';
  const formatPreferredDate = (dateStr?: string) => {
    if (!dateStr) return 'Express';
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const getCleanPhone = (raw?: string) => {
    const digits = (raw || '').replace(/\D/g, '').slice(-10);
    return digits.length >= 10 ? digits : '';
  };

  return (
    <div className="min-h-screen bg-slate-50/70 pb-20">
      
      {/* Top Banner / Pro Profile Summary */}
      <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white pt-10 pb-6 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            
            {/* Identity Info */}
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0">
                <UserAvatar
                  src={provider?.profilePicture}
                  name={provider?.name || user?.username}
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-3xl border-2 border-white/20 shadow-xl"
                  rounded="rounded-3xl"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
                    {provider?.name || user?.username}
                  </h1>
                  {provider?.isApproved ? (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Verified Pro
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/30">
                      Pending Approval
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{provider?.category || 'Service Specialist'}</span>
                  {displayPhone && (
                    <>
                      <span>•</span>
                      <span>📞 {displayPhone}</span>
                    </>
                  )}
                  <span>•</span>
                  <span>📍 {provider?.location?.city || 'Kashmir'}</span>
                </p>
              </div>
            </div>

            {/* Availability Toggle & Quick Metrics */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Go Online / Go Offline Button */}
              <button
                type="button"
                onClick={() => handleToggleOnline(!provider?.isAvailable)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-black transition border shadow-lg ${
                  provider?.isAvailable
                    ? 'bg-emerald-500 text-white border-emerald-400 hover:bg-emerald-600 shadow-emerald-500/20'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${provider?.isAvailable ? 'bg-white animate-pulse' : 'bg-rose-500'}`} />
                <span>{provider?.isAvailable ? 'STATUS: ONLINE (Accepting Jobs)' : 'STATUS: OFFLINE (Paused)'}</span>
              </button>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-y-3 gap-x-2 sm:gap-3 bg-white/10 rounded-2xl p-3 backdrop-blur text-center text-xs w-full sm:w-auto">
                <div className="px-2.5 sm:px-3">
                  <p className="text-slate-300 font-semibold">Active Jobs</p>
                  <p className="text-xl font-black text-white">{activeBookingsCount}</p>
                </div>
                <div className="hidden sm:block h-8 w-px bg-white/20" />
                <div className="px-2.5 sm:px-3">
                  <p className="text-slate-300 font-semibold">Completed</p>
                  <p className="text-xl font-black text-sky-300">{completedBookingsCount}</p>
                </div>
                <div className="hidden sm:block h-8 w-px bg-white/20" />
                <div className="px-2.5 sm:px-3">
                  <p className="text-slate-300 font-semibold">Services</p>
                  <p className="text-xl font-black text-emerald-300">
                    {(provider?.services?.length || 0) + (provider?.customServices?.length || 0)}
                  </p>
                </div>
                <div className="hidden sm:block h-8 w-px bg-white/20" />
                <div className="px-2.5 sm:px-3">
                  <p className="text-slate-300 font-semibold">Rating</p>
                  {provider?.totalRatings && provider.totalRatings > 0 ? (
                    <p className="text-xl font-black text-amber-300 whitespace-nowrap">
                      ★ {provider.rating} ({provider.totalRatings})
                    </p>
                  ) : (
                    <p className="text-sm font-bold text-amber-200/90 mt-1 whitespace-nowrap">
                      No reviews yet
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3 border-t border-white/10 pt-4">
            <button
              onClick={() => setActiveTab('bookings')}
              className={`rounded-full px-5 py-2 text-xs font-bold transition ${
                activeTab === 'bookings'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              My Bookings & Jobs ({assignedBookings.length + visibleAvailableBookings.length})
            </button>
            <button
              onClick={() => setActiveTab('services')}
              className={`rounded-full px-5 py-2 text-xs font-bold transition flex items-center gap-1.5 ${
                activeTab === 'services'
                  ? 'bg-orange-500 text-white shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>My Services & Add Service</span>
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`rounded-full px-5 py-2 text-xs font-bold transition ${
                activeTab === 'profile'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Edit Profile
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Verification Status Notice */}
        {provider && !provider.isApproved && (
          <div className="mb-8 rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shrink-0">
                <Clock className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-amber-950">
                    Application Under Admin Review / Verification Pending
                  </h3>
                  <span className="rounded-full bg-amber-200 text-amber-900 px-2.5 py-0.5 text-[10px] font-black uppercase">
                    Verification In Progress
                  </span>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-amber-800 leading-relaxed">
                  Aapka Service Provider profile submit ho chuka hai aur Admin verification ke liye queued hai. Jaise hi Admin approve karega, aap direct bookings accept kar sakenge.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Load Error Banner */}
        {loadError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-xs font-semibold text-rose-800">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loadError}
            </span>
            <button
              type="button"
              onClick={() => void fetchProviderData(true)}
              className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition"
            >
              Retry
            </button>
          </div>
        )}

        {/* ==================== TAB 1: BOOKINGS ==================== */}
        {activeTab === 'bookings' && (
          <div className="space-y-8">

            {/* Revenue & Payout Summary (Synced with Admin Dashboard) */}
            <section className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] p-5 sm:p-6 shadow-md space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">Revenue &amp; Earnings Summary</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Live totals synced with QuickServices Admin. Cancelled bookings are excluded.
                    </p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase ${
                  effectiveRevenue.paymentStatus === 'paid'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                    : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30'
                }`}>
                  {effectiveRevenue.paymentStatus === 'paid' ? 'Payout Status: Paid' : 'Payout Status: Pending'}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">Total Earnings</p>
                  <p className="mt-1.5 text-2xl font-black text-slate-950 dark:text-white font-mono">{formatMoney(effectiveRevenue.totalEarnings)}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {effectiveRevenue.totalBookings - effectiveRevenue.cancelledBookings} billable booking{effectiveRevenue.totalBookings - effectiveRevenue.cancelledBookings === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10 p-4">
                  <p className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">Completed Earnings</p>
                  <p className="mt-1.5 text-2xl font-black text-blue-800 dark:text-blue-300 font-mono">{formatMoney(effectiveRevenue.completedEarnings)}</p>
                  <p className="mt-0.5 text-[11px] text-blue-700/80 dark:text-blue-300/80">
                    {effectiveRevenue.completedBookings} completed job{effectiveRevenue.completedBookings === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4">
                  <p className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Paid Earnings</p>
                  <p className="mt-1.5 text-2xl font-black text-emerald-800 dark:text-emerald-300 font-mono">{formatMoney(effectiveRevenue.paidAmount)}</p>
                  <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                    {effectiveRevenue.lastPaymentDate ? `Last paid ${formatPreferredDate(effectiveRevenue.lastPaymentDate)}` : 'No payouts recorded yet'}
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4">
                  <p className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-300">Pending Earnings</p>
                  <p className="mt-1.5 text-2xl font-black text-amber-800 dark:text-amber-300 font-mono">{formatMoney(effectiveRevenue.pendingAmount)}</p>
                  <p className="mt-0.5 text-[11px] text-amber-700/80 dark:text-amber-300/80">
                    {effectiveRevenue.cancelledBookings > 0 ? `${effectiveRevenue.cancelledBookings} cancelled excluded` : 'Awaiting settlement'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-white/10">
                <div className="rounded-xl bg-slate-50 dark:bg-[#0f1419] px-3 py-2.5 text-center border border-slate-200/80 dark:border-white/10">
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Today</p>
                  <p className="text-sm font-black font-mono text-slate-900 dark:text-white mt-0.5">{formatMoney(effectiveRevenue.dailyEarnings)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#0f1419] px-3 py-2.5 text-center border border-slate-200/80 dark:border-white/10">
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Last 7 Days</p>
                  <p className="text-sm font-black font-mono text-slate-900 dark:text-white mt-0.5">{formatMoney(effectiveRevenue.weeklyEarnings)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#0f1419] px-3 py-2.5 text-center border border-slate-200/80 dark:border-white/10">
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">This Month</p>
                  <p className="text-sm font-black font-mono text-slate-900 dark:text-white mt-0.5">{formatMoney(effectiveRevenue.monthlyEarnings)}</p>
                </div>
              </div>

              {effectiveRevenue.payouts && effectiveRevenue.payouts.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowPayoutHistory((v) => !v)}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {showPayoutHistory ? 'Hide Payout History' : `View Payout History (${effectiveRevenue.payouts.length})`}
                  </button>
                  {showPayoutHistory && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {effectiveRevenue.payouts.map((entry, idx) => (
                        <div key={entry._id || idx} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0f1419] px-3.5 py-2.5 text-xs flex items-start justify-between gap-2">
                          <div>
                            <p className="font-black text-emerald-700 dark:text-emerald-400 font-mono">{formatMoney(entry.amount)}</p>
                            <p className="text-[11px] uppercase text-slate-600 dark:text-slate-300">{entry.method?.replaceAll('_', ' ') || 'upi'}</p>
                            {entry.notes && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{entry.notes}</p>}
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {entry.paymentDate ? formatPreferredDate(entry.paymentDate) : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
            
            {/* 1. Assigned Jobs */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-xl font-extrabold text-slate-950 flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-blue-600" /> My Assigned Service Requests
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { id: 'all', label: `All (${assignedBookings.length})` },
                    { id: 'active', label: `Active (${activeBookingsCount})` },
                    { id: 'completed', label: `Completed (${completedBookingsCount})` },
                    { id: 'cancelled', label: `Cancelled (${cancelledBookingsCount})` },
                  ] as const).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setBookingFilter(pill.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        bookingFilter === pill.id
                          ? 'bg-slate-950 text-white shadow-sm'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void fetchProviderData(true)}
                    disabled={refreshing}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
              </div>

              {filteredAssignedBookings.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500 text-sm">
                  {assignedBookings.length === 0
                    ? 'No assigned bookings yet. Check incoming job requests below!'
                    : `No ${bookingFilter} bookings found.`}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredAssignedBookings.map((b) => {
                    const cleanCustomerPhone = getCleanPhone(b.customerPhone);
                    const navQuery = b.addressLocked
                      ? ''
                      : [b.address?.fullAddress, b.address?.city].filter(Boolean).join(' ').trim();
                    return (
                    <div key={b._id} className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-md hover:shadow-lg transition space-y-4">
                      
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-2xl">
                            {servicesById[b.serviceType]?.icon || '🔧'}
                          </span>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-950">
                              {servicesById[b.serviceType]?.name || b.serviceType}
                            </h3>
                            <p className="text-xs text-slate-500">Booking #{b._id.slice(-6).toUpperCase()}</p>
                          </div>
                        </div>

                        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                          b.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : b.status === 'on-the-way'
                            ? 'bg-indigo-100 text-indigo-800 animate-pulse'
                            : b.status === 'in-progress'
                            ? 'bg-blue-100 text-blue-800'
                            : b.status === 'accepted'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {b.status}
                        </span>
                      </div>

                      {/* Customer Details & Address */}
                      <div className="rounded-2xl bg-slate-50 p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Customer:</span>
                          <span className="font-bold text-slate-900">{b.customerName || 'Customer'}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Address:</span>
                          <span className="font-medium text-slate-800 text-right max-w-[220px]">
                            {b.addressLocked
                              ? [b.address?.area, b.address?.city, b.address?.district]
                                  .filter((v, idx, arr) => v && arr.findIndex((x) => x?.toLowerCase() === v.toLowerCase()) === idx)
                                  .join(', ') + ' (Exact address unlocks after accepting)'
                              : [b.address?.fullAddress || 'Address on file', b.address?.city]
                                  .filter((v) => Boolean(v))
                                  .filter((v, idx, arr) => arr.indexOf(v) === idx && !(idx > 0 && String(b.address?.fullAddress || '').toLowerCase().includes(String(v).toLowerCase())))
                                  .join(', ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Preferred Slot:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-100 text-right">
                            {formatPreferredDate(b.preferredDate)} • {b.preferredTime || 'ASAP'}
                          </span>
                        </div>
                        {b.description && (
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400 shrink-0">Details:</span>
                            <span className="font-medium text-slate-700 dark:text-slate-200 text-right max-w-[240px] break-words">
                              {b.description}
                            </span>
                          </div>
                        )}
                        <div className="grid grid-cols-3 gap-2 pt-2 mt-1 border-t border-slate-200 dark:border-white/10 text-center">
                          <div className="rounded-lg bg-white dark:bg-[#161b22] border border-slate-200/70 dark:border-white/10 p-1.5">
                            <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Service Amt</span>
                            <span className="font-extrabold text-slate-900 dark:text-white font-mono">{formatMoney(b.amount)}</span>
                          </div>
                          <div className="rounded-lg bg-white dark:bg-[#161b22] border border-slate-200/70 dark:border-white/10 p-1.5">
                            <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Your Earnings</span>
                            <span className={`font-extrabold font-mono ${b.status === 'cancelled' ? 'text-rose-500 line-through' : 'text-emerald-600 dark:text-emerald-400'}`}>
                              {b.status === 'cancelled' ? '₹0' : formatMoney(b.providerEarnings ?? b.amount)}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white dark:bg-[#161b22] border border-slate-200/70 dark:border-white/10 p-1.5">
                            <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Payment</span>
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                              b.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : b.paymentStatus === 'paid'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}>
                              {b.status === 'cancelled' ? 'Excluded' : b.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Contact & Navigation Buttons */}
                      <div className="grid grid-cols-3 gap-2">
                        {cleanCustomerPhone ? (
                          <a
                            href={`tel:+91${cleanCustomerPhone}`}
                            className="flex items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
                          >
                            <Phone className="h-3.5 w-3.5" /> Call
                          </a>
                        ) : (
                          <span className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-400 cursor-not-allowed">
                            <Phone className="h-3.5 w-3.5" /> No Phone
                          </span>
                        )}
                        {cleanCustomerPhone ? (
                          <a
                            href={`https://wa.me/91${cleanCustomerPhone}?text=Hello%20${encodeURIComponent(b.customerName || 'Customer')},%20I%20am%20your%20QuickServices%20Technician%20for%20booking%20#${b._id.slice(-6)}.`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
                          >
                            <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                        ) : (
                          <span className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-400 cursor-not-allowed">
                            <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
                          </span>
                        )}
                        {navQuery ? (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(navQuery)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-slate-100 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200 transition"
                          >
                            <MapPin className="h-3.5 w-3.5 text-red-600" /> Navigate
                          </a>
                        ) : (
                          <span className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-400 cursor-not-allowed">
                            <MapPin className="h-3.5 w-3.5" /> Navigate
                          </span>
                        )}
                      </div>

                      {/* If pending, provider must accept or reject */}
                      {b.status === 'pending' && (
                        <div className="flex gap-2 pt-2 border-t border-slate-100">
                          <button
                            onClick={() => handleBookingAction(b._id, 'accept')}
                            disabled={actionLoadingId === b._id}
                            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 transition"
                          >
                            Accept Booking
                          </button>
                          <button
                            onClick={() => handleBookingAction(b._id, 'reject')}
                            disabled={actionLoadingId === b._id}
                            className="flex-1 rounded-xl border border-rose-300 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                          >
                            Reject (Provide Reason)
                          </button>
                        </div>
                      )}

                      {/* Terminal State Banner: Completed */}
                      {b.status === 'completed' && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            Job Completed Successfully (Status Locked)
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Final</span>
                        </div>
                      )}

                      {/* Terminal State Banner: Cancelled */}
                      {b.status === 'cancelled' && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-200">
                            <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                            Booking Cancelled (Status Locked)
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Final</span>
                        </div>
                      )}

                      {/* Status Stepper Actions */}
                      {['accepted', 'on-the-way', 'arrived', 'in-progress', 'rescheduled'].includes(b.status) && (
                        <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-2">
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            Update Job Progress:
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <button
                              onClick={() => updateStatus(b._id, 'on-the-way')}
                              disabled={actionLoadingId === b._id}
                              className={`rounded-xl py-2 text-xs font-bold transition flex items-center justify-center gap-1 ${
                                b.status === 'on-the-way'
                                  ? 'bg-indigo-600 text-white shadow-md'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              <Navigation className="h-3 w-3" /> On Way
                            </button>

                            <button
                              onClick={() => updateStatus(b._id, 'arrived')}
                              disabled={actionLoadingId === b._id}
                              className={`rounded-xl py-2 text-xs font-bold transition flex items-center justify-center gap-1 ${
                                b.status === 'arrived'
                                  ? 'bg-cyan-600 text-white shadow-md'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              <MapPin className="h-3 w-3" /> Arrived
                            </button>

                            <button
                              onClick={() => updateStatus(b._id, 'in-progress')}
                              disabled={actionLoadingId === b._id}
                              className={`rounded-xl py-2 text-xs font-bold transition flex items-center justify-center gap-1 ${
                                b.status === 'in-progress'
                                  ? 'bg-blue-600 text-white shadow-md'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              <Wrench className="h-3 w-3" /> Start Work
                            </button>

                            <button
                              onClick={() => updateStatus(b._id, 'completed')}
                              disabled={actionLoadingId === b._id}
                              className="rounded-xl py-2 text-xs font-bold transition flex items-center justify-center gap-1 bg-emerald-600 text-white shadow-md hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Complete
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setEstimateModal({ open: true, bookingId: b._id, customerName: b.customerName });
                              setEstimateForm({ reason: '', material: 0, labour: 0 });
                            }}
                            className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                          >
                            + Send Revised Estimate (Extra Work / Materials)
                          </button>
                          {b.additionalCharge?.amount ? (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                              Estimate ₹{b.additionalCharge.amount}: <span className="uppercase">{b.additionalCharge.status}</span>
                            </p>
                          ) : null}
                        </div>
                      )}

                      {/* Can no longer attend? Mark unavailable */}
                      {['accepted', 'on-the-way'].includes(b.status) && (
                        <button
                          type="button"
                          onClick={() => handleBookingAction(b._id, 'reject')}
                          className="w-full text-center text-[11px] font-bold text-rose-600 hover:underline pt-1"
                        >
                          Cannot attend this job? Mark unavailable & request reassignment
                        </button>
                      )}

                      {/* Live GPS Tracking Link */}
                      <button
                        onClick={() => router.push(`/dashboard/booking/${b._id}`)}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95"
                      >
                        <LocateFixed className="h-3.5 w-3.5" /> Open Live GPS Tracking Map
                      </button>

                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Available Incoming Requests */}
            <div className="pt-8 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-xl font-extrabold text-slate-950 flex items-center gap-2">
                  <Radio className="h-5 w-5 text-amber-500" /> Unassigned Incoming Requests
                </h2>
                {dismissedRequestIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDismissedRequestIds([])}
                    className="text-xs font-bold text-blue-600 hover:underline"
                  >
                    Show {dismissedRequestIds.length} hidden request{dismissedRequestIds.length === 1 ? '' : 's'}
                  </button>
                )}
              </div>

              {visibleAvailableBookings.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 text-xs">
                  No new unassigned requests in your category right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleAvailableBookings.map((req) => (
                    <div key={req._id} className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-sm">
                          {servicesById[req.serviceType]?.name || req.serviceType}
                        </span>
                        <span className="font-mono font-bold text-emerald-700 text-sm">
                          ₹{req.amount || 499}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        📍 {[req.address?.fullAddress, req.address?.city].filter(Boolean).join(', ') || 'Address on file'}
                      </p>
                      <p className="text-xs text-slate-500">
                        🗓 {formatPreferredDate(req.preferredDate)} • {req.preferredTime || 'ASAP'}
                      </p>
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={() => void handleBookingAction(req._id, 'accept')}
                          disabled={actionLoadingId === req._id || !provider?.isApproved}
                          className="flex-1 rounded-xl bg-slate-950 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Accept Booking
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDismissedRequestIds((prev) => (prev.includes(req._id) ? prev : [...prev, req._id]));
                            toast.success('Request hidden from your feed.');
                          }}
                          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                        >
                          Ignore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ==================== TAB 2: MY SERVICES & ADD SERVICE ==================== */}
        {activeTab === 'services' && (
          <div className="space-y-8">
            
            {/* Add Service Card (Pro Dark/Light Design + Live Preview) */}
            <div className="rounded-3xl border border-orange-200 dark:border-orange-500/30 bg-white dark:bg-[#161b22] p-5 sm:p-8 shadow-xl shadow-slate-200/40 dark:shadow-black/40">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-slate-100 dark:border-white/10 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/25">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-black text-slate-950 dark:text-white leading-tight">
                      Add a New Service Offering
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Add your service with icon, photo, clear description, and transparent upfront pricing.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Goes live after Admin review
                </span>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
                <form onSubmit={handleAddCustomService} className="space-y-6 min-w-0">
                  {/* STEP 1: Service Basics & Icon */}
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1419] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500 text-[11px] font-black text-white">1</span>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        Service Details
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Service Name / Title <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Bathroom Leak Repair & Tap Fixing"
                          value={newService.name}
                          onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                          className="w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Service Category <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          list="provider-category-options"
                          value={newService.category}
                          onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                          placeholder="e.g. Plumbing, Electrical works"
                          className="w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                        <datalist id="provider-category-options">
                          {CATEGORY_OPTIONS.map((cat) => (
                            <option key={cat} value={cat} />
                          ))}
                        </datalist>
                      </div>
                    </div>

                    {/* Quick Category Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORY_OPTIONS.slice(0, 8).map((cat) => {
                        const activeCat = newService.category.toLowerCase() === cat.toLowerCase();
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNewService({ ...newService, category: cat })}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition ${
                              activeCat
                                ? 'border-orange-500 bg-orange-500 text-white'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] text-slate-600 dark:text-slate-300 hover:border-orange-400'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>

                    {/* Icon Picker */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Choose Service Icon
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {['🔧', '⚡', '🧹', '❄️', '🔨', '🎨', '🛡️', '🌿', '💇', '🚚', '💧', '📺', '🔐', '💻', '📡', '🔥'].map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => setNewService({ ...newService, icon: ic })}
                            className={`h-9 w-9 rounded-xl border text-lg flex items-center justify-center transition ${
                              newService.icon === ic
                                ? 'border-orange-500 bg-orange-100 dark:bg-orange-500/25 ring-2 ring-orange-500/30 scale-105'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] hover:border-orange-400'
                            }`}
                            aria-label={`Select icon ${ic}`}
                          >
                            {ic}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* STEP 2: Pricing Unit & Rates */}
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1419] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500 text-[11px] font-black text-white">2</span>
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                          Pricing Unit &amp; Rates
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Upfront &amp; transparent billing</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {([
                        { id: 'per_visit', label: 'Per Visit', icon: '🚪', desc: 'Flat visit fee' },
                        { id: 'per_hour', label: 'Per Hour', icon: '⏱️', desc: 'Hourly labour' },
                        { id: 'per_day', label: 'Per Day', icon: '📅', desc: 'Full day rate' },
                        { id: 'per_job', label: 'Per Job', icon: '🛠️', desc: 'Fixed lump sum' },
                      ] as const).map((unit) => {
                        const isSelected = newService.pricingUnit === unit.id;
                        return (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => setNewService({ ...newService, pricingUnit: unit.id })}
                            className={`rounded-2xl p-3 text-left border transition flex flex-col justify-between ${
                              isSelected
                                ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-950 dark:text-orange-100 ring-2 ring-orange-500/30'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] text-slate-700 dark:text-slate-200 hover:border-orange-400'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xl">{unit.icon}</span>
                              {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />}
                            </div>
                            <span className="text-xs font-extrabold">{unit.label}</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{unit.desc}</span>
                          </button>
                        );
                      })}
                    </div>

                    {newService.pricingUnit === 'per_hour' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Hourly Rate (₹) *</label>
                          <div className="relative">
                            <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                            <input
                              type="number"
                              required
                              min={50}
                              placeholder="e.g. 300"
                              value={newService.hourlyRate || ''}
                              onChange={(e) => setNewService({ ...newService, hourlyRate: Number(e.target.value) })}
                              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] text-sm font-bold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Minimum Duration *</label>
                          <select
                            value={newService.minDurationHours}
                            onChange={(e) => setNewService({ ...newService, minDurationHours: Number(e.target.value) })}
                            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                          >
                            <option value={1}>1 hour</option>
                            <option value={2}>2 hours</option>
                            <option value={3}>3 hours</option>
                            <option value={4}>4 hours</option>
                            <option value={6}>6 hours</option>
                            <option value={8}>8 hours (Full shift)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Extra Time Step *</label>
                          <select
                            value={newService.additionalTimeBilling}
                            onChange={(e) => setNewService({ ...newService, additionalTimeBilling: e.target.value as AdditionalTimeBilling })}
                            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                          >
                            <option value="30 minutes">Every 30 minutes</option>
                            <option value="1 hour">Every 1 hour</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Base Service Price (₹) *
                        </label>
                        <div className="relative max-w-xs">
                          <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                          <input
                            type="number"
                            required
                            min={50}
                            placeholder="e.g. 499"
                            value={newService.basePrice || ''}
                            onChange={(e) => setNewService({ ...newService, basePrice: Number(e.target.value) })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] text-sm font-bold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200 dark:border-white/10">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Optional Visiting Charges (₹)
                        </label>
                        <div className="relative">
                          <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                          <input
                            type="number"
                            min={0}
                            placeholder="0 (Free visit)"
                            value={newService.visitingCharges || ''}
                            onChange={(e) => setNewService({ ...newService, visitingCharges: Number(e.target.value) })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Optional Material Charges (₹)
                        </label>
                        <div className="relative">
                          <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                          <input
                            type="number"
                            min={0}
                            placeholder="0 (As actuals)"
                            value={newService.materialCharges || ''}
                            onChange={(e) => setNewService({ ...newService, materialCharges: Number(e.target.value) })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Auto Price Calculation Breakdown */}
                    <div className="rounded-2xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 p-4 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                          <Calculator className="h-3.5 w-3.5" /> Automatic Price Breakdown
                        </span>
                        {newService.pricingUnit === 'per_hour' && (
                          <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 font-mono">
                            ₹{newService.hourlyRate || 0}/hr × {newService.minDurationHours}h
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="rounded-xl bg-white dark:bg-[#161b22] p-2.5 border border-emerald-200/80 dark:border-white/10">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase block">
                            {newService.pricingUnit === 'per_hour' ? 'Labour' : 'Base'}
                          </span>
                          <span className="text-sm font-black font-mono text-slate-900 dark:text-white">₹{calculatedLabourCost}</span>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#161b22] p-2.5 border border-emerald-200/80 dark:border-white/10">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase block">Visiting</span>
                          <span className="text-sm font-black font-mono text-slate-900 dark:text-white">+₹{Number(newService.visitingCharges) || 0}</span>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#161b22] p-2.5 border border-emerald-200/80 dark:border-white/10">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase block">Material</span>
                          <span className="text-sm font-black font-mono text-slate-900 dark:text-white">+₹{Number(newService.materialCharges) || 0}</span>
                        </div>
                        <div className="rounded-xl bg-emerald-600 p-2.5 text-white shadow-sm">
                          <span className="text-[10px] font-bold text-emerald-100 uppercase block">Customer Total</span>
                          <span className="text-base font-black font-mono">₹{calculatedTotalEstimatedPrice}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* STEP 3: Photo & Description */}
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1419] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500 text-[11px] font-black text-white">3</span>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        Service Photo &amp; Description
                      </h3>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                      <div className="relative h-24 w-full sm:w-32 rounded-2xl overflow-hidden border border-dashed border-slate-300 dark:border-white/20 bg-white dark:bg-[#161b22] shrink-0 flex items-center justify-center">
                        {newService.image ? (
                          <img
                            src={newService.image}
                            alt="Service Preview"
                            className="h-full w-full object-cover"
                            onError={() => setNewService((p) => ({ ...p, image: '' }))}
                          />
                        ) : (
                          <span className="text-3xl">{newService.icon || '🔧'}</span>
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-orange-300 dark:border-orange-500/40 bg-orange-50 dark:bg-orange-500/15 px-3.5 py-2 text-xs font-bold text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-500/25 transition">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{newService.image ? 'Change Photo' : 'Upload Photo'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="hidden"
                              onChange={handleServiceImageUpload}
                            />
                          </label>
                          {newService.image && (
                            <button
                              type="button"
                              onClick={() => setNewService({ ...newService, image: '' })}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          )}
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">JPG/PNG/WebP · Max 5MB</span>
                        </div>
                        <input
                          type="url"
                          placeholder="Or paste direct image URL (optional)"
                          value={newService.image}
                          onChange={(e) => setNewService({ ...newService, image: e.target.value })}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Short Description <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10px] text-slate-400">{newService.description.length}/220</span>
                      </div>
                      <textarea
                        rows={2}
                        required
                        maxLength={220}
                        placeholder="e.g. Complete leak detection, washer replacement, and pressure valve check at your doorstep."
                        value={newService.description}
                        onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                        className="w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none resize-none"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        What&apos;s Included (comma separated)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Leak fixing, Tap replacement, 30-day warranty"
                        value={newService.details}
                        onChange={(e) => setNewService({ ...newService, details: e.target.value })}
                        className="w-full rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#161b22] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {['Diagnosis included', 'Doorstep service', '30-day warranty', 'Genuine spare parts', 'Same-day visit'].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              const parts = newService.details.split(',').map((s) => s.trim()).filter(Boolean);
                              if (!parts.some((p) => p.toLowerCase() === chip.toLowerCase())) {
                                setNewService({ ...newService, details: [...parts, chip].join(', ') });
                              }
                            }}
                            className="rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-orange-400 hover:text-orange-600 dark:hover:text-orange-300 transition"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Submit Footer */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      This service is submitted to Admin with full pricing details for verification.
                    </p>
                    <button
                      type="submit"
                      disabled={addingService}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{addingService ? 'Submitting...' : 'Submit Service Offering'}</span>
                    </button>
                  </div>
                </form>

                {/* LIVE CUSTOMER CARD PREVIEW */}
                <aside className="xl:sticky xl:top-24 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0f1419] p-4 space-y-3">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Live Customer Card Preview
                  </p>
                  <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b22] shadow-md">
                    <div className="relative h-36 w-full bg-gradient-to-br from-blue-600/15 via-slate-100 to-orange-500/15 dark:from-blue-500/20 dark:via-[#161b22] dark:to-orange-500/20 flex items-center justify-center overflow-hidden">
                      {newService.image ? (
                        <img src={newService.image} alt="Preview" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-5xl">{newService.icon || '🔧'}</span>
                      )}
                      {newService.category && (
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                          {newService.category}
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-2.5">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                        {newService.name.trim() || 'Your Service Name'}
                      </h4>
                      {provider?.name && (
                        <p className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-500/30">
                          ★ Specialist: {provider.name}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                        {newService.description.trim() || 'Your short service description will appear here for customers.'}
                      </p>
                      {newService.details.trim() && (
                        <div className="flex flex-wrap gap-1">
                          {newService.details.split(',').map((d) => d.trim()).filter(Boolean).slice(0, 3).map((d) => (
                            <span key={d} className="rounded-md bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-300">
                              ✓ {d}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-end justify-between pt-2.5 border-t border-slate-100 dark:border-white/10">
                        <div>
                          <p className="text-base font-black font-mono text-slate-900 dark:text-white">
                            ₹{calculatedTotalEstimatedPrice}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {newService.pricingUnit === 'per_hour'
                              ? `for ${newService.minDurationHours}h min`
                              : `per ${newService.pricingUnit.replace('per_', '')}`}
                          </p>
                        </div>
                        <span className="rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white">
                          Book Now
                        </span>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            </div>

            {/* ==================== 1. STANDARD CATALOG SERVICES ==================== */}
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-950 flex items-center gap-2">
                    <Wrench className="h-5 w-5 text-blue-600" /> Standard Catalog Services
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    QuickServices official services jo aap provide karte hain. Aap inhein anytime add ya remove kar sakte hain.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200 shrink-0">
                  {provider?.services?.length || 0} Catalog Services Active
                </span>
              </div>

              {/* Add Standard Service Selector */}
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                <div className="flex-1 w-full">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                    + Add More Services From Catalog
                  </label>
                  <select
                    value={selectedCatalogToAdd}
                    onChange={(e) => setSelectedCatalogToAdd(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">-- Choose a service to offer --</option>
                    {allServices
                      .filter(s => !(provider?.services || []).some(ps => ps.toLowerCase() === s.id.toLowerCase() || ps.toLowerCase() === s.name.toLowerCase()))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.icon} {s.name} ({s.category}) — {s.price}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!selectedCatalogToAdd}
                  onClick={() => void handleAddStandardService(selectedCatalogToAdd)}
                  className="w-full sm:w-auto mt-2 sm:mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition disabled:opacity-50 disabled:pointer-events-none shadow-sm shrink-0"
                >
                  <Plus className="h-4 w-4" /> Add to My Services
                </button>
              </div>

              {/* List of Standard Services */}
              {(!provider?.services || provider.services.length === 0) ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 text-xs">
                  Aapne abhi koi standard catalog service choose nahi ki hai. Upar wale dropdown se add karein!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {provider.services.map((svcKey) => {
                    const matched = servicesById[svcKey] || allServices.find(s => s.id === svcKey || s.name.toLowerCase() === svcKey.toLowerCase());
                    const name = matched?.name || svcKey;
                    const icon = matched?.icon || '🔧';
                    const category = matched?.category || 'General';
                    const price = matched?.price || '₹499';

                    return (
                      <div key={svcKey} className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1419] p-4 shadow-sm hover:shadow-md transition flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-2xl shrink-0">
                            {icon}
                          </span>
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-slate-900 dark:text-white text-sm truncate">{name}</h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                              <span>{category}</span>
                              <span>•</span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">{price}</span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleRemoveStandardService(svcKey)}
                          title="Remove from offerings"
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/60 dark:bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 hover:text-rose-800 dark:hover:text-rose-200 transition shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ==================== 2. CUSTOM SERVICE OFFERINGS ==================== */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-extrabold text-slate-950 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-orange-500" /> Custom Service Offerings
                </h3>
                <span className="text-xs font-bold text-slate-500">
                  {provider?.customServices?.length || 0} custom services configured
                </span>
              </div>

              {(!provider?.customServices || provider.customServices.length === 0) ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 text-xs">
                  Aapne abhi koi custom service add nahi ki hai. Upar wale form se apni custom service create karein!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {provider.customServices.map((svc, idx) => {
                    const isHourly = svc.pricingUnit === 'per_hour' || svc.priceUnit === 'hour';
                    const unitLabel = svc.pricingUnit === 'per_hour' ? 'Per Hour' :
                      svc.pricingUnit === 'per_day' ? 'Per Day' :
                      svc.pricingUnit === 'per_job' ? 'Per Job' : 'Per Visit';

                    return (
                      <div key={idx} className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-md hover:shadow-xl transition space-y-3 flex flex-col justify-between">
                        <div>
                          <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                            <img
                              src={svc.image || 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=600&q=80'}
                              alt={svc.name}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=600&q=80';
                              }}
                            />
                            <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
                              <span className="rounded-full bg-slate-950/85 backdrop-blur px-3 py-1 text-xs font-black text-white shadow-md">
                                {isHourly
                                  ? `₹${svc.hourlyRate || svc.price} / hr`
                                  : `₹${svc.price} / ${svc.priceUnit || 'visit'}`}
                              </span>
                              {isHourly && svc.minDurationHours && (
                                <span className="rounded-full bg-orange-600/90 backdrop-blur px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                                  Min {svc.minDurationHours}h
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="p-5 pt-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 flex items-center gap-1">
                                <Tag className="h-3 w-3" /> {unitLabel} · {svc.category || 'General'}
                              </span>
                              {svc.isApproved || svc.status === 'approved' ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-black">
                                  ✓ Approved & Live
                                </span>
                              ) : svc.status === 'rejected' ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[10px] font-black">
                                  ✕ Rejected
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-black">
                                  ⏳ Pending Admin Approval
                                </span>
                              )}
                            </div>

                            <h4 className="font-extrabold text-slate-950 text-base leading-snug">
                              {svc.name}
                            </h4>

                            {svc.description && (
                              <p className="text-xs text-slate-600 line-clamp-2">
                                {svc.description}
                              </p>
                            )}

                            {/* Pricing Breakdown Pills */}
                            <div className="pt-2 rounded-2xl bg-slate-50 p-2.5 border border-slate-100 text-[11px] space-y-1">
                              {isHourly ? (
                                <div className="flex items-center justify-between text-slate-700">
                                  <span>Labour ({svc.minDurationHours || 1} hrs min):</span>
                                  <span className="font-bold text-slate-900 font-mono">
                                    ₹{svc.estimatedLabourCost || (svc.hourlyRate || svc.price) * (svc.minDurationHours || 1)}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between text-slate-700">
                                  <span>Base Price:</span>
                                  <span className="font-bold text-slate-900 font-mono">₹{svc.price}</span>
                                </div>
                              )}

                              {(svc.visitingCharges || 0) > 0 && (
                                <div className="flex items-center justify-between text-slate-600 text-[10px]">
                                  <span>Visiting Fee:</span>
                                  <span className="font-semibold font-mono">+₹{svc.visitingCharges}</span>
                                </div>
                              )}
                              {(svc.materialCharges || 0) > 0 && (
                                <div className="flex items-center justify-between text-slate-600 text-[10px]">
                                  <span>Material Fee:</span>
                                  <span className="font-semibold font-mono">+₹{svc.materialCharges}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between text-emerald-800 font-extrabold pt-1 border-t border-slate-200/60">
                                <span>Total Estimated:</span>
                                <span className="font-mono text-xs">₹{svc.totalEstimatedPrice || svc.price}</span>
                              </div>
                            </div>

                            {svc.details && svc.details.length > 0 && (
                              <div className="pt-1 flex flex-wrap gap-1">
                                {svc.details.map((d, dIdx) => (
                                  <span key={dIdx} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                    ✓ {d}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons: Edit & Delete */}
                        <div className="p-4 pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(svc, idx)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-500/35 bg-blue-50/70 dark:bg-blue-500/15 px-3.5 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 hover:text-blue-900 dark:hover:text-blue-200 transition shadow-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit Service
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomService(idx)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/60 dark:bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 hover:text-rose-800 dark:hover:text-rose-200 transition shadow-xs"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ==================== TAB 3: PROFILE MANAGEMENT ==================== */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
          <form onSubmit={handleProfileSave} className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-lg space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-950">Edit Professional Profile</h2>
                <p className="text-xs text-slate-500">Update your contact details, service area, and working hours.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">Availability:</span>
                <button
                  type="button"
                  onClick={() => setEditForm({ ...editForm, isAvailable: !editForm.isAvailable })}
                  className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                    editForm.isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {editForm.isAvailable ? 'Available for Jobs' : 'Unavailable'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Primary Category * (Apna custom category likhein)
                </label>
                <input
                  type="text"
                  list="edit-profile-category-options"
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  placeholder="e.g. Plumbing, Electrician, Carpet Cleaner"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none font-semibold text-slate-900"
                />
                <datalist id="edit-profile-category-options">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Base Price / Inspection Fee (₹)</label>
                <input
                  type="number"
                  value={editForm.pricePerHour}
                  onChange={(e) => setEditForm({ ...editForm, pricePerHour: Number(e.target.value) })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none font-semibold text-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Working Hours</label>
                <input
                  type="text"
                  value={editForm.workingHours}
                  onChange={(e) => setEditForm({ ...editForm, workingHours: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Service Coverage Area</label>
                <input
                  type="text"
                  value={editForm.serviceArea}
                  onChange={(e) => setEditForm({ ...editForm, serviceArea: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Available Time Slots (Shown in Real-Time to Customers)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {[
                    '09:00 AM - 11:00 AM',
                    '11:00 AM - 01:00 PM',
                    '02:00 PM - 04:00 PM',
                    '04:00 PM - 06:00 PM',
                    '06:00 PM - 08:00 PM'
                  ].map((slot) => {
                    const checked = editForm.timeSlots.includes(slot);
                    return (
                      <label
                        key={slot}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition ${
                          checked
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setEditForm((prev) => ({
                              ...prev,
                              timeSlots: prev.timeSlots.includes(slot)
                                ? prev.timeSlots.filter((s) => s !== slot)
                                : [...prev.timeSlots, slot],
                            }));
                          }}
                        />
                        <span>{slot}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Profile Picture (Device se photo upload karein ya URL daalein)
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0">
                    <UserAvatar
                      src={editForm.profilePicture}
                      name={user?.username || editForm.name || 'P'}
                      className="h-20 w-20 rounded-3xl border-2 border-slate-200 shadow-sm"
                      rounded="rounded-3xl"
                    />
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition shadow-sm">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{editForm.profilePicture ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={handleProfileImageUpload}
                        />
                      </label>
                      {editForm.profilePicture && (
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, profilePicture: '' })}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => router.push('/dashboard/settings')}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Email &amp; Password</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="Or paste image URL (https://...)"
                      value={editForm.profilePicture}
                      onChange={(e) => setEditForm({ ...editForm, profilePicture: e.target.value })}
                      className="w-full rounded-2xl border border-slate-300 px-4 py-2 text-xs focus:border-blue-600 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-400">JPG, PNG, WebP, or GIF up to 5 MB. Click &quot;Save Changes&quot; below to update everywhere.</p>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Professional Bio Description</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 p-3.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-8 py-3 text-sm font-bold text-white shadow-lg hover:bg-slate-800 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
          <AccountDeletionSection />
          </div>
        )}

      </div>

      {/* ==================== EDIT SERVICE MODAL ==================== */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                  <Pencil className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-950">
                    Edit Service Offering
                  </h3>
                  <p className="text-xs text-slate-500">Update pricing, description, category, and details.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingServiceIndex(null);
                }}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEditService} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Service Name *</label>
                  <input
                    type="text"
                    required
                    value={editServiceForm.name}
                    onChange={(e) => setEditServiceForm({ ...editServiceForm, name: e.target.value })}
                    className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                  <input
                    type="text"
                    required
                    list="provider-edit-category-options"
                    value={editServiceForm.category}
                    onChange={(e) => setEditServiceForm({ ...editServiceForm, category: e.target.value })}
                    className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                  <datalist id="provider-edit-category-options">
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Pricing Unit Selection */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Pricing Unit
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { id: 'per_hour', label: 'Per Hour', icon: '⏱️' },
                    { id: 'per_visit', label: 'Per Visit', icon: '🚪' },
                    { id: 'per_day', label: 'Per Day', icon: '📅' },
                    { id: 'per_job', label: 'Per Job', icon: '🛠️' },
                  ] as const).map((unit) => {
                    const isSelected = editServiceForm.pricingUnit === unit.id;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setEditServiceForm({ ...editServiceForm, pricingUnit: unit.id })}
                        className={`rounded-2xl p-2.5 text-left border transition flex items-center gap-2 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 text-blue-950 dark:bg-blue-500/20 dark:border-blue-400 dark:text-blue-100 font-bold ring-2 ring-blue-400/40'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1419] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="text-lg">{unit.icon}</span>
                        <span className="text-xs">{unit.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Rates Input */}
              {editServiceForm.pricingUnit === 'per_hour' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hourly Rate (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editServiceForm.hourlyRate}
                      onChange={(e) => setEditServiceForm({ ...editServiceForm, hourlyRate: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Minimum Booking Hours *</label>
                    <input
                      type="number"
                      min="1"
                      max="12"
                      required
                      value={editServiceForm.minDurationHours}
                      onChange={(e) => setEditServiceForm({ ...editServiceForm, minDurationHours: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Base Price (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editServiceForm.basePrice}
                    onChange={(e) => setEditServiceForm({ ...editServiceForm, basePrice: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              {/* Extra Charges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Visiting / Inspection Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editServiceForm.visitingCharges}
                    onChange={(e) => setEditServiceForm({ ...editServiceForm, visitingCharges: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Material Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editServiceForm.materialCharges}
                    onChange={(e) => setEditServiceForm({ ...editServiceForm, materialCharges: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Total Estimated Price Preview */}
              <div className="rounded-2xl bg-emerald-600 text-white p-4 shadow-md flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-200 uppercase tracking-wider block">Total Estimated Price</span>
                  <span className="text-xl font-black font-mono">₹{calculatedEditTotalEstimatedPrice}</span>
                </div>
                <span className="text-xs text-emerald-100 bg-white/10 px-3 py-1 rounded-full">
                  {editServiceForm.pricingUnit === 'per_hour' ? `for ${editServiceForm.minDurationHours}h min` : `per ${editServiceForm.pricingUnit.replace('per_', '')}`}
                </span>
              </div>

              {/* Image & Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Service Photo</label>
                <div className="flex items-center gap-3">
                  <div className="relative h-14 w-20 rounded-xl overflow-hidden border border-slate-300 bg-slate-100 shrink-0">
                    <img
                      src={editServiceForm.image || '/hero-user.jpg'}
                      alt="Preview"
                      className="h-full w-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=600&q=80'; }}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-xs">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload New Photo</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleEditServiceImageUpload} />
                    </label>
                    <input
                      type="url"
                      placeholder="or paste image URL"
                      value={editServiceForm.image}
                      onChange={(e) => setEditServiceForm({ ...editServiceForm, image: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Short Description *</label>
                <input
                  type="text"
                  required
                  value={editServiceForm.description}
                  onChange={(e) => setEditServiceForm({ ...editServiceForm, description: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">What&apos;s Included (comma separated)</label>
                <input
                  type="text"
                  value={editServiceForm.details}
                  onChange={(e) => setEditServiceForm({ ...editServiceForm, details: e.target.value })}
                  placeholder="e.g. Diagnosis, Spare parts warranty, Doorstep service"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingServiceIndex(null);
                  }}
                  className="rounded-2xl border border-slate-300 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditService}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingEditService ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revised Estimate (Additional Charge) Modal */}
      {estimateModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Send Revised Estimate</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">For {estimateModal.customerName} — requires customer approval before applying.</p>
              </div>
              <button type="button" onClick={() => setEstimateModal({ open: false, bookingId: '', customerName: '' })}>
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Reason for Extra Charge *</label>
                <input
                  type="text"
                  value={estimateForm.reason}
                  onChange={(e) => setEstimateForm({ ...estimateForm, reason: e.target.value })}
                  placeholder="e.g. Copper pipe replacement + extra labour"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Material Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={estimateForm.material}
                    onChange={(e) => setEstimateForm({ ...estimateForm, material: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Extra Labour (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={estimateForm.labour}
                    onChange={(e) => setEstimateForm({ ...estimateForm, labour: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-between rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 font-bold text-amber-900 dark:text-amber-200">
                <span>Total Additional Estimate</span>
                <span className="font-mono">₹{estimateForm.material + estimateForm.labour}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEstimateModal({ open: false, bookingId: '', customerName: '' })}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingEstimate || !estimateForm.reason.trim() || (estimateForm.material + estimateForm.labour) <= 0}
                onClick={async () => {
                  const total = estimateForm.material + estimateForm.labour;
                  setSendingEstimate(true);
                  try {
                    const res = await fetch(`${API_URL}/bookings/${estimateModal.bookingId}/additional-charge`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${localStorage.getItem('token')}`,
                      },
                      body: JSON.stringify({
                        reason: estimateForm.reason.trim(),
                        material: estimateForm.material,
                        labour: estimateForm.labour,
                        amount: total,
                      }),
                    });
                    const data = await res.json();
                    if (data.success) {
                      toast.success('Revised estimate sent to customer for approval!');
                      setEstimateModal({ open: false, bookingId: '', customerName: '' });
                      void fetchProviderData(true);
                    } else {
                      toast.error(data.message || 'Could not send estimate');
                    }
                  } catch {
                    toast.error('Network error sending estimate');
                  } finally {
                    setSendingEstimate(false);
                  }
                }}
                className="flex-1 rounded-xl bg-amber-600 hover:bg-amber-700 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {sendingEstimate ? 'Sending...' : 'Send for Approval'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
