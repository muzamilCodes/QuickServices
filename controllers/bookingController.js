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
      bookingTiming = 'scheduled',
      isEmergency = false,
      durationHours = 0,
    } = req.body;

    if (!serviceType || !customerName || !customerPhone || !address?.fullAddress || !description) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const sanitizedAddress = {
      district: String(address.district || '').trim(),
      area: String(address.area || '').trim(),
      houseNumber: String(address.houseNumber || '').trim(),
      streetAddress: String(address.streetAddress || address.fullAddress || '').trim(),
      fullAddress: String(address.fullAddress || '').trim(),
      city: String(address.city || address.district || '').trim(),
      pincode: String(address.pincode || '').trim(),
      landmark: String(address.landmark || '').trim(),
      location: address.location && Number.isFinite(Number(address.location.lat)) && Number.isFinite(Number(address.location.lng))
        ? { lat: Number(address.location.lat), lng: Number(address.location.lng) }
        : undefined
    };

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
    const isHourlySvc = dbService && (dbService.pricingUnit === 'per_hour' || dbService.priceUnit === 'hour');
    const visitingFee = Math.max(0, Number(dbService?.visitingCharges) || 0);
    const materialFee = Math.max(0, Number(dbService?.materialCharges) || 0);
    let labourFee = Math.max(0, Number(dbService?.estimatedLabourCost || dbService?.basePrice || originalAmount) || 0);
    if (isHourlySvc) {
      const rate = Math.max(0, Number(dbService?.hourlyRate || dbService?.basePrice) || 0);
      const minHrs = Math.max(1, Number(dbService?.minDurationHours) || 1);
      const reqHrs = Math.max(minHrs, Math.min(24, Number(durationHours) || minHrs));
      if (rate > 0) labourFee = rate * reqHrs;
    }
    if (dbService) {
      originalAmount = labourFee + visitingFee + materialFee;
    }
    if (!originalAmount || originalAmount <= 0) {
      originalAmount = 499;
      labourFee = 499;
    }
    const priceBreakdown = {
      labour: labourFee,
      visiting: visitingFee,
      material: materialFee,
      additional: 0,
      discount: 0,
      total: originalAmount,
    };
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
          status: { $in: ['accepted', 'on-the-way', 'arrived', 'in-progress'] }
        });
        if (conflict) {
          return res.status(409).json({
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
        address: sanitizedAddress,
        description,
        preferredDate,
        preferredTime,
        bookingTiming: bookingTiming === 'immediate' ? 'immediate' : 'scheduled',
        isEmergency,
        couponCode: req.body.couponCode || null,
        originalAmount,
        amount: payableAmount,
        priceBreakdown,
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
            bookingTiming: bookingData.bookingTiming || 'scheduled',
            isEmergency: bookingData.isEmergency,
            bookingMode: 'system',
            otpVerified: false,
            status: 'pending',
            statusHistory: [{ status: 'pending', note: 'Booking requested', updatedByRole: 'customer', updatedAt: new Date() }],
            appliedCoupon: coupon ? coupon.code : null,
            isLoyaltyDiscount: !!coupon,
            discountAmount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
            originalAmount: bookingData.originalAmount || 0,
            amount: bookingData.amount || bookingData.originalAmount || 0,
            priceBreakdown: {
              ...(bookingData.priceBreakdown || {}),
              discount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
              total: bookingData.amount || bookingData.originalAmount || 0,
            },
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
          status: { $in: ['accepted', 'on-the-way', 'arrived', 'in-progress'] }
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
      bookingTiming: bookingData.bookingTiming || 'scheduled',
      isEmergency: bookingData.isEmergency,
      bookingMode,
      otpVerified: true,
      status: 'pending',
      statusHistory: [{ status: 'pending', note: 'Booking requested & OTP verified', updatedByRole: 'customer', updatedAt: new Date() }],
      appliedCoupon: coupon ? coupon.code : null,
      isLoyaltyDiscount: !!coupon,
      discountAmount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
      originalAmount: bookingData.originalAmount || 0,
      amount: bookingData.amount || bookingData.originalAmount || 0,
      priceBreakdown: {
        ...(bookingData.priceBreakdown || {}),
        discount: coupon ? Math.max(0, (bookingData.originalAmount || 0) - (bookingData.amount || 0)) : 0,
        total: bookingData.amount || bookingData.originalAmount || 0,
      },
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
      .populate('provider', 'name phone whatsappNumber profilePicture rating totalRatings experience serviceArea category')
      .sort({ createdAt: -1 });
    return res.json({ success: true, bookings });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const cancelBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (['arrived', 'in-progress', 'completed', 'cancelled', 'rejected'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation policy: bookings cannot be cancelled once the provider has arrived, started work, or completed the job.'
      });
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    if (reason) booking.cancelReason = reason;
    booking.statusHistory = booking.statusHistory || [];
    booking.statusHistory.push({
      status: 'cancelled',
      note: reason ? `Cancelled by customer: ${reason}` : 'Cancelled by customer',
      updatedByRole: 'customer',
      updatedAt: new Date()
    });
    await booking.save();

    try {
      await sendNotification({
        recipient: booking.user,
        recipientRole: 'customer',
        title: 'Booking Cancelled',
        message: `Your booking #${booking._id.toString().slice(-6)} for ${booking.serviceType} has been cancelled.`,
        type: 'booking_cancelled',
        bookingId: booking._id,
        io: req.io
      });

      let provEmail = '';
      if (booking.provider) {
        const prov = await Provider.findById(booking.provider);
        provEmail = prov?.email || '';
        if (prov && prov.userId) {
          await sendNotification({
            recipient: prov.userId,
            recipientRole: 'provider',
            title: 'Customer Cancelled Booking',
            message: `Booking #${booking._id.toString().slice(-6)} for ${booking.serviceType} was cancelled by the customer.${reason ? ` Reason: ${reason}` : ''}`,
            type: 'booking_cancelled',
            bookingId: booking._id,
            io: req.io
          });
        }
      }

      await sendNotification({
        recipientRole: 'admin',
        title: 'Booking Cancelled',
        message: `Booking #${booking._id.toString().slice(-6)} was cancelled by customer ${booking.customerName}.${reason ? ` Reason: ${reason}` : ''}`,
        type: 'booking_cancelled',
        bookingId: booking._id,
        io: req.io
      });

      const customer = await User.findById(booking.user).select('email username');
      const shortId = booking._id.toString().slice(-6);
      if (customer?.email) {
        const { html, text } = generateNotificationTemplate(
          `Booking Cancelled (#${shortId})`,
          [`Hi ${customer.username || booking.customerName},`, `Your ${booking.serviceType} booking has been cancelled.`, reason ? `Reason: ${reason}` : ''],
          '#e11d48'
        );
        await sendEmail(customer.email, `QuickServices: Booking Cancelled (#${shortId})`, html, text);
      }
      if (provEmail) {
        const { html, text } = generateNotificationTemplate(
          `Booking Cancelled by Customer (#${shortId})`,
          [`Booking #${shortId} (${booking.serviceType}) was cancelled by ${booking.customerName}.`, reason ? `Reason: ${reason}` : ''],
          '#e11d48'
        );
        await sendEmail(provEmail, `QuickServices: Booking Cancelled (#${shortId})`, html, text);
      }
    } catch (notifErr) {
      console.warn('Cancel notification error:', notifErr.message);
    }

    return res.json({ success: true, message: 'Booking cancelled successfully', booking });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const rescheduleBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { preferredDate, preferredTime, reason } = req.body || {};

    if (!preferredDate || !preferredTime) {
      return res.status(400).json({ success: false, message: 'New date and time slot are required' });
    }

    const booking = await Booking.findOne({ _id: bookingId, user: req.userId }).populate('provider', 'name userId email');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (['arrived', 'in-progress', 'completed', 'cancelled', 'rejected'].includes(booking.status)) {
      return res.status(400).json({ success: false, message: 'This booking can no longer be rescheduled.' });
    }

    const pDate = new Date(preferredDate);
    if (Number.isNaN(pDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date selected' });
    }

    if (booking.provider?._id) {
      const startOfDay = new Date(pDate); startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(pDate); endOfDay.setHours(23, 59, 59, 999);
      const conflict = await Booking.findOne({
        _id: { $ne: booking._id },
        provider: booking.provider._id,
        preferredDate: { $gte: startOfDay, $lte: endOfDay },
        preferredTime,
        status: { $in: ['accepted', 'on-the-way', 'arrived', 'in-progress'] }
      });
      if (conflict) {
        return res.status(409).json({ success: false, message: `Provider is already booked on that date for ${preferredTime}. Please pick another slot.` });
      }
    }

    booking.preferredDate = pDate;
    booking.preferredTime = String(preferredTime).trim();
    booking.rescheduledAt = new Date();
    booking.rescheduleReason = String(reason || '').trim().slice(0, 300);
    booking.status = 'rescheduled';
    booking.statusHistory = booking.statusHistory || [];
    booking.statusHistory.push({
      status: 'rescheduled',
      note: `Rescheduled to ${pDate.toLocaleDateString('en-IN')} (${booking.preferredTime})${booking.rescheduleReason ? ` — ${booking.rescheduleReason}` : ''}`,
      updatedByRole: 'customer',
      updatedAt: new Date()
    });
    await booking.save();

    const shortId = booking._id.toString().slice(-6);
    const dateText = `${pDate.toLocaleDateString('en-IN')} at ${booking.preferredTime}`;
    try {
      await sendNotification({
        recipient: booking.user,
        recipientRole: 'customer',
        title: 'Booking Rescheduled',
        message: `Booking #${shortId} rescheduled to ${dateText}.`,
        type: 'booking_rescheduled',
        bookingId: booking._id,
        io: req.io
      });
      if (booking.provider?.userId) {
        await sendNotification({
          recipient: booking.provider.userId,
          recipientRole: 'provider',
          title: 'Customer Rescheduled Booking',
          message: `Booking #${shortId} (${booking.serviceType}) was rescheduled to ${dateText}.`,
          type: 'booking_rescheduled',
          bookingId: booking._id,
          io: req.io
        });
      }
      await sendNotification({
        recipientRole: 'admin',
        title: 'Booking Rescheduled',
        message: `Booking #${shortId} was rescheduled by ${booking.customerName} to ${dateText}.`,
        type: 'booking_rescheduled',
        bookingId: booking._id,
        io: req.io
      });

      const customer = await User.findById(booking.user).select('email username');
      if (customer?.email) {
        const { html, text } = generateNotificationTemplate(
          `Booking Rescheduled (#${shortId})`,
          [`Hi ${customer.username || booking.customerName},`, `Your ${booking.serviceType} booking is rescheduled to ${dateText}.`, booking.rescheduleReason ? `Note: ${booking.rescheduleReason}` : ''],
          '#0f62c9'
        );
        await sendEmail(customer.email, `QuickServices: Booking Rescheduled (#${shortId})`, html, text);
      }
      if (booking.provider?.email) {
        const { html, text } = generateNotificationTemplate(
          `Booking Rescheduled (#${shortId})`,
          [`Booking #${shortId} (${booking.serviceType}) was moved to ${dateText} by ${booking.customerName}.`],
          '#0f62c9'
        );
        await sendEmail(booking.provider.email, `QuickServices: Booking Rescheduled (#${shortId})`, html, text);
      }
    } catch (notifErr) {
      console.warn('Reschedule notification error:', notifErr.message);
    }

    return res.json({ success: true, message: 'Booking rescheduled successfully', booking });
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
        .populate('provider', 'name phone whatsappNumber profilePicture rating totalRatings experience serviceArea category');
    } else if (reqUser && reqUser.role === 'provider') {
      // Provider can see bookings assigned to them
      const Provider = require('../models/Provider');
      const providerDoc = await Provider.findOne({ userId: req.userId });
      if (providerDoc) {
        booking = await Booking.findOne({ _id: bookingId, provider: providerDoc._id })
          .populate('user', 'username email mobile')
          .populate('provider', 'name phone whatsappNumber profilePicture rating totalRatings experience serviceArea category');
      }
      // Fallback: also check if booking's user matches (provider registered as customer first)
      if (!booking) {
        booking = await Booking.findOne({ _id: bookingId, user: req.userId })
          .populate('user', 'username email mobile')
          .populate('provider', 'name phone whatsappNumber profilePicture rating totalRatings experience serviceArea category');
      }
    } else {
      // Customer: can only see their own bookings
      booking = await Booking.findOne({ _id: bookingId, user: req.userId })
        .populate('user', 'username email mobile')
        .populate('provider', 'name phone whatsappNumber profilePicture rating totalRatings experience serviceArea category');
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
    return res.json({ success: true, services: dbServices || [] });
  } catch (err) {
    console.error('getServices db fetch error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load services', services: [] });
  }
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

    const activeStatuses = ['accepted', 'on-the-way', 'arrived', 'in-progress'];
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

    const activeStatuses = ['accepted', 'on-the-way', 'arrived', 'in-progress'];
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
    const { status, note } = req.body;

    const validStatuses = ['pending', 'accepted', 'on-the-way', 'arrived', 'in-progress', 'completed', 'rejected', 'cancelled', 'rescheduled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const booking = await Booking.findById(bookingId).populate('provider', 'name phone userId');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!(await isBookingParticipant(booking, req.userId))) {
      return res.status(403).json({ success: false, message: 'Not allowed to change this booking status' });
    }

    if (['completed', 'cancelled', 'rejected'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `This booking is already marked as ${booking.status}. Its status is locked and cannot be modified further.`
      });
    }

    const updatedByRole = booking.provider?.userId && String(booking.provider.userId) === String(req.userId)
      ? 'provider'
      : 'customer';

    booking.status = status;
    const now = new Date();
    if (status === 'accepted') booking.assignedAt = booking.assignedAt || now;
    if (status === 'arrived') booking.arrivedAt = booking.arrivedAt || now;
    if (status === 'on-the-way' || status === 'in-progress') booking.startedAt = booking.startedAt || now;
    if (status === 'completed') booking.completedAt = now;
    if (status === 'cancelled') booking.cancelledAt = now;
    if (status === 'rejected') booking.rejectedAt = now;
    if (status === 'rescheduled') booking.rescheduledAt = now;

    booking.statusHistory = booking.statusHistory || [];
    booking.statusHistory.push({
      status,
      note: String(note || `Status updated to ${status}`).trim().slice(0, 200),
      updatedByRole,
      updatedAt: now
    });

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
        'arrived': 'Provider Has Arrived',
        'in-progress': 'Service Started',
        'completed': 'Service Completed',
        'rejected': 'Booking Rejected',
        'rescheduled': 'Booking Rescheduled',
        'cancelled': 'Booking Cancelled'
      };
      const statusMessages = {
        'accepted': `Your booking for ${booking.serviceType} has been accepted!`,
        'on-the-way': `Your specialist is now traveling to your service address.`,
        'arrived': `Your specialist has arrived at your doorstep.`,
        'in-progress': `Service work for ${booking.serviceType} has started.`,
        'completed': `Your service has been completed! Please rate your experience.`,
        'rejected': `Your booking #${booking._id.toString().slice(-6)} could not be fulfilled.`,
        'rescheduled': `Your booking #${booking._id.toString().slice(-6)} has been rescheduled.`,
        'cancelled': `Your booking #${booking._id.toString().slice(-6)} has been cancelled.`
      };
      const notifType = status === 'on-the-way' ? 'provider_on_the_way'
        : (status === 'arrived' ? 'provider_arrived'
        : (status === 'in-progress' ? 'service_started'
        : (status === 'completed' ? 'service_completed'
        : (status === 'cancelled' ? 'booking_cancelled'
        : (status === 'rejected' ? 'booking_rejected'
        : (status === 'rescheduled' ? 'booking_rescheduled' : 'booking_accepted'))))));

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

        if (['completed', 'cancelled', 'rejected'].includes(status)) {
          await sendNotification({
            recipientRole: 'admin',
            title: statusTitles[status],
            message: `Booking #${booking._id.toString().slice(-6)} (${booking.serviceType}) marked ${status}.`,
            type: notifType,
            bookingId: booking._id,
            io: req.io
          });
        }

        if (['on-the-way', 'arrived', 'in-progress', 'completed', 'cancelled', 'rejected'].includes(status)) {
          try {
            const customer = await User.findById(booking.user).select('email username');
            if (customer?.email) {
              const accent = status === 'completed' ? '#10b981' : (['cancelled', 'rejected'].includes(status) ? '#e11d48' : '#0f62c9');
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
      await sendNotification({ recipient: booking.user, recipientRole: 'customer', title: 'Revised Estimate Requested', message: `Your provider has requested an additional charge of ₹${numAmount} for: ${reason}. Please approve or reject before work continues.`, type: 'additional_charge', bookingId: booking._id, io: req.io });
      const customer = await User.findById(booking.user).select('email username');
      if (customer?.email) {
        const shortId = booking._id.toString().slice(-6);
        const { html, text } = generateNotificationTemplate(
          `Approval Required: Revised Estimate (#${shortId})`,
          [
            `Hi ${customer.username || booking.customerName},`,
            `${prov.name} requested a revised estimate of ₹${numAmount} (Material: ₹${numMaterial}, Labour: ₹${numLabour}).`,
            `Reason: ${reason}`,
            `No extra amount is added unless you approve it in your QuickServices dashboard.`
          ],
          '#f59e0b'
        );
        await sendEmail(customer.email, `QuickServices: Approve Revised Estimate (#${shortId})`, html, text);
      }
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
    const { action, customerNote } = req.body; // 'approve' or 'reject'
    if (!['approve', 'reject'].includes(action)) return res.status(400).json({ success: false, message: 'Action must be approve or reject' });
    const booking = await Booking.findOne({ _id: bookingId, user: req.userId }).populate('provider', 'name userId email');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (!booking.additionalCharge || booking.additionalCharge.status !== 'pending') return res.status(400).json({ success: false, message: 'No pending additional charge request found' });
    booking.additionalCharge.status = action === 'approve' ? 'approved' : 'rejected';
    booking.additionalCharge.resolvedAt = new Date();
    if (customerNote) booking.additionalCharge.customerNote = String(customerNote).trim().slice(0, 200);

    booking.additionalChargeHistory = booking.additionalChargeHistory || [];
    booking.additionalChargeHistory.push({
      reason: booking.additionalCharge.reason,
      material: booking.additionalCharge.material,
      labour: booking.additionalCharge.labour,
      amount: booking.additionalCharge.amount,
      status: booking.additionalCharge.status,
      customerNote: booking.additionalCharge.customerNote || '',
      requestedAt: booking.additionalCharge.requestedAt,
      resolvedAt: booking.additionalCharge.resolvedAt,
    });

    if (action === 'approve') {
      const added = Number(booking.additionalCharge.amount) || 0;
      booking.amount = (booking.amount || 0) + added;
      booking.priceBreakdown = booking.priceBreakdown || {};
      booking.priceBreakdown.additional = (Number(booking.priceBreakdown.additional) || 0) + added;
      booking.priceBreakdown.total = booking.amount;
    }
    await booking.save();

    const shortId = booking._id.toString().slice(-6);
    try {
      if (booking.provider?.userId) {
        await sendNotification({
          recipient: booking.provider.userId,
          recipientRole: 'provider',
          title: `Estimate ${action === 'approve' ? 'Approved' : 'Rejected'}`,
          message: `Customer ${action}d your additional estimate of ₹${booking.additionalCharge.amount} for booking #${shortId}.`,
          type: 'additional_charge_resolved',
          bookingId: booking._id,
          io: req.io
        });
      }
      await sendNotification({
        recipientRole: 'admin',
        title: `Revised Estimate ${action === 'approve' ? 'Approved' : 'Rejected'}`,
        message: `Booking #${shortId}: customer ${action}d ₹${booking.additionalCharge.amount} (${booking.additionalCharge.reason}).`,
        type: 'additional_charge_resolved',
        bookingId: booking._id,
        io: req.io
      });
      if (booking.provider?.email) {
        const { html, text } = generateNotificationTemplate(
          `Revised Estimate ${action === 'approve' ? 'Approved' : 'Rejected'} (#${shortId})`,
          [
            `Customer ${booking.customerName} ${action}d your additional estimate of ₹${booking.additionalCharge.amount}.`,
            `Reason: ${booking.additionalCharge.reason}`,
            action === 'approve' ? `Updated booking total: ₹${booking.amount}` : 'Original agreed price remains unchanged.'
          ],
          action === 'approve' ? '#10b981' : '#e11d48'
        );
        await sendEmail(booking.provider.email, `QuickServices: Estimate ${action === 'approve' ? 'Approved' : 'Rejected'} (#${shortId})`, html, text);
      }
    } catch (notifErr) {
      console.warn('Estimate resolution notification error:', notifErr.message);
    }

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
  rescheduleBooking,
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

