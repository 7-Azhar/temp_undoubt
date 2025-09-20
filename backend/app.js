const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const cors = require("cors");
const compression = require("compression");
const mongoose = require("mongoose");
const handleSocketConnection = require("./controllers/socketController");
const routes = require("./routes/routes");
require("dotenv").config();

console.log('🚀 App.js starting...');
console.log('📦 Routes imported:', !!routes);

const app = express();
const server = http.createServer(app);

// ✅ Single list of allowed origins (production + local dev)
const allowedOrigins = [
  "https://undoubt-ai.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

// ✅ Express CORS middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);
      
      // Check if origin is in allowed list
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      
      // Allow localhost on any port for development
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return callback(null, true);
      }
      
      // Allow Vercel preview deployments
      if (origin.includes('vercel.app')) {
        return callback(null, true);
      }
      
      callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
    optionsSuccessStatus: 200,
  })
);

// ✅ Socket.IO shares same CORS config
const io = socketIo(server, {
  cors: {
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);
      
      // Check if origin is in allowed list
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      
      // Allow localhost on any port for development
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return callback(null, true);
      }
      
      // Allow Vercel preview deployments
      if (origin.includes('vercel.app')) {
        return callback(null, true);
      }
      
      callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
    optionsSuccessStatus: 200,
  },
});

// Middleware
app.use(express.json());

// Enable compression for all responses
app.use(compression({
  level: 6, // Compression level (0-9, where 9 is best compression but slowest)
  threshold: 0, // Compress all responses
  filter: (req, res) => {
    // Don't compress responses with this header
    if (req.headers['x-no-compression']) {
      return false;
    }
    // Compress everything else
    return compression.filter(req, res);
  }
}));

// Add debugging middleware to see all requests (BEFORE routes)
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url} - ${new Date().toISOString()}`);
  next();
});

// Routes
app.use("/api", routes);

console.log('🔗 Routes middleware registered with /api prefix');

// Test route to verify server is working
app.get('/test', (req, res) => {
  console.log('✅ Test route called');
  res.json({ message: 'Server is working!', timestamp: new Date().toISOString() });
});

// 404 handler for debugging
app.use('*', (req, res) => {
  console.log(`❌ 404 - Route not found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({ 
    error: 'Route not found', 
    method: req.method, 
    url: req.originalUrl,
    availableRoutes: ['/api/rooms', '/api/doubts', '/test']
  });
});

// ✅ MongoDB connection
const mongoUri = process.env.MONGO_URI;
mongoose
  .connect(mongoUri, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });

// ✅ Socket.IO handlers
io.on("connection", (socket) => {
  console.log("New client connected");
  handleSocketConnection(io, socket);
  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});

// ✅ Start server with 0.0.0.0 binding
const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () =>
  console.log(`Server running on port ${PORT}`)
);
