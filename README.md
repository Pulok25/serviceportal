
# GENAC Fix — AC & Generator Service Management Platform

<p align="center">
  <strong>A Full-Stack Service Management Solution for AC & Generator Businesses</strong>
</p>

<p align="center">
  Manage service requests, technicians, quotations, repairs, inventory, invoices, warranties, and business operations in one platform.
</p>

---

## About the Project

**GENAC Fix** is a full-stack AC and generator service management platform designed to streamline service operations and improve coordination between customers, technicians, managers, and business administrators.

The platform provides a centralized system for managing the complete service lifecycle, from customer booking and technician assignment to inspection, quotation approval, repair completion, invoicing, and warranty management.

It also includes inventory management, procurement, supplier management, financial reporting, and role-based administrative controls.

## Internship & Acknowledgement

GENAC Fix was built during my internship at **Nexvora Solutions Ltd.** as part of my practical software development experience.

This project is published publicly with permission from **Nexvora Solutions Ltd.**

The project reflects my hands-on experience in full-stack development, backend architecture, database management, REST API development, authentication, and building real-world business management solutions.

---

## Key Features

### 1. Customer Portal

- Customer registration and authentication.
- Equipment registration and management.
- Scheduled and emergency service requests.
- Service booking and tracking.
- Visit-fee verification tracking.
- Before-and-after service reports.
- Secure image, video, and PDF attachments.
- Quotation approval and rejection.
- Repair progress tracking.
- Invoice and payment management.
- Warranty information and claims.
- Customer complaints and feedback.
- Notifications and profile management.

### 2. Technician Workspace

- Assigned service request management.
- Job status and workload tracking.
- Customer and equipment information.
- Technician availability management.
- Before-inspection reports.
- Image, video, and document uploads.
- Equipment diagnosis and service documentation.
- Used spare-parts recording.
- After-service reports.
- Job completion submission.

### 3. Manager Dashboard

- AC and generator service management.
- Category-based operational access.
- Technician assignment and reassignment.
- Technician workload monitoring.
- Inspection report review.
- Before-service media verification.
- Quotation preparation and management.
- Labour, parts, transport, and additional cost management.
- Repair progress monitoring.
- Completion report verification.
- Invoice and warranty generation.
- Customer and equipment management.
- Inventory and procurement operations.
- Operational reporting.

### 4. Owner Dashboard

- Business performance overview.
- Financial and operational reports.
- Revenue and expense visibility.
- Staff and technician management.
- Inventory monitoring.
- Procurement oversight.
- Supplier management.
- Business-level operational visibility.

### 5. Super Admin Dashboard

- Centralized system administration.
- User and role management.
- Staff account management.
- Service category management.
- Service and parts catalog management.
- System settings.
- Audit logs.
- Administrative controls.
- Business-wide operational management.

### 6. Inventory & Procurement

- Parts catalog management.
- Stock tracking.
- Stock movement history.
- Supplier management.
- Purchase order management.
- Goods Received Notes (GRN).
- Supplier quotation management.
- Supplier payment tracking.
- Inventory monitoring.

### 7. Additional Features

- Annual Maintenance Contract (AMC) management.
- Warranty claim management.
- Notification system.
- Customer feedback management.
- Quotation management.
- Financial and operational reporting.
- Responsive interface.
- Light and Dark theme support.

---

## Service Lifecycle

GENAC Fix follows a structured service workflow:

```text
Customer Creates Service Request
              |
              v
       Manager Verification
              |
              v
      Technician Assignment
              |
              v
     Equipment Inspection
              |
              v
   Technician Submits Report
      + Photos / Videos
              |
              v
       Manager Reviews
              |
              v
       Quotation Sent
              |
              v
     Customer Approval
              |
              v
        Repair Process
              |
              v
 Technician Records Used Parts
              |
              v
   Completion Report Submitted
              |
              v
       Manager Verification
              |
              v
      Invoice & Warranty
              |
              v
       Service Completed
```

Each stage uses role-based authorization and service status tracking.

---

## Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React 18 | User interface development |
| Vite 5 | Frontend build tool |
| React Router 6 | Client-side routing |
| Tailwind CSS 3 | Styling and responsive design |
| Framer Motion | UI animations |
| Lucide React | Icon library |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express 5 | REST API development |
| MongoDB | Database |
| Mongoose | Database modeling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Zod | Data validation |
| Multer | File upload handling |
| Nodemailer | Email delivery |
| AWS SDK S3 | Private object storage integration |
| Helmet | HTTP security headers |
| CORS | Cross-origin configuration |
| Compression | Response compression |
| Express Rate Limit | Request rate limiting |

---

## Project Architecture

```text
GENAC-FIX/
│
├── Backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── scripts/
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
│
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── config/
│   │   ├── context/
│   │   └── pages/
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
└── README.md
```

---

## User Roles & Permissions

| Role | Responsibilities |
|---|---|
| Customer | Book services, manage equipment, approve quotations, view invoices and warranties |
| Technician | Handle assigned jobs, inspections, reports, and repair completion |
| AC Manager | Manage AC service operations and technicians |
| Generator Manager | Manage generator service operations and technicians |
| Owner | Monitor business operations and financial performance |
| Super Admin | Manage the entire platform and system administration |

The application uses role-based access control to restrict operations according to user permissions.

---

## Installation & Setup

### Prerequisites

- Node.js 18+
- npm
- MongoDB or MongoDB Atlas
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Pulok25/serviceportal.git

cd serviceportal
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

Create your environment file:

```powershell
Copy-Item .env.example .env
```

### 3. Backend Environment Configuration

Configure the following variables in your `.env` file:

```env
PORT=4000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_strong_jwt_secret

FRONTEND_URL=http://localhost:5173

SUPER_ADMIN_SETUP_KEY=your_one_time_setup_key

EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_app_password
```

For production file storage, configure the S3-compatible object storage variables documented in `.env.example`.

Never commit your actual environment file or credentials.

### 4. Start Backend Server

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

Backend API:

```text
http://localhost:4000
```

### 5. Frontend Setup

Open another terminal:

```bash
cd Frontend
npm install
```

Create the environment file:

```powershell
Copy-Item .env.example .env
```

For local development, the Vite development server proxies `/api` requests to `http://localhost:4000`.

Start the frontend:

```bash
npm run dev
```

Frontend application:

```text
http://localhost:5173
```

---

## API Documentation

All API endpoints are mounted under:

```text
/api
```

### Main API Routes

| Endpoint | Description |
|---|---|
| `/api/health` | API and database health status |
| `/api/auth` | Authentication and user management |
| `/api/public` | Public information and inquiries |
| `/api/admin` | Administrative operations |
| `/api/bookings` | Service booking and lifecycle |
| `/api/equipment` | Equipment management |
| `/api/catalog` | Services, parts, and catalog |
| `/api/invoices` | Invoice and payment management |
| `/api/quotations` | Quotation management |
| `/api/procurement` | Procurement and supplier operations |
| `/api/amc` | AMC management |
| `/api/reports` | Business reporting |

Additional operational routes are mounted through the operations router.

### Health Check

```http
GET /api/health
```

Example response:

```json
{
  "success": true,
  "status": "ok",
  "service": "GenacFix API",
  "database": "connected"
}
```

---

## Security & Data Protection

GENAC Fix incorporates several security measures:

- JWT-based authentication.
- HTTP-only authentication cookies.
- Password hashing with bcryptjs.
- Role-based authorization.
- Category-scoped manager access.
- Request rate limiting.
- Helmet security headers.
- Input validation using Zod.
- Secure CORS configuration.
- Private file attachment storage.
- File type and binary signature validation.
- Attachment size and quota restrictions.
- Authorized attachment access.
- Secure production cookie configuration.

Private job attachments are stored using local private storage in development or S3-compatible object storage in production.

---

## Build & Validation

### Frontend Production Build

```bash
cd Frontend
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Backend Syntax Check

```bash
cd Backend

node --check server.js
node --check src/router/index.js
```

---

## Deployment

The application supports separate frontend and backend deployments.

**Frontend**
- Vercel
- Other static hosting platforms

**Backend**
- Render
- Other Node.js hosting environments

**Database**
- MongoDB Atlas
- Self-hosted MongoDB

**File Storage**
- Cloudflare R2
- Amazon S3
- Other S3-compatible storage

### Production Configuration

Before deploying:

1. Configure production MongoDB credentials.
2. Set a strong JWT secret.
3. Configure the frontend origin in `FRONTEND_URL`.
4. Enable HTTPS.
5. Configure secure authentication cookies.
6. Configure private object storage for persistent attachments.
7. Configure email delivery.
8. Set the appropriate production environment variables.

---

## Future Improvements

Potential areas for future development include:

- AI-powered business assistance.
- Automated service report summarization.
- Intelligent customer support.
- Advanced business analytics.
- Real-time operational notifications.
- Improved inventory forecasting.
- Enhanced reporting and automation.

---

## License & Usage

This repository is published with permission from **Nexvora Solutions Ltd.**

The publication permission should not be interpreted as a transfer of ownership or an unrestricted license to reuse company-owned materials.

No separate open-source license is currently specified.

For commercial reuse, redistribution, or licensing questions, obtain the appropriate authorization.

---

## Acknowledgements

Special thanks to **Nexvora Solutions Ltd.** for providing the opportunity to work on this project during my internship.

This experience helped strengthen my practical knowledge of full-stack software development, backend engineering, database design, API development, and real-world software architecture.

---

<p align="center">
  <strong>GENAC Fix</strong>
  <br/>
  Built with dedication during my software development internship at Nexvora Solutions Ltd.
  <br/><br/>
  Developed by <strong>Md Akib Zaman Pulok</strong>
</p>
