// API URL - PASTI PAKE YANG INI
const API_URL = 'http://localhost:5000/api';

// Variabel untuk chart
let monthlyChart = null;
let categoryChart = null;

// Cek autentikasi
function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '../../login.html';
        return false;
    }
    return true;
}

// Load dashboard saat halaman dimuat
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 Dashboard page loaded');
    
    if (!checkAuth()) return;
    
    // Tampilkan username
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const usernameDisplay = document.getElementById('usernameDisplay');
    if (usernameDisplay && user.username) {
        usernameDisplay.textContent = user.username;
    }
    
    // Load data dashboard
    loadDashboard();
});

// Fungsi utama load dashboard
async function loadDashboard() {
    try {
        const token = localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        
        const endpoint = user.role === 'admin' ? '/dashboard/admin' : '/dashboard/dosen';
        
        console.log('📊 Loading dashboard data from:', `${API_URL}${endpoint}`);
        
        const response = await fetch(`${API_URL}${endpoint}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('📊 Dashboard data received:', data);
        
        if (data.success) {
            updateStats(data.data);
            updateCharts(data.data);
            updateRecentUploads(data.data.recentUploads || data.data.recentDocuments || []);
        } else {
            throw new Error(data.message || 'Failed to load dashboard');
        }
    } catch (error) {
        console.error('❌ Load dashboard error:', error);
        
        const container = document.getElementById('recentUploads');
        if (container) {
            container.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle"></i> 
                    Gagal memuat data: ${error.message}
                    <br><small>Pastikan backend berjalan di ${API_URL}</small>
                </div>
            `;
        }
    }
}

// Update statistik
function updateStats(data) {
    const stats = data.stats || data;
    
    console.log('📊 Updating stats:', stats);
    
    const elements = {
        totalDosen: document.getElementById('totalDosen'),
        totalMatakuliah: document.getElementById('totalMatakuliah'),
        totalDokumen: document.getElementById('totalDokumen'),
        highSimilarity: document.getElementById('highSimilarity')
    };
    
    if (elements.totalDosen) elements.totalDosen.textContent = stats.total_dosen || 0;
    if (elements.totalMatakuliah) elements.totalMatakuliah.textContent = stats.total_matakuliah || 0;
    if (elements.totalDokumen) elements.totalDokumen.textContent = stats.total_dokumen || 0;
    if (elements.highSimilarity) elements.highSimilarity.textContent = stats.high_similarity_count || 0;
}

// Update charts
function updateCharts(data) {
    // Monthly Chart
    const monthlyCtx = document.getElementById('monthlyChart');
    if (monthlyCtx && typeof Chart !== 'undefined') {
        const monthlyData = data.monthlyUploads || [];
        
        if (monthlyChart) {
            monthlyChart.destroy();
        }
        
        try {
            monthlyChart = new Chart(monthlyCtx.getContext('2d'), {
                type: 'line',
                data: {
                    labels: monthlyData.map(item => item.month || ''),
                    datasets: [{
                        label: 'Jumlah Upload',
                        data: monthlyData.map(item => item.count || 0),
                        borderColor: '#1a73e8',
                        backgroundColor: 'rgba(26, 115, 232, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                stepSize: 1
                            }
                        }
                    }
                }
            });
            console.log('✅ Monthly chart created');
        } catch (error) {
            console.error('❌ Error creating monthly chart:', error);
        }
    }
    
    // Category Chart
    const categoryCtx = document.getElementById('categoryChart');
    if (categoryCtx && typeof Chart !== 'undefined') {
        const categoryData = data.categoryStats || [];
        const colors = ['#1a73e8', '#34a853', '#fbbc04', '#ea4335', '#9c27b0', '#00bcd4'];
        
        if (categoryChart) {
            categoryChart.destroy();
        }
        
        try {
            categoryChart = new Chart(categoryCtx.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: categoryData.map(item => item.category || ''),
                    datasets: [{
                        data: categoryData.map(item => item.count || 0),
                        backgroundColor: colors.slice(0, categoryData.length),
                        borderWidth: 2,
                        borderColor: '#fff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                padding: 10,
                                usePointStyle: true
                            }
                        }
                    }
                }
            });
            console.log('✅ Category chart created');
        } catch (error) {
            console.error('❌ Error creating category chart:', error);
        }
    }
}

// Update recent uploads
function updateRecentUploads(uploads) {
    const container = document.getElementById('recentUploads');
    
    if (!container) return;
    
    if (!uploads || uploads.length === 0) {
        container.innerHTML = `
            <div class="text-center py-4">
                <i class="fas fa-inbox fa-3x text-muted mb-3 d-block"></i>
                <p class="text-muted">Belum ada upload terbaru</p>
            </div>
        `;
        return;
    }
    
    let html = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead>
                    <tr>
                        <th>Judul</th>
                        <th>Dosen</th>
                        <th>Kategori</th>
                        <th>Status</th>
                        <th>Tanggal</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    uploads.slice(0, 5).forEach(item => {
        const statusColors = {
            'uploaded': 'secondary',
            'processing': 'warning',
            'processed': 'success',
            'error': 'danger'
        };
        
        const statusClass = statusColors[item.status] || 'secondary';
        const statusText = item.status || 'uploaded';
        const date = item.upload_date ? new Date(item.upload_date).toLocaleDateString('id-ID') : '-';
        
        html += `
            <tr>
                <td><strong>${item.judul || 'Untitled'}</strong></td>
                <td>${item.dosen_nama || 'Unknown'}</td>
                <td>${item.kategori_nama || 'Uncategorized'}</td>
                <td><span class="badge bg-${statusClass}">${statusText}</span></td>
                <td>${date}</td>
            </tr>
        `;
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

// Fungsi logout
function logout() {
    Swal.fire({
        title: 'Konfirmasi Logout',
        text: 'Apakah Anda yakin ingin logout?',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Ya, Logout',
        cancelButtonText: 'Batal'
    }).then((result) => {
        if (result.isConfirmed) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '../../index.html';
        }
    });
}

// Toggle sidebar
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('active');
}

// Toggle dark mode
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('darkMode', isDark);
    
    const icon = document.querySelector('.btn-link i');
    if (icon) {
        icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// Load dark mode preference
document.addEventListener('DOMContentLoaded', function() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
        const icon = document.querySelector('.btn-link i');
        if (icon) {
            icon.className = 'fas fa-sun';
        }
    }
});