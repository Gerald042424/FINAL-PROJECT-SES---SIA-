# Student Enrollment System (SES) - SIA Finals Deliverable C

This project is a multi-service Student Enrollment System for the SIA final integration project.

## Services

- **Enrollment Service** (`http://localhost:3001`) - authentication, students, and enrollments.
- **Billing Service** (`http://localhost:3002`) - billing records and payment status.
- **Notification Service** - RabbitMQ consumer that logs enrollment/payment notifications.

## Integration Requirements Covered

- At least 2 independent services: Enrollment Service, Billing Service, Notification Service.
- RESTful JSON APIs with `GET`, `POST`, `PUT`, and `DELETE`.
- Cross-service workflow: create enrollment -> create billing record -> publish queue message -> notification consumer logs event.
- Asynchronous messaging: RabbitMQ producer in Enrollment/Billing services and consumer in Notification service.
- Two data stores: `ses_enrollment_db` and `ses_billing_db` MySQL databases.
- JWT security for user state-changing endpoints and API key security for internal service calls.
- Error handling for invalid input, unauthorized requests, missing resources, and simulated downstream failure.

## Prerequisites

- Node.js 18 or newer
- MySQL/MariaDB, such as XAMPP MySQL
- RabbitMQ running locally

RabbitMQ is the default and recommended queue for the final demo. For local development only, set `QUEUE_DRIVER=file` in `.env` to use the included lightweight file queue while still showing a distinct producer and consumer process.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment file:

   ```bash
   copy .env.example .env
   ```

3. Update `.env` values if your MySQL password or RabbitMQ URL is different.

4. Create and seed databases using:

   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root < database\enrollment.sql
   C:\xampp\mysql\bin\mysql.exe -u root < database\billing.sql
   ```

   If your MySQL has a password:

   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root -p < database\enrollment.sql
   C:\xampp\mysql\bin\mysql.exe -u root -p < database\billing.sql
   ```

## Run

Open three terminals:

```bash
npm run dev:billing
```

```bash
npm run dev:enrollment
```

```bash
npm run dev:notifications
```

Or run all services together:

```bash
npm run dev:all
```

## Simple Frontend Client

After the Enrollment and Billing services are running, open this file in your browser:

```txt
client/index.html
```

Use the client to login, view public students, and create a secured enrollment.

## Demo Credentials

```json
{
  "email": "admin@ses.local",
  "password": "password123"
}
```

## Main Demo Flow

1. Login using `POST /auth/login` on Enrollment Service.
2. Copy the returned JWT token.
3. Call public `GET /students` without token to show unsecured read access.
4. Call `POST /enrollments` with Bearer token.
5. Enrollment Service creates enrollment in `ses_enrollment_db`.
6. Enrollment Service calls Billing Service through REST using internal API key.
7. Billing Service creates billing record in `ses_billing_db`.
8. Enrollment Service publishes message to RabbitMQ.
9. Notification Service consumes message and writes a visible log.

## Failure Demo

Set this in `.env`:

```env
SIMULATE_BILLING_FAILURE=true
```

Restart Billing Service and create an enrollment. Enrollment will be saved with `sync_status = BILLING_FAILED`, showing how a downstream service failure is handled.

## Useful Endpoints

### Enrollment Service

- `POST /auth/login`
- `GET /students`
- `POST /enrollments`
- `GET /enrollments/:id`
- `PUT /enrollments/:id`
- `DELETE /enrollments/:id`

### Billing Service

- `GET /billing/:studentId`
- `POST /billing`
- `PUT /billing/:id/pay`
- `DELETE /billing/:id`

## Quick Workflow Test

After starting all services:

```bash
npm run test:workflow
```
