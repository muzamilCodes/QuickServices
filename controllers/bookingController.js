const crypto = require('crypto');
const Booking = require('../models/Booking');
const Provider = require('../models/Provider');
const { User } = require('../models/userModel');
const { sendEmail, generateBookingTemplate, generateNotificationTemplate, generateOtpTemplate } = require('../utilities/emailService');
const WhatsAppService = require('../services/whatsappService');
const loyaltyService = require('../utilities/loyaltyService');
const { sendNotification } = require('../utilities/notificationService');

const bookingOTPs = new Map();
const MAX_BOOKING_OTP_ATTEMPTS = 5;
const generateOTP = () => crypto.randomInt(100000, 1000000).toString();
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const safeOtpMatch = (expected, provided) => {
  const a = Buffer.from(String(expected || '').trim());
  const b = Buffer.from(String(provided || '').trim());
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

// Live tracking and status updates are scoped to the two people in a booking:
// the customer who created it and the specialist assigned to it.
const isBookingParticipant = async (booking, userId) => {
  if (!booking || !userId) return false;
  const bookingOwnerId = booking.user?._id ?? booking.user;
  if (String(bookingOwnerId) === String(userId)) return true;
  const providerId = booking.provider?._id ?? booking.provider;
  if (!providerId) return false;
  const provider = await Provider.findById(providerId).select('userId');
  return Boolean(provider?.userId) && String(provider.userId) === String(userId);
};

const validateCouponCode = async (userId, couponCode) => {
  if (!couponCode) return null;
  const coupon = await loyaltyService.validateCouponForUser(userId, couponCode);
  if (!coupon) {
    throw new Error('Invalid or expired coupon code');
  }
  return coupon;
};

const createBooking = async (req, res) => {
  try {
    const userId = req.userId;
    const {
      serviceType,
      customerName,
      customerPhone,
      address,
      description,
      preferredDate,
      preferredTime,
      isEmergency = false,
    } = req.body;

    if (!serviceType || !customerName || !customerPhone || !address?.fullAddress || !description) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const user = await User.findById(userId).select('email username');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const otp = generateOTP();
    const amountByServiceType = {
      plumber: 499,
      electrician: 499,
      driver: 399,
      cleaner: 399,
      carpenter: 599,
      painter: 699,
      mechanic: 499,
      gardener: 399,
      ac: 599,
      tv: 499,
      laundry: 299,
      cook: 499,
      pet: 399,
      locksmith: 349,
      computer: 499,
      wifi: 299,
      delivery: 199,
      glass: 449,
      bathroom: 399,
      sofa: 499,
      kitchen: 599,
      inspection: 399,
      inverter: 499,
      tank: 599,
      polish: 499,
      appliance: 499,
      door: 399,
      moving: 999,
      pest: 799,
      cctv: 699,
      salon: 399,
      babysitter: 249,
      eldercare: 299,
      nurse: 599,
      tutor: 299,
      carwash: 349,
      chimney: 499,
      waterpurifier: 449,
    };

    let originalAmount = amountByServiceType[serviceType] ?? 0;
    const Service = require('../models/Service');
    const mongoose = require('mongoose');
    const isObjId = mongoose.Types.ObjectId.isValid(serviceType);
    const dbService = await Service.findOne({
      $or: [
        { id: serviceType },
        { name: serviceType },
        ...(isObjId ? [{ _id: serviceType }] : [])
      ]
    });

    if (dbService) {
      originalAmount = dbService.totalEstimatedPrice || dbService.basePrice || originalAmount || 499;
    }

    // Always compute pricing server-side from catalog/DB (never trust client-submitted amount)
    if (!originalAmount || originalAmount <= 0) {
      originalAmount = 499;
    }
    const payableAmount = originalAmount;

    const targetProviderId = req.body.providerId || dbService?.providerId || null;
    if (targetProviderId && preferredDate && preferredTime) {
      const pDate = new Date(preferredDate);
      if (!isNaN(pDate.getTime())) {
        const startOfDay = new Date(pDate); startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(pDate); endOfDay.setHours(23, 59, 59, 999);
        const conflict = await Booking.findOne({
          provider: targetProviderId,
          preferredDate: { $gte: startOfDay, $lte: endOfDay },
          preferredTime,
          status: { $in: ['accepted', 'on-the-way', 'in-progress'] }
        });
        if (conflict) {
          return res.status(400).json({
            success: false,
            message: 'Sorry, this service provider is already booked for the selected time slot. Please choose another time slot.'
          });
        }
      }
    }

    bookingOTPs.set(userId, {
      otp,
      attempts: 0,
      expiry: Date.now() + 10 * 60 * 1000,
      bookingData: {
        serviceType,
        customerName,
        customerPhone,
        address,
        description,
        preferredDate,
        preferredTime,
        isEmergency,
        couponCode: req.body.couponCode || null,
        originalAmount,
        amount: payableAmount,
        dbServiceId: dbService ? dbService._id : null,
        providerId: targetProviderId,
      },
    });


    let emailSent = true;
    try {
      const { html, text } = generateOtpTemplate(otp, 'Booking Verification');
      await sendEmail(
        user.email,
        'QuickServices: your booking verification code',
        html,
        text
      );
    } catch (emailError) {
      emailSent = false;
      console.error('Booking OTP email failed:', emailError && emailError.message ? emailError.message : emailError);

      if (process.env.ALLOW_BOOKING_WITHOUT_EMAIL === 'true') {
        try {
          const bookingData = bookingOTPs.get(userId).bookingData;
          const couponCode = bookingData.couponCode || null;

          let coupon = null;
          if (couponCode) {
            try {
              coupon = await loyaltyService.validateCouponForUser(userId, couponCode);
            } catch (err) {
              coupon = null;
            }
          }

          if (coupon) {
            await loyaltyService.applyCouponToBookingData(bookingData, coupon);
            coupon.status = 'used';
            coupon.usedAt = new Date();
          }

          let fallbackProvider = null;
          if (bookingData.providerId) {
            fallbackProvider = await Provider.findById(bookingData.providerId);
          }
          if (!fallbackProvider && bookingData.dbServiceId) {
            const Service = require('../models/Service');
            const dbSvc = await Service.findById(bookingData.dbServiceId);
            if (dbSvc && dbSvc.providerId) {
              fallbackProvider = await Provider.findById(dbSvc.providerId);
            }
          }
          if (!fallbackProvider) {
            const matchQuery = {
              $or: [
                { services: { $in: [bookingData.serviceType, String(bookingData.serviceType).toLowerCase()] } },
                { category: new RegExp(`^${escapeRegExp(bookingData.serviceType)}$`, 'i') }
              ]
            };
            fallbackProvider = await Provider.findOne({ isApproved: true, ...matchQuery })
              || await Provider.findOne(matchQuery);
          }

          const newBooking = new Booking({
            user: userId,
            provider: fallbackProvider ? fallbackProvider._id : (bookingData.providerId || undefined),
            serviceType: bookingData.serviceType,
            customerName: bookingData.customerName,
            customerPhone: bookingData.customerPhone,
            address: bookingData.address,
            description: bookingData.description,
            preferredDate: bookingData.preferredDate,
            preferredTime: bookingData.preferredTime,
            isEmergency: bookingData.isEmergency,
            bookingMode: 'system',
            otpVerified: false,
            status: 'pending',
            appliedCoupon: coupon ? coupon.code : null,
            isLoyaltyDiscount: !!coupon,
            discountAmount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
            originalAmount: bookingData.originalAmount || 0,
            amount: bookingData.amount || bookingData.originalAmount || 0,
          });


          await newBooking.save();
          if (coupon) await coupon.save();
          bookingOTPs.delete(userId);

          const message = coupon
            ? `Booking created with 50% coupon ${coupon.code} applied (email failed). Please contact support if you did not receive confirmation.`
            : 'Booking created (email failed). Please contact support if you did not receive confirmation.';

          return res.json({ success: true, message, booking: newBooking, loyaltyDiscount: !!coupon });
        } catch (createErr) {
          console.error('Fallback booking creation failed:', createErr);
          return res.status(500).json({ success: false, message: 'Unable to send booking OTP email right now. Please try again.' });
        }
      }

      // Email did not go out and no OTP-less booking was allowed: the user cannot receive a
      // code, so fail instead of printing the code in the API response.
      console.error(`Booking OTP email failed for ${user.email}`);
      return res.status(500).json({
        success: false,
        message: 'Unable to send the booking verification email right now. Please try again.',
      });
    }

    console.log(`Booking OTP sent to ${user.email}`);

    return res.json({
      success: true,
      message: 'OTP sent to your email. Please verify to confirm booking.',
      requiresOTP: true,
      emailSent,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const verifyBookingOTP = async (req, res) => {
  try {
    const userId = req.userId;
    const { otp, bookingMode = 'system' } = req.body;

    const otpData = bookingOTPs.get(userId);
    if (!otpData) {
      return res.status(400).json({ success: false, message: 'No pending booking found.' });
    }
    if (Date.now() > otpData.expiry) {
      bookingOTPs.delete(userId);
      return res.status(400).json({ success: false, message: 'OTP expired.' });
    }
    if ((otpData.attempts || 0) >= MAX_BOOKING_OTP_ATTEMPTS) {
      bookingOTPs.delete(userId);
      return res.status(429).json({ success: false, message: 'Too many invalid OTP attempts. Please create the booking again.' });
    }
    if (!safeOtpMatch(otpData.otp, otp)) {
      otpData.attempts = (otpData.attempts || 0) + 1;
      if (otpData.attempts >= MAX_BOOKING_OTP_ATTEMPTS) {
        bookingOTPs.delete(userId);
      }
      return res.status(400).json({ success: false, message: 'Invalid OTP.' });
    }

    const bookingData = otpData.bookingData;
    const couponCode = bookingData.couponCode || null;

    let coupon = null;
    if (couponCode) {
      try {
        coupon = await loyaltyService.validateCouponForUser(userId, couponCode);
      } catch (err) {
        coupon = null;
      }
    }

    if (coupon) {
      await loyaltyService.applyCouponToBookingData(bookingData, coupon);
      coupon.status = 'used';
      coupon.usedAt = new Date();
    }

    // Check for a provider for this service
    let matchedProvider = null;
    if (bookingData.providerId) {
      matchedProvider = await Provider.findById(bookingData.providerId);
    }
    if (!matchedProvider && bookingData.dbServiceId) {
      const Service = require('../models/Service');
      const dbSvc = await Service.findById(bookingData.dbServiceId);
      if (dbSvc && dbSvc.providerId) {
        matchedProvider = await Provider.findById(dbSvc.providerId);
      }
    }
    if (!matchedProvider) {
      const matchQuery = {
        $or: [
          { services: { $in: [bookingData.serviceType, String(bookingData.serviceType).toLowerCase()] } },
          { category: new RegExp(`^${escapeRegExp(bookingData.serviceType)}$`, 'i') }
        ]
      };
      matchedProvider = await Provider.findOne({ isApproved: true, ...matchQuery })
        || await Provider.findOne(matchQuery);
    }

    const assignedProviderId = matchedProvider ? matchedProvider._id : (bookingData.providerId || undefined);

    // Server-side double booking prevention immediately before confirming
    if (assignedProviderId && bookingData.preferredDate && bookingData.preferredTime) {
      const pDate = new Date(bookingData.preferredDate);
      if (!isNaN(pDate.getTime())) {
        const startOfDay = new Date(pDate); startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(pDate); endOfDay.setHours(23, 59, 59, 999);
        const conflict = await Booking.findOne({
          provider: assignedProviderId,
          preferredDate: { $gte: startOfDay, $lte: endOfDay },
          preferredTime: bookingData.preferredTime,
          status: { $in: ['accepted', 'on-the-way', 'in-progress'] }
        });
        if (conflict) {
          return res.status(409).json({
            success: false,
            message: 'Conflict: This provider was just booked for this time slot. Please reschedule or pick another slot.'
          });
        }
      }
    }

    const newBooking = new Booking({
      user: userId,
      provider: assignedProviderId,
      serviceType: bookingData.serviceType,
      customerName: bookingData.customerName,
      customerPhone: bookingData.customerPhone,
      address: bookingData.address,
      description: bookingData.description,
      preferredDate: bookingData.preferredDate,
      preferredTime: bookingData.preferredTime,
      isEmergency: bookingData.isEmergency,
      bookingMode,
      otpVerified: true,
      status: 'pending',
      appliedCoupon: coupon ? coupon.code : null,
      isLoyaltyDiscount: !!coupon,
      discountAmount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
      originalAmount: bookingData.originalAmount || 0,
      amount: bookingData.amount || bookingData.originalAmount || 0,
    });

    await newBooking.save();
    if (coupon) await coupon.save();
    bookingOTPs.delete(userId);

    if (newBooking.provider) {
      await newBooking.populate('provider', 'name phone whatsappNumber');
    }

    // In-App Notifications
    try {
      // 1. Notify Customer
      await sendNotification({
        recipient: userId,
        recipientRole: 'customer',
        title: 'Booking Request Placed',
        message: `Your booking for ${newBooking.serviceType} has been placed. We have notified ${matchedProvider ? matchedProvider.name : 'available service providers'}.`,
        type: 'booking_created',
        bookingId: newBooking._id,
        io: req.io
      });

      // 2. Notify Provider
      if (matchedProvider && matchedProvider.userId) {
        await sendNotification({
          recipient: matchedProvider.userId,
          recipientRole: 'provider',
          title: 'New Booking Request',
          message: `New booking request for ${newBooking.serviceType} from ${newBooking.customerName} on ${newBooking.preferredDate ? new Date(newBooking.preferredDate).toLocaleDateString() : 'Today'} (${newBooking.preferredTime || 'Immediate'}).`,
          type: 'booking_created',
          bookingId: newBooking._id,
          metadata: {
            customerName: newBooking.customerName,
            customerPhone: newBooking.customerPhone,
            address: newBooking.address
          },
          io: req.io
        });
      }

      // 3. Notify Admin
      await sendNotification({
        recipientRole: 'admin',
        title: 'New Booking Placed',
        message: `New booking #${newBooking._id.toString().slice(-6)} created for ${newBooking.customerName} (${newBooking.serviceType}).`,
        type: 'booking_created',
        bookingId: newBooking._id,
        io: req.io
      });
    } catch (notifErr) {
      console.warn('Failed to send in-app notifications:', notifErr.message);
    }

    // Send Confirmation Emails to Customer & Admin
    try {
      const user = await User.findById(userId).select('email username');
      if (user && user.email) {
        const { html: custHtml, text: custText } = generateBookingTemplate(newBooking, false);
        await sendEmail(
          user.email,
          `QuickServices: Booking Confirmed (#${newBooking._id.toString().slice(-6)})`,
          custHtml,
          custText
        );
      }

      const adminEmail = process.env.EMAIL_FROM || 'Quickservices114@gmail.com';
      const { html: adminHtml, text: adminText } = generateBookingTemplate(newBooking, true);
      await sendEmail(
        adminEmail,
        `New Booking: ${newBooking.customerName} - ${newBooking.serviceType.toUpperCase()}`,
        adminHtml,
        adminText
      );

      // Also notify the assigned Service Provider by email
      if (
        matchedProvider?.email &&
        matchedProvider.email.toLowerCase().trim() !== adminEmail.toLowerCase().trim()
      ) {
        const { html: provHtml, text: provText } = generateBookingTemplate(newBooking, false, { forProvider: true });
        await sendEmail(
          matchedProvider.email,
          `QuickServices: New Job Request (#${newBooking._id.toString().slice(-6)})`,
          provHtml,
          provText
        );
      }
    } catch (mailErr) {
      console.warn('Booking email dispatch skipped/failed:', mailErr?.message || mailErr);
    }

    if (coupon) {
      console.log(`Loyalty coupon ${coupon.code} applied for user: ${userId}`);
    }

    if (bookingMode === 'whatsapp') {
      const providers = await Provider.find({
        services: bookingData.serviceType,
        isAvailable: true,
        isApproved: true,
      });

      if (providers.length > 0) {
        const message = WhatsAppService.generateBookingMessage(bookingData);
        const whatsappLink = WhatsAppService.generateWhatsAppLink(providers[0].whatsappNumber, message);
        return res.json({
          success: true,
          message: coupon ? `Booking confirmed with 50% coupon ${coupon.code} applied!` : 'Booking confirmed!',
          booking: newBooking,
          whatsappLink,
          redirectToWhatsApp: true,
          loyaltyDiscount: !!coupon,
          appliedCoupon: coupon ? coupon.code : null,
        });
      }
    }

    return res.json({ 
      success: true, 
      message: coupon ? `Booking confirmed with 50% coupon ${coupon.code} applied!` : 'Booking confirmed!', 
      booking: newBooking,
      loyaltyDiscount: !!coupon,
      appliedCoupon: coupon ? coupon.code : null,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const userId = req.userId;
    const bookings = await Booking.find({ user: userId })
      .populate('provider', 'name phone whatsappNumber')
      .sort({ createdAt: -1 });
    return res.json({ success: true, bookings });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const cancelBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (['in-progress', 'completed', 'cancelled'].includes(booking.status)) {
      return res.status(400).json({ success: false, message: 'Cannot cancel a booking that is already in progress, completed, or cancelled' });
    }

    booking.status = 'cancelled';
    await booking.save();

    try {
      // In-app notifications
      await sendNotification({
        recipient: booking.user,
        recipientRole: 'customer',
        title: 'Booking Cancelled',
        message: `Your booking #${booking._id.toString().slice(-6)} for ${booking.serviceType} has been cancelled.`,
        type: 'booking_cancelled',
        bookingId: booking._id,
        io: req.io
      });

      if (booking.provider) {
        const prov = await Provider.findById(booking.provider);
        if (prov && prov.userId) {
          await sendNotification({
            recipient: prov.userId,
            recipientRole: 'provider',
            title: 'Customer Cancelled Booking',
            message: `Booking #${booking._id.toString().slice(-6)} for ${booking.serviceType} was cancelled by the customer.`,
            type: 'booking_cancelled',
            bookingId: booking._id,
            io: req.io
          });
        }
      }

      await sendNotification({
        recipientRole: 'admin',
        title: 'Booking Cancelled',
        message: `Booking #${booking._id.toString().slice(-6)} was cancelled by customer ${booking.customerName}.`,
        type: 'booking_cancelled',
        bookingId: booking._id,
        io: req.io
      });
    } catch (notifErr) {
      console.warn('Cancel notification error:', notifErr.message);
    }

    return res.json({ success: true, message: 'Booking cancelled successfully', booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const deleteBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findOneAndDelete({ _id: bookingId, user: req.userId });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    return res.json({ success: true, message: 'Booking deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const mongoose = require('mongoose');

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }

    // Determine who is requesting: admin, provider, or customer
    const { User } = require('../models/userModel');
    const reqUser = await User.findById(req.userId).select('role isAdmin');

    let booking = null;

    if (reqUser && (reqUser.isAdmin || reqUser.role === 'admin')) {
      // Admin can see any booking
      booking = await Booking.findById(bookingId)
        .populate('user', 'username email mobile')
        .populate('provider', 'name phone whatsappNumber');
    } else if (reqUser && reqUser.role === 'provider') {
      // Provider can see bookings assigned to them
      const Provider = require('../models/Provider');
      const providerDoc = await Provider.findOne({ userId: req.userId });
      if (providerDoc) {
        booking = await Booking.findOne({ _id: bookingId, provider: providerDoc._id })
          .populate('user', 'username email mobile')
          .populate('provider', 'name phone whatsappNumber');
      }
      // Fallback: also check if booking's user matches (provider registered as customer first)
      if (!booking) {
        booking = await Booking.findOne({ _id: bookingId, user: req.userId })
          .populate('user', 'username email mobile')
          .populate('provider', 'name phone whatsappNumber');
      }
    } else {
      // Customer: can only see their own bookings
      booking = await Booking.findOne({ _id: bookingId, user: req.userId })
        .populate('user', 'username email mobile')
        .populate('provider', 'name phone whatsappNumber');
    }

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    return res.json({ success: true, booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getServices = async (req, res) => {
  try {
    const Service = require('../models/Service');
    const dbServices = await Service.find({}).sort({ createdAt: -1 });
    if (dbServices && dbServices.length > 0) {
      return res.json({ success: true, services: dbServices });
    }
  } catch (err) {
    console.error('getServices db fetch error:', err);
  }

  const services = [
    { id: 'plumber', name: 'Plumber', icon: '🔧', description: 'Leak repair, tap fitting, blocked drains and bathroom plumbing', details: ['Leak repair', 'Tap fitting', 'Drain cleaning'], basePrice: 499, priceUnit: 'visit', rating: 4.8 },
    { id: 'electrician', name: 'Electrician', icon: '⚡', description: 'Switchboards, fans, lights, wiring faults and new installations', details: ['Fan fitting', 'Wiring faults', 'Switchboard repair'], basePrice: 499, priceUnit: 'visit', rating: 4.9 },
    { id: 'driver', name: 'Driver', icon: '🚗', description: 'Local trips, pickups, drops, hourly driving and event transport', details: ['Hourly driver', 'Pickup/drop', 'Outstation support'], basePrice: 399, priceUnit: 'hr', rating: 4.7 },
    { id: 'cleaner', name: 'Cleaner', icon: '🧹', description: 'Home, rental, office and deep cleaning visits', details: ['Home cleaning', 'Office cleaning', 'Deep cleaning'], basePrice: 399, priceUnit: 'visit', rating: 4.8 },
    { id: 'carpenter', name: 'Carpenter', icon: '🔨', description: 'Furniture fixes, wall mounts, shelves and fittings', details: ['Furniture repair', 'Wall mounts', 'Shelf fitting'], basePrice: 599, priceUnit: 'visit', rating: 4.7 },
    { id: 'painter', name: 'Painter', icon: '🎨', description: 'Touch-ups, feature walls and complete room refresh', details: ['Wall touch-up', 'Room painting', 'Patch repair'], basePrice: 699, priceUnit: 'visit', rating: 4.6 },
    { id: 'mechanic', name: 'Mechanic', icon: '🛠️', description: 'Basic car and bike diagnosis with doorstep support', details: ['Bike checkup', 'Car diagnosis', 'Minor fixes'], basePrice: 499, priceUnit: 'visit', rating: 4.6 },
    { id: 'gardener', name: 'Gardener', icon: '🌿', description: 'Pruning, watering, garden cleaning and seasonal upkeep', details: ['Pruning', 'Garden cleanup', 'Plant care'], basePrice: 399, priceUnit: 'visit', rating: 4.7 },
    { id: 'ac', name: 'AC Technician', icon: '❄️', description: 'AC repair, gas refill, installation and servicing', details: ['Gas refill', 'Wet service', 'Installation'], basePrice: 599, priceUnit: 'visit', rating: 4.9 },
    { id: 'tv', name: 'TV Repair', icon: '📺', description: 'LED, LCD, Smart TV fixing and installation', details: ['Panel diagnosis', 'Wall mount', 'Smart TV setup'], basePrice: 499, priceUnit: 'visit', rating: 4.6 },
    { id: 'laundry', name: 'Laundry', icon: '🧺', description: 'Clothes washing, ironing and dry cleaning service', details: ['Wash and fold', 'Ironing', 'Dry cleaning'], basePrice: 299, priceUnit: 'order', rating: 4.7 },
    { id: 'cook', name: 'Cook', icon: '🍳', description: 'Home cooking, event cooking and daily meal prep', details: ['Daily meals', 'Event cooking', 'Meal prep'], basePrice: 499, priceUnit: 'day', rating: 4.8 },
    { id: 'pet', name: 'Pet Care', icon: '🐶', description: 'Pet grooming, walking and basic care', details: ['Pet walk', 'Grooming', 'Feeding visit'], basePrice: 399, priceUnit: 'visit', rating: 4.7 },
    { id: 'locksmith', name: 'Locksmith', icon: '🔐', description: 'Door unlock, key duplication and lock repair', details: ['Door unlock', 'Duplicate key', 'Lock repair'], basePrice: 349, priceUnit: 'visit', rating: 4.6 },
    { id: 'computer', name: 'Computer Repair', icon: '💻', description: 'Laptop, PC repair and software issues', details: ['Laptop repair', 'Software issue', 'PC tune-up'], basePrice: 499, priceUnit: 'visit', rating: 4.7 },
    { id: 'wifi', name: 'WiFi Setup', icon: '📡', description: 'Router setup and internet troubleshooting', details: ['Router setup', 'Speed issue', 'Coverage check'], basePrice: 299, priceUnit: 'visit', rating: 4.6 },
    { id: 'delivery', name: 'Delivery Helper', icon: '📦', description: 'Local parcel pickup and delivery support', details: ['Parcel pickup', 'Document drop', 'Local delivery'], basePrice: 199, priceUnit: 'order', rating: 4.5 },
    { id: 'glass', name: 'Glass Repair', icon: '🪟', description: 'Window glass repair and replacement', details: ['Window repair', 'Glass replacement', 'Sealing'], basePrice: 449, priceUnit: 'visit', rating: 4.5 },
    { id: 'bathroom', name: 'Bathroom Cleaning', icon: '🚿', description: 'Deep bathroom cleaning and sanitization', details: ['Deep cleaning', 'Scale removal', 'Sanitization'], basePrice: 399, priceUnit: 'bathroom', rating: 4.8 },
    { id: 'sofa', name: 'Sofa Cleaning', icon: '🛋️', description: 'Sofa shampooing and stain removal', details: ['Shampooing', 'Vacuuming', 'Stain removal'], basePrice: 499, priceUnit: 'seat', rating: 4.7 },
    { id: 'kitchen', name: 'Kitchen Cleaning', icon: '🧼', description: 'Deep kitchen cleaning and oil removal', details: ['Oil removal', 'Tile cleaning', 'Sink cleanup'], basePrice: 599, priceUnit: 'kitchen', rating: 4.8 },
    { id: 'inspection', name: 'Home Inspection', icon: '🏠', description: 'Basic home maintenance inspection', details: ['Plumbing check', 'Electrical check', 'Safety report'], basePrice: 399, priceUnit: 'visit', rating: 4.6 },
    { id: 'inverter', name: 'Inverter Repair', icon: '🔋', description: 'Battery and inverter repair service', details: ['Battery check', 'Backup issue', 'Wiring check'], basePrice: 499, priceUnit: 'visit', rating: 4.6 },
    { id: 'tank', name: 'Water Tank Cleaning', icon: '🚰', description: 'Overhead tank cleaning and hygiene', details: ['Tank wash', 'Sludge removal', 'Disinfection'], basePrice: 599, priceUnit: 'tank', rating: 4.7 },
    { id: 'polish', name: 'Wood Polish', icon: '🪵', description: 'Furniture polishing and restoration', details: ['Furniture polish', 'Scratch touch-up', 'Restoration'], basePrice: 499, priceUnit: 'visit', rating: 4.6 },
    { id: 'appliance', name: 'Appliance Repair', icon: '🔧', description: 'Fridge, washing machine and mixer repair', details: ['Fridge repair', 'Washer repair', 'Mixer repair'], basePrice: 499, priceUnit: 'visit', rating: 4.7 },
    { id: 'door', name: 'Door Repair', icon: '🚪', description: 'Door hinges, locks and sliding repair', details: ['Hinge repair', 'Handle repair', 'Sliding fix'], basePrice: 399, priceUnit: 'visit', rating: 4.6 },
    { id: 'moving', name: 'Mover', icon: '🚚', description: 'House shifting and packing service', details: ['Packing', 'Loading', 'House shifting'], basePrice: 999, priceUnit: 'job', rating: 4.8 },
    { id: 'pest', name: 'Pest Control', icon: '🛡️', description: 'Cockroach, ant, mosquito, termite and general pest treatment', details: ['Cockroach control', 'Termite check', 'General spray'], basePrice: 799, priceUnit: 'visit', rating: 4.7 },
    { id: 'cctv', name: 'CCTV Setup', icon: '📹', description: 'Camera installation, DVR setup and mobile viewing', details: ['Camera install', 'DVR setup', 'Mobile view'], basePrice: 699, priceUnit: 'camera', rating: 4.6 },
    { id: 'salon', name: 'Salon at Home', icon: '💇', description: 'Haircut, grooming, facial, waxing and home salon appointments', details: ['Haircut', 'Facial', 'Grooming'], basePrice: 399, priceUnit: 'session', rating: 4.8 },
    { id: 'babysitter', name: 'Babysitter', icon: '🍼', description: 'Short-duration child care support for home, events and errands', details: ['Child care', 'Event support', 'Hourly help'], basePrice: 249, priceUnit: 'hr', rating: 4.6 },
    { id: 'eldercare', name: 'Elder Care', icon: '🩺', description: 'Companion visits, medicine reminders and basic non-medical support', details: ['Companion visit', 'Medicine reminder', 'Basic support'], basePrice: 299, priceUnit: 'hr', rating: 4.7 },
    { id: 'nurse', name: 'Nurse Visit', icon: '💉', description: 'Injection support, vitals check and basic home nursing visit', details: ['Vitals check', 'Injection support', 'Dressing help'], basePrice: 599, priceUnit: 'visit', rating: 4.8 },
    { id: 'tutor', name: 'Tutor', icon: '📚', description: 'Home tutoring for school subjects, homework and exam practice', details: ['Homework help', 'Exam practice', 'Subject tuition'], basePrice: 299, priceUnit: 'hr', rating: 4.7 },
    { id: 'carwash', name: 'Car Wash', icon: '🚘', description: 'Exterior wash, interior vacuum, polish and doorstep car cleaning', details: ['Exterior wash', 'Interior vacuum', 'Polish'], basePrice: 349, priceUnit: 'car', rating: 4.6 },
    { id: 'chimney', name: 'Chimney Cleaning', icon: '🔥', description: 'Kitchen chimney filter cleaning, oil removal and suction check', details: ['Filter cleaning', 'Oil removal', 'Suction check'], basePrice: 499, priceUnit: 'chimney', rating: 4.6 },
    { id: 'waterpurifier', name: 'Water Purifier', icon: '💧', description: 'RO service, filter change, leakage repair and water taste checks', details: ['RO service', 'Filter change', 'Leak repair'], basePrice: 449, priceUnit: 'visit', rating: 4.7 },
  ];

  return res.json({ success: true, services });
};

// ===================== LIVE LOCATION TRACKING =====================
const updateLiveLocation = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { lat, lng, heading, speed } = req.body;

    const numLat = Number(lat);
    const numLng = Number(lng);
    if (lat === undefined || lng === undefined || !Number.isFinite(numLat) || !Number.isFinite(numLng) || Math.abs(numLat) > 90 || Math.abs(numLng) > 180) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required' });
    }

    const booking = await Booking.findById(bookingId).populate('provider', 'name phone profilePicture userId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!(await isBookingParticipant(booking, req.userId))) {
      return res.status(403).json({ success: false, message: 'Not allowed to update this booking location' });
    }

    const effectiveRole = booking.provider?.userId && String(booking.provider.userId) === String(req.userId)
      ? 'provider'
      : 'customer';

    const activeStatuses = ['accepted', 'on-the-way', 'in-progress'];
    if (!activeStatuses.includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Live location sharing is inactive for booking in '${booking.status}' status`
      });
    }

    const now = new Date();
    if (effectiveRole === 'provider') {
      booking.providerLiveLocation = {
        lat: numLat,
        lng: numLng,
        heading: heading ? Number(heading) : 0,
        speed: speed ? Number(speed) : 0,
        updatedAt: now
      };
    } else {
      booking.customerLiveLocation = {
        lat: numLat,
        lng: numLng,
        updatedAt: now
      };
    }

    await booking.save();

    // Broadcast through Socket.IO if available
    if (req.io) {
      req.io.to(`booking_${bookingId}`).emit('location_updated', {
        bookingId,
        role: effectiveRole,
        lat: numLat,
        lng: numLng,
        heading: heading ? Number(heading) : 0,
        speed: speed ? Number(speed) : 0,
        updatedAt: now,
        status: booking.status,
        providerLiveLocation: booking.providerLiveLocation,
        customerLiveLocation: booking.customerLiveLocation
      });
    }

    return res.json({
      success: true,
      message: 'Location updated',
      providerLiveLocation: booking.providerLiveLocation,
      customerLiveLocation: booking.customerLiveLocation
    });
  } catch (error) {
    console.error('updateLiveLocation error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getLiveLocation = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findById(bookingId)
      .populate('user', 'username email mobile')
      .populate('provider', 'name phone profilePicture location');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!(await isBookingParticipant(booking, req.userId))) {
      return res.status(403).json({ success: false, message: 'Not allowed to view this booking tracking feed' });
    }

    const activeStatuses = ['accepted', 'on-the-way', 'in-progress'];
    const isTrackingActive = activeStatuses.includes(booking.status);

    // Coordinates resolution
    const providerLat = booking.providerLiveLocation?.lat ?? booking.provider?.location?.lat;
    const providerLng = booking.providerLiveLocation?.lng ?? booking.provider?.location?.lng;

    const customerLat = booking.customerLiveLocation?.lat ?? booking.address?.location?.lat;
    const customerLng = booking.customerLiveLocation?.lng ?? booking.address?.location?.lng;

    let distanceKm = null;
    let eta = null;

    if (providerLat && providerLng && customerLat && customerLng) {
      const R = 6371; // km
      const dLat = (customerLat - providerLat) * Math.PI / 180;
      const dLon = (customerLng - providerLng) * Math.PI / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(providerLat * Math.PI / 180) * Math.cos(customerLat * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      distanceKm = Number((R * c).toFixed(2));

      // Calculate ETA
      const minutes = Math.max(2, Math.round((distanceKm / 25) * 60));
      eta = minutes < 60 ? `${minutes} mins` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    }

    return res.json({
      success: true,
      isTrackingActive,
      status: booking.status,
      providerLiveLocation: booking.providerLiveLocation || (providerLat ? { lat: providerLat, lng: providerLng } : null),
      customerLiveLocation: booking.customerLiveLocation || (customerLat ? { lat: customerLat, lng: customerLng } : null),
      distanceKm,
      eta,
      provider: booking.provider ? {
        _id: booking.provider._id,
        name: booking.provider.name,
        phone: booking.provider.phone,
        profilePicture: booking.provider.profilePicture
      } : null,
      customer: {
        name: booking.customerName || booking.user?.username,
        phone: booking.customerPhone || booking.user?.mobile,
        address: booking.address?.fullAddress
      }
    });
  } catch (error) {
    console.error('getLiveLocation error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'accepted', 'on-the-way', 'in-progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const booking = await Booking.findById(bookingId).populate('provider', 'name phone');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!(await isBookingParticipant(booking, req.userId))) {
      return res.status(403).json({ success: false, message: 'Not allowed to change this booking status' });
    }

    if (['completed', 'cancelled'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `This booking is already marked as ${booking.status}. Its status is locked and cannot be modified further.`
      });
    }

    booking.status = status;
    const now = new Date();
    if (status === 'accepted') booking.assignedAt = now;
    if (status === 'on-the-way' || status === 'in-progress') booking.startedAt = booking.startedAt || now;
    if (status === 'completed') booking.completedAt = now;

    await booking.save();

    if (status === 'completed' && booking.provider) {
      const provId = booking.provider._id || booking.provider;
      const doneCount = await Booking.countDocuments({ provider: provId, status: 'completed' });
      await Provider.findByIdAndUpdate(provId, { $set: { completedBookings: doneCount } });
    }

    if (req.io) {
      req.io.to(`booking_${bookingId}`).emit('status_updated', {
        bookingId,
        status,
        updatedAt: now
      });
    }

    try {
      const statusTitles = {
        'accepted': 'Booking Accepted',
        'on-the-way': 'Provider is On The Way',
        'in-progress': 'Service Started',
        'completed': 'Service Completed',
        'cancelled': 'Booking Cancelled'
      };
      const statusMessages = {
        'accepted': `Your booking for ${booking.serviceType} has been accepted!`,
        'on-the-way': `Your specialist is now traveling to your service address.`,
        'in-progress': `Service work for ${booking.serviceType} has started.`,
        'completed': `Your service has been completed! Please rate your experience.`,
        'cancelled': `Your booking #${booking._id.toString().slice(-6)} has been cancelled.`
      };
      const notifType = status === 'on-the-way' ? 'provider_on_the_way'
        : (status === 'in-progress' ? 'service_started'
        : (status === 'completed' ? 'service_completed'
        : (status === 'cancelled' ? 'booking_cancelled' : 'booking_accepted')));

      if (statusTitles[status]) {
        await sendNotification({
          recipient: booking.user,
          recipientRole: 'customer',
          title: statusTitles[status],
          message: statusMessages[status],
          type: notifType,
          bookingId: booking._id,
          io: req.io
        });

        // Also send email notification to the customer for key status changes
        if (['on-the-way', 'in-progress', 'completed', 'cancelled'].includes(status)) {
          try {
            const customer = await User.findById(booking.user).select('email username');
            if (customer?.email) {
              const accent = status === 'completed' ? '#10b981' : (status === 'cancelled' ? '#e11d48' : '#0f62c9');
              const { html, text } = generateNotificationTemplate(
                `${statusTitles[status]} (#${booking._id.toString().slice(-6)})`,
                [
                  `Hi ${customer.username || booking.customerName || 'Customer'},`,
                  statusMessages[status],
                  `Service: ${booking.serviceType}`,
                ],
                accent
              );
              await sendEmail(
                customer.email,
                `QuickServices: ${statusTitles[status]} (#${booking._id.toString().slice(-6)})`,
                html,
                text
              );
            }
          } catch (mailErr) {
            console.warn('Status email dispatch failed:', mailErr?.message || mailErr);
          }
        }
      }
    } catch (notifErr) {
      console.warn('Status notification error:', notifErr.message);
    }

    return res.json({ success: true, message: `Booking status updated to ${status}`, booking });
  } catch (error) {
    console.error('updateBookingStatus error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST review for completed booking
const addReview = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.status !== 'completed') return res.status(400).json({ success: false, message: 'You can only review completed bookings' });
    if (booking.review && booking.review.rating) return res.status(400).json({ success: false, message: 'You have already reviewed this booking' });
    booking.review = { rating: Number(rating), comment: comment || '', createdAt: new Date() };
    // Update provider rating
    if (booking.provider) {
      const prov = await Provider.findById(booking.provider);
      if (prov) {
        const totalRatings = (prov.totalRatings || 0) + 1;
        const newRating = (((prov.rating || 0) * (prov.totalRatings || 0)) + Number(rating)) / totalRatings;
        prov.rating = Math.round(newRating * 10) / 10;
        prov.totalRatings = totalRatings;
        await prov.save();
      }
    }
    await booking.save();
    return res.json({ success: true, message: 'Review submitted successfully', booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST complaint for a booking
const addComplaint = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { reason, description } = req.body;
    if (!reason || !description) return res.status(400).json({ success: false, message: 'Reason and description are required' });
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.complaint && booking.complaint.reason) return res.status(400).json({ success: false, message: 'A complaint already exists for this booking' });
    booking.complaint = { reason, description, status: 'open', createdAt: new Date() };
    await booking.save();
    try {
      await sendNotification({ recipientRole: 'admin', title: 'New Complaint', message: `Complaint for booking #${booking._id.toString().slice(-6)}: ${reason}`, type: 'complaint', bookingId: booking._id, io: req.io });
    } catch {}
    return res.json({ success: true, message: 'Complaint submitted successfully', booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST additional charge request (provider only)
const requestAdditionalCharge = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { reason, material, labour, amount, image } = req.body;
    const numAmount = Number(amount);
    const numMaterial = Number(material) || 0;
    const numLabour = Number(labour) || 0;
    if (!reason || !Number.isFinite(numAmount) || numAmount <= 0 || !Number.isFinite(numMaterial) || numMaterial < 0 || !Number.isFinite(numLabour) || numLabour < 0) {
      return res.status(400).json({ success: false, message: 'Reason and valid non-negative amounts are required' });
    }
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    // Verify provider owns this booking
    const prov = await Provider.findOne({ userId: req.userId });
    if (!prov || String(booking.provider) !== String(prov._id)) return res.status(403).json({ success: false, message: 'Not authorized' });
    if (booking.additionalCharge && booking.additionalCharge.status === 'pending') return res.status(400).json({ success: false, message: 'An additional charge request is already pending approval' });
    booking.additionalCharge = { reason: String(reason).trim(), material: numMaterial, labour: numLabour, amount: numAmount, image: image || '', status: 'pending', requestedAt: new Date() };
    await booking.save();
    try {
      await sendNotification({ recipient: booking.user, recipientRole: 'customer', title: 'Additional Charge Requested', message: `Your provider has requested an additional charge of ₹${amount} for: ${reason}. Please approve or reject.`, type: 'additional_charge', bookingId: booking._id, io: req.io });
    } catch {}
    return res.json({ success: true, message: 'Additional charge request sent to customer', booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST approve/reject additional charge (customer only)
const resolveAdditionalCharge = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { action } = req.body; // 'approve' or 'reject'
    if (!['approve', 'reject'].includes(action)) return res.status(400).json({ success: false, message: 'Action must be approve or reject' });
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (!booking.additionalCharge || booking.additionalCharge.status !== 'pending') return res.status(400).json({ success: false, message: 'No pending additional charge request found' });
    booking.additionalCharge.status = action === 'approve' ? 'approved' : 'rejected';
    booking.additionalCharge.resolvedAt = new Date();
    if (action === 'approve') {
      booking.amount = (booking.amount || 0) + (booking.additionalCharge.amount || 0);
    }
    await booking.save();
    return res.json({ success: true, message: `Additional charge ${action}d`, booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createBooking,
  verifyBookingOTP,
  getMyBookings,
  cancelBooking,
  deleteBooking,
  getServices,
  getBooking,
  updateLiveLocation,
  getLiveLocation,
  updateBookingStatus,
  addReview,
  addComplaint,
  requestAdditionalCharge,
  resolveAdditionalCharge,
};

