# Prowider
Next.js, MongoDB (Mongoose), Tailwind.

## Setup
1. Create a MongoDB Atlas cluster (replica set, needed for transactions). Allow your host under Network Access.
2. Copy `.env.example` to `.env.local` and fill it in. Use long random secrets. `NOTIFY_TO` is the inbox that receives lead emails (providers have no email in this assignment).
3. `npm install && npm run seed && npm run dev`

## Deploy (Vercel)
Push to GitHub, import the repo in Vercel, add the same variables, deploy. Run `npm run seed` once locally against the same database.

## API
| Endpoint | Use |
|---|---|
| POST /api/enquiries | customerName, mobileNumber, city, service, description. 201, 400, 409 duplicate |
| GET /api/dashboard | search, service, provider, page |
| POST /api/subscribe | `{provider}`; returns paymentId, amount, currency |
| POST /api/webhook/payment-success | eventId, paymentId, type (payment.success or payment.failed), amount, currency; header `x-signature` = hex HMAC-SHA256 of raw body |
| GET, POST /api/test-tools | admin only (HTTP-only signed cookie) |

## Database
Service, Provider (services, quota, month usage), Enquiry (unique mobile + service), LeadAssignment and Notification (unique enquiry + provider), AllocationCounter (rotation), Payment, PaymentEvent (unique eventId), Subscription.

## Distribution and concurrency
Each allocation is one transaction. Updating the service's counter serialises rotation; quota is reserved by conditional atomic updates; write conflicts are retried. A shortfall aborts everything and the enquiry stays pending with its reason.

## Webhook security
Signature checked on the raw body with a timing-safe comparison. The event record, payment, subscription and quota change commit together. A repeated eventId is ignored, or rejected if the body differs; a settled payment cannot be applied again. A successful payment sets this month's usage back to 0 of 10.

## Notifications
Records are created with the assignments, so a mail failure never loses a lead. Retry from the test panel.
