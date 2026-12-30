const mongoose = require('mongoose');

const providerSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    name: {
        type: String,
        required: true
    },
    phone: {
        type: String,
        required: true
    },
    email: String,
    profilePicture: {
        type: String,
        default: '/hero-user.jpg'
    },
    category: {
        type: String,
        default: 'General Maintenance'
    },
    services: [{
        type: String
    }],
    customServices: [{
        name: String,
        category: String,
        image: String,
        price: Number,
        priceUnit: { type: String, default: 'visit' },
        pricingUnit: { type: String, default: 'per_visit' },
        hourlyRate: { type: Number, default: 0 },
        minDurationHours: { type: Number, default: 1 },
        additionalTimeBilling: { type: String, default: '1 hour' },
        visitingCharges: { type: Number, default: 0 },
        materialCharges: { type: Number, default: 0 },
        estimatedLabourCost: { type: Number, default: 0 },
        totalEstimatedPrice: { type: Number, default: 0 },
        description: String,
        details: [String],
        status: { type: String, default: 'pending' },
        isApproved: { type: Boolean, default: false },
        submissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderService' }
    }],
    whatsappNumber: {
        type: String
    },
    isAvailable: {
        type: Boolean,
        default: true
    },
    isApproved: {
        type: Boolean,
        default: false
    },
    rating: {
        type: Number,
        default: 0
    },
    totalRatings: {
        type: Number,
        default: 0
    },
    experience: {
        type: Number,
        default: 2
    },
    skills: [{
        type: String
    }],
    qualifications: {
        type: String,
        default: ''
    },
    serviceArea: {
        type: String,
        default: 'Srinagar & Handwara Kashmir'
    },
    availability: {
        days: {
            type: [String],
            default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        },
        hours: {
            type: String,
            default: '08:00 AM - 08:00 PM'
        },
        timeSlots: {
            type: [String],
            default: [
                '09:00 AM - 11:00 AM',
                '11:00 AM - 01:00 PM',
                '02:00 PM - 04:00 PM',
                '04:00 PM - 06:00 PM',
                '06:00 PM - 08:00 PM'
            ]
        }
    },
    pricingDetails: {
        type: String,
        default: ''
    },
    description: {
        type: String,
        default: ''
    },
    portfolio: [{
        type: String
    }],
    documents: [{
        name: String,
        url: String
    }],
    completedBookings: {
        type: Number,
        default: 0
    },
    location: {
        city: { type: String, default: 'Srinagar' },
        address: { type: String, default: 'Kashmir' },
        lat: { type: Number, default: 34.0837 },
        lng: { type: Number, default: 74.7973 }
    },
    liveLocation: {
        lat: Number,
        lng: Number,
        heading: Number,
        speed: Number,
        updatedAt: Date
    },
    pricePerHour: {
        type: Number,
        default: 499
    },
    languages: {
        type: [String],
        default: ['Urdu', 'Hindi', 'Kashmiri']
    },
    emergencyAvailable: {
        type: Boolean,
        default: false
    },
    registrationPayment: {
        amount: { type: Number, default: 100 },
        currency: { type: String, default: 'INR' },
        method: {
            type: String,
            enum: ['upi', 'bank_transfer', 'pay_at_verification'],
            default: 'pay_at_verification'
        },
        utr: { type: String, default: '' },
        payerName: { type: String, default: '' },
        screenshot: { type: String, default: '' },
        status: {
            type: String,
            enum: ['pending_verification', 'paid_verified', 'pay_later', 'rejected'],
            default: 'pay_later'
        },
        submittedAt: Date,
        verifiedAt: Date,
        notes: { type: String, default: '' }
    },
    payoutStatus: {
        type: String,
        enum: ['pending', 'paid'],
        default: 'pending'
    },
    paidAmount: {
        type: Number,
        default: 0
    },
    lastPaymentDate: Date,
    payoutNotes: {
        type: String,
        default: ''
    },
    payouts: [{
        amount: { type: Number, required: true, min: 0 },
        paymentDate: { type: Date, default: Date.now },
        status: {
            type: String,
            enum: ['pending', 'paid'],
            default: 'paid'
        },
        method: { type: String, default: 'upi' },
        notes: { type: String, default: '' },
        recordedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        recordedAt: { type: Date, default: Date.now }
    }]
}, { timestamps: true });

module.exports = mongoose.model('Provider', providerSchema);
