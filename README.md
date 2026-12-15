# GENAC Fix

GENAC Fix is a full-stack AC and generator service-management platform for customers, technicians, managers, owners, and super administrators. It covers service booking, technician assignment, inspection evidence, quotations, repair execution, invoices, payments, warranties, complaints, inventory, procurement, and operational reporting.

## Features

### Customer portal

- Equipment registration and service history
- Scheduled and emergency service requests
- Visit-fee payment submission and verification tracking
- Before-inspection and after-service reports with private attachments
- Image previews, video playback, and PDF viewing/downloads
- Quotation approval or rejection
- Repair progress and status history
- Invoices, partial/full payments, and warranty information
- Notifications, complaints, feedback, and profile management
- Responsive Light and Dark modes

### Technician workspace

- Assigned, pending, active, and completed job metrics
- Customer and equipment details for assigned jobs
- Availability management
- Before-inspection report submission
- Private image, video, and PDF uploads
- Used-part recording
- After-service report, work details, and attachment submission
- Role-protected lifecycle actions

### Manager dashboard

- Category-scoped service operations
- Technician assignment and reassignment
- Technician workload and completion metrics
- Before-inspection report and attachment review
- Quotation preparation with parts, labour, transport, and additional costs
- Repair progress monitoring
- After-service report and attachment review
- Final work verification and job closure
- Invoice and warranty generation
- Inventory, procurement, customer, AMC, and reporting tools

### Owner and Super Admin

- Financial and operational reports
- Catalog, pricing, stock, and category management
- Staff and technician account management
- Procurement, suppliers, purchase orders, GRNs, and supplier payments
- Audit logs, system settings, notifications, and administrative controls

## Service lifecycle

1. Customer creates a service request.
2. Manager verifies the visit fee and assigns a technician.
3. Technician inspects the equipment and submits the before-inspection report and evidence.
4. Manager reviews the report and sends a quotation.
5. Customer approves or rejects the quotation.
6. Repair begins only after customer approval.
7. Technician records used parts and submits the after-service report and evidence.
8. Manager reviews and confirms completion.
9. Customer receives the final report, invoice, payment details, and warranty information.

All lifecycle transitions are recorded in service status history and protected by role and category authorization.

## Technology stack

### Frontend

- React 18
- Vite 5
- React Router 6
- Tailwind CSS 3
- Framer Motion
- Lucide React
- Responsive Light/Dark theme system

### Backend

- Node.js
- Express 5
- MongoDB and Mongoose
- JWT cookie authentication
- Zod validation
- Multer upload handling
- Private local or S3-compatible object storage
- Helmet, CORS, compression, and rate limiting
- Nodemailer, Brevo, or Resend email delivery

## Project structure

```text
GENAC/
├── Backend/
│   ├── config/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── router/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── Frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── config/
│   │   ├── context/
│   │   ├── pages/
│   │   └── main.jsx
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
└── README.md
```

## Local setup

### Requirements

- Node.js 18 or newer
- npm
- MongoDB or MongoDB Atlas
- Optional S3-compatible private storage

### 1. Clone the repository

```bash
git clone https://github.com/Pulok25/serviceportal.git
cd serviceportal
```

### 2. Configure the backend

```bash
cd Backend
cp .env.example .env
npm install
```

Set the required values in `Backend/.env`:

- `MONGODB_URI`
- `JWT_SECRET`
- `FRONTEND_URL`
- `SUPER_ADMIN_SETUP_KEY`

Optional values include email delivery credentials and private object storage configuration.

### 3. Start the backend

```bash
npm run dev
```

The API defaults to `http://localhost:4000`.

### 4. Configure and start the frontend

```bash
cd ../Frontend
npm install
npm run dev
```

The frontend defaults to `http://localhost:5173` and proxies `/api` requests to the backend.

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port |
| `NODE_ENV` | Runtime environment |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `FRONTEND_URL` | Allowed frontend origin(s), comma-separated |
| `SUPER_ADMIN_SETUP_KEY` | One-time initial Super Admin setup key |
| `BREVO_API_KEY` / `RESEND_API_KEY` | HTTPS email delivery |
| `EMAIL_USER` / `EMAIL_PASS` | SMTP credentials |
| `OBJECT_STORAGE_*` | S3/R2-compatible private attachment storage |
| `MAX_ATTACHMENTS_PER_JOB` | Per-job attachment count limit |
| `MAX_ATTACHMENT_BYTES_PER_JOB` | Per-job cumulative attachment limit |

Never commit `.env` or real credentials.

## API overview

The API is mounted under `/api`:

| Route group | Purpose |
|---|---|
| `/api/auth` | Registration, login, sessions, profile, password reset |
| `/api/public` | Public pricing, products, information, and inquiries |
| `/api/equipment` | Customer and staff equipment management |
| `/api/bookings` | Service lifecycle, assignments, reports, quotations, and attachments |
| `/api/invoices` | Invoice creation, issuing, payments, and warranty data |
| `/api/quotations` | Standalone quotation requests and decisions |
| `/api/catalog` | Parts, services, stock, and catalog management |
| `/api/procurement` | Suppliers, requests, purchase orders, GRNs, and payments |
| `/api/amc` | AMC contracts and maintenance |
| `/api/reports` | Operational and financial reports |
| `/api/admin` | Super Admin settings, staff, audit logs, and setup |
| `/api/notifications` | User notifications |
| `/api/feedback` | Feedback and complaints |
| `/api/warranty-claims` | Warranty claim submission |

Health check:

```text
GET /api/health
```

## Attachment security

Job attachments are private and are not exposed through public URLs.

- MIME type, extension, size, and binary signatures are validated.
- Files use private local storage by default or S3/R2-compatible storage in production.
- Access is enforced by role, ownership, assignment, and manager category scope.
- Image and PDF requests support secure preview.
- Video requests support HTTP byte-range playback.
- Downloads use `Content-Disposition: attachment`.
- Attachment quota changes and object cleanup are compensated on failure.

## Roles and access

| Role | Access |
|---|---|
| Customer | Own equipment, bookings, reports, quotations, invoices, warranty, complaints, notifications, and profile |
| Technician | Assigned jobs and own report/attachment submissions |
| AC Manager | AC-category operations and assigned technicians |
| Generator Manager | Generator-category operations and assigned technicians |
| Owner | Executive operational and financial visibility |
| Super Admin | Full administrative access |

## Build and validation

Frontend production build:

```bash
cd Frontend
npm run build
```

Backend syntax validation:

```bash
cd Backend
node --check server.js
node --check src/router/index.js
```

The project currently has no automated test script configured in `Backend/package.json`. End-to-end workflow and attachment verification should be run against a disposable test database.

## Deployment notes

- Deploy the frontend as a Vite/static application.
- Deploy the backend as a Node.js service.
- Configure `FRONTEND_URL` with the deployed frontend origin.
- Use HTTPS and secure cookies in production.
- Configure private object storage for durable attachments.
- Use a production MongoDB database with restricted credentials.
- Do not run migrations or alter real records without explicit authorization.

## License

License information has not yet been added to this repository.
