const API_URL = 'http://localhost:5000/api';

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    
    if (!username || !password) {
        Swal.fire({
            icon: 'warning',
            title: 'Oops...',
            text: 'Username dan password harus diisi!',
            confirmButtonColor: '#1a73e8'
        });
        return;
    }
    
    try {
        const btn = document.getElementById('loginBtn');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
        btn.disabled = true;
        
        console.log('🔑 Mencoba login dengan:', { username, password });
        
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        console.log('📥 Status response:', response.status);
        const data = await response.json();
        console.log('📥 Data response:', data);
        
        if (data.success) {
            // Simpan token dan user
            localStorage.setItem('token', data.data.token);
            localStorage.setItem('user', JSON.stringify(data.data.user));
            
            // Verifikasi token tersimpan
            console.log('✅ Token tersimpan:', localStorage.getItem('token'));
            console.log('✅ User tersimpan:', localStorage.getItem('user'));
            
            await Swal.fire({
                icon: 'success',
                title: 'Login Berhasil!',
                text: `Selamat datang, ${data.data.user.username}!`,
                timer: 1500,
                showConfirmButton: false
            });
            
            const role = data.data.user.role;
            setTimeout(() => {
                if (role === 'admin') {
                    window.location.href = 'pages/admin/dashboard.html';
                } else if (role === 'dosen') {
                    window.location.href = 'pages/dosen/dashboard.html';
                } else {
                    window.location.href = 'pages/user/dashboard.html';
                }
            }, 500);
        } else {
            console.error('❌ Login failed:', data.message);
            Swal.fire({
                icon: 'error',
                title: 'Login Gagal',
                text: data.message || 'Username atau password salah',
                confirmButtonColor: '#1a73e8'
            });
        }
    } catch (error) {
        console.error('❌ Error:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'Terjadi kesalahan pada server. Silakan coba lagi.',
            confirmButtonColor: '#1a73e8'
        });
    } finally {
        const btn = document.getElementById('loginBtn');
        btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Login';
        btn.disabled = false;
    }
});

function togglePassword() {
    const password = document.getElementById('password');
    const icon = document.querySelector('.toggle-password');
    
    if (password.type === 'password') {
        password.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        password.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// Check if already logged in
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    console.log('🔍 Cek token di load:', token);
    
    if (token) {
        fetch(`${API_URL}/auth/verify`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                const user = JSON.parse(localStorage.getItem('user') || '{}');
                if (user.role === 'admin') {
                    window.location.href = 'pages/admin/dashboard.html';
                } else {
                    window.location.href = 'pages/dosen/dashboard.html';
                }
            }
        })
        .catch(() => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        });
    }
});