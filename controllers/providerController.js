const Provider = require('../models/Provider');
const { User } = require('../models/userModel');
const Booking = require('../models/Booking');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { sendNotification } = require('../utilities/notificationService');
const { sendEmail, generateNotificationTemplate } = require('../utilities/emailService');
const { computeProviderRevenue, sendAdminRegistrationEmail } = require('../utilities/providerRevenue');

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Safely resolves the Provider doc linked to a user (only auto-linking unlinked legacy docs)
const findProviderForUser = async (userId, { populateUser = false } = {}) => {
    if (!userId) return null;
    let query = Provider.findOne({ userId });
    if (populateUser) query = query.populate('userId', 'username email mobile profilePic role');
    let provider = await query;
    if (provider) return provider;

    const user = await User.findById(userId).select('email mobile');
    if (!user) return null;

    const orConditions = [];
    if (user.email) orConditions.push({ email: user.email.toLowerCase().trim() });
    if (user.mobile) orConditions.push({ phone: user.mobile });
    if (orConditions.length === 0) return null;

    let fallbackQuery = Provider.findOne({
        $and: [
            { $or: [{ userId: null }, { userId: { $exists: false } }] },
            { $or: orConditions }
        ]
    });
    if (populateUser) fallbackQuery = fallbackQuery.populate('userId', 'username email mobile profilePic role');
    provider = await fallbackQuery;

    if (provider && !provider.userId) {
        provider.userId = user._id;
        await provider.save();
        if (populateUser) {
            provider = await Provider.findById(provider._id).populate('userId', 'username email mobile profilePic role');
        }
    }
    return provider;
};

// ===================== REGISTER PROVIDER =====================
exports.registerProvider = async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            phone,
            whatsappNumber,
            category = 'General Maintenance',
            services = [],
            experience = 2,
            skills = [],
            qualifications,
            serviceArea,
            address,
            city = 'Srinagar',
            lat = 34.0837,
            lng = 74.7973,
            pricePerHour = 499,
            pricingDetails,
            availability,
            description,
            profilePicture,
            portfolio = [],
            documents = [],
            languages = [],
            emergencyAvailable = false,
            registrationPayment = {}
        } = req.body;

        if (!name || !email || !password || !phone) {
            return res.status(400).json({ success: false, message: 'Name, email, password, and phone are required.' });
        }

        // Validate & normalize ₹100 one-time registration fee payment (amount is ALWAYS enforced server-side)
        const PROVIDER_REGISTRATION_FEE_INR = 100;
        const allowedPaymentMethods = ['upi', 'bank_transfer'];
        const rawMethod = typeof registrationPayment?.method === 'string'
            ? registrationPayment.method.trim().toLowerCase()
            : '';
        if (!allowedPaymentMethods.includes(rawMethod)) {
            return res.status(400).json({
                success: false,
                message: 'Upfront ₹100 registration payment via UPI or Bank Transfer is required before submitting.'
            });
        }
        const paymentMethod = rawMethod;
        const paymentUtr = typeof registrationPayment?.utr === 'string'
            ? registrationPayment.utr.trim().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40)
            : '';
        const payerName = typeof registrationPayment?.payerName === 'string'
            ? registrationPayment.payerName.trim().slice(0, 100)
            : '';
        const paymentScreenshot = typeof registrationPayment?.screenshot === 'string'
            ? registrationPayment.screenshot.trim()
            : '';

        if (paymentScreenshot && paymentScreenshot.length > 7 * 1024 * 1024) {
            return res.status(400).json({
                success: false,
                message: 'Payment screenshot is too large. Please upload an image smaller than 5MB.'
            });
        }

        if (paymentUtr.length < 8 && !paymentScreenshot) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid UTR / transaction reference number (min 8 characters) or upload the ₹100 payment screenshot.'
            });
        }

        const sanitizedPayment = {
            amount: PROVIDER_REGISTRATION_FEE_INR,
            currency: 'INR',
            method: paymentMethod,
            utr: paymentUtr,
            payerName,
            screenshot: paymentScreenshot,
            // Never trust client-claimed "paid" — admin verifies all ₹100 payments manually.
            status: 'pending_verification',
            submittedAt: new Date(),
            notes: ''
        };

        // 8-character multi-type strong password validator (A / a / 1 / @)
        const hasMinLen = password.length >= 8;
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password);
        if (!hasMinLen || !hasUpper || !hasLower || !hasNumber || !hasSpecial) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters long and contain at least one uppercase letter (A), one lowercase letter (a), one number (1), and one special character (@).'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const cleanMobile = phone.replace(/\D/g, "").slice(-10);

        const existingEmailUser = await User.findOne({ email: normalizedEmail });
        const existingMobileUser = cleanMobile ? await User.findOne({ mobile: cleanMobile }) : null;
        if (existingEmailUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists. Please log in or use a different email address.'
            });
        }
        if (existingMobileUser) {
            return res.status(409).json({
                success: false,
                message: 'This phone number is already associated with an existing account. Please log in or use a different phone number.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.create({
            username: name.trim(),
            email: normalizedEmail,
            mobile: cleanMobile,
            password: hashedPassword,
            role: 'provider',
            isVerified: true,
            profilePic: profilePicture || '',
            address: { street: address || '', city: city || 'Srinagar', state: 'Jammu & Kashmir' }
        });
        let provider = null;

        // Clean services array if comma separated string
        let serviceList = Array.isArray(services) ? services : (services ? services.split(',').map(s => s.trim().toLowerCase()) : []);
        let skillList = Array.isArray(skills) ? skills : (skills ? skills.split(',').map(s => s.trim()) : []);
        let languageList = Array.isArray(languages)
            ? languages.map(l => String(l).trim()).filter(Boolean).slice(0, 10)
            : (typeof languages === 'string' && languages.trim()
                ? languages.split(',').map(l => l.trim()).filter(Boolean).slice(0, 10)
                : ['Urdu', 'Hindi', 'Kashmiri']);

        if (provider) {
            // Update existing provider profile with newly submitted info
            provider.name = name.trim();
            provider.phone = cleanMobile;
            provider.email = normalizedEmail;
            provider.whatsappNumber = whatsappNumber ? whatsappNumber.replace(/\D/g, "").slice(-10) : cleanMobile;
            provider.category = category;
            provider.services = serviceList;
            if (experience) provider.experience = Number(experience) || 1;
            if (skills) provider.skills = skillList;
            if (qualifications) provider.qualifications = qualifications;
            if (serviceArea) provider.serviceArea = serviceArea;
            if (address || city) {
                provider.location = {
                    city: city || 'Srinagar',
                    address: address || 'Kashmir',
                    lat: Number(lat) || 34.0837,
                    lng: Number(lng) || 74.7973
                };
            }
            if (pricePerHour) provider.pricePerHour = Number(pricePerHour) || 499;
            if (pricingDetails) provider.pricingDetails = pricingDetails;
            if (description) provider.description = description;
            if (profilePicture) provider.profilePicture = profilePicture;
            provider.userId = user._id;
            await provider.save();
        } else {
            provider = await Provider.create({
                userId: user._id,
                name: name.trim(),
                phone: cleanMobile,
                email: normalizedEmail,
                whatsappNumber: whatsappNumber ? whatsappNumber.replace(/\D/g, "").slice(-10) : cleanMobile,
                category,
                services: serviceList,
                experience: Number(experience) || 1,
                skills: skillList,
                qualifications: qualifications || 'Verified Professional Technician',
                serviceArea: serviceArea || 'Srinagar & Handwara Kashmir',
                location: {
                    city: city || 'Srinagar',
                    address: address || 'Kashmir',
                    lat: Number(lat) || 34.0837,
                    lng: Number(lng) || 74.7973
                },
                pricePerHour: Number(pricePerHour) || 499,
                pricingDetails: pricingDetails || `Starting at ₹${pricePerHour || 499} per service visit.`,
                availability: availability || {
                    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                    hours: '08:00 AM - 08:00 PM'
                },
                description: description || 'Certified doorstep service specialist with hands-on technical experience.',
                profilePicture: profilePicture || user.profilePic || '',
                portfolio: Array.isArray(portfolio) ? portfolio : [],
                documents: Array.isArray(documents) ? documents : [],
                languages: languageList,
                emergencyAvailable: Boolean(emergencyAvailable),
                registrationPayment: sanitizedPayment,
                isApproved: false, // Requires admin approval
                isAvailable: true
            });
        }

        // Notify Admin in-app and via email about new provider registration (non-blocking)
        try {
            await sendNotification({
                recipientRole: 'admin',
                title: 'New Service Provider Registered',
                message: `${provider.name} registered as a ${provider.category} specialist (${provider.phone}).`,
                type: 'system',
                io: req.io
            });
        } catch (notifErr) {
            console.warn('Provider registration notification error:', notifErr?.message || notifErr);
        }

        await sendAdminRegistrationEmail({
            name: provider.name,
            email: provider.email,
            accountType: 'Service Provider',
            createdAt: provider.createdAt || new Date(),
            category: provider.category,
            phone: provider.phone,
            whatsappNumber: provider.whatsappNumber,
            city: provider.location?.city,
            serviceArea: provider.serviceArea,
        });

        return res.status(201).json({
            success: true,
            message: 'Registration & ₹100 payment details submitted! Your profile is pending admin verification.',
            provider: {
                _id: provider._id,
                name: provider.name,
                category: provider.category,
                isApproved: provider.isApproved,
                registrationPayment: {
                    amount: provider.registrationPayment?.amount ?? PROVIDER_REGISTRATION_FEE_INR,
                    currency: provider.registrationPayment?.currency ?? 'INR',
                    method: provider.registrationPayment?.method ?? paymentMethod,
                    utr: provider.registrationPayment?.utr ?? '',
                    status: provider.registrationPayment?.status ?? sanitizedPayment.status,
                    submittedAt: provider.registrationPayment?.submittedAt ?? sanitizedPayment.submittedAt
                }
            }
        });
    } catch (error) {
        console.error('registerProvider error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== GET CURRENT PROVIDER PROFILE =====================
exports.getMyProfile = async (req, res) => {
    try {
        const provider = await findProviderForUser(req.userId, { populateUser: true });

        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider profile not found for this account.' });
        }

        return res.json({ success: true, provider });
    } catch (error) {
        console.error('getMyProfile error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== UPDATE CURRENT PROVIDER PROFILE =====================
exports.updateMyProfile = async (req, res) => {
    try {
        const userId = req.userId;
        const provider = await findProviderForUser(userId);

        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider profile not found' });
        }

        const allowedFields = [
            'name',
            'phone',
            'whatsappNumber',
            'category',
            'services',
            'experience',
            'skills',
            'qualifications',
            'serviceArea',
            'location',
            'pricePerHour',
            'pricingDetails',
            'availability',
            'description',
            'profilePicture',
            'portfolio',
            'isAvailable'
        ];

        for (const field of allowedFields) {
            if (req.body[field] === undefined) continue;
            if (field === 'location' && typeof req.body.location === 'object' && req.body.location !== null) {
                const existingLoc = provider.location?.toObject ? provider.location.toObject() : (provider.location || {});
                provider.location = {
                    ...existingLoc,
                    ...req.body.location,
                };
            } else {
                provider[field] = req.body[field];
            }
        }

        // Preserve admin approval flags on custom services if submitted via profile update
        if (Array.isArray(req.body.customServices)) {
            const existingMap = new Map(
                (provider.customServices || []).map((svc) => [String(svc.name || '').toLowerCase(), svc])
            );
            provider.customServices = req.body.customServices.map((svc) => {
                const prev = existingMap.get(String(svc?.name || '').toLowerCase());
                return {
                    ...svc,
                    status: prev?.status || 'pending',
                    isApproved: Boolean(prev?.isApproved),
                };
            });
        }

        await provider.save();

        // Also update corresponding user fields and return safe user object for UI sync
        let safeUser = null;
        const user = await User.findById(userId);
        if (user) {
            if (req.body.name) user.username = String(req.body.name).trim();
            if (req.body.profilePicture !== undefined) user.profilePic = req.body.profilePicture;
            if (req.body.phone) {
                const cleanPhone = String(req.body.phone).replace(/\D/g, "").slice(-10);
                if (cleanPhone.length === 10) user.mobile = cleanPhone;
            }
            await user.save();
            safeUser = {
                id: user._id,
                _id: user._id,
                username: user.username,
                email: user.email,
                mobile: user.mobile || '',
                profilePic: user.profilePic || '',
                isAdmin: Boolean(user.isAdmin),
                role: user.role || 'provider',
                authProvider: user.authProvider || 'local',
            };
        }

        return res.json({ success: true, message: 'Profile updated successfully', provider, user: safeUser });
    } catch (error) {
        console.error('updateMyProfile error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== GET ALL PROVIDERS (PUBLIC / DIRECTORY) =====================
exports.getProviders = async (req, res) => {
    try {
        const { service, city, category, search, page = 1, limit = 12 } = req.query;

        const query = { isApproved: true };
        if (service) query.services = { $in: [String(service).toLowerCase()] };
        if (category) query.category = new RegExp(escapeRegExp(category), 'i');
        if (city) query['location.city'] = new RegExp(escapeRegExp(city), 'i');
        if (search) {
            const safeSearch = new RegExp(escapeRegExp(search), 'i');
            query.$or = [
                { name: safeSearch },
                { description: safeSearch },
                { qualifications: safeSearch }
            ];
        }

        const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
        const safePage = Math.max(parseInt(page, 10) || 1, 1);

        const providers = await Provider.find(query)
            .select('-documents')
            .populate('userId', 'username profilePic')
            .skip((safePage - 1) * safeLimit)
            .limit(safeLimit)
            .sort({ rating: -1, createdAt: -1 });

        const total = await Provider.countDocuments(query);

        return res.json({
            success: true,
            providers,
            pagination: {
                page: safePage,
                limit: safeLimit,
                total,
                pages: Math.ceil(total / safeLimit)
            }
        });
    } catch (error) {
        console.error('getProviders error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load providers' });
    }
};

// ===================== GET PROVIDER BY ID (PUBLIC PROFILE) =====================
exports.getProviderById = async (req, res) => {
    try {
        const { providerId } = req.params;

        const provider = await Provider.findOne({ _id: providerId, isApproved: true })
            .select('-documents')
            .populate('userId', 'username profilePic');

        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider not found' });
        }

        return res.json({ success: true, provider });
    } catch (error) {
        console.error('getProviderById error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load provider' });
    }
};

// ===================== GET PROVIDER'S ASSIGNED & AVAILABLE BOOKINGS =====================
exports.getProviderBookings = async (req, res) => {
    try {
        const provider = await findProviderForUser(req.userId);

        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider record not found' });
        }

        // Assigned bookings
        const assignedBookings = await Booking.find({ provider: provider._id })
            .populate('user', 'username email mobile')
            .sort({ createdAt: -1 });

        // Available pending bookings matching provider's services that aren't assigned yet
        const Service = require('../models/Service');
        const myCustomServices = await Service.find({ providerId: provider._id });
        const serviceTokens = new Set([
            ...(provider.services || []),
            ...(provider.services || []).map(s => String(s).toLowerCase().trim()),
        ]);
        if (provider.category) {
            serviceTokens.add(provider.category);
            serviceTokens.add(provider.category.toLowerCase().trim());
        }
        myCustomServices.forEach(cs => {
            if (cs.id) serviceTokens.add(cs.id);
            if (cs.name) serviceTokens.add(cs.name);
            serviceTokens.add(cs._id.toString());
        });

        const serviceMatch = [
            { serviceType: { $in: Array.from(serviceTokens) } },
        ];
        if (provider.category) {
            serviceMatch.push({ serviceType: new RegExp(escapeRegExp(provider.category), 'i') });
        }

        const availableBookings = await Booking.find({
            status: 'pending',
            $and: [
                {
                    $or: [
                        { provider: null },
                        { provider: { $exists: false } }
                    ]
                },
                { $or: serviceMatch }
            ]
        }).populate('user', 'username email mobile').sort({ createdAt: -1 });

        const revenueSummary = computeProviderRevenue(provider, assignedBookings);

        const enrichedAssignedBookings = assignedBookings.map((doc) => {
            const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
            const isCancelled = plain.status === 'cancelled' || plain.status === 'rejected';
            const serviceAmount = Math.max(0, Number(plain.amount) || 0);
            const hideExactAddress = plain.status === 'pending';
            return {
                ...plain,
                address: hideExactAddress && plain.address
                    ? {
                        district: plain.address.district || '',
                        area: plain.address.area || '',
                        city: plain.address.city || '',
                        pincode: plain.address.pincode || '',
                        fullAddress: 'Hidden until you accept this booking',
                        houseNumber: '',
                        streetAddress: '',
                        landmark: '',
                    }
                    : plain.address,
                addressLocked: hideExactAddress,
                providerEarnings: isCancelled ? 0 : serviceAmount,
                isRevenueExcluded: isCancelled,
                paymentStatus: plain.paymentStatus || (revenueSummary.paymentStatus === 'paid' && !isCancelled ? 'paid' : 'pending'),
            };
        });

        const maskedAvailableBookings = availableBookings.map((doc) => {
            const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
            return {
                ...plain,
                address: plain.address
                    ? {
                        district: plain.address.district || '',
                        area: plain.address.area || '',
                        city: plain.address.city || '',
                        pincode: plain.address.pincode || '',
                        fullAddress: 'Hidden until you accept this booking',
                    }
                    : undefined,
                addressLocked: true,
            };
        });

        return res.json({
            success: true,
            assignedBookings: enrichedAssignedBookings,
            availableBookings: maskedAvailableBookings,
            revenueSummary,
            provider
        });
    } catch (error) {
        console.error('getProviderBookings error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== PROVIDER TOGGLE AVAILABILITY / WORKING HOURS =====================
exports.updateAvailability = async (req, res) => {
    try {
        const provider = await findProviderForUser(req.userId);
        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider profile not found' });
        }

        const { isAvailable, workingHours, workingDays, timeSlots } = req.body;

        if (isAvailable !== undefined) {
            provider.isAvailable = Boolean(isAvailable);
        }

        if (workingHours || workingDays || Array.isArray(timeSlots)) {
            provider.availability = provider.availability || {};
            if (workingHours) provider.availability.hours = workingHours;
            if (workingDays && Array.isArray(workingDays)) provider.availability.days = workingDays;
            if (Array.isArray(timeSlots)) {
                provider.availability.timeSlots = timeSlots.map((s) => String(s).trim()).filter(Boolean);
            }
        }

        await provider.save();

        return res.json({
            success: true,
            message: `Availability updated: ${provider.isAvailable ? 'Online' : 'Offline'}`,
            isAvailable: provider.isAvailable,
            availability: provider.availability
        });
    } catch (error) {
        console.error('updateAvailability error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== PROVIDER ACCEPT OR REJECT BOOKING =====================
exports.handleBookingAction = async (req, res) => {
    try {
        const { bookingId } = req.params;
        const { action, reason } = req.body; // 'accept' | 'reject', optional reason

        const provider = await findProviderForUser(req.userId);
        if (!provider) {
            return res.status(404).json({ success: false, message: 'Provider not found' });
        }

        const booking = await Booking.findById(bookingId);
        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        if (['completed', 'cancelled'].includes(booking.status)) {
            return res.status(400).json({
                success: false,
                message: `This booking is already marked as ${booking.status}. No further status changes are permitted.`
            });
        }

        if (action === 'accept') {
            if (!provider.isApproved) {
                return res.status(403).json({
                    success: false,
                    message: 'Your provider profile is still pending admin approval. You cannot accept bookings yet.'
                });
            }
            if (booking.provider && String(booking.provider) !== String(provider._id)) {
                return res.status(409).json({
                    success: false,
                    message: 'This booking is already assigned to another service provider.'
                });
            }

            if (booking.preferredDate && booking.preferredTime) {
                const pDate = new Date(booking.preferredDate);
                if (!Number.isNaN(pDate.getTime())) {
                    const startOfDay = new Date(pDate); startOfDay.setHours(0, 0, 0, 0);
                    const endOfDay = new Date(pDate); endOfDay.setHours(23, 59, 59, 999);
                    const conflict = await Booking.findOne({
                        _id: { $ne: booking._id },
                        provider: provider._id,
                        preferredDate: { $gte: startOfDay, $lte: endOfDay },
                        preferredTime: booking.preferredTime,
                        status: { $in: ['accepted', 'on-the-way', 'arrived', 'in-progress'] }
                    });
                    if (conflict) {
                        return res.status(409).json({
                            success: false,
                            message: `You already have another confirmed booking on that date for ${booking.preferredTime}.`
                        });
                    }
                }
            }

            booking.provider = provider._id;
            booking.status = 'accepted';
            booking.assignedAt = new Date();
            booking.statusHistory = booking.statusHistory || [];
            booking.statusHistory.push({
                status: 'accepted',
                note: `Accepted by ${provider.name}`,
                updatedByRole: 'provider',
                updatedAt: new Date()
            });
            await booking.save();

            if (req.io) {
                req.io.to(`booking_${bookingId}`).emit('status_updated', {
                    bookingId,
                    status: 'accepted',
                    provider: {
                        name: provider.name,
                        phone: provider.phone,
                        profilePicture: provider.profilePicture
                    }
                });
            }

            try {
                // Notify Customer
                await sendNotification({
                    recipient: booking.user,
                    recipientRole: 'customer',
                    title: 'Booking Accepted',
                    message: `Specialist ${provider.name} has accepted your booking for ${booking.serviceType}!`,
                    type: 'booking_accepted',
                    bookingId: booking._id,
                    io: req.io
                });

                // Notify Admin
                await sendNotification({
                    recipientRole: 'admin',
                    title: 'Provider Accepted Booking',
                    message: `Provider ${provider.name} accepted booking #${booking._id.toString().slice(-6)}.`,
                    type: 'booking_accepted',
                    bookingId: booking._id,
                    io: req.io
                });
            } catch (notifErr) {
                console.warn('Accept notification error:', notifErr.message);
            }

            try {
                const customer = await User.findById(booking.user).select('email username');
                if (customer?.email) {
                    const { html, text } = generateNotificationTemplate(
                        `Booking Accepted (#${booking._id.toString().slice(-6)})`,
                        [
                            `Hi ${customer.username || booking.customerName || 'Customer'},`,
                            `Good news! Specialist ${provider.name} has accepted your ${booking.serviceType} booking.`,
                            provider.phone ? `Specialist phone: ${provider.phone}` : ''
                        ],
                        '#10b981'
                    );
                    await sendEmail(
                        customer.email,
                        `QuickServices: Booking Accepted (#${booking._id.toString().slice(-6)})`,
                        html,
                        text
                    );
                }
            } catch (mailErr) {
                console.warn('Accept email error:', mailErr?.message || mailErr);
            }

            return res.json({ success: true, message: 'Booking accepted!', booking });
        } else if (action === 'reject') {
            if (!booking.provider || String(booking.provider) !== String(provider._id)) {
                return res.status(403).json({
                    success: false,
                    message: 'You can only decline bookings currently assigned to you.'
                });
            }

            const declineReason = reason || 'Provider is currently unavailable or booked.';
            booking.rejectedBy = booking.rejectedBy || [];
            if (!booking.rejectedBy.some((id) => String(id) === String(provider._id))) {
                booking.rejectedBy.push(provider._id);
            }
            booking.rejectedAt = new Date();
            booking.rejectReason = declineReason;
            booking.statusHistory = booking.statusHistory || [];
            booking.statusHistory.push({
                status: 'rejected',
                note: `${provider.name} declined: ${declineReason}`,
                updatedByRole: 'provider',
                updatedAt: new Date()
            });
            booking.provider = null;
            booking.status = 'pending';
            await booking.save();

            if (req.io) {
                req.io.to(`booking_${bookingId}`).emit('status_updated', {
                    bookingId,
                    status: 'pending',
                    message: `Provider was unable to attend: ${declineReason}`
                });
            }

            try {
                // Notify Customer
                await sendNotification({
                    recipient: booking.user,
                    recipientRole: 'customer',
                    title: 'Provider Unavailable',
                    message: `Specialist ${provider.name} could not accept your booking: "${declineReason}". We are looking for another available provider.`,
                    type: 'provider_unavailable',
                    bookingId: booking._id,
                    io: req.io
                });

                // Notify Admin
                await sendNotification({
                    recipientRole: 'admin',
                    title: 'Provider Declined Booking',
                    message: `Provider ${provider.name} declined booking #${booking._id.toString().slice(-6)}. Reason: "${declineReason}". Please reassign to another provider.`,
                    type: 'provider_unavailable',
                    bookingId: booking._id,
                    io: req.io
                });
            } catch (notifErr) {
                console.warn('Reject notification error:', notifErr.message);
            }

            try {
                const customer = await User.findById(booking.user).select('email username');
                if (customer?.email) {
                    const { html, text } = generateNotificationTemplate(
                        `Specialist Reassignment Needed (#${booking._id.toString().slice(-6)})`,
                        [
                            `Hi ${customer.username || booking.customerName || 'Customer'},`,
                            `Specialist ${provider.name} could not attend your ${booking.serviceType} booking.`,
                            `Reason: ${declineReason}`,
                            'Our team is finding another available specialist for you.'
                        ],
                        '#f59e0b'
                    );
                    await sendEmail(
                        customer.email,
                        `QuickServices: Updating Specialist for Booking (#${booking._id.toString().slice(-6)})`,
                        html,
                        text
                    );
                }

                const adminEmail = process.env.EMAIL_FROM;
                if (adminEmail) {
                    const { html, text } = generateNotificationTemplate(
                        `Provider Declined Booking (#${booking._id.toString().slice(-6)})`,
                        [
                            `Provider ${provider.name} declined booking #${booking._id.toString().slice(-6)} (${booking.serviceType}).`,
                            `Reason: ${declineReason}`,
                            'Please reassign this booking from the Admin dashboard.'
                        ],
                        '#e11d48'
                    );
                    await sendEmail(
                        adminEmail,
                        `QuickServices Admin: Provider Declined Booking (#${booking._id.toString().slice(-6)})`,
                        html,
                        text
                    );
                }
            } catch (mailErr) {
                console.warn('Reject email error:', mailErr?.message || mailErr);
            }

            return res.json({ success: true, message: 'Booking declined. Customer and admin have been notified.', booking });
        } else {
            return res.status(400).json({ success: false, message: 'Invalid action' });
        }
    } catch (error) {
        console.error('handleBookingAction error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== PROVIDER: SUBMIT SERVICE FOR APPROVAL =====================
exports.submitServiceForApproval = async (req, res) => {
    try {
        const {
            name,
            icon,
            category,
            description,
            details,
            pricingUnit = 'per_visit',
            hourlyRate = 0,
            minDurationHours = 1,
            additionalTimeBilling = '1 hour',
            visitingCharges = 0,
            materialCharges = 0,
            price = 0,
            priceUnit = 'visit',
            image
        } = req.body;

        if (!name || !name.trim() || !category || !category.trim() || !description || !description.trim()) {
            return res.status(400).json({ success: false, message: 'Service name, category, and description are required.' });
        }

        // Normalize pricingUnit
        const unitNorm = String(pricingUnit || '').toLowerCase().trim();
        let normalizedUnit = 'per_visit';
        if (unitNorm === 'per_hour' || unitNorm === 'hour') normalizedUnit = 'per_hour';
        else if (unitNorm === 'per_day' || unitNorm === 'day') normalizedUnit = 'per_day';
        else if (unitNorm === 'per_job' || unitNorm === 'job') normalizedUnit = 'per_job';
        else normalizedUnit = 'per_visit';

        const numHourlyRate = Math.max(0, Number(hourlyRate) || 0);
        const numMinDurationHours = Math.max(1, Number(minDurationHours) || 1);
        const numVisitingCharges = Math.max(0, Number(visitingCharges) || 0);
        const numMaterialCharges = Math.max(0, Number(materialCharges) || 0);
        const numBasePrice = Math.max(0, Number(price) || 0);

        let calculatedLabourCost = 0;
        let finalEstimatedTotal = 0;
        let legacyPriceUnit = 'visit';

        if (normalizedUnit === 'per_hour') {
            if (numHourlyRate <= 0) {
                return res.status(400).json({ success: false, message: 'Please enter a valid Hourly Rate greater than ₹0.' });
            }
            if (numMinDurationHours < 1) {
                return res.status(400).json({ success: false, message: 'Minimum booking duration must be at least 1 hour.' });
            }
            // Auto calculate labour cost
            calculatedLabourCost = numHourlyRate * numMinDurationHours;
            finalEstimatedTotal = calculatedLabourCost + numVisitingCharges + numMaterialCharges;
            legacyPriceUnit = 'hour';
        } else {
            if (numBasePrice <= 0) {
                return res.status(400).json({ success: false, message: 'Please enter a valid Service Price greater than ₹0.' });
            }
            calculatedLabourCost = numBasePrice;
            finalEstimatedTotal = numBasePrice + numVisitingCharges + numMaterialCharges;
            legacyPriceUnit = normalizedUnit === 'per_day' ? 'day' : (normalizedUnit === 'per_job' ? 'job' : 'visit');
        }

        // Find provider profile
        const ProviderService = require('../models/ProviderService');
        const provider = await findProviderForUser(req.userId);
        if (!provider) {
            return res.status(403).json({ success: false, message: 'Provider profile not found.' });
        }

        const detailsArray = Array.isArray(details)
            ? details.filter(Boolean)
            : (typeof details === 'string' ? details.split(',').map(s => s.trim()).filter(Boolean) : []);

        const submission = new ProviderService({
            providerId: provider._id,
            providerName: provider.name,
            providerEmail: provider.email,
            name: name.trim(),
            icon: icon || '🔧',
            category: category.trim(),
            description: description.trim(),
            details: detailsArray.length > 0 ? detailsArray : [description.trim()],
            price: finalEstimatedTotal,
            priceUnit: legacyPriceUnit,
            pricingUnit: normalizedUnit,
            hourlyRate: numHourlyRate,
            minDurationHours: numMinDurationHours,
            additionalTimeBilling: additionalTimeBilling === '30 minutes' ? '30 minutes' : '1 hour',
            visitingCharges: numVisitingCharges,
            materialCharges: numMaterialCharges,
            estimatedLabourCost: calculatedLabourCost,
            totalEstimatedPrice: finalEstimatedTotal,
            image: image || '',
            status: 'pending'
        });

        await submission.save();

        // Also track in provider's customServices list with status
        provider.customServices = provider.customServices || [];
        const existingIdx = provider.customServices.findIndex(cs => cs.name.toLowerCase() === name.trim().toLowerCase());
        const customServiceObj = {
            name: name.trim(),
            category: category.trim(),
            image: image || '',
            price: finalEstimatedTotal,
            priceUnit: legacyPriceUnit,
            pricingUnit: normalizedUnit,
            hourlyRate: numHourlyRate,
            minDurationHours: numMinDurationHours,
            additionalTimeBilling: additionalTimeBilling === '30 minutes' ? '30 minutes' : '1 hour',
            visitingCharges: numVisitingCharges,
            materialCharges: numMaterialCharges,
            estimatedLabourCost: calculatedLabourCost,
            totalEstimatedPrice: finalEstimatedTotal,
            description: description.trim(),
            details: detailsArray.length > 0 ? detailsArray : [description.trim()],
            status: 'pending',
            isApproved: false,
            submissionId: submission._id
        };
        if (existingIdx >= 0) {
            provider.customServices[existingIdx] = customServiceObj;
        } else {
            provider.customServices.push(customServiceObj);
        }
        await provider.save();

        // Notify Admin in-app and via email about new service submission
        try {
            await sendNotification({
                recipientRole: 'admin',
                title: 'New Service Submitted for Approval',
                message: `${provider.name} submitted "${submission.name}" (${submission.category}) for review.`,
                type: 'system',
                io: req.io
            });
        } catch (notifErr) {
            console.warn('Service submission notification error:', notifErr?.message || notifErr);
        }

        try {
            const adminEmail = process.env.EMAIL_FROM;
            if (adminEmail) {
                const { html, text } = generateNotificationTemplate(
                    'New Service Awaiting Approval',
                    [
                        `Provider: ${provider.name} (${provider.email || 'no email'})`,
                        `Service: ${submission.name} (${submission.category})`,
                        `Estimated Total: ₹${submission.totalEstimatedPrice || submission.price || 0}`,
                        `Description: ${submission.description}`
                    ],
                    '#f97316'
                );
                await sendEmail(
                    adminEmail,
                    `QuickServices Admin: Approve New Service - ${submission.name}`,
                    html,
                    text
                );
            }
        } catch (mailErr) {
            console.warn('Service submission email error:', mailErr?.message || mailErr);
        }

        return res.status(201).json({
            success: true,
            message: 'Service submitted for admin approval. It will appear on the website once approved.',
            submission
        });
    } catch (error) {
        console.error('submitServiceForApproval error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Get my submitted services
exports.getMyServiceSubmissions = async (req, res) => {
    try {
        const ProviderService = require('../models/ProviderService');
        const provider = await findProviderForUser(req.userId);
        if (!provider) return res.status(403).json({ success: false, message: 'Provider profile not found.' });

        const submissions = await ProviderService.find({ providerId: provider._id }).sort({ createdAt: -1 });
        return res.json({ success: true, submissions });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== UPDATE A CUSTOM SERVICE =====================
exports.updateCustomService = async (req, res) => {
    try {
        const { index } = req.params;
        const idx = parseInt(index, 10);
        const provider = await findProviderForUser(req.userId);
        if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found.' });

        if (!provider.customServices || isNaN(idx) || idx < 0 || idx >= provider.customServices.length) {
            return res.status(400).json({ success: false, message: 'Invalid service index.' });
        }

        const oldService = provider.customServices[idx];
        const {
            name,
            category,
            image,
            pricingUnit,
            hourlyRate,
            minDurationHours,
            additionalTimeBilling,
            visitingCharges,
            materialCharges,
            basePrice,
            price,
            description,
            details
        } = req.body;

        const effectiveLabourCost = pricingUnit === 'per_hour'
            ? (Math.max(0, Number(hourlyRate) || 0) * Math.max(1, Number(minDurationHours) || 1))
            : (Math.max(0, Number(basePrice || price) || 0));

        const finalTotal = effectiveLabourCost +
            Math.max(0, Number(visitingCharges) || 0) +
            Math.max(0, Number(materialCharges) || 0);

        const detailsList = Array.isArray(details)
            ? details
            : (details ? String(details).split(',').map(s => s.trim()).filter(Boolean) : oldService.details);

        const updatedServiceObj = {
            ...(oldService.toObject ? oldService.toObject() : oldService),
            name: name ? name.trim() : oldService.name,
            category: category ? category.trim() : oldService.category,
            image: image !== undefined ? image : oldService.image,
            pricingUnit: pricingUnit || oldService.pricingUnit || 'per_visit',
            hourlyRate: hourlyRate !== undefined ? Number(hourlyRate) : oldService.hourlyRate,
            minDurationHours: minDurationHours !== undefined ? Number(minDurationHours) : oldService.minDurationHours,
            additionalTimeBilling: additionalTimeBilling || oldService.additionalTimeBilling || '1 hour',
            visitingCharges: visitingCharges !== undefined ? Number(visitingCharges) : oldService.visitingCharges,
            materialCharges: materialCharges !== undefined ? Number(materialCharges) : oldService.materialCharges,
            estimatedLabourCost: effectiveLabourCost,
            totalEstimatedPrice: finalTotal,
            price: finalTotal,
            priceUnit: pricingUnit === 'per_hour' ? 'hour' : (pricingUnit === 'per_day' ? 'day' : (pricingUnit === 'per_job' ? 'job' : 'visit')),
            description: description !== undefined ? description : oldService.description,
            details: detailsList
        };

        provider.customServices[idx] = updatedServiceObj;
        await provider.save();

        // Also update ProviderService if linked
        const ProviderService = require('../models/ProviderService');
        if (oldService.submissionId) {
            await ProviderService.findByIdAndUpdate(oldService.submissionId, {
                name: updatedServiceObj.name,
                category: updatedServiceObj.category,
                image: updatedServiceObj.image,
                price: updatedServiceObj.price,
                pricingUnit: updatedServiceObj.pricingUnit,
                hourlyRate: updatedServiceObj.hourlyRate,
                minDurationHours: updatedServiceObj.minDurationHours,
                additionalTimeBilling: updatedServiceObj.additionalTimeBilling,
                visitingCharges: updatedServiceObj.visitingCharges,
                materialCharges: updatedServiceObj.materialCharges,
                estimatedLabourCost: updatedServiceObj.estimatedLabourCost,
                totalEstimatedPrice: updatedServiceObj.totalEstimatedPrice,
                description: updatedServiceObj.description,
                details: updatedServiceObj.details
            });
        }

        // Also update Service if created in global catalog
        const Service = require('../models/Service');
        await Service.updateMany(
            { providerId: provider._id, name: oldService.name },
            {
                name: updatedServiceObj.name,
                category: updatedServiceObj.category,
                image: updatedServiceObj.image,
                basePrice: updatedServiceObj.price,
                pricingUnit: updatedServiceObj.pricingUnit,
                hourlyRate: updatedServiceObj.hourlyRate,
                minDurationHours: updatedServiceObj.minDurationHours,
                additionalTimeBilling: updatedServiceObj.additionalTimeBilling,
                visitingCharges: updatedServiceObj.visitingCharges,
                materialCharges: updatedServiceObj.materialCharges,
                estimatedLabourCost: updatedServiceObj.estimatedLabourCost,
                totalEstimatedPrice: updatedServiceObj.totalEstimatedPrice,
                description: updatedServiceObj.description,
                details: updatedServiceObj.details
            }
        );

        return res.json({ success: true, message: 'Service updated successfully!', service: updatedServiceObj, provider });
    } catch (error) {
        console.error('updateCustomService error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== DELETE A CUSTOM SERVICE =====================
exports.deleteCustomService = async (req, res) => {
    try {
        const { index } = req.params;
        const idx = parseInt(index, 10);
        const provider = await findProviderForUser(req.userId);
        if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found.' });

        if (!provider.customServices || isNaN(idx) || idx < 0 || idx >= provider.customServices.length) {
            return res.status(400).json({ success: false, message: 'Invalid service index.' });
        }

        const removedService = provider.customServices[idx];
        provider.customServices.splice(idx, 1);

        // Also remove name from provider.services if present
        if (removedService.name && provider.services) {
            provider.services = provider.services.filter(s => s.toLowerCase() !== removedService.name.toLowerCase());
        }

        await provider.save();

        // Also remove from ProviderService & Service catalog
        const ProviderService = require('../models/ProviderService');
        if (removedService.submissionId) {
            await ProviderService.findByIdAndDelete(removedService.submissionId);
        } else if (removedService.name) {
            await ProviderService.deleteMany({ providerId: provider._id, name: removedService.name });
        }

        const Service = require('../models/Service');
        if (removedService.name) {
            await Service.deleteMany({ providerId: provider._id, name: removedService.name });
        }

        return res.json({ success: true, message: 'Service removed successfully!', provider });
    } catch (error) {
        console.error('deleteCustomService error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ===================== ADD / REMOVE STANDARD CATALOG SERVICE =====================
exports.addStandardService = async (req, res) => {
    try {
        const { serviceId } = req.params;
        const provider = await findProviderForUser(req.userId);
        if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found.' });

        const cleanId = String(serviceId).toLowerCase().trim();
        provider.services = provider.services || [];
        if (!provider.services.some(s => s.toLowerCase() === cleanId)) {
            provider.services.push(cleanId);
            await provider.save();
        }

        return res.json({ success: true, message: `Service added to your active offerings!`, provider });
    } catch (error) {
        console.error('addStandardService error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.removeStandardService = async (req, res) => {
    try {
        const { serviceId } = req.params;
        const provider = await findProviderForUser(req.userId);
        if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found.' });

        const cleanId = String(serviceId).toLowerCase().trim();
        provider.services = (provider.services || []).filter(s => s.toLowerCase() !== cleanId);
        await provider.save();

        return res.json({ success: true, message: `Service removed from your offerings.`, provider });
    } catch (error) {
        console.error('removeStandardService error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};