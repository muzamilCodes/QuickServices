const express = require('express');
const authorize = require('../middlewares/authorize');
const admin = require('../middlewares/admin');
const {
    getAllBookings,
    updateBookingStatus,
    reassignBooking,
    rescheduleBooking,
    deleteBooking,
    getAllProviders,
    approveProvider,
    rejectProvider,
    verifyProviderPayment,
    updateProviderPayout,
    deleteProvider,
    getDashboardStats,
    getServices,
    createService,
    updateService,
    deleteService,
    getOffers,
    createOffer,
    updateOffer,
    deleteOffer,
    // contacts
    getContacts,
    deleteContact,
    getAllUsers,
    createUser,
    updateUserDetails,
    updateUserAdmin,
    updateUserActive,
    deleteUser,
    // Provider service submissions
    getProviderServiceSubmissions,
    approveProviderService,
    rejectProviderService,
    // Complaints & analytics
    getComplaints,
    updateComplaintStatus,
    getAnalytics,
    markContactRead,
    replyToContact
} = require('../controllers/adminController');

const {
    listDeletionRequests,
    approveDeletionRequest,
    rejectDeletionRequest
} = require('../controllers/accountDeletionController');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authorize);
router.use(admin);

router.get('/dashboard', getDashboardStats);
router.get('/bookings', getAllBookings);
router.put('/bookings/:bookingId', updateBookingStatus);
router.put('/bookings/:bookingId/reassign', reassignBooking);
router.put('/bookings/:bookingId/reschedule', rescheduleBooking);
router.delete('/bookings/:bookingId', deleteBooking);
router.get('/providers', getAllProviders);
router.put('/providers/:providerId/approve', approveProvider);
router.put('/providers/:providerId/reject', rejectProvider);
router.put('/providers/:providerId/verify-payment', verifyProviderPayment);
router.put('/providers/:providerId/payout', updateProviderPayout);
router.delete('/providers/:providerId', deleteProvider);

router.get('/services', getServices);
router.post('/services', createService);
router.put('/services/:id', updateService);
router.delete('/services/:id', deleteService);

// Provider-submitted service approval
router.get('/provider-services', getProviderServiceSubmissions);
router.put('/provider-services/:id/approve', approveProviderService);
router.put('/provider-services/:id/reject', rejectProviderService);

router.get('/offers', getOffers);
router.post('/offers', createOffer);
router.put('/offers/:id', updateOffer);
router.delete('/offers/:id', deleteOffer);

// Contacts management
router.get('/contacts', getContacts);
router.delete('/contacts/:contactId', deleteContact);
router.put('/contacts/:contactId', markContactRead);
router.post('/contacts/:contactId/reply', replyToContact);

// Complaints & analytics
router.get('/complaints', getComplaints);
router.patch('/complaints/:bookingId', updateComplaintStatus);
router.get('/analytics', getAnalytics);

router.get('/users', getAllUsers);
router.post('/users', createUser);
router.put('/users/:userId', updateUserDetails);
router.put('/users/:userId/admin', updateUserAdmin);
router.put('/users/:userId/active', updateUserActive);
router.delete('/users/:userId', deleteUser);

// Account deletion requests raised by customers/providers
router.get('/deletion-requests', listDeletionRequests);
router.put('/deletion-requests/:id/approve', approveDeletionRequest);
router.put('/deletion-requests/:id/reject', rejectDeletionRequest);

module.exports = router;
