

function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '../../login.html';
        return false;
    }
    
    // Verify token
    return fetch(`${API_URL}/auth/verify`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Invalid token');
        }
        return response.json();
    })
    .then(data => {
        if (!data.success) {
            throw new Error('Invalid token');
        }
        return true;
    })
    .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '../../login.html';
        return false;
    });
}

function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };
}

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
            // Call logout API
            fetch(`${API_URL}/auth/logout`, {
                method: 'POST',
                headers: getAuthHeaders()
            }).catch(() => {});
            
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '../../index.html';
        }
    });
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('active');
}

function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('darkMode', isDark);
    
    const icon = document.querySelector('.dark-mode-toggle i');
    if (icon) {
        icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusBadge(status) {
    const statusMap = {
        'uploaded': { class: 'secondary', text: 'Uploaded' },
        'processing': { class: 'warning', text: 'Processing' },
        'processed': { class: 'success', text: 'Processed' },
        'error': { class: 'danger', text: 'Error' }
    };
    const s = statusMap[status] || statusMap['uploaded'];
    return `<span class="badge bg-${s.class}">${s.text}</span>`;
}

function getRoleBadge(role) {
    const roleMap = {
        'admin': { class: 'danger', text: 'Administrator' },
        'dosen': { class: 'primary', text: 'Dosen' },
        'pimpinan': { class: 'warning', text: 'Pimpinan' }
    };
    const r = roleMap[role] || roleMap['dosen'];
    return `<span class="badge bg-${r.class}">${r.text}</span>`;
}

// Load dark mode preference
document.addEventListener('DOMContentLoaded', () => {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
    }
});

// Auto close sidebar on outside click
document.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.querySelector('[onclick="toggleSidebar()"]');
    if (sidebar && sidebar.classList.contains('active') && 
        !sidebar.contains(e.target) && 
        !toggleBtn?.contains(e.target)) {
        sidebar.classList.remove('active');
    }
});