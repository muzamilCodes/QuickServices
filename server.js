const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const http = require("http");
const { Server } = require("socket.io");
const connectDb = require("./config/connectDb");

const app = express();
app.disable("x-powered-by");
const server = http.createServer(app);
// 4100 (not 4000) because another local app routinely occupies 3000/4000 on dev machines
const port = process.env.PORT || 4100;

// Connect DB
connectDb();

// Middlewares
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

// Security Headers
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// General rate limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
app.use(generalLimiter);

// Stricter rate limiter for auth / brute-force protection
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again after 15 minutes.' }
});
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many OTP requests. Please try again after 15 minutes.' }
});
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many submissions. Please try again later.' }
});
const geocodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many location requests. Please try again later.' }
});

app.use("/user/login", authLimiter);
app.use("/user/google", authLimiter);
app.use("/user/register", authLimiter);
app.use("/providers/register", authLimiter);
app.use("/user/send-otp", otpLimiter);
app.use("/user/verify-otp", otpLimiter);
app.use("/user/resend-otp", otpLimiter);
app.use("/user/forgot-password", otpLimiter);
app.use("/user/forgot-pass", otpLimiter);
app.use("/user/verify-reset-otp", otpLimiter);
app.use("/user/reset-password", otpLimiter);
app.use("/user/confirm-email-change", otpLimiter);
app.use("/bookings/verify-otp", otpLimiter);
app.use("/public/contact", contactLimiter);
app.use("/public/reverse-geocode", geocodeLimiter);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

// ✅ CORS with FRONTEND_URL from env
// const allowedOrigins = [
//   'http://localhost:3000',
//   'https://quick-services-two.vercel.app',
//  process.env.FRONTEND_URL
// ].filter(Boolean);

// console.log("Allowed origins:", allowedOrigins);

// app.use(cors({
//   origin: function(origin, callback) {
//     // Allow requests with no origin (like mobile apps or curl)
//     if (!origin) return callback(null, true);
    
//     const isAllowed =
//       allowedOrigins.includes(origin) ||
//       /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

//     if (isAllowed) {
//       callback(null, true);
//     } else {
//       console.log('❌ Blocked origin:', origin);
//       callback(new Error('Not allowed by CORS'));
//     }
//   },
//   credentials: true,
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
// }));

// ✅ CORS
const allowedOrigins = [
  "http://localhost:3000",
  "https://quick-services-two.vercel.app",
  "https://quick-services-kohl.vercel.app",
  "https://quick-services-beta.vercel.app",
  "https://quick-services-indol.vercel.app",
  process.env.FRONTEND_URL
].filter(Boolean);
console.log("Allowed origins:", allowedOrigins);

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (/^https:\/\/quick-services(-[a-z0-9-]+)?\.vercel\.app$/.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return true;
  return false;
};

// Handle preflight & CORS headers explicitly
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (isOriginAllowed(origin) && origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept");
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(cors({
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.log("❌ Blocked origin:", origin);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept"
  ]
}));

// Initialize Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: function (origin, callback) {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
  }
});

// Attach io to req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Parse cookies from a raw Cookie header string for Socket.IO auth
const parseCookies = (cookieHeader = "") => {
  const cookies = {};
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) cookies[key] = val;
  });
  return cookies;
};

// Verify JWT during Socket.IO handshake
io.use((socket, next) => {
  try {
    const authToken = socket.handshake.auth?.token;
    const header = socket.handshake.headers?.authorization;
    const cookies = parseCookies(socket.handshake.headers?.cookie || "");
    const token =
      (typeof authToken === "string" && authToken) ||
      (header && header.startsWith("Bearer ") ? header.slice(7) : null) ||
      cookies.token;

    if (!token) {
      return next(new Error("Unauthorized"));
    }

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    socket.userId = String(decoded.userId || decoded.id || "");
    if (!socket.userId) {
      return next(new Error("Unauthorized"));
    }
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

// Helper: verify socket user participates in (or admins) a booking
const canAccessBookingSocket = async (bookingId, userId) => {
  const mongoose = require("mongoose");
  if (!mongoose.Types.ObjectId.isValid(bookingId) || !userId) return { allowed: false };
  const Booking = require("./models/Booking");
  const Provider = require("./models/Provider");
  const { User } = require("./models/userModel");

  const [booking, user] = await Promise.all([
    Booking.findById(bookingId),
    User.findById(userId).select("role isAdmin"),
  ]);
  if (!booking) return { allowed: false };

  const isAdmin = Boolean(user?.isAdmin || user?.role === "admin");
  const isOwner = String(booking.user) === String(userId);

  let isAssignedProvider = false;
  if (booking.provider) {
    const provider = await Provider.findById(booking.provider).select("userId");
    isAssignedProvider = Boolean(provider?.userId) && String(provider.userId) === String(userId);
  }

  return {
    allowed: isAdmin || isOwner || isAssignedProvider,
    booking,
    isAdmin,
    isOwner,
    isAssignedProvider,
  };
};

// Real-time socket events for live location & bookings
io.on("connection", (socket) => {
  // Join a specific booking tracking room (authorized participants only)
  socket.on("join_booking", async (bookingId) => {
    try {
      const access = await canAccessBookingSocket(bookingId, socket.userId);
      if (!access.allowed) return;
      socket.join(`booking_${bookingId}`);
    } catch (err) {
      console.error("Socket join_booking error:", err.message);
    }
  });

  socket.on("leave_booking", (bookingId) => {
    if (bookingId) {
      socket.leave(`booking_${bookingId}`);
    }
  });

  // Client or Provider broadcasts live GPS location (role derived from DB, not trusted from payload)
  socket.on("update_location", async (data) => {
    try {
      const { bookingId, lat, lng, heading, speed } = data || {};
      if (!bookingId || lat === undefined || lng === undefined) return;
      const numLat = Number(lat);
      const numLng = Number(lng);
      if (!Number.isFinite(numLat) || !Number.isFinite(numLng) || Math.abs(numLat) > 90 || Math.abs(numLng) > 180) {
        return;
      }

      const access = await canAccessBookingSocket(bookingId, socket.userId);
      if (!access.allowed || (!access.isAssignedProvider && !access.isOwner)) return;

      const { booking, isAssignedProvider } = access;

      // Only allow live location updates during active service periods
      const activeStatuses = ["accepted", "on-the-way", "in-progress"];
      if (!activeStatuses.includes(booking.status)) {
        return;
      }

      const now = new Date();
      const effectiveRole = isAssignedProvider ? "provider" : "customer";
      if (effectiveRole === "provider") {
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

      // Broadcast new coordinates to all authorized parties listening to this booking
      io.to(`booking_${bookingId}`).emit("location_updated", {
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
    } catch (err) {
      console.error("Socket update_location error:", err.message);
    }
  });

  socket.on("join_user", () => {
    if (socket.userId) socket.join(`user_${socket.userId}`);
  });

  socket.on("join_admin", async () => {
    try {
      const { User } = require("./models/userModel");
      const user = await User.findById(socket.userId).select("role isAdmin");
      if (user && (user.isAdmin || user.role === "admin")) {
        socket.join("admin_room");
      }
    } catch (err) {
      console.error("Socket join_admin error:", err.message);
    }
  });

  socket.on("disconnect", () => {
    // disconnected
  });
});

// Static uploads
app.use("/uploads", express.static("uploads"));

// Routes
app.use("/user", require("./routes/userRoutes"));
app.use("/bookings", require("./routes/bookingRoutes"));
app.use("/providers", require("./routes/providerRoutes"));
app.use("/admin", require("./routes/adminRoutes"));
app.use("/loyalty", require("./routes/loyaltyRoutes"));
app.use("/notifications", require("./routes/notificationRoutes"));

// Public routes (no auth required)
const publicRoutes = require("./routes/publicRoutes");
app.use("/public", publicRoutes);
app.get("/services", publicRoutes.getPublicServices);

// Health check
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "API is running with Socket.IO live location support!" });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Global Error Handler:", err.message || err);
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === "production";
  const message = status >= 500 && isProd ? "Something went wrong!" : (err.message || "Something went wrong!");
  res.status(status).json({ success: false, message });
});

// Handle port listen errors gracefully
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ ERROR: Port ${port} is already in use by another running process!`);
    console.error(`💡 Tip: Close the terminal running the previous server or run: npx kill-port ${port}\n`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
    process.exit(1);
  }
});

// Start server
server.listen(port, () => {
  console.log(`🚀 Server with Socket.IO running on port ${port}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`📍 Frontend URL: ${process.env.FRONTEND_URL || "Not set"}`);
});
