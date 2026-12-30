const express = require('express');
const router = express.Router();
const sendEmail = require('../utilities/emailService');

const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
const escapeRegExp = (value) => String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Public routes - no authentication required

// Get public services (from admin & approved provider services)
const getPublicServices = async (req, res) => {
    try {
        const Service = require('../models/Service');
        const services = await Service.find({}).sort({ createdAt: -1 });
        res.json({ success: true, services: services || [] });
    } catch (error) {
        console.error('getPublicServices error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

router.get('/services', getPublicServices);
router.get('/', getPublicServices);

// Get public offers (only active and non-expired)
router.get('/offers', async (req, res) => {
    try {
        const Offer = require('../models/Offer');
        const Service = require('../models/Service');
        const now = new Date();
        
        const offers = await Offer.find({
            isActive: true,
            $or: [
                { expiryDate: null },
                { expiryDate: { $gt: now } }
            ]
        })
        .populate('serviceId', 'id name icon description basePrice')
        .sort({ createdAt: -1 });

        // Validate that services exist
        const validOffers = [];
        for (const offer of offers) {
            // If offer is for 'Any service' or service exists, include it
            if (offer.service === 'Any service' || offer.serviceId) {
                validOffers.push(offer);
            }
        }

        res.json({ success: true, offers: validOffers });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/contact', async (req, res) => {
    try {
        const { name, phone, email, topic, message, website } = req.body;

        // Honeypot spam trap
        if (website) {
            return res.json({ success: true, message: 'Message sent successfully' });
        }

        if (!name || !phone || !email || !message) {
            return res.status(400).json({ success: false, message: 'Name, phone, email, and message are required' });
        }

        // Persist contact to DB so admin can review messages
        try {
            const Contact = require('../models/Contact');
            const contact = new Contact({ name, phone, email, topic, message });
            await contact.save();
        } catch (err) {
            console.error('Failed saving contact to DB:', err);
            // continue to attempt to send email even if DB save fails
        }

        // Send notification email (best effort)
        try {
            await sendEmail(
                process.env.EMAIL_FROM,
                `QuickServices Contact: ${String(topic || 'General support').replace(/[\r\n]/g, ' ')}`,
                `
                    <h2>New contact message</h2>
                    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
                    <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
                    <p><strong>Topic:</strong> ${escapeHtml(topic || 'General support')}</p>
                    <p><strong>Message:</strong></p>
                    <p>${escapeHtml(message)}</p>
                `
            );
        } catch (mailErr) {
            console.warn('Contact email notification skipped or failed:', mailErr?.message || mailErr);
        }

        res.json({ success: true, message: 'Message sent successfully' });
    } catch (error) {
        console.error('Contact message failed:', error);
        res.status(500).json({ success: false, message: 'Unable to send message right now' });
    }
});

// ===================== REVERSE GEOCODE PROXY (OpenStreetMap Nominatim) =====================
router.get('/reverse-geocode', async (req, res) => {
    try {
        const { lat, lng } = req.query;
        const numLat = Number(lat);
        const numLng = Number(lng);
        if (!lat || !lng || !Number.isFinite(numLat) || !Number.isFinite(numLng) || Math.abs(numLat) > 90 || Math.abs(numLng) > 180) {
            return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required' });
        }
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}&addressdetails=1`;
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'QuickServicesKashmir/1.0 (contact@quickserviceskashmir.com)'
            }
        });
        if (!response.ok) {
            throw new Error(`Nominatim responded with status ${response.status}`);
        }
        const data = await response.json();
        const address = data.address || {};
        const road = address.road || address.pedestrian || address.street || '';
        const area = address.suburb || address.neighbourhood || address.residential || address.quarter || address.locality || '';
        const city = address.city || address.town || address.village || '';
        const district = address.state_district || address.county || address.city_district || '';
        const state = address.state || '';
        const pincode = address.postcode || '';
        const parts = [road, area, city, district, state, pincode].filter((v, idx, arr) => v && arr.indexOf(v) === idx);
        const fullAddress = parts.length > 0 ? parts.join(', ') : (data.display_name || `${lat}, ${lng}`);

        return res.json({
            success: true,
            address: {
                fullAddress,
                streetAddress: road,
                area,
                city: city || district,
                district: district || city,
                pincode,
                state,
                lat: Number(lat),
                lng: Number(lng),
                raw: address
            }
        });
    } catch (err) {
        console.error('Reverse geocode error:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to reverse geocode coordinates' });
    }
});

// ===================== GET SERVICE & PROVIDER DETAILS WITH AVAILABILITY =====================
router.get('/service-details/:serviceId', async (req, res) => {
    try {
        const { serviceId } = req.params;
        const { date, providerId: requestedProviderId, city: filterCity, district: filterDistrict } = req.query; // optional filters
        const mongoose = require('mongoose');
        const Service = require('../models/Service');
        const ProviderService = require('../models/ProviderService');
        const Provider = require('../models/Provider');
        const Booking = require('../models/Booking');

        const isObjId = mongoose.Types.ObjectId.isValid(serviceId);

        // 1. Fetch Service from Service model
        const safeNameRegex = new RegExp(`^${escapeRegExp(serviceId.replace(/[-_]/g, ' '))}$`, 'i');
        let serviceDoc = await Service.findOne({
            $or: [
                { id: serviceId },
                { name: safeNameRegex },
                ...(isObjId ? [{ _id: serviceId }] : [])
            ]
        }).populate('providerId');

        // 2. Fallback to ProviderService model
        if (!serviceDoc) {
            const provSubmission = await ProviderService.findOne({
                $or: [
                    ...(isObjId ? [{ _id: serviceId }] : []),
                    { name: safeNameRegex }
                ]
            }).populate('providerId');

            if (provSubmission) {
                serviceDoc = {
                    _id: provSubmission._id,
                    id: `prov_${provSubmission.name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`,
                    name: provSubmission.name,
                    icon: provSubmission.icon || '🔧',
                    description: provSubmission.description,
                    details: provSubmission.details || [],
                    basePrice: provSubmission.price,
                    priceUnit: provSubmission.priceUnit || 'visit',
                    pricingUnit: provSubmission.pricingUnit || 'per_visit',
                    hourlyRate: provSubmission.hourlyRate || 0,
                    minDurationHours: provSubmission.minDurationHours || 1,
                    additionalTimeBilling: provSubmission.additionalTimeBilling || '1 hour',
                    visitingCharges: provSubmission.visitingCharges || 0,
                    materialCharges: provSubmission.materialCharges || 0,
                    estimatedLabourCost: provSubmission.estimatedLabourCost || provSubmission.price,
                    totalEstimatedPrice: provSubmission.totalEstimatedPrice || provSubmission.price,
                    rating: 4.8,
                    category: provSubmission.category,
                    image: provSubmission.image || '',
                    isProviderSubmitted: true,
                    submittedBy: provSubmission.providerName,
                    providerId: provSubmission.providerId
                };
            }
        }

        // Only serve real services from MongoDB (no hardcoded default fallback)
        if (!serviceDoc) {
            return res.status(404).json({
                success: false,
                message: `Service '${serviceId}' not found in the QuickServices catalog.`
            });
        }

        // 4. Fetch ALL real approved matching providers (never fabricate providers/ratings/reviews)
        const locationNeedle = String(filterDistrict || filterCity || '').toLowerCase().trim();
        const serviceTokens = [serviceDoc.id, serviceDoc.name, serviceId]
            .filter(Boolean)
            .map((t) => String(t).trim());
        const serviceTokensLower = serviceTokens.map((t) => t.toLowerCase());
        const catRegex = serviceDoc.category ? new RegExp(`^${escapeRegExp(serviceDoc.category)}$`, 'i') : null;

        const matchOr = [
            { services: { $in: [...serviceTokens, ...serviceTokensLower] } },
            ...(catRegex ? [{ category: catRegex }] : []),
            ...(serviceDoc.name ? [{ 'customServices.name': new RegExp(`^${escapeRegExp(serviceDoc.name)}$`, 'i') }] : []),
        ];

        let candidateProviders = await Provider.find({
            isApproved: true,
            $or: matchOr,
        }).sort({ isAvailable: -1, rating: -1, completedBookings: -1 });

        // Include explicitly attached service provider if approved and not yet listed
        if (serviceDoc.providerId) {
            const attachedId = serviceDoc.providerId._id || serviceDoc.providerId;
            if (attachedId && !candidateProviders.some((p) => String(p._id) === String(attachedId))) {
                const attachedDoc = serviceDoc.providerId._id
                    ? serviceDoc.providerId
                    : await Provider.findById(attachedId);
                if (attachedDoc && attachedDoc.isApproved) {
                    candidateProviders.unshift(attachedDoc);
                }
            }
        }

        // Strict target date range for slot conflict detection
        const defaultSlots = [
            '09:00 AM - 11:00 AM',
            '11:00 AM - 01:00 PM',
            '02:00 PM - 04:00 PM',
            '04:00 PM - 06:00 PM',
            '06:00 PM - 08:00 PM'
        ];
        const targetDate = date ? new Date(String(date)) : new Date();
        const validTargetDate = !Number.isNaN(targetDate.getTime()) ? targetDate : new Date();
        const startOfDay = new Date(validTargetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(validTargetDate);
        endOfDay.setHours(23, 59, 59, 999);
        const targetDayName = validTargetDate.toLocaleDateString('en-US', { weekday: 'long' });

        const candidateIds = candidateProviders.map((p) => p._id);
        const [ongoingBookings, dateBookings] = candidateIds.length > 0
            ? await Promise.all([
                Booking.find({
                    provider: { $in: candidateIds },
                    status: { $in: ['on-the-way', 'arrived', 'in-progress'] }
                }).select('provider').lean(),
                Booking.find({
                    provider: { $in: candidateIds },
                    preferredDate: { $gte: startOfDay, $lte: endOfDay },
                    status: { $in: ['accepted', 'on-the-way', 'arrived', 'in-progress'] }
                }).select('provider preferredTime').lean(),
            ])
            : [[], []];

        const busyProviderSet = new Set(ongoingBookings.map((b) => String(b.provider)));
        const bookedSlotsByProvider = new Map();
        for (const b of dateBookings) {
            const key = String(b.provider);
            if (!bookedSlotsByProvider.has(key)) bookedSlotsByProvider.set(key, new Set());
            if (b.preferredTime) bookedSlotsByProvider.get(key).add(b.preferredTime);
        }

        const formatProviderWithAvailability = (p) => {
            const idStr = String(p._id);
            const workingDays = Array.isArray(p.availability?.days) ? p.availability.days : [];
            const workingHours = p.availability?.hours || '';
            const configuredSlots = Array.isArray(p.availability?.timeSlots) && p.availability.timeSlots.length > 0
                ? p.availability.timeSlots
                : defaultSlots;
            const worksOnTargetDay = workingDays.length === 0 || workingDays.some((d) => String(d).toLowerCase() === targetDayName.toLowerCase());
            const bookedSet = bookedSlotsByProvider.get(idStr) || new Set();

            const haystack = `${p.location?.city || ''} ${p.serviceArea || ''}`.toLowerCase();
            const servesLocation = !locationNeedle || haystack.includes(locationNeedle);

            let pStatus = 'AVAILABLE';
            let pReason = 'Online and accepting booking requests.';
            let pEta = '30 - 45 mins';

            if (!p.isApproved) {
                pStatus = 'UNAVAILABLE';
                pReason = 'Provider profile verification is pending review.';
                pEta = 'Unavailable';
            } else if (p.isAvailable === false) {
                pStatus = 'OFFLINE';
                pReason = `${p.name} is currently offline. You can still schedule an upcoming slot.`;
                pEta = 'Next working day';
            } else if (!worksOnTargetDay) {
                pStatus = 'OFFLINE';
                pReason = `${p.name} does not work on ${targetDayName}s. Please choose another date.`;
                pEta = 'Closed on selected date';
            } else if (busyProviderSet.has(idStr)) {
                pStatus = 'BUSY';
                pReason = `${p.name} is currently attending an in-progress job. You can book a later available slot.`;
                pEta = '~1.5 - 2 hours';
            }

            const slots = configuredSlots.map((slot) => ({
                time: slot,
                available: worksOnTargetDay && !bookedSet.has(slot) && pStatus !== 'UNAVAILABLE'
            }));

            return {
                _id: p._id,
                name: p.name,
                profilePicture: p.profilePicture || '',
                phone: p.phone || '',
                whatsappNumber: p.whatsappNumber || p.phone || '',
                rating: Number(p.rating) > 0 ? Number(p.rating) : 0,
                totalRatings: Number(p.totalRatings) || 0,
                isApproved: Boolean(p.isApproved),
                isAvailable: p.isAvailable !== false,
                serviceArea: p.serviceArea || '',
                category: p.category || '',
                experience: Number(p.experience) || 0,
                pricePerHour: Number(p.pricePerHour) || 0,
                completedBookings: Number(p.completedBookings) || 0,
                qualifications: p.qualifications || '',
                workingHours,
                workingDays,
                timeSlots: configuredSlots,
                location: p.location || { city: '', address: '', lat: null, lng: null },
                servesLocation,
                availabilityStatus: pStatus,
                availabilityReason: pReason,
                estimatedArrival: pEta,
                availableSlots: slots,
            };
        };

        const formattedProviders = candidateProviders
            .map(formatProviderWithAvailability)
            .sort((a, b) => {
                // Area match first, then available, then busy/offline, then rating
                const rank = { AVAILABLE: 0, BUSY: 1, OFFLINE: 2, UNAVAILABLE: 3 };
                if (a.servesLocation !== b.servesLocation) return a.servesLocation ? -1 : 1;
                if (rank[a.availabilityStatus] !== rank[b.availabilityStatus]) {
                    return rank[a.availabilityStatus] - rank[b.availabilityStatus];
                }
                return b.rating - a.rating || b.completedBookings - a.completedBookings;
            });

        const availableProvidersList = formattedProviders.filter((p) => p.availabilityStatus === 'AVAILABLE');
        const unavailableProvidersList = formattedProviders.filter((p) => p.availabilityStatus !== 'AVAILABLE');

        let selectedProvider = null;
        if (requestedProviderId) {
            selectedProvider = formattedProviders.find((p) => String(p._id) === String(requestedProviderId)) || null;
        }
        if (!selectedProvider) {
            selectedProvider = availableProvidersList[0] || formattedProviders[0] || null;
        }

        const availabilityStatus = selectedProvider ? selectedProvider.availabilityStatus : 'UNAVAILABLE';
        const availabilityReason = selectedProvider
            ? selectedProvider.availabilityReason
            : 'No verified service provider is currently available for this service.';
        const estimatedArrival = selectedProvider ? selectedProvider.estimatedArrival : 'Currently unavailable';
        const availableSlots = selectedProvider
            ? selectedProvider.availableSlots
            : defaultSlots.map((time) => ({ time, available: false }));

        const basePrice = Number(serviceDoc.basePrice || serviceDoc.price || 499);
        const visitingCharges = Number(serviceDoc.visitingCharges || 0);
        const materialCharges = Number(serviceDoc.materialCharges || 0);
        const estimatedLabourCost = Number(serviceDoc.estimatedLabourCost || basePrice);
        const totalEstimatedPrice = Number(serviceDoc.totalEstimatedPrice || (estimatedLabourCost + visitingCharges + materialCharges));

        return res.json({
            success: true,
            service: {
                _id: serviceDoc._id,
                id: serviceDoc.id || serviceDoc._id,
                name: serviceDoc.name,
                icon: serviceDoc.icon || '🔧',
                category: serviceDoc.category || 'General Maintenance',
                image: serviceDoc.image || '',
                description: serviceDoc.description,
                details: serviceDoc.details || [],
                basePrice,
                priceUnit: serviceDoc.priceUnit || 'visit',
                pricingUnit: serviceDoc.pricingUnit || 'per_visit',
                hourlyRate: Number(serviceDoc.hourlyRate || 0),
                minDurationHours: Number(serviceDoc.minDurationHours || 1),
                additionalTimeBilling: serviceDoc.additionalTimeBilling || '1 hour',
                visitingCharges,
                materialCharges,
                estimatedLabourCost,
                totalEstimatedPrice,
                rating: Number(serviceDoc.rating) > 0 ? Number(serviceDoc.rating) : 0,
                isProviderSubmitted: !!serviceDoc.isProviderSubmitted,
                submittedBy: serviceDoc.submittedBy || (selectedProvider ? selectedProvider.name : '')
            },
            provider: selectedProvider,
            providers: availableProvidersList,
            unavailableProviders: unavailableProvidersList,
            availability: {
                status: availabilityStatus,
                reason: availabilityReason,
                estimatedArrival,
                workingHours: selectedProvider?.workingHours || '',
                workingDays: selectedProvider?.workingDays || [],
                availableSlots
            },
            areaValidation: {
                requestedArea: filterDistrict || filterCity || '',
                hasMatchingProvider: !locationNeedle || formattedProviders.some((p) => p.servesLocation),
                matchingCount: locationNeedle ? formattedProviders.filter((p) => p.servesLocation).length : formattedProviders.length,
            }
        });
    } catch (error) {
        console.error('getServiceDetails error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
});

// Public snapshot for QuickServices Assistant (safe catalog, active offers, aggregate provider counts only)
router.get('/assistant-data', async (req, res) => {
    try {
        const Service = require('../models/Service');
        const Offer = require('../models/Offer');
        const Provider = require('../models/Provider');
        const now = new Date();

        const [services, offers, approvedProviders] = await Promise.all([
            Service.find({}).select('id name icon category description details basePrice priceUnit rating image isProviderSubmitted submittedBy totalEstimatedPrice hourlyRate minDurationHours pricingUnit visitingCharges materialCharges').sort({ createdAt: -1 }).lean(),
            Offer.find({
                isActive: true,
                $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }]
            }).select('title code text discount discountType service href expiryDate').sort({ createdAt: -1 }).limit(10).lean(),
            Provider.find({ isApproved: true }).select('category location.city isAvailable').lean()
        ]);

        const cityCounts = {};
        const categoryCounts = {};
        let onlineCount = 0;
        for (const p of approvedProviders) {
            if (p.isAvailable !== false) onlineCount += 1;
            const city = String(p.location?.city || '').trim();
            if (city) cityCounts[city] = (cityCounts[city] || 0) + 1;
            const cat = String(p.category || '').trim();
            if (cat) categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
        }

        res.set('Cache-Control', 'public, max-age=60');
        return res.json({
            success: true,
            services,
            offers,
            providerStats: {
                totalApproved: approvedProviders.length,
                onlineCount,
                cities: Object.entries(cityCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([name, count]) => ({ name, count })),
                categories: Object.entries(categoryCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([name, count]) => ({ name, count })),
            }
        });
    } catch (error) {
        console.error('assistant-data error:', error);
        return res.status(500).json({ success: false, message: 'Unable to load assistant catalog' });
    }
});

// Live Active Areas derived strictly from approved providers in MongoDB
router.get('/active-areas', async (req, res) => {
    try {
        const Provider = require('../models/Provider');
        const Service = require('../models/Service');

        const [approvedProviders, catalogServices] = await Promise.all([
            Provider.find({ isApproved: true })
                .select('name category services customServices serviceArea location.city pricePerHour isAvailable')
                .lean(),
            Service.find({})
                .select('id name icon category basePrice priceUnit totalEstimatedPrice isProviderSubmitted')
                .lean(),
        ]);

        const serviceById = new Map();
        const serviceByName = new Map();
        const serviceByCategory = new Map();
        for (const s of catalogServices) {
            if (s.id) serviceById.set(String(s.id).toLowerCase().trim(), s);
            if (s.name) serviceByName.set(String(s.name).toLowerCase().trim(), s);
            if (s.category && !serviceByCategory.has(String(s.category).toLowerCase().trim())) {
                serviceByCategory.set(String(s.category).toLowerCase().trim(), s);
            }
        }

        const normalizeAreaName = (raw) => {
            const cleaned = String(raw || '')
                .replace(/\b(district|area|areas|nearby|only|valley|jammu\s*&\s*kashmir|j&k|kashmir)\b/gi, '')
                .replace(/\s+/g, ' ')
                .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
                .trim();
            if (cleaned.length < 2 || cleaned.length > 32) return '';
            return cleaned
                .split(' ')
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                .join(' ');
        };

        const extractProviderAreas = (provider) => {
            const areaMap = new Map();
            const add = (raw) => {
                const name = normalizeAreaName(raw);
                if (!name) return;
                const key = name.toLowerCase();
                if (!areaMap.has(key)) areaMap.set(key, name);
            };
            if (provider.location?.city) add(provider.location.city);
            if (provider.serviceArea) {
                const parts = String(provider.serviceArea).split(/[,&/|]|\band\b/i);
                for (const part of parts) add(part);
            }
            return Array.from(areaMap.entries());
        };

        const areaBuckets = new Map();

        for (const p of approvedProviders) {
            const areas = extractProviderAreas(p);
            if (areas.length === 0) continue;

            // Collect real services offered by this provider
            const provServices = [];
            const seenSvcKeys = new Set();

            if (Array.isArray(p.services)) {
                for (const token of p.services) {
                    const norm = String(token || '').toLowerCase().trim();
                    if (!norm) continue;
                    const doc = serviceById.get(norm) || serviceByName.get(norm) || serviceByCategory.get(norm);
                    const svcId = doc?.id || norm;
                    const svcKey = String(svcId).toLowerCase();
                    if (seenSvcKeys.has(svcKey)) continue;
                    seenSvcKeys.add(svcKey);
                    const price = Number(doc?.totalEstimatedPrice || doc?.basePrice || p.pricePerHour || 0);
                    provServices.push({
                        id: svcId,
                        name: doc?.name || (norm.charAt(0).toUpperCase() + norm.slice(1)),
                        icon: doc?.icon || '🔧',
                        category: doc?.category || p.category || 'General Maintenance',
                        price: price > 0 ? Math.round(price) : null,
                        priceUnit: doc?.priceUnit || 'visit',
                    });
                }
            }

            if (Array.isArray(p.customServices)) {
                for (const cs of p.customServices) {
                    if (!(cs?.isApproved || cs?.status === 'approved') || !cs?.name) continue;
                    const norm = String(cs.name).toLowerCase().trim();
                    const doc = serviceByName.get(norm);
                    const svcId = doc?.id || cs.name;
                    const svcKey = String(svcId).toLowerCase();
                    if (seenSvcKeys.has(svcKey)) continue;
                    seenSvcKeys.add(svcKey);
                    const price = Number(cs.totalEstimatedPrice || cs.price || doc?.basePrice || 0);
                    provServices.push({
                        id: svcId,
                        name: cs.name,
                        icon: doc?.icon || '🛠️',
                        category: cs.category || p.category || 'General Maintenance',
                        price: price > 0 ? Math.round(price) : null,
                        priceUnit: cs.priceUnit || 'visit',
                    });
                }
            }

            if (provServices.length === 0 && p.category) {
                const catKey = String(p.category).toLowerCase().trim();
                const doc = serviceByName.get(catKey) || serviceByCategory.get(catKey);
                provServices.push({
                    id: doc?.id || catKey,
                    name: doc?.name || p.category,
                    icon: doc?.icon || '🔧',
                    category: p.category,
                    price: Number(p.pricePerHour || doc?.basePrice || 0) || null,
                    priceUnit: doc?.priceUnit || 'visit',
                });
            }

            for (const [key, displayName] of areas) {
                if (!areaBuckets.has(key)) {
                    areaBuckets.set(key, {
                        name: displayName,
                        providerCount: 0,
                        onlineCount: 0,
                        servicesMap: new Map(),
                    });
                }
                const bucket = areaBuckets.get(key);
                bucket.providerCount += 1;
                if (p.isAvailable !== false) bucket.onlineCount += 1;

                for (const svc of provServices) {
                    const sk = String(svc.id).toLowerCase();
                    if (!bucket.servicesMap.has(sk)) {
                        bucket.servicesMap.set(sk, { ...svc, providerCount: 1 });
                    } else {
                        const existing = bucket.servicesMap.get(sk);
                        existing.providerCount += 1;
                        if (svc.price && (!existing.price || svc.price < existing.price)) {
                            existing.price = svc.price;
                        }
                    }
                }
            }
        }

        const areas = Array.from(areaBuckets.values())
            .map(({ name, providerCount, onlineCount, servicesMap }) => {
                const services = Array.from(servicesMap.values()).sort(
                    (a, b) => b.providerCount - a.providerCount || a.name.localeCompare(b.name)
                );
                return {
                    name,
                    providerCount,
                    onlineCount,
                    serviceCount: services.length,
                    services,
                };
            })
            .sort((a, b) => b.providerCount - a.providerCount || a.name.localeCompare(b.name));

        res.set('Cache-Control', 'public, max-age=30');
        return res.json({ success: true, areas });
    } catch (error) {
        console.error('active-areas error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load active areas' });
    }
});

module.exports = router;
module.exports.getPublicServices = getPublicServices;

