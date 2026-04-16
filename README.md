# 🧾 Crypto Invoice DApp

A full-stack decentralized invoice management system built with smart contracts and a hybrid Web2 + Web3 architecture.

---

## 🚀 Overview

This project allows users to:

- Create invoices on-chain
- Pay invoices using crypto
- Cancel invoices
- View invoices in a dashboard
- Attach rich metadata (title, description, due date) via a backend

### 🧠 Architecture Philosophy

- **Blockchain = Source of Truth**  
  All invoice state (amount, payer, status) lives on-chain.

- **Database (Neon Postgres) = Metadata Layer**  
  Human-readable data like title, description, and due date is stored off-chain.

This keeps the system:

- Trustless where it matters (payments, ownership)
- Flexible where it helps UX (metadata)

---

## 🏗 Tech Stack

### Smart Contracts

- Hardhat
- Solidity

### Frontend

- React
- Vite
- ethers v6
- MetaMask

### Backend

- Express
- TypeScript

### Database

- Neon Postgres

---

## ⚙️ Features

### ✅ Core Features

- Create invoice (on-chain)
- Pay invoice
- Cancel invoice
- View all invoices (Dashboard)
- View single invoice (`/invoice/:id`)

### 🧩 Hybrid Features

- Save invoice metadata after creation
- Fetch metadata for invoice page
- Merge on-chain + off-chain data in UI

## 🔄 Data Flow

### Creating an Invoice

1. User creates invoice via frontend
2. Smart contract stores invoice on-chain
3. Backend saves metadata in Postgres

### Loading Dashboard

1. Fetch invoices from blockchain
2. Extract invoice IDs
3. Fetch metadata in bulk from backend
4. Merge data
5. Render UI

## 📡 API Endpoints

### Save Metadata

🧠 Key Design Decisions

1. Hybrid Architecture

Avoids storing expensive data on-chain while preserving decentralization for critical logic.

2. Bulk Metadata Fetching

Dashboard uses a single API call instead of per-card requests → better performance.

3. ID-Based Merging

All data is merged using invoiceId to avoid ordering bugs.

🛠 Getting Started

1. Clone Repo
   git clone https://github.com/your-username/crypto-invoice.git
   cd crypto-invoice

2. Install Dependencies
   Install all dependencies

# frontend

cd frontend && npm install

# backend

cd ../backend && npm install

# contracts

cd ../contracts && npm install

3. Environment Variables
   Backend .env
   DATABASE_URL=your_neon_postgres_url
   PORT=4000
   Frontend .env
   VITE_API_URL=http://localhost:4000
   VITE_CONTRACT_ADDRESS=your_contract_address

4. Run the App

# start backend

cd backend && npm run dev

# start frontend (new terminal)

cd frontend && npm run dev

# run local blockchain (new terminal)

cd contracts && npx hardhat node

📜 License

MIT License
