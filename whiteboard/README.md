# CanvaSync

CanvaSync is a real-time collaborative whiteboard application that allows multiple users to draw, edit, and collaborate on shared canvases. It supports secure authentication, Google OAuth login, canvas sharing, and real-time synchronization using Socket.IO.

## 🚀 Live Demo

- **Frontend:** https://canvasync-taupe.vercel.app
- **Backend API:** https://canvasync-qbcp.onrender.com

---

## ✨ Features

- 🎨 Real-time collaborative whiteboard
- 👥 Multi-user collaboration using Socket.IO
- 🔐 JWT Authentication
- 🔑 Google OAuth Login
- 💾 Save and load canvases
- 📤 Share canvases with other users
- ☁️ MongoDB Atlas database
- 📱 Responsive user interface

---

## 🛠️ Tech Stack

### Frontend

- React
- React Router
- Socket.IO Client
- Axios
- Tailwind CSS

### Backend

- Node.js
- Express.js
- MongoDB & Mongoose
- Socket.IO
- JWT Authentication
- Google OAuth

### Deployment

- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas

---

## 📂 Project Structure

```
CanvaSync/
│
├── backend/
│   ├── config/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── server.js
│   └── package.json
│
├── whiteboard/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .env
│
└── README.md
```

---

## ⚙️ Installation

### Clone the repository

```bash
git clone https://github.com/krishnasoni10/CanvaSync.git

cd CanvaSync
```

---

## Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory.

Example:

```env
PORT=5000
MONGODB_URI=YOUR_MONGODB_URI
JWT_SECRET=YOUR_SECRET
GOOGLE_CLIENT_ID=YOUR_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_CLIENT_SECRET
GOOGLE_CALLBACK_URL=http://localhost:5000/api/users/google/callback
FRONTEND_URL=http://localhost:3000
```

Start the backend:

```bash
npm start
```

---

## Frontend Setup

```bash
cd whiteboard
npm install
```

Create a `.env` file inside the frontend directory.

Example:

```env
REACT_APP_API_URL=http://localhost:5000
```

Run the frontend:

```bash
npm start
```

---

## Environment Variables

### Backend

| Variable | Description |
|----------|-------------|
| PORT | Backend Port |
| MONGODB_URI | MongoDB Atlas Connection String |
| JWT_SECRET | Secret for JWT |
| GOOGLE_CLIENT_ID | Google OAuth Client ID |
| GOOGLE_CLIENT_SECRET | Google OAuth Secret |
| GOOGLE_CALLBACK_URL | Google OAuth Callback URL |
| FRONTEND_URL | Frontend URL |

### Frontend

| Variable | Description |
|----------|-------------|
| REACT_APP_API_URL | Backend API URL |

---

## 🚀 Deployment

### Frontend

Deploy on **Vercel**.

### Backend

Deploy on **Render**.

### Database

Use **MongoDB Atlas**.

---

## 📸 Screenshots

Add screenshots of your application here.

---

## 📄 License

This project is intended for educational and personal learning purposes.

---

## 👨‍💻 Author

**Krishna Soni**

GitHub: https://github.com/krishnasoni10