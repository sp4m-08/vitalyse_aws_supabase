// server.js (for manual token confirmation)
require('dotenv').config();
const express = require('express');

const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.AWS_WEBHOOK_SECRET;

const app = express();
app.use(express.json());

const checkSecret = (req, res, next) => {
  if (req.header('x-api-key') !== WEBHOOK_SECRET) {
    console.warn('Unauthorized request received.');
    return res.status(401).send('Unauthorized');
  }
  next();
};

app.post('/ingest', checkSecret, async (req, res) => {
  const payload = req.body;
  console.log("--- PAYLOAD RECEIVED FROM AWS ---");
  console.log(JSON.stringify(payload, null, 2)); // Log the entire payload

  // Check if this is a challenge request from AWS
  if (payload.challengeToken) {
    console.log("==============================================");
    console.log("!!! CHALLENGE TOKEN FOUND !!!");
    console.log("COPY THIS TOKEN AND PASTE IT INTO THE AWS CONSOLE:");
    console.log(payload.challengeToken);
    console.log("==============================================");
  }

  // Respond to AWS to acknowledge receipt
  res.status(200).json({ status: "Payload received", token: payload.challengeToken });
});

app.listen(PORT, () => {
  console.log(`Token Catcher Server is running on port ${PORT}`);
});