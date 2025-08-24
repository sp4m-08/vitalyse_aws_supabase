// server.js
require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const { createClient } = require('@supabase/supabase-js');

// --- CONFIGURATION ---
const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const WEBHOOK_SECRET = process.env.AWS_WEBHOOK_SECRET;

// --- INITIALIZE ---
const app = express();
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// --- MIDDLEWARE ---
// Middleware to parse raw body for AWS confirmation, and JSON for others
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf; // Needed for some raw text payloads
  }
}));

// --- SECURITY MIDDLEWARE ---
// This function checks for a secret header to ensure requests are from AWS
const checkSecret = (req, res, next) => {
  if (req.header('x-api-key') !== WEBHOOK_SECRET) {
    console.warn('Unauthorized request received.');
    return res.status(401).send('Unauthorized');
  }
  next(); // If secret is valid, proceed
};

// --- ROUTES ---
app.post('/ingest', checkSecret, async (req, res) => {
  const awsPayload = req.body;
  console.log('Received payload:', JSON.stringify(awsPayload, null, 2));

  // 1. HANDLE AWS CONFIRMATION
  if (awsPayload.Type === 'SubscriptionConfirmation' && awsPayload.SubscribeURL) {
    console.log('Handling AWS Subscription Confirmation...');
    try {
      await fetch(awsPayload.SubscribeURL);
      console.log('Successfully confirmed subscription with AWS!');
      return res.status(200).send('Subscription confirmed.');
    } catch (e) {
      console.error('Failed to confirm subscription:', e);
      return res.status(500).send('Confirmation failed.');
    }
  }

  // 2. HANDLE DEVICE DATA
  if (awsPayload.Type === 'Notification') {
    try {
      const deviceData = JSON.parse(awsPayload.Message);
      console.log('Parsed device data:', deviceData);

      const { data, error } = await supabase.from('health_data').insert({
        heartrate: deviceData.HeartRate,
        sp02: deviceData.Sp02,
        bodytemp: deviceData.BodyTemp,
        envtemp: deviceData.EnvTemp,
        humidity: deviceData.Humidity,
        ecg_data: deviceData.ECG,
      }).select().single();

      if (error) {
        throw new Error(error.message);
      }

      console.log('Successfully inserted data:', data);
      return res.status(200).json({ success: true, inserted: data });

    } catch (err) {
      console.error('Error processing notification:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // Acknowledge other message types without error
  res.status(200).send('Payload received.');
});


// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});