const express = require("express");
const controller = require("../controllers/userController");
const deletionController = require("../controllers/accountDeletionController");
const authorize  = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const upload = require("../middlewares/multer");
const router = express.Router();

// Debug endpoint to see all users
router.get("/debug/users", async (req, res) => {
  try {
    const { User } = require("../models/userModel");
    const users = await User.find({}, { email: 1, username: 1, mobile: 1, _id: 1 });
    res.json({ users, count: users.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/register", upload.single('profilePicture'), controller.register);
router.post("/login", controller.login);
router.post("/logout",controller.logout);
router.post("/update-profile", authorize, upload.single("profilePic"), controller.updateProfile);
router.put("/update-profile", authorize, upload.single("profilePic"), controller.updateProfile);
router.post("/confirm-email-change", authorize, controller.confirmEmailChange);

router.post("/send-otp", controller.sendOTP);
router.post("/verify-otp", controller.verifyOTP);
router.post("/resend-otp", controller.resendOTP);
router.post("/verify-reset-otp", controller.verifyResetOTP);
router.post("/reset-password", controller.resetPassword);
router.post("/forgot-password", controller.forgotPass);
router.post("/forgot-pass", controller.forgotPass);
router.post("/change/password", controller.changePass);
router.post("/change-password", authorize, controller.changePasswordAuthenticated);
router.post("/edit/user", authorize, upload.single("profilePic"), controller.changeUsername);

router.get("/account/deletion-request", authorize, deletionController.getMyDeletionRequest);
router.post("/account/deletion-request", authorize, deletionController.requestAccountDeletion);
router.delete("/account/me", authorize, controller.deleteMyAccount);

// Addresses
router.get("/addresses", authorize, controller.getAddresses);
router.post("/addresses", authorize, controller.addAddress);
router.put("/addresses/:addressId", authorize, controller.updateAddress);
router.delete("/addresses/:addressId", authorize, controller.deleteAddress);
router.put("/addresses/:addressId/default", authorize, controller.setDefaultAddress);

// Notifications alias
router.get("/notifications", authorize, controller.getUserNotifications);

router.get("/verify" ,  authorize, controller.verifyUser )
router.get("/verify/admin" ,  authorize, controller.verifyAdmin )
router.post("/init-first-admin", authorize, controller.initializeFirstAdmin);
router.get("/getAll", authorize, admin, controller.getAllUsers);
router.put("/:userId", authorize, admin, controller.updateUserStatus);
router.delete("/:userId", authorize, admin, controller.deleteUser);
router.put("/make-admin/:userId", authorize, admin, controller.makeAdmin);

module.exports = router
