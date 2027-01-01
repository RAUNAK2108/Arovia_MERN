# 🌿 Arovia — AI-Powered Rural Healthcare Coordination Platform

**Making healthcare more accessible, connected, and efficient through technology.**

Arovia is a full-stack healthcare coordination platform designed to bridge the accessibility gap between patients and healthcare services in rural, remote, and underserved communities.

The platform brings patients, doctors, community healthcare workers, and healthcare facilities together through a unified digital ecosystem. It aims to simplify healthcare access by providing tools for appointment scheduling, queue management, digital health records, AI-assisted symptom triage, prescription text extraction, referrals, notifications, and multilingual assistance.

Healthcare systems in underserved regions often face challenges such as limited access to specialists, long travel distances, fragmented medical records, inefficient appointment management, delayed referrals, language barriers, and limited digital infrastructure.

Arovia addresses these challenges by providing a centralized platform that helps coordinate healthcare services, improve communication, and organize patient information.

The application is built using the **MERN stack (MongoDB, Express.js, React.js, and Node.js)**, supported by a separate Python-based AI processing service for selected intelligent features.

---

## 📌 Table of Contents

- [Project Overview](#-project-overview)
- [Problem Statement](#-problem-statement)
- [Project Objectives](#-project-objectives)
- [User Roles](#-user-roles)
- [Core Features](#-core-features)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Application Workflow](#-application-workflow)
- [Installation and Local Development](#-installation-and-local-development)
- [Environment Configuration](#-environment-configuration)
- [Security](#-security)
- [Future Enhancements](#-future-enhancements)
- [Disclaimer](#-disclaimer)
- [Contributing](#-contributing)
- [Author](#-author)

---

## 🌍 Project Overview

Arovia is designed to provide a common digital platform where different healthcare participants can interact and coordinate their activities.

Instead of managing appointments, patient information, referrals, and communication through disconnected systems, Arovia brings these workflows together.

The platform follows a role-based architecture in which every user has access to features relevant to their responsibilities.

Its primary focus is not just digitizing healthcare records but improving the overall coordination between patients and healthcare providers.

## ❗ Problem Statement

People living in rural and underserved communities frequently encounter difficulties accessing reliable healthcare services.

Some major challenges include:

- Limited availability of doctors and medical specialists.
- Long distances and travel expenses for consultations.
- Difficulty managing appointments and waiting queues.
- Lack of centralized and accessible patient medical records.
- Delayed communication between patients and healthcare workers.
- Inefficient referral processes between healthcare facilities.
- Language and digital literacy barriers.
- Difficulty understanding and organizing medical prescriptions.

Arovia aims to address these problems through a connected, accessible, and technology-driven healthcare coordination system.

## 🎯 Project Objectives

1. Improve access to healthcare services in underserved communities.
2. Connect patients with doctors, healthcare workers, and medical facilities.
3. Simplify appointment scheduling and queue management.
4. Maintain organized digital patient records.
5. Provide preliminary AI-assisted symptom assessment.
6. Extract prescription information using OCR technology.
7. Improve referral coordination between healthcare providers.
8. Support multilingual communication and accessibility.
9. Reduce unnecessary travel through better healthcare coordination.
10. Build a scalable architecture that can support additional healthcare services.

---

## 👥 User Roles and Functionality

### 1. Patient

Patients can use Arovia to manage their healthcare interactions.

- Register and manage personal profiles.
- Book and manage doctor appointments.
- View appointment status and queue information.
- Access digital health records and medical history.
- Upload prescriptions and medical documents.
- Receive appointment reminders and notifications.
- Access AI-assisted preliminary symptom guidance.
- View referral and diagnostic information.

### 2. Doctor

Doctors can manage consultations and patient-related activities.

- Manage professional profiles.
- View scheduled appointments.
- Access relevant patient medical histories.
- Manage consultation queues.
- Review patient symptoms and uploaded documents.
- Create prescriptions and update patient records.
- Refer patients to specialists or healthcare facilities.

### 3. Community Healthcare Worker

Healthcare workers help connect patients with healthcare providers.

- Assist patients with registration and appointments.
- Coordinate patient referrals.
- Help collect and update patient information.
- Support patient follow-ups.
- Coordinate communication between patients, doctors, and facilities.

### 4. Facility Administrator

Administrators manage healthcare facility operations.

- Manage facility information.
- Coordinate doctors and healthcare workers.
- Monitor appointments and facility activities.
- Manage operational information and healthcare services.

---

## 🚀 Core Features

### 📅 Appointment and Queue Management

A centralized appointment management system that allows patients to schedule consultations, view appointment details, and track queue status while helping doctors organize their schedules.

### 🏥 Digital Health Records

A structured system for maintaining patient profiles, medical histories, prescriptions, diagnoses, and relevant healthcare documents.

### 🤖 AI-Assisted Symptom Triage

A preliminary symptom assessment feature that processes user-reported symptoms and provides basic guidance for determining appropriate next steps in healthcare coordination.

### 📄 Prescription OCR

Uses Optical Character Recognition to extract text from uploaded prescription images and convert it into structured, readable information.

### 🔄 Smart Referral System

Helps coordinate referrals between patients, healthcare workers, doctors, specialists, and medical facilities.

### 🔔 Notifications and Reminders

Supports appointment reminders, follow-up notifications, and other important patient communications.

### 💬 Communication System

Provides a communication layer that helps patients and healthcare providers coordinate appointments, referrals, and follow-ups.

### 🌐 Multilingual Accessibility

Designed to support users from different linguistic backgrounds and make platform navigation more accessible.

### 🧠 AI Healthcare Assistant

Provides conversational assistance for basic healthcare-related queries and platform guidance.

---

## 🛠️ Technology Stack

### Frontend
- React.js
- TypeScript
- Tailwind CSS
- Vite

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- Zod Validation

### AI and Processing Services
- Python
- FastAPI
- Tesseract OCR
- Google Gemini API
- OpenAI API

### Infrastructure and Background Processing
- Docker
- Docker Compose
- Redis
- BullMQ
- MongoDB Replica Set

---

## 🏗️ System Architecture

Arovia follows a modular architecture with independent application services.

**1. Frontend Layer**

React and TypeScript provide the user interface for patients, doctors, healthcare workers, and administrators.

**2. Backend API Layer**

Node.js and Express.js handle authentication, authorization, application logic, appointments, referrals, and healthcare data management.

**3. Database Layer**

MongoDB stores user information, patient records, appointments, prescriptions, referrals, and other application data.

**4. AI Processing Layer**

A dedicated Python FastAPI service handles selected processing tasks such as prescription OCR and AI-assisted functionality.

**5. Background Processing Layer**

Redis and BullMQ support asynchronous processing and background jobs such as notifications and scheduled tasks.

**6. Containerization Layer**

Docker Compose coordinates the different services and provides a consistent local development environment.

### Architecture Overview

```text
                 AROVIA PLATFORM
                        |
              React + TypeScript
                        |
                 Express API
                        |
          +-------------+-------------+
          |             |             |
       MongoDB        Redis        AI Service
          |             |          FastAPI
      Healthcare     BullMQ            |
        Data          Worker       OCR / AI
          |
     Application
       Records
```

---

## 📁 Project Structure

The repository is organized into separate frontend, backend, and AI processing services.

```text
Arovia-MERN/
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── src/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── package.json
│   └── ...
│
├── ai-service/
│   ├── app/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── ...
│
├── .gitignore
└── README.md
```

*This is a high-level representation. Refer to the actual directories and configuration files for the complete implementation.*

---

## 🔄 Application Workflow

A typical patient workflow looks like this:

1. A patient registers and logs into the platform.
2. The patient accesses their dashboard.
3. They can request preliminary symptom guidance or directly explore available healthcare services.
4. The patient books an appointment with an available doctor.
5. The backend processes the request and stores the relevant information in MongoDB.
6. The appointment and queue information become accessible to the relevant users.
7. Doctors review patient information and manage consultations.
8. Prescriptions and relevant medical documents can be added to digital health records.
9. OCR and AI processing services assist with supported document and information-processing workflows.
10. Follow-up reminders and referral coordination help maintain continuity of care.

---

## 💻 Installation and Local Development

Arovia is an open-source project. Developers can clone the repository and run the application locally.

### Prerequisites

Install the following tools before starting:

- Git
- Node.js and npm
- Python 3
- Docker Desktop
- Visual Studio Code (recommended)

### 1. Clone the Repository

```bash
git clone https://github.com/RAUNAK2108/Arovia-MERN.git

cd Arovia-MERN
```

### 2. Configure Environment Variables

Create the required environment files for the frontend, backend, and AI service.

Use the provided example environment files if available.

Configure the required database connection strings, authentication secrets, Redis settings, AI provider credentials, and service URLs.

Never commit actual environment files containing secrets.

### 3. Start Backend Services

```bash
cd backend

docker compose up -d
```

This starts the services defined in the Docker Compose configuration, including the API, MongoDB, Redis, AI service, and background worker.

### 4. Start Frontend

Open a separate terminal:

```bash
cd frontend

npm install

npm run dev
```

Vite will display the frontend development URL in the terminal.

### 5. Verify Services

Check the configured backend health endpoint and Docker container status.

```bash
docker compose ps
```

For service logs:

```bash
docker compose logs -f
```

*Note: Environment variables, ports, and service configurations may differ depending on the actual project configuration.*

---

## 🔐 Security

Security and data protection are important considerations for a healthcare-related platform.

The project incorporates or is designed around:

- JWT-based authentication.
- Role-based access control.
- Protected API endpoints.
- Input validation using Zod.
- Environment-based configuration.
- Separation of AI processing services.
- Controlled access to patient information.

Sensitive patient information and credentials should never be exposed through public repositories or unsecured deployments.

---

## 🌱 Future Enhancements

Potential areas for further development include:

- Telemedicine and remote consultations.
- Voice-based multilingual healthcare assistance.
- Improved low-bandwidth and offline-friendly functionality.
- Integration with diagnostic laboratories.
- Enhanced healthcare analytics and reporting.
- More advanced document processing.
- Integration with verified healthcare information systems.
- Expanded support for rural healthcare facilities.

---

## ⚠️ Disclaimer

Arovia is a healthcare coordination and technology project. Its AI-assisted features are intended for preliminary information and workflow support only.

They do not replace qualified medical professionals, clinical diagnosis, emergency services, or professional treatment.

The platform should not be used as a substitute for medical consultation.

---

## 🤝 Contributing

Contributions, suggestions, bug reports, and improvements are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a new feature branch.
3. Make your changes.
4. Test your implementation.
5. Submit a Pull Request with a clear description of the changes.

Please ensure that your contributions do not expose credentials or sensitive information.

---

## 👨‍💻 Author

**Raunak Kumar**

- GitHub: [RAUNAK2108](https://github.com/RAUNAK2108)
- LinkedIn: [Raunak Kumar](https://www.linkedin.com/in/raunakkr2112)

**Project:** Arovia  
**Category:** HealthTech / Healthcare Technology  
**Architecture:** MERN Stack + Python AI Microservice  
**Status:** Under Development

---

*Building technology that helps bring healthcare closer to everyone.*</
