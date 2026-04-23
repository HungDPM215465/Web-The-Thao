import { getAllNews, auth, onAuthStateChanged, signOut, getAllComments, addComment, db } from './firebase-config.js';
import { doc, updateDoc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

let allNews = [];
let currentNews = null;
let viewsUpdated = false; // Tránh tăng lượt xem nhiều lần

// ========== LẤY ID TỪ URL ==========
function getNewsId() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('id');
}

// ========== TẠO/HOẶC LẤY SESSION ID ==========
function getSessionId() {
    let sessionId = localStorage.getItem('viewer_session_id');
    if (!sessionId) {
        sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('viewer_session_id', sessionId);
    }
    return sessionId;
}

// ========== TĂNG LƯỢT XEM (RAW + UNIQUE) ==========
async function incrementViews(newsId) {
    try {
        const newsRef = doc(db, "news", newsId);
        const newsDoc = await getDoc(newsRef);
        
        if (!newsDoc.exists()) {
            console.error("Không tìm thấy bài viết");
            return { success: false };
        }
        
        const sessionId = getSessionId();
        const currentData = newsDoc.data();
        const currentRawViews = currentData.rawViews || currentData.views || 0;
        const currentUniqueViews = currentData.uniqueViews || 0;
        
        // Kiểm tra xem session đã xem bài này chưa
        const viewerRef = doc(db, "news", newsId, "viewers", sessionId);
        const viewerDoc = await getDoc(viewerRef);
        
        let isUnique = false;
        if (!viewerDoc.exists()) {
            await setDoc(viewerRef, {
                sessionId: sessionId,
                firstSeen: new Date().toISOString(),
                userAgent: navigator.userAgent
            });
            isUnique = true;
        }
        
        // Cập nhật lượt xem
        const updateData = {
            rawViews: currentRawViews + 1,
            lastViewedAt: new Date().toISOString()
        };
        
        if (isUnique) {
            updateData.uniqueViews = currentUniqueViews + 1;
        }
        
        // Giữ nguyên trường views cũ cho tương thích
        updateData.views = currentRawViews + 1;
        
        await updateDoc(newsRef, updateData);
        
        console.log(`✅ Bài ${newsId}: Raw=${currentRawViews + 1}, Unique=${isUnique ? currentUniqueViews + 1 : currentUniqueViews}`);
        
        return { 
            success: true, 
            rawViews: currentRawViews + 1,
            uniqueViews: isUnique ? currentUniqueViews + 1 : currentUniqueViews,
            isUnique: isUnique
        };
    } catch (error) {
        console.error("Lỗi tăng lượt xem:", error);
        return { success: false, error: error.message };
    }
}

// ========== HIỂN THỊ NGÀY HIỆN TẠI ==========
function displayCurrentDate() {
    const dateElement = document.getElementById('current-date');
    if (dateElement) {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        dateElement.textContent = new Date().toLocaleDateString('vi-VN', options);
    }
}

// ========== HIỂN THỊ CHI TIẾT TIN TỨC ==========
async function displayNewsDetail() {
    const container = document.getElementById('news-detail-container');
    if (!container) return;
    
    const newsId = getNewsId();
    if (!newsId) {
        container.innerHTML = '<div class="error-message"><i class="fas fa-exclamation-triangle"></i> Không tìm thấy bài viết</div>';
        return;
    }
    
    try {
        allNews = await getAllNews();
        currentNews = allNews.find(n => n.id === newsId);
        
        if (!currentNews) {
            container.innerHTML = '<div class="error-message"><i class="fas fa-exclamation-triangle"></i> Bài viết không tồn tại</div>';
            return;
        }
        
        // 📊 TĂNG LƯỢT XEM (CHỈ 1 LẦN DUY NHẤT)
        if (!viewsUpdated) {
            viewsUpdated = true;
            await incrementViews(newsId);
            // Cập nhật lại currentNews sau khi tăng views
            const updatedNews = allNews.find(n => n.id === newsId);
            if (updatedNews) {
                currentNews.views = updatedNews.views;
                currentNews.rawViews = updatedNews.rawViews;
                currentNews.uniqueViews = updatedNews.uniqueViews;
            }
        }
        
        updateBreadcrumb(currentNews);
        
        // XỬ LÝ NỘI DUNG - CHUYỂN XUỐNG DÒNG THÀNH <br>
        let content = currentNews.content || currentNews.description || 'Nội dung đang được cập nhật...';
        content = content.replace(/\n/g, '<br>');
        
        // Format số lượt xem
        const displayViews = formatNumber(currentNews.views || currentNews.rawViews || 0);
        const uniqueViews = formatNumber(currentNews.uniqueViews || 0);
        
        container.innerHTML = `
            <article class="detail-article">
                <div class="detail-category">${getCategoryIcon(currentNews.category)} ${getCategoryName(currentNews.category)}</div>
                <h1 class="detail-title">${escapeHtml(currentNews.title)}</h1>
                
                <div class="detail-meta-bar">
                    <div class="detail-meta-left">
                        <span class="detail-author"><i class="fas fa-user-circle"></i> ${escapeHtml(currentNews.author || 'Admin')}</span>
                        <span><i class="far fa-calendar-alt"></i> ${formatFullDate(currentNews.createdAt)}</span>
                        <span><i class="far fa-eye"></i> ${displayViews} lượt xem</span>
                        ${currentNews.uniqueViews ? `<span class="unique-badge" style="background:#e8f4f8; padding:2px 8px; border-radius:20px; font-size:11px;"><i class="fas fa-user-check"></i> ${uniqueViews} người xem</span>` : ''}
                    </div>
                    <div class="detail-meta-right">
                        <span><i class="far fa-clock"></i> ${formatReadTime(currentNews.description)} phút đọc</span>
                    </div>
                </div>
                
                ${currentNews.imageUrl ? `
                    <div class="detail-image">
                        <img src="${currentNews.imageUrl}" alt="${escapeHtml(currentNews.title)}" 
                             onerror="this.src='https://picsum.photos/800/450?random=1'">
                        <div class="detail-image-caption">Ảnh: ${escapeHtml(currentNews.title)}</div>
                    </div>
                ` : ''}
                
                <div class="detail-content">
                    <div class="detail-description" style="line-height: 1.8; font-size: 16px; white-space: normal;">
                        ${content}
                    </div>
                </div>
                
                <div class="detail-tags">
                    <span class="tag-label"><i class="fas fa-tags"></i> Từ khóa:</span>
                    <a href="#" class="tag">${getCategoryName(currentNews.category)}</a>
                    <a href="#" class="tag">Thể thao</a>
                    <a href="#" class="tag">Tin tức</a>
                </div>
                
                <div class="detail-navigation">
                    <a href="index.html" class="nav-btn back-home"><i class="fas fa-arrow-left"></i> Về trang chủ</a>
                    <button class="nav-btn like-btn" id="likeBtn"><i class="far fa-heart"></i> Thích bài viết</button>
                </div>
            </article>
        `;
        
        displayAuthorWidget(currentNews);
        saveToLocalStorage(currentNews);
        await loadComments();
        
        const likeBtn = document.getElementById('likeBtn');
        if (likeBtn) {
            likeBtn.addEventListener('click', () => {
                likeBtn.innerHTML = '<i class="fas fa-heart"></i> Đã thích';
                likeBtn.style.background = '#e94560';
                likeBtn.disabled = true;
                showToast('Cảm ơn bạn đã thích bài viết!', 'success');
            });
        }
        
    } catch (error) {
        console.error('Lỗi:', error);
        container.innerHTML = '<div class="error-message"><i class="fas fa-exclamation-triangle"></i> Có lỗi xảy ra khi tải bài viết</div>';
    }
}

// ========== TẢI BÌNH LUẬN ==========
async function loadComments() {
    const commentsList = document.getElementById('comments-list');
    if (!commentsList || !currentNews) return;
    
    try {
        commentsList.innerHTML = '<div class="comments-loading"><i class="fas fa-spinner fa-spin"></i> Đang tải bình luận...</div>';
        
        const allComments = await getAllComments();
        const comments = allComments.filter(c => c.newsId === currentNews.id);
        
        if (comments.length === 0) {
            commentsList.innerHTML = '<div class="no-comments">💬 Hãy là người đầu tiên bình luận!</div>';
            return;
        }
        
        commentsList.innerHTML = comments.map(comment => `
            <div class="comment-item">
                <div class="comment-avatar">
                    <i class="fas fa-user-circle"></i>
                </div>
                <div class="comment-content">
                    <div class="comment-header">
                        <span class="comment-author">${escapeHtml(comment.authorName || comment.authorEmail || 'Người dùng')}</span>
                        <span class="comment-date">${formatDate(comment.createdAt)}</span>
                    </div>
                    <div class="comment-text">${escapeHtml(comment.content)}</div>
                    ${comment.adminReply ? `
                        <div class="comment-reply admin-reply">
                            <div class="reply-header">
                                <i class="fas fa-shield-alt"></i> <strong>Quản trị viên</strong>
                            </div>
                            <div class="reply-text">${escapeHtml(comment.adminReply)}</div>
                            <div class="reply-date">${formatDate(comment.repliedAt)}</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Lỗi tải bình luận:', error);
        commentsList.innerHTML = '<div class="error-message">❌ Lỗi tải bình luận</div>';
    }
}

// ========== GỬI BÌNH LUẬN ==========
async function submitComment(content, user) {
    if (!content.trim()) {
        showToast('Vui lòng nhập nội dung bình luận!', 'warning');
        return false;
    }
    
    try {
        const commentData = {
            newsId: currentNews.id,
            newsTitle: currentNews.title,
            content: content.trim(),
            authorId: user.uid,
            authorEmail: user.email,
            authorName: user.email.split('@')[0],
            createdAt: new Date().toISOString(),
            status: 'approved'
        };
        
        await addComment(commentData);
        showToast('Bình luận đã được gửi thành công!', 'success');
        document.getElementById('commentInput').value = '';
        await loadComments();
        return true;
    } catch (error) {
        console.error('Lỗi gửi bình luận:', error);
        showToast('Có lỗi xảy ra, vui lòng thử lại!', 'error');
        return false;
    }
}

// ========== CẬP NHẬT BREADCRUMB ==========
function updateBreadcrumb(news) {
    const categorySpan = document.getElementById('breadcrumb-category');
    const titleSpan = document.getElementById('breadcrumb-title');
    
    if (categorySpan) {
        categorySpan.innerHTML = `<a href="category.html?cat=${news.category}">${getCategoryName(news.category)}</a>`;
    }
    if (titleSpan) {
        titleSpan.textContent = news.title.length > 50 ? news.title.substring(0, 50) + '...' : news.title;
    }
}

// ========== HIỂN THỊ AUTHOR WIDGET ==========
function displayAuthorWidget(news) {
    const widget = document.getElementById('author-widget');
    const authorName = document.getElementById('author-name');
    const authorDate = document.getElementById('author-date');
    
    if (widget && authorName && authorDate) {
        widget.style.display = 'flex';
        authorName.textContent = news.author || 'Admin';
        authorDate.textContent = formatFullDate(news.createdAt);
    }
}

// ========== HIỂN THỊ TIN LIÊN QUAN ==========
async function displayRelatedNews() {
    const container = document.getElementById('related-news');
    if (!container || !currentNews) return;
    
    const relatedNews = allNews
        .filter(n => n.category === currentNews.category && n.id !== currentNews.id)
        .slice(0, 4);
    
    if (relatedNews.length === 0) {
        container.innerHTML = '<div class="no-related">Không có tin liên quan</div>';
        return;
    }
    
    container.innerHTML = relatedNews.map(news => `
        <a href="news-detail.html?id=${news.id}" class="related-card">
            <div class="related-image">
                <img src="${news.imageUrl || 'https://picsum.photos/200/150?random=' + news.id}" 
                     alt="${escapeHtml(news.title)}"
                     onerror="this.src='https://picsum.photos/200/150?random=1'">
            </div>
            <div class="related-content">
                <h4>${escapeHtml(news.title)}</h4>
                <div class="related-meta">
                    <span><i class="far fa-calendar-alt"></i> ${formatDate(news.createdAt)}</span>
                    <span><i class="far fa-eye"></i> ${formatNumber(news.views || 0)}</span>
                </div>
            </div>
        </a>
    `).join('');
}

// ========== HIỂN THỊ HOT NEWS SIDEBAR ==========
async function displayHotNewsSidebar() {
    const container = document.getElementById('hot-news-sidebar');
    if (!container) return;
    
    const hotNews = [...allNews]
        .sort((a, b) => (b.views || b.rawViews || 0) - (a.views || a.rawViews || 0))
        .slice(0, 5);
    
    if (hotNews.length === 0) {
        container.innerHTML = '<div class="no-data">📭 Chưa có dữ liệu</div>';
        return;
    }
    
    container.innerHTML = hotNews.map((news, index) => `
        <a href="news-detail.html?id=${news.id}" class="hot-news-item">
            <div class="hot-number ${index < 3 ? 'top-three' : ''}">${index + 1}</div>
            <div class="hot-info">
                <div class="hot-title">${escapeHtml(news.title)}</div>
                <div class="hot-meta">
                    <span><i class="far fa-eye"></i> ${formatNumber(news.views || news.rawViews || 0)} lượt</span>
                    <span><i class="far fa-calendar-alt"></i> ${formatDate(news.createdAt)}</span>
                </div>
            </div>
        </a>
    `).join('');
}

// ========== LƯU VÀO LOCAL STORAGE ==========
function saveToLocalStorage(news) {
    let viewedNews = JSON.parse(localStorage.getItem('viewedNews') || '[]');
    viewedNews = viewedNews.filter(n => n.id !== news.id);
    viewedNews.unshift({ id: news.id, title: news.title, timestamp: Date.now() });
    if (viewedNews.length > 10) viewedNews.pop();
    localStorage.setItem('viewedNews', JSON.stringify(viewedNews));
}

// ========== CHIA SẺ ==========
function setupShareButtons() {
    const shareFB = document.getElementById('shareFB');
    const shareX = document.getElementById('shareX');
    const shareCopy = document.getElementById('shareCopy');
    
    const currentUrl = window.location.href;
    const shareText = currentNews ? currentNews.title : 'Thể Thao 24/7';
    
    if (shareFB) {
        shareFB.addEventListener('click', () => {
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`, '_blank', 'width=600,height=400');
        });
    }
    
    if (shareX) {
        shareX.addEventListener('click', () => {
            window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(currentUrl)}`, '_blank', 'width=600,height=400');
        });
    }
    
    if (shareCopy) {
        shareCopy.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(currentUrl);
                showToast('Đã sao chép link!', 'success');
            } catch (err) {
                showToast('Không thể sao chép link', 'error');
            }
        });
    }
}

// ========== NEWSLETTER ==========
function setupNewsletter() {
    const submitBtn = document.getElementById('newsletterSubmit');
    const emailInput = document.getElementById('newsletterEmail');
    
    if (submitBtn && emailInput) {
        submitBtn.addEventListener('click', () => {
            const email = emailInput.value.trim();
            if (email && email.includes('@')) {
                let subscribers = JSON.parse(localStorage.getItem('subscribers') || '[]');
                if (!subscribers.includes(email)) {
                    subscribers.push(email);
                    localStorage.setItem('subscribers', JSON.stringify(subscribers));
                    showToast('Đăng ký thành công!', 'success');
                    emailInput.value = '';
                } else {
                    showToast('Email đã đăng ký rồi!', 'warning');
                }
            } else {
                showToast('Vui lòng nhập email hợp lệ!', 'error');
            }
        });
    }
}

// ========== SEARCH MODAL ==========
function setupSearchModal() {
    const searchBtn = document.getElementById('searchBtn');
    const modal = document.getElementById('searchModal');
    const closeBtn = document.getElementById('searchModalClose');
    const searchInput = document.getElementById('searchModalInput');
    const searchSubmit = document.getElementById('searchModalSubmit');
    
    if (searchBtn && modal) {
        searchBtn.addEventListener('click', () => {
            modal.style.display = 'flex';
            searchInput?.focus();
        });
        
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                modal.style.display = 'none';
            });
        }
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });
        
        if (searchSubmit && searchInput) {
            searchSubmit.addEventListener('click', () => {
                const keyword = searchInput.value.trim();
                if (keyword) {
                    window.location.href = `index.html?search=${encodeURIComponent(keyword)}`;
                }
            });
            
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const keyword = searchInput.value.trim();
                    if (keyword) {
                        window.location.href = `index.html?search=${encodeURIComponent(keyword)}`;
                    }
                }
            });
        }
    }
}

// ========== BACK TO TOP ==========
function setupBackToTop() {
    const backBtn = document.getElementById('backToTop');
    if (backBtn) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backBtn.classList.add('show');
            } else {
                backBtn.classList.remove('show');
            }
        });
        
        backBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
}

// ========== SHOW TOAST MESSAGE ==========
function showToast(message, type = 'info') {
    let toast = document.querySelector('.toast-message');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast-message';
        document.body.appendChild(toast);
    }
    
    toast.textContent = message;
    toast.className = `toast-message ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ========== UPDATE AUTH UI ==========
function updateAuthUI(user) {
    const navAuth = document.getElementById('nav-auth');
    const navAdmin = document.getElementById('nav-admin');
    const commentLoginRequired = document.getElementById('comment-login-required');
    const commentFormContainer = document.getElementById('comment-form-container');
    const commentInput = document.getElementById('commentInput');
    const submitCommentBtn = document.getElementById('submitComment');
    
    if (!navAuth) return;
    
    if (user) {
        const isUserAdmin = user.email === 'admin@thethao.com' || user.email === 'kietle123vn@gmail.com';
        const displayName = user.email.split('@')[0];
        
        navAuth.innerHTML = `
            <div class="user-info">
                <span class="user-avatar"><i class="fas fa-user-circle"></i></span>
                <span class="user-name">${displayName}</span>
                <button onclick="window.handleLogoutFromDetail()" class="logout-btn">Đăng xuất</button>
            </div>
        `;
        
        if (navAdmin) {
            navAdmin.style.display = isUserAdmin ? 'block' : 'none';
        }
        
        if (commentLoginRequired) commentLoginRequired.style.display = 'none';
        if (commentFormContainer) commentFormContainer.style.display = 'block';
        
        if (submitCommentBtn && !submitCommentBtn.hasListener) {
            submitCommentBtn.addEventListener('click', async () => {
                const content = commentInput?.value;
                await submitComment(content, user);
            });
            submitCommentBtn.hasListener = true;
        }
        
        if (commentInput && !commentInput.hasListener) {
            commentInput.addEventListener('keypress', async (e) => {
                if (e.key === 'Enter' && e.ctrlKey) {
                    const content = commentInput.value;
                    await submitComment(content, user);
                }
            });
            commentInput.hasListener = true;
        }
    } else {
        navAuth.innerHTML = '<a href="login.html" class="login-btn"><i class="fas fa-user"></i> ĐĂNG NHẬP</a>';
        if (navAdmin) navAdmin.style.display = 'none';
        
        if (commentLoginRequired) commentLoginRequired.style.display = 'block';
        if (commentFormContainer) commentFormContainer.style.display = 'none';
    }
}

async function handleLogout() {
    try {
        await signOut(auth);
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Lỗi:', error);
    }
}

window.handleLogoutFromDetail = handleLogout;

// ========== HELPER FUNCTIONS ==========
function getCategoryName(category) {
    const categories = {
        'bong-da': 'Bóng đá',
        'bong-ro': 'Bóng rổ',
        'tennis': 'Tennis',
        'khac': 'Thể thao khác'
    };
    return categories[category] || 'Tin tức';
}

function getCategoryIcon(category) {
    const icons = {
        'bong-da': '⚽',
        'bong-ro': '🏀',
        'tennis': '🎾',
        'khac': '🏅'
    };
    return icons[category] || '📰';
}

function formatDate(dateString) {
    if (!dateString) return 'Vừa đăng';
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000 / 60);
    
    if (diff < 1) return 'Vừa xong';
    if (diff < 60) return `${diff} phút trước`;
    if (diff < 1440) return `${Math.floor(diff / 60)} giờ trước`;
    if (diff < 43200) return `${Math.floor(diff / 1440)} ngày trước`;
    return date.toLocaleDateString('vi-VN');
}

function formatFullDate(dateString) {
    if (!dateString) return 'Chưa có ngày';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatReadTime(text) {
    if (!text) return 1;
    const wordsPerMinute = 200;
    const wordCount = text.split(/\s+/).length;
    return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
}

// ========== KHỞI TẠO ==========
document.addEventListener('DOMContentLoaded', async () => {
    displayCurrentDate();
    await displayNewsDetail();
    await displayRelatedNews();
    await displayHotNewsSidebar();
    setupShareButtons();
    setupNewsletter();
    setupSearchModal();
    setupBackToTop();
});

onAuthStateChanged(auth, (user) => {
    updateAuthUI(user);
});