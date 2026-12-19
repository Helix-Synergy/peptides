require('dotenv').config();
const connectDB = require('./config/db');

// Connect to Database
// Wait for MongoDB before accepting requests.

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Import route handlers
const contactRoutes = require('./routes/contact');
const studentRoutes = require('./routes/studentRegistration');
const facultyRoutes = require('./routes/facultyRegistration');
const memberRoutes = require('./routes/becomeMember');
const collaborateRoute = require('./routes/collaborate');
const paymentRoutes = require('./routes/payment');
const chatbotRoute = require('./routes/chatbot');
const visitorRoute = require('./routes/visitorRoute');
const abstractSubmissionRoute = require('./routes/abstractSubmission');
const webinarRegistrationRoute = require('./routes/webinarRegistration');
const workshopRegistrationRoute = require('./routes/workshopRegistration');
const smartMaterialsVisitorRoute = require('./routes/smartMaterialsVisitorRoute');
const buzzVisitorRoute = require('./routes/buzzVisitorRoute');
const bioconVisitorRoute = require('./routes/bioconVisitorRoute');
const pharmameetVisitorRoute = require('./routes/pharmameetVisitorRoute');
const genaiVisitorRoute = require('./routes/genaiVisitorRoute');
const dynamicServicesRoute = require('./routes/dynamicServices');
const app = express();
const PORT = process.env.PORT || 5000;

// Create 'uploads' directory if it doesn't exist
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// Middleware
const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
);
if (process.env.NODE_ENV !== 'production') {
    ['http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000']
        .forEach((origin) => allowedOrigins.add(origin));
}
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error('Origin is not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-key'],
    credentials: true
}));
app.use(express.json({
    verify: (req, res, buf) => {
        req.rawBody = buf;
    }
}));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
// Uploaded screenshots/documents are currently exposed by this legacy static route.
// A private file-delivery migration is required before this can be safely restricted.

// Route handlers for each form
app.use('/api/contact', contactRoutes);
app.use('/api/register-student', studentRoutes);
app.use('/api/register-faculty', facultyRoutes);
app.use('/api/become-member', memberRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/chatbot', chatbotRoute);
app.use('/api/visitors', visitorRoute);
app.use('/api/abstract-submission', abstractSubmissionRoute);
app.use('/api/webinar-registration', webinarRegistrationRoute);
app.use('/api/workshop-registration', workshopRegistrationRoute);
app.use('/api/smartmaterials-visitors', smartMaterialsVisitorRoute);
app.use('/api/buzz-visitors', buzzVisitorRoute);
app.use('/api/biocon-visitors', bioconVisitorRoute);
app.use('/api/pharmameet-visitors', pharmameetVisitorRoute);
app.use('/api/genai-visitors', genaiVisitorRoute);
app.use('/api/dynamic-services', dynamicServicesRoute);
app.use('/api', collaborateRoute);
app.get("/", (req, res) => res.send("Backend is alive!"));


// Start only after the database connection succeeds.
async function startServer() {
    try {
        if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured');
        if (!process.env.RAZORPAY_KEY_SECRET) throw new Error('RAZORPAY_KEY_SECRET is not configured');
        await connectDB();
        app.listen(PORT, () => console.log(`Peptides API is running on port ${PORT}`));
    } catch (error) {
        console.error('Startup failed:', error.message);
        process.exit(1);
    }
}
startServer();
