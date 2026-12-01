require('dotenv').config();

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

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

const allowedOrigins = [process.env.FRONTEND_URL, process.env.ADMIN_URL]
  .filter(Boolean)
  .map((origin) => origin.replace(/\/$/, ''));

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json());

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

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({
    message: err.statusCode ? err.message : 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
