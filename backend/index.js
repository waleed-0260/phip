require('dotenv').config();
// const {httpServerHandler} = require("cloudflare:node")
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const auditRoutes = require('./routes/auditRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const hospitalUserRoutes = require('./routes/hospitalUserRoutes');
const patientRoutes = require('./routes/patientRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const shareRequestRoutes = require('./routes/shareRequestRoutes');
const hospitalConnectionRoutes = require('./routes/hospitalConnectionRoutes');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

if (isProduction) {
  if (!process.env.FRONTEND_URL || !process.env.ADMIN_URL) {
    throw new Error('FRONTEND_URL and ADMIN_URL must be configured in production');
  }
  if (String(process.env.JWT_SECRET || '').length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
}

const allowedOrigins = [process.env.FRONTEND_URL, process.env.ADMIN_URL]
  .filter(Boolean)
  .map((origin) => origin.replace(/\/$/, ''));

// Only fall open to any origin for explicit non-production local development.
const allowAllOrigins = !isProduction && allowedOrigins.length === 0;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowAllOrigins || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/hospitals/:hospitalId', auditRoutes);
app.use('/api/hospitals/:hospitalId', hospitalRoutes);
app.use('/api/hospitals/:hospitalId', hospitalUserRoutes);
app.use('/api/hospitals/:hospitalId', patientRoutes);
app.use('/api/hospitals/:hospitalId', prescriptionRoutes);
app.use('/api/hospitals/:hospitalId', shareRequestRoutes);
app.use('/api/hospitals/:hospitalId', hospitalConnectionRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({
    message: err.statusCode ? err.message : 'Internal server error',
  });
});

if (!process.env.VERCEL) app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
module.exports =  app;
// export default httpServerHandler({ port: `${PORT}` });