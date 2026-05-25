const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'super_secret_jwt_key_expense_tracker';
const DB_FILE = path.join(__dirname, 'db.json');

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize DB if not exists
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], expenses: [] }, null, 2));
}

const readDB = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
const writeDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// Auth Middleware
const authenticate = (req, res, next) => {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// -- Routes --

// Sign Up
app.post('/api/signup', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

    const db = readDB();
    if (db.users.find(u => u.username === username)) {
        return res.status(400).json({ error: 'User already exists' });
    }

    const hashedPassword = bcrypt.hashSync(password, 8);
    const newUser = { id: Date.now().toString(), username, password: hashedPassword };
    db.users.push(newUser);
    writeDB(db);

    res.status(201).json({ message: 'User created successfully' });
});

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const db = readDB();
    const user = db.users.find(u => u.username === username);

    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY, { expiresIn: '24h' });
    res.cookie('token', token, { httpOnly: true });
    res.json({ message: 'Logged in successfully', token, user: { id: user.id, username: user.username } });
});

// Logout
app.post('/api/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out successfully' });
});

// Get User Info
app.get('/api/me', authenticate, (req, res) => {
    res.json(req.user);
});

// Get Expenses
app.get('/api/expenses', authenticate, (req, res) => {
    const db = readDB();
    const userExpenses = db.expenses.filter(e => e.userId === req.user.id);
    userExpenses.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(userExpenses);
});

// Add Expense
app.post('/api/expenses', authenticate, (req, res) => {
    const { category, amount, comments } = req.body;
    if (!category || !amount) return res.status(400).json({ error: 'Category and amount are required' });

    const db = readDB();
    const newExpense = {
        id: Date.now().toString(),
        userId: req.user.id,
        category,
        amount: parseFloat(amount),
        comments: comments || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    db.expenses.push(newExpense);
    writeDB(db);

    res.status(201).json(newExpense);
});

// Update Expense
app.put('/api/expenses/:id', authenticate, (req, res) => {
    const { category, amount, comments } = req.body;
    const db = readDB();
    const expenseIndex = db.expenses.findIndex(e => e.id === req.params.id && e.userId === req.user.id);

    if (expenseIndex === -1) return res.status(404).json({ error: 'Expense not found' });

    db.expenses[expenseIndex] = {
        ...db.expenses[expenseIndex],
        category: category || db.expenses[expenseIndex].category,
        amount: amount ? parseFloat(amount) : db.expenses[expenseIndex].amount,
        comments: comments !== undefined ? comments : db.expenses[expenseIndex].comments,
        updatedAt: new Date().toISOString()
    };

    writeDB(db);
    res.json(db.expenses[expenseIndex]);
});

// Delete Expense
app.delete('/api/expenses/:id', authenticate, (req, res) => {
    const db = readDB();
    const initialLength = db.expenses.length;
    db.expenses = db.expenses.filter(e => !(e.id === req.params.id && e.userId === req.user.id));

    if (db.expenses.length === initialLength) {
        return res.status(404).json({ error: 'Expense not found' });
    }

    writeDB(db);
    res.json({ message: 'Expense deleted successfully' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
