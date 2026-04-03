# AAHA Web System (Minimal UI, Full Logic)

## Requirements
- Node.js 18+
- MongoDB Atlas or local MongoDB
- Cloudinary account for image uploads

## Setup
1. Copy `server/.env.example` to `server/.env` and set values.
2. Copy `client/.env.example` to `client/.env` and set values.

## Run Backend
```
cd server
npm install
npm run dev
```

## Run Frontend
```
cd client
npm install
npm run dev
```

## Notes
- Default admin is auto-created from env values on server start.
- Images are uploaded to Cloudinary via `POST /api/upload` and only URLs are stored.
- WhatsApp ordering saves an order record for analytics and then redirects to WhatsApp.
