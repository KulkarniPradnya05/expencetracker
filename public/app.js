// App State
let state = {
    user: null,
    expenses: [],
    chartInstance: null
};

// DOM Elements
const authSection = document.getElementById('auth-section');
const dashboardSection = document.getElementById('dashboard-section');

const btnShowLogin = document.getElementById('btn-show-login');
const btnShowSignup = document.getElementById('btn-show-signup');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');

const loginError = document.getElementById('login-error');
const signupError = document.getElementById('signup-error');

const displayUsername = document.getElementById('display-username');
const btnLogout = document.getElementById('btn-logout');

const addExpenseForm = document.getElementById('add-expense-form');
const expensesBody = document.getElementById('expenses-body');
const noDataMsg = document.getElementById('no-data');

const editExpenseId = document.getElementById('edit-expense-id');
const btnSaveExpense = document.getElementById('btn-save-expense');
const btnCancelEdit = document.getElementById('btn-cancel-edit');

// Chart Colors Mapping
const categoryColors = {
    'Food': '#ef4444',
    'Transport': '#3b82f6',
    'Utilities': '#f59e0b',
    'Shopping': '#ec4899',
    'Entertainment': '#8b5cf6',
    'Health': '#10b981',
    'Other': '#9ca3af'
};

// Initialize
document.addEventListener('DOMContentLoaded', checkAuth);

// --- Auth UI Toggle ---
btnShowLogin.addEventListener('click', () => {
    btnShowLogin.classList.add('active');
    btnShowSignup.classList.remove('active');
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
    loginError.textContent = '';
});

btnShowSignup.addEventListener('click', () => {
    btnShowSignup.classList.add('active');
    btnShowLogin.classList.remove('active');
    signupForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
    signupError.textContent = '';
});

// --- API Calls ---
async function apiCall(url, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (body) options.body = JSON.stringify(body);
    
    const res = await fetch(url, options);
    const data = await res.json();
    
    if (!res.ok) {
        throw new Error(data.error || 'API Error');
    }
    return data;
}

// --- Authentication ---
async function checkAuth() {
    try {
        const user = await apiCall('/api/me');
        state.user = user;
        showDashboard();
    } catch (err) {
        showAuth();
    }
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    try {
        const data = await apiCall('/api/login', 'POST', { username, password });
        state.user = data.user;
        loginForm.reset();
        showDashboard();
    } catch (err) {
        loginError.textContent = err.message;
    }
});

signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('signup-username').value;
    const password = document.getElementById('signup-password').value;
    const confirmPassword = document.getElementById('signup-confirm-password').value;
    
    if (password !== confirmPassword) {
        signupError.style.color = 'var(--danger)';
        signupError.textContent = 'Passwords do not match!';
        return;
    }

    try {
        await apiCall('/api/signup', 'POST', { username, password });
        signupError.style.color = 'var(--success)';
        signupError.textContent = 'Account created! Please login.';
        signupForm.reset();
        setTimeout(() => btnShowLogin.click(), 1500);
    } catch (err) {
        signupError.style.color = 'var(--danger)';
        signupError.textContent = err.message;
    }
});

// Password Visibility Toggle
document.querySelectorAll('.toggle-password').forEach(icon => {
    icon.addEventListener('click', function() {
        // Find the input in the same input-group
        const input = this.parentElement.querySelector('input');
        if (input.type === 'password') {
            input.type = 'text';
            this.classList.remove('ri-eye-off-line');
            this.classList.add('ri-eye-line');
        } else {
            input.type = 'password';
            this.classList.remove('ri-eye-line');
            this.classList.add('ri-eye-off-line');
        }
    });
});

btnLogout.addEventListener('click', async () => {
    try {
        await apiCall('/api/logout', 'POST');
        state.user = null;
        state.expenses = [];
        if (state.chartInstance) state.chartInstance.destroy();
        showAuth();
    } catch (err) {
        console.error(err);
    }
});

// --- Dashboard ---
function showDashboard() {
    authSection.classList.remove('active');
    dashboardSection.classList.add('active');
    displayUsername.textContent = state.user.username;
    fetchExpenses();
}

function showAuth() {
    dashboardSection.classList.remove('active');
    authSection.classList.add('active');
}

// --- Expenses ---
async function fetchExpenses() {
    try {
        const expenses = await apiCall('/api/expenses');
        state.expenses = expenses;
        renderExpenses();
        renderChart();
    } catch (err) {
        console.error('Failed to fetch expenses', err);
    }
}

addExpenseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const category = document.getElementById('expense-category').value;
    const amount = document.getElementById('expense-amount').value;
    const comments = document.getElementById('expense-comments').value;
    const id = editExpenseId.value;

    try {
        if (id) {
            // Update
            await apiCall(`/api/expenses/${id}`, 'PUT', { category, amount, comments });
        } else {
            // Add
            await apiCall('/api/expenses', 'POST', { category, amount, comments });
        }
        
        cancelEdit();
        fetchExpenses();
    } catch (err) {
        console.error(err);
        alert(err.message);
    }
});

function renderExpenses() {
    expensesBody.innerHTML = '';
    
    if (state.expenses.length === 0) {
        noDataMsg.classList.remove('hidden');
        document.querySelector('table').classList.add('hidden');
        return;
    }
    
    noDataMsg.classList.add('hidden');
    document.querySelector('table').classList.remove('hidden');

    state.expenses.forEach(exp => {
        const tr = document.createElement('tr');
        
        const date = new Date(exp.createdAt).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric'
        });

        const updatedDate = new Date(exp.updatedAt).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const catClass = `cat-${exp.category.toLowerCase()}`;
        
        tr.innerHTML = `
            <td><span class="category-badge ${catClass}">${exp.category}</span></td>
            <td><strong>$${exp.amount.toFixed(2)}</strong></td>
            <td>${date}</td>
            <td>${updatedDate}</td>
            <td>${exp.comments || '-'}</td>
            <td>
                <div class="action-btns">
                    <button class="action-btn edit-btn" onclick="editExpense('${exp.id}')" title="Edit">
                        <i class="ri-pencil-line"></i>
                    </button>
                    <button class="action-btn delete-btn" onclick="deleteExpense('${exp.id}')" title="Delete">
                        <i class="ri-delete-bin-line"></i>
                    </button>
                </div>
            </td>
        `;
        expensesBody.appendChild(tr);
    });
}

window.editExpense = (id) => {
    const exp = state.expenses.find(e => e.id === id);
    if (!exp) return;

    document.getElementById('expense-category').value = exp.category;
    document.getElementById('expense-amount').value = exp.amount;
    document.getElementById('expense-comments').value = exp.comments;
    editExpenseId.value = exp.id;
    
    btnSaveExpense.textContent = 'Update Expense';
    btnCancelEdit.classList.remove('hidden');
    document.querySelector('.add-expense-panel h3').innerHTML = '<i class="ri-edit-circle-line"></i> Edit Expense';
};

window.deleteExpense = async (id) => {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    
    try {
        await apiCall(`/api/expenses/${id}`, 'DELETE');
        fetchExpenses();
    } catch (err) {
        console.error(err);
        alert('Failed to delete expense');
    }
};

btnCancelEdit.addEventListener('click', cancelEdit);

function cancelEdit() {
    addExpenseForm.reset();
    editExpenseId.value = '';
    btnSaveExpense.textContent = 'Save Expense';
    btnCancelEdit.classList.add('hidden');
    document.querySelector('.add-expense-panel h3').innerHTML = '<i class="ri-add-circle-line"></i> Add Expense';
}

// --- Chart ---
function renderChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    if (state.chartInstance) {
        state.chartInstance.destroy();
    }

    if (state.expenses.length === 0) {
        // Clear chart if no data
        return;
    }

    const dataMap = {};
    state.expenses.forEach(e => {
        dataMap[e.category] = (dataMap[e.category] || 0) + e.amount;
    });

    const labels = Object.keys(dataMap);
    const data = Object.values(dataMap);
    const bgColors = labels.map(l => categoryColors[l] || '#fff');

    state.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: bgColors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#f8fafc', font: { family: 'Outfit' } }
                }
            },
            cutout: '70%',
            animation: {
                animateScale: true,
                animateRotate: true
            }
        }
    });
}
