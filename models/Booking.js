const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    provider: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Provider'
    },
    serviceType: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'on-the-way', 'arrived', 'in-progress', 'completed', 'rejected', 'cancelled', 'rescheduled'],
        default: 'pending'
    },
    customerName: {
        type: String,
        required: true
    },
    customerPhone: {
        type: String,
        required: true
    },
    address: {
        district: { type: String, default: '' },
        area: { type: String, default: '' },
        houseNumber: { type: String, default: '' },
        streetAddress: { type: String, default: '' },
        fullAddress: { type: String, required: true },
        city: { type: String, required: true },
        pincode: { type: String, required: true },
        landmark: { type: String, default: '' },
        location: {
            lat: Number,
            lng: Number
        }
    },
    providerLiveLocation: {
        lat: Number,
        lng: Number,
        heading: Number,
        speed: Number,
        updatedAt: Date
    },
    customerLiveLocation: {
        lat: Number,
        lng: Number,
        updatedAt: Date
    },
    assignedAt: Date,
    arrivedAt: Date,
    startedAt: Date,
    completedAt: Date,
    rescheduledAt: Date,
    rescheduleReason: String,
    rejectedAt: Date,
    rejectReason: String,
    rejectedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Provider'
    }],
    statusHistory: [{
        status: String,
        note: String,
        updatedByRole: String,
        updatedAt: { type: Date, default: Date.now }
    }],
    bookingTiming: {
        type: String,
        enum: ['immediate', 'scheduled'],
        default: 'scheduled'
    },
    priceBreakdown: {
        labour: { type: Number, default: 0 },
        visiting: { type: Number, default: 0 },
        material: { type: Number, default: 0 },
        additional: { type: Number, default: 0 },
        discount: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
    },
    description: {
        type: String,
        required: true
    },
    preferredDate: Date,
    preferredTime: String,
    amount: {
        type: Number,
        default: 0
    },
    paymentMethod: {
        type: String,
        enum: ['cod', 'online', 'pending'],
        default: 'pending'
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'paid', 'failed'],
        default: 'pending'
    },
    bookingMode: {
        type: String,
        enum: ['whatsapp', 'system', 'emergency'],
        default: 'system'
    },
    isEmergency: {
        type: Boolean,
        default: false
    },
    otpVerified: {
        type: Boolean,
        default: false
    },
    whatsappLink: String,
    appliedCoupon: {
        type: String,
        default: null
    },
    discountAmount: {
        type: Number,
        default: 0
    },
    originalAmount: {
        type: Number,
        default: 0
    },
    isLoyaltyDiscount: {
        type: Boolean,
        default: false
    },
    images: [{ type: String }],
    subService: { type: String },
    review: {
        rating: Number,
        comment: String,
        images: [String],
        createdAt: Date
    },
    complaint: {
        reason: String,
        description: String,
        status: { type: String, enum: ['open', 'under_review', 'resolved', 'rejected'], default: 'open' },
        createdAt: Date
    },
    additionalCharge: {
        reason: String,
        material: Number,
        labour: Number,
        amount: Number,
        image: String,
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        customerNote: String,
        requestedAt: Date,
        resolvedAt: Date
    },
    additionalChargeHistory: [{
        reason: String,
        material: Number,
        labour: Number,
        amount: Number,
        status: { type: String, enum: ['pending', 'approved', 'rejected'] },
        customerNote: String,
        requestedAt: Date,
        resolvedAt: Date
    }],
    cancelledAt: Date,
    cancelReason: String,
    invoice: {
        invoiceId: String,
        generatedAt: Date,
        tax: Number,
        finalAmount: Number
    }
}, { timestamps: true });

module.exports = mongoose.model('Booking', bookingSchema);
