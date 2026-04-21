import { auth, createUserWithEmailAndPassword, saveUser } from './firebase-config.js';

const registerForm = document.getElementById('registerForm');
const errorMessage = document.getElementById('error-message');

if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        
        if (password !== confirmPassword) {
            errorMessage.textContent = 'Mật khẩu xác nhận không khớp!';
            errorMessage.style.display = 'block';
            return;
        }
        
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            // Lưu thông tin user vào Firestore
            await saveUser(userCredential.user);
            window.location.href = 'index.html';
        } catch (error) {
            errorMessage.textContent = 'Lỗi: ' + error.message;
            errorMessage.style.display = 'block';
        }
    });
}