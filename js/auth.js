import { auth, db, isAdmin, ADMIN_EMAILS } from './firebase-config.js';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ========== ĐĂNG KÝ ==========
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fullname = document.getElementById('fullname')?.value;
        const email = document.getElementById('email')?.value;
        const password = document.getElementById('password')?.value;
        const messageDiv = document.getElementById('message');

        if (!fullname || !email || !password) {
            showMessage(messageDiv, 'Vui lòng điền đầy đủ thông tin!', 'error');
            return;
        }

        if (password.length < 6) {
            showMessage(messageDiv, 'Mật khẩu phải có ít nhất 6 ký tự!', 'error');
            return;
        }

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            
            // Xác định role dựa trên email admin
            const role = ADMIN_EMAILS.includes(email) ? 'admin' : 'user';
            
            await setDoc(doc(db, "users", user.uid), {
                fullname: fullname,
                email: email,
                role: role,
                createdAt: new Date().toISOString()
            });
            
            showMessage(messageDiv, 'Đăng ký thành công! Đang chuyển hướng...', 'success');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1500);
            
        } catch (error) {
            let errorMessage = 'Đăng ký thất bại!';
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = 'Email này đã được đăng ký!';
            } else if (error.code === 'auth/invalid-email') {
                errorMessage = 'Email không hợp lệ!';
            }
            showMessage(messageDiv, errorMessage, 'error');
        }
    });
}

// ========== ĐĂNG NHẬP ==========
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email')?.value;
        const password = document.getElementById('password')?.value;
        const messageDiv = document.getElementById('message');

        if (!email || !password) {
            showMessage(messageDiv, 'Vui lòng nhập email và mật khẩu!', 'error');
            return;
        }

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            
            showMessage(messageDiv, 'Đăng nhập thành công! Đang chuyển hướng...', 'success');
            
            setTimeout(() => {
                // Chuyển hướng dựa trên role
                if (ADMIN_EMAILS.includes(email)) {
                    window.location.href = 'admin.html';
                } else {
                    window.location.href = 'index.html';
                }
            }, 1000);
            
        } catch (error) {
            let errorMessage = 'Đăng nhập thất bại!';
            if (error.code === 'auth/invalid-credential') {
                errorMessage = 'Sai email hoặc mật khẩu!';
            } else if (error.code === 'auth/user-not-found') {
                errorMessage = 'Tài khoản không tồn tại!';
            } else if (error.code === 'auth/wrong-password') {
                errorMessage = 'Mật khẩu không đúng!';
            }
            showMessage(messageDiv, errorMessage, 'error');
        }
    });
}

// ========== HÀM ĐĂNG XUẤT (QUAN TRỌNG - ĐÃ SỬA) ==========
window.handleLogout = async function() {
    try {
        await signOut(auth);
        console.log('✅ Đã đăng xuất thành công');
        // Chuyển hướng về trang chủ
        window.location.href = 'index.html';
    } catch (error) {
        console.error('❌ Lỗi đăng xuất:', error);
        alert('Có lỗi xảy ra khi đăng xuất: ' + error.message);
    }
};

// ========== KIỂM TRA TRẠNG THÁI ĐĂNG NHẬP & CẬP NHẬT UI ==========
onAuthStateChanged(auth, (user) => {
    const navAuth = document.getElementById('nav-auth');
    const navAdmin = document.getElementById('nav-admin');
    
    if (navAuth) {
        if (user) {
            const isUserAdmin = ADMIN_EMAILS.includes(user.email);
            const roleText = isUserAdmin ? 'Admin' : 'Thành viên';
            const displayName = user.email.split('@')[0];
            
            // Tạo HTML cho phần user đã đăng nhập
            navAuth.innerHTML = `
                <div class="user-dropdown">
                    <span class="user-name">
                        <i class="fas fa-user-circle"></i> 
                        ${displayName} (${roleText})
                    </span>
                    <button onclick="handleLogout()" class="logout-btn-header">
                        <i class="fas fa-sign-out-alt"></i> Đăng xuất
                    </button>
                </div>
            `;
            
            // Hiển thị menu admin nếu là admin
            if (navAdmin) {
                if (isUserAdmin) {
                    navAdmin.style.display = 'block';
                    // Cập nhật link admin nếu cần
                    const adminLink = navAdmin.querySelector('a');
                    if (adminLink) {
                        adminLink.href = 'admin.html';
                    }
                } else {
                    navAdmin.style.display = 'none';
                }
            }
            
        } else {
            // Chưa đăng nhập
            navAuth.innerHTML = '<a href="login.html" class="login-btn"><i class="fas fa-user"></i> ĐĂNG NHẬP</a>';
            if (navAdmin) {
                navAdmin.style.display = 'none';
            }
        }
    }
});

// Helper hiển thị message
function showMessage(element, text, type) {
    if (!element) return;
    element.textContent = text;
    element.className = `message show ${type}`;
    setTimeout(() => {
        element.classList.remove('show');
    }, 3000);
}

// Thêm style cho nút đăng xuất (nếu chưa có)
const style = document.createElement('style');
style.textContent = `
    .user-dropdown {
        display: flex;
        align-items: center;
        gap: 15px;
    }
    .user-name {
        color: #28a745;
        font-size: 14px;
        font-weight: 500;
    }
    .user-name i {
        margin-right: 5px;
    }
    .logout-btn-header {
        background: #e94560;
        color: white;
        border: none;
        padding: 6px 15px;
        border-radius: 20px;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        transition: all 0.3s ease;
    }
    .logout-btn-header:hover {
        background: #c73e54;
        transform: translateY(-1px);
    }
    @media (max-width: 768px) {
        .user-dropdown {
            flex-direction: column;
            gap: 8px;
        }
        .logout-btn-header {
            padding: 4px 12px;
            font-size: 12px;
        }
    }
`;
if (!document.querySelector('style[data-logout-style]')) {
    style.setAttribute('data-logout-style', 'true');
    document.head.appendChild(style);
}