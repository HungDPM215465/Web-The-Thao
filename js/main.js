    import { getAllNews, auth, signOut, onAuthStateChanged } from './firebase-config.js';

    // Biến toàn cục
    let allNews = [];
    let currentPage = 1;
    let currentCategory = 'all';
    let currentSearch = '';
    const NEWS_PER_PAGE = 6;

    // ========== HIỂN THỊ NGÀY HIỆN TẠI ==========
    function displayCurrentDate() {
        const dateElement = document.getElementById('current-date');
        if (dateElement) {
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            dateElement.textContent = new Date().toLocaleDateString('vi-VN', options);
        }
    }

    // ========== HIỂN THỊ HERO SLIDER ==========
    async function displayHero() {
        const heroMain = document.getElementById('hero-main');
        const heroSide = document.getElementById('hero-side');
        
        if (!heroMain) return;
        
        const newsList = await getAllNews();
        if (newsList.length === 0) {
            heroMain.innerHTML = `<div class="hero-placeholder">Chưa có tin tức</div>`;
            return;
        }
        
        // Hero main - tin mới nhất
        const mainNews = newsList[0];
        heroMain.innerHTML = `
            <a href="news-detail.html?id=${mainNews.id}" style="display:block; height:100%;">
                <img src="${mainNews.imageUrl || 'https://picsum.photos/800/450?random=1'}" 
                    style="width:100%; height:100%; object-fit:cover;" 
                    alt="${escapeHtml(mainNews.title)}"
                    onerror="this.src='https://picsum.photos/800/450?random=1'">
                <div class="hero-overlay">
                    <div class="hero-category">${getCategoryName(mainNews.category)}</div>
                    <h2 class="hero-title">${escapeHtml(mainNews.title)}</h2>
                    <p class="hero-desc">${escapeHtml(mainNews.description?.substring(0, 100) || '')}...</p>
                </div>
            </a>
        `;
        
        // Hero side - 3 tin tiếp theo
        if (heroSide) {
            heroSide.innerHTML = newsList.slice(1, 4).map(news => `
                <a href="news-detail.html?id=${news.id}" class="hero-side-item">
                    <div class="hero-side-img">
                        ${news.imageUrl ? 
                            `<img src="${news.imageUrl}" style="width:60px; height:60px; object-fit:cover; border-radius:8px;" onerror="this.src='https://picsum.photos/60/60?random=2'">` : 
                            `<i class="fas fa-newspaper"></i>`
                        }
                    </div>
                    <div class="hero-side-content">
                        <h4>${escapeHtml(news.title)}</h4>
                        <small><i class="far fa-clock"></i> ${formatDate(news.createdAt)}</small>
                    </div>
                </a>
            `).join('');
        }
    }

    // ========== HIỂN THỊ DANH SÁCH TIN TỨC ==========
    async function displayNews() {
        const container = document.getElementById('news-grid');
        if (!container) return;
        
        container.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-spin"></i> Đang tải...</div>';
        
        try {
            allNews = await getAllNews();
            
            // Lọc theo danh mục
            let filteredNews = allNews;
            if (currentCategory !== 'all') {
                filteredNews = allNews.filter(news => news.category === currentCategory);
            }
            
            // Lọc theo tìm kiếm
            if (currentSearch) {
                filteredNews = filteredNews.filter(news => 
                    news.title.toLowerCase().includes(currentSearch.toLowerCase()) ||
                    (news.description && news.description.toLowerCase().includes(currentSearch.toLowerCase()))
                );
            }
            
            // Phân trang
            const start = (currentPage - 1) * NEWS_PER_PAGE;
            const paginatedNews = filteredNews.slice(start, start + NEWS_PER_PAGE);
            
            if (paginatedNews.length === 0) {
                container.innerHTML = '<div class="loading-spinner">📭 Không tìm thấy tin tức nào!</div>';
                const loadMoreBtn = document.getElementById('loadMoreBtn');
                if (loadMoreBtn) loadMoreBtn.style.display = 'none';
                return;
            }
            
            container.innerHTML = paginatedNews.map(news => `
                <div class="news-card">
                    <div class="news-img">
                        <img src="${news.imageUrl || 'https://picsum.photos/400/250?random=' + news.id}" 
                            alt="${escapeHtml(news.title)}"
                            style="width:100%; height:160px; object-fit:cover;"
                            onerror="this.src='https://picsum.photos/400/250?random=1'">
                        <div class="news-category">${getCategoryName(news.category)}</div>
                    </div>
                    <div class="news-content">
                        <h3 class="news-title">
                            <a href="news-detail.html?id=${news.id}">${escapeHtml(news.title)}</a>
                        </h3>
                        <p class="news-excerpt">${escapeHtml(news.description?.substring(0, 120) || '')}...</p>
                        <div class="news-meta">
                            <span><i class="far fa-calendar-alt"></i> ${formatDate(news.createdAt)}</span>
                            <span><i class="far fa-eye"></i> ${formatNumber(news.views || 0)} lượt xem</span>
                        </div>
                    </div>
                </div>
            `).join('');
            
            // Ẩn nút load more nếu hết dữ liệu
            const loadMoreBtn = document.getElementById('loadMoreBtn');
            if (loadMoreBtn) {
                if (start + NEWS_PER_PAGE >= filteredNews.length) {
                    loadMoreBtn.style.display = 'none';
                } else {
                    loadMoreBtn.style.display = 'block';
                }
            }
            
        } catch (error) {
            console.error('Lỗi:', error);
            container.innerHTML = '<div class="loading-spinner">❌ Lỗi tải dữ liệu!</div>';
        }
    }

    // ========== HIỂN THỊ HOT NEWS (ĐỌC NHIỀU NHẤT) ==========
    async function displayHotNews() {
        const container = document.getElementById('hot-news');
        if (!container) return;
        
        const newsList = await getAllNews();
        // Sắp xếp theo lượt xem giảm dần
        const hotNews = [...newsList].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
        
        if (hotNews.length === 0) {
            container.innerHTML = '<div class="loading">Chưa có dữ liệu</div>';
            return;
        }
        
        container.innerHTML = hotNews.map((news, index) => `
            <a href="news-detail.html?id=${news.id}" class="hot-item">
                <div class="hot-number ${index < 3 ? 'top-three' : ''}">${index + 1}</div>
                <div class="hot-title">${escapeHtml(news.title)}</div>
                <div class="hot-views">${formatNumber(news.views || 0)} lượt</div>
            </a>
        `).join('');
    }

    // ========== HÀM ĐĂNG XUẤT ==========
    async function handleLogout() {
        try {
            await signOut(auth);
            console.log('✅ Đã đăng xuất thành công');
            window.location.href = 'index.html';
        } catch (error) {
            console.error('❌ Lỗi đăng xuất:', error);
            alert('Có lỗi xảy ra khi đăng xuất!');
        }
    }

    // ========== CẬP NHẬT UI KHI ĐĂNG NHẬP ==========
    function updateAuthUI(user) {
        const navAuth = document.getElementById('nav-auth');
        const navAdmin = document.getElementById('nav-admin');
        
        if (!navAuth) return;
        
        if (user) {
            const isUserAdmin = user.email === 'admin@thethao.com' || user.email === 'kietle123vn@gmail.com';
            const roleText = isUserAdmin ? 'Admin' : 'Thành viên';
            const displayName = user.email.split('@')[0];
            
            navAuth.innerHTML = `
                <div class="user-dropdown">
                    <span class="user-name">
                        <i class="fas fa-user-circle"></i> 
                        ${displayName} (${roleText})
                    </span>
                    <button onclick="window.handleLogoutFromMain()" class="logout-btn-header">
                        <i class="fas fa-sign-out-alt"></i> Đăng xuất
                    </button>
                </div>
            `;
            
            // Hiển thị menu admin nếu là admin
            if (navAdmin) {
                navAdmin.style.display = isUserAdmin ? 'block' : 'none';
            }
        } else {
            navAuth.innerHTML = '<a href="login.html" class="login-btn"><i class="fas fa-user"></i> ĐĂNG NHẬP</a>';
            if (navAdmin) {
                navAdmin.style.display = 'none';
            }
        }
    }

    // Gắn hàm logout vào window
    window.handleLogoutFromMain = handleLogout;

    // ========== UTILITY FUNCTIONS ==========
    function getCategoryName(category) {
        const categories = {
            'bong-da': '⚽ Bóng đá',
            'bong-ro': '🏀 Bóng rổ',
            'tennis': '🎾 Tennis',
            'khac': '🏅 Thể thao khác'
        };
        return categories[category] || '📌 Tin tức';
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

    function formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // ========== EVENT LISTENERS ==========
    function setupEventListeners() {
        // Tab buttons
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentCategory = btn.dataset.category;
                currentPage = 1;
                displayNews();
            });
        });
        
        // Load more button
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                currentPage++;
                displayNews();
            });
        }
        
        // Search
        const searchInput = document.getElementById('searchInput');
        const searchSubmit = document.getElementById('searchSubmit');
        
        if (searchSubmit) {
            searchSubmit.addEventListener('click', () => {
                currentSearch = searchInput?.value || '';
                currentPage = 1;
                displayNews();
            });
        }
        
        if (searchInput) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    currentSearch = searchInput.value;
                    currentPage = 1;
                    displayNews();
                }
            });
        }
    }

    // ========== THEO DÕI TRẠNG THÁI ĐĂNG NHẬP ==========
    onAuthStateChanged(auth, (user) => {
        updateAuthUI(user);
    });

    // ========== KHỞI TẠO ==========
    document.addEventListener('DOMContentLoaded', async () => {
        displayCurrentDate();
        await displayHero();
        await displayNews();
        await displayHotNews();
        setupEventListeners();
    });

    // Thêm style cho user dropdown và hot news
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
        .hot-item {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 0;
            border-bottom: 1px solid #eef2f6;
            text-decoration: none;
            transition: all 0.3s ease;
        }
        .hot-item:hover {
            background: #f8f9fa;
            padding-left: 5px;
        }
        .hot-number {
            width: 30px;
            height: 30px;
            background: #f0f2f5;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            color: #666;
        }
        .hot-number.top-three {
            background: #e94560;
            color: white;
        }
        .hot-title {
            flex: 1;
            font-size: 14px;
            font-weight: 500;
            color: #333;
            line-height: 1.4;
        }
        .hot-views {
            font-size: 12px;
            color: #999;
        }
        .hero-placeholder {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100%;
            background: #f0f2f5;
            color: #999;
        }
        .news-img {
            position: relative;
            overflow: hidden;
            border-radius: 12px 12px 0 0;
        }
        .news-img img {
            transition: transform 0.3s ease;
        }
        .news-card:hover .news-img img {
            transform: scale(1.05);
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
            .hot-title {
                font-size: 12px;
            }
        }
    `;
    document.head.appendChild(style);