import { 
    getAllNews, addNews, updateNews, deleteNews, 
    getAllComments, updateComment, deleteComment,
    auth, signOut, uploadImage, db
} from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, getDocs, doc, updateDoc, deleteDoc, addDoc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const ADMIN_EMAILS = ["admin@thethao.com", "kietle123vn@gmail.com"];

// Biến lưu trữ dữ liệu thống kê
let allNewsData = [];
let allCommentsData = [];
let currentChart = null;

// ========== ĐỊNH NGHĨA CÁC HÀM GLOBAL TRƯỚC ==========
window.loadPage = function(page) {
    const content = document.getElementById('page-content');
    const title = document.getElementById('page-title');
    
    if (page === 'dashboard') {
        title.innerText = 'Tổng quan & Thống kê';
        loadDashboard(content);
    } else if (page === 'news') {
        title.innerText = 'Quản lý tin tức';
        loadNewsList(content);
    } else if (page === 'comments') {
        title.innerText = 'Quản lý bình luận';
        loadCommentsList(content);
    } else if (page === 'videos') {  
        title.innerText = 'Quản lý video';
        loadVideosList(content);
    } else if (page === 'rankings') {
        title.innerText = 'Bảng xếp hạng';
        loadRankingsList(content);
    } else if (page === 'categories') {
        title.innerText = 'Quản lý danh mục';
        loadCategories(content);
    } else if (page === 'users') {
        title.innerText = 'Quản lý người dùng';
        loadUsers(content);
    } else if (page === 'settings') {
        title.innerText = 'Cài đặt';
        loadSettings(content);
    }
};

window.showEditForm = function(id) {
    const row = document.getElementById(`row-${id}`);
    const editRow = document.getElementById(`edit-row-${id}`);
    if (row) row.style.display = 'none';
    if (editRow) editRow.style.display = 'table-row';
};

window.hideEditForm = function(id) {
    const row = document.getElementById(`row-${id}`);
    const editRow = document.getElementById(`edit-row-${id}`);
    if (row) row.style.display = 'table-row';
    if (editRow) editRow.style.display = 'none';
};

window.updateNewsItem = async function(id) {
    const titleInput = document.getElementById(`edit-title-${id}`);
    const descInput = document.getElementById(`edit-desc-${id}`);
    const catSelect = document.getElementById(`edit-cat-${id}`);
    const imageFileInput = document.getElementById(`edit-image-${id}`);
    const deleteImageCheckbox = document.getElementById(`delete-image-${id}`);
    
    if (!titleInput || !descInput || !catSelect) {
        showMessage('Không tìm thấy form chỉnh sửa!', 'error');
        return;
    }
    
    const title = titleInput.value;
    const description = descInput.value;
    const category = catSelect.value;
    const imageFile = imageFileInput?.files[0];
    const deleteImage = deleteImageCheckbox?.checked || false;
    
    if (!title || !description) {
        showMessage('Vui lòng nhập đầy đủ thông tin!', 'error');
        return;
    }
    
    try {
        let imageUrl = null;
        
        // Nếu checkbox xóa ảnh được chọn
        if (deleteImage) {
            imageUrl = ''; // Xóa ảnh
            showMessage('Đã xóa ảnh đại diện!', 'success');
        }
        
        // Nếu có ảnh mới được chọn
        if (imageFile) {
            const uploadResult = await uploadImage(imageFile, 'news');
            if (uploadResult.success) {
                imageUrl = uploadResult.url;
            } else {
                showMessage('Lỗi upload ảnh!', 'error');
                return;
            }
        }
        
        const updateData = { title, description, category };
        if (imageUrl !== null) updateData.imageUrl = imageUrl;
        
        await updateNews(id, updateData);
        showMessage('Cập nhật thành công!', 'success');
        window.hideEditForm(id);
        const contentContainer = document.getElementById('page-content');
        await loadNewsList(contentContainer);
    } catch (error) {
        showMessage('Lỗi: ' + error.message, 'error');
    }
};

window.deleteNewsItem = async function(id) {
    if (confirm('Bạn có chắc chắn muốn xóa tin tức này?')) {
        try {
            await deleteNews(id);
            showMessage('Đã xóa tin tức!', 'success');
            const contentContainer = document.getElementById('page-content');
            await loadNewsList(contentContainer);
        } catch (error) {
            showMessage('Lỗi: ' + error.message, 'error');
        }
    }
};

window.switchChart = function(type) {
    const btnViews = document.getElementById('btnViews');
    const btnArticles = document.getElementById('btnArticles');
    if (type === 'views') {
        btnViews.classList.add('active');
        btnArticles.classList.remove('active');
        drawChart(window.currentMonthlyViews, 'views');
    } else {
        btnViews.classList.remove('active');
        btnArticles.classList.add('active');
        drawChart(window.currentMonthlyArticles, 'articles');
    }
};

// ========== QUẢN LÝ BÌNH LUẬN ==========
window.approveComment = async function(id) {
    await updateComment(id, { status: 'approved' });
    showMessage('Đã duyệt bình luận!', 'success');
    window.loadPage('comments');
};

window.rejectComment = async function(id) {
    await updateComment(id, { status: 'rejected' });
    showMessage('Đã từ chối bình luận!', 'success');
    window.loadPage('comments');
};

window.showReplyForm = function(id) {
    const form = document.getElementById(`reply-form-${id}`);
    if (form) form.style.display = form.style.display === 'none' ? 'block' : 'none';
};

window.hideReplyForm = function(id) {
    const form = document.getElementById(`reply-form-${id}`);
    if (form) form.style.display = 'none';
};

window.submitReply = async function(id) {
    const replyText = document.getElementById(`reply-text-${id}`).value;
    if (!replyText.trim()) {
        showMessage('Vui lòng nhập nội dung phản hồi!', 'error');
        return;
    }
    await updateComment(id, { 
        status: 'approved', 
        adminReply: replyText,
        repliedAt: new Date().toISOString()
    });
    showMessage('Đã gửi phản hồi!', 'success');
    window.loadPage('comments');
};

window.deleteCommentItem = async function(id) {
    if (confirm('Bạn có chắc chắn muốn xóa bình luận này?')) {
        await deleteComment(id);
        showMessage('Đã xóa bình luận!', 'success');
        window.loadPage('comments');
    }
};

// ========== KIỂM TRA ADMIN ==========
onAuthStateChanged(auth, (user) => {
    if (!user || !ADMIN_EMAILS.includes(user.email)) {
        window.location.href = 'index.html';
    } else {
        document.getElementById('admin-email').innerHTML = `${user.email}`;
        document.getElementById('admin-logout').addEventListener('click', async () => {
            await signOut(auth);
            window.location.href = 'index.html';
        });
        window.loadPage('dashboard');
    }
});

// ========== DASHBOARD ==========
async function loadDashboard(container) {
    // Lấy dữ liệu thật từ Firebase
    allNewsData = await getAllNews();
    allCommentsData = await getAllComments();
    
    // Tính toán thống kê từ dữ liệu thật
    const totalArticles = allNewsData.length;
    const totalViews = allNewsData.reduce((sum, n) => sum + (n.views || 0), 0);
    const publishedCount = allNewsData.filter(n => n.status === 'published').length;
    const draftCount = allNewsData.filter(n => n.status === 'draft').length;
    const pendingComments = allCommentsData.filter(c => c.status === 'pending').length;
    const totalComments = allCommentsData.length;
    
    // Tính số bài viết theo từng danh mục (dữ liệu thật)
    const categoryStats = {
        'bong-da': allNewsData.filter(n => n.category === 'bong-da').length,
        'bong-ro': allNewsData.filter(n => n.category === 'bong-ro').length,
        'tennis': allNewsData.filter(n => n.category === 'tennis').length,
        'khac': allNewsData.filter(n => n.category === 'khac').length
    };
    
    // Tính tổng số danh mục có bài viết
    const categoriesWithNews = Object.values(categoryStats).filter(count => count > 0).length;
    
    // Bài viết hot nhất (dữ liệu thật - theo lượt xem)
    const hotArticles = [...allNewsData]
        .sort((a, b) => (b.views || 0) - (a.views || 0))
        .slice(0, 5);
    
    // Tính lượt xem theo tháng (dữ liệu thật)
    window.currentMonthlyViews = calculateMonthlyViews(allNewsData);
    window.currentMonthlyArticles = calculateMonthlyArticles(allNewsData);
    
    // Tính bài viết nhiều lượt xem nhất
    const topViewed = hotArticles[0]?.views || 0;
    const avgViews = totalArticles > 0 ? Math.round(totalViews / totalArticles) : 0;
    
    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">${totalArticles}</div>
                <div class="stat-label">Tổng tin tức</div>
                <div class="stat-trend">📰 +${publishedCount} đã đăng</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${formatNumber(totalViews)}</div>
                <div class="stat-label">Tổng lượt xem</div>
                <div class="stat-trend">👁️ ${totalViews} lượt</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${totalComments}</div>
                <div class="stat-label">Tổng bình luận</div>
                <div class="stat-trend">💬 ${pendingComments} chờ duyệt</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${categoriesWithNews}</div>
                <div class="stat-label">Danh mục có bài</div>
                <div class="stat-trend">🏷️ Đang hoạt động</div>
            </div>
        </div>
        
        <div class="dashboard-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px;">
            <div class="admin-card">
                <div class="card-header">
                    <h3>📊 Lượt xem theo tháng</h3>
                    <div class="chart-controls">
                        <button onclick="window.switchChart('views')" id="btnViews" class="chart-btn active">Lượt xem</button>
                        <button onclick="window.switchChart('articles')" id="btnArticles" class="chart-btn">Bài viết</button>
                    </div>
                </div>
                <div style="padding: 20px;">
                    <canvas id="trafficChart" height="250" style="width:100%;"></canvas>
                </div>
            </div>
            
            <div class="admin-card">
                <div class="card-header"><h3>🏷️ Phân bố theo danh mục</h3></div>
                <div style="padding: 20px;">
                    <div class="category-bar">
                        <span class="cat-label">⚽ Bóng đá</span>
                        <div class="bar-container">
                            <div class="bar-fill" style="width: ${totalArticles > 0 ? (categoryStats['bong-da']/totalArticles*100) : 0}%; background: #e94560;"></div>
                        </div>
                        <span class="cat-count">${categoryStats['bong-da']}</span>
                    </div>
                    <div class="category-bar">
                        <span class="cat-label">🏀 Bóng rổ</span>
                        <div class="bar-container">
                            <div class="bar-fill" style="width: ${totalArticles > 0 ? (categoryStats['bong-ro']/totalArticles*100) : 0}%; background: #ffc107;"></div>
                        </div>
                        <span class="cat-count">${categoryStats['bong-ro']}</span>
                    </div>
                    <div class="category-bar">
                        <span class="cat-label">🎾 Tennis</span>
                        <div class="bar-container">
                            <div class="bar-fill" style="width: ${totalArticles > 0 ? (categoryStats['tennis']/totalArticles*100) : 0}%; background: #28a745;"></div>
                        </div>
                        <span class="cat-count">${categoryStats['tennis']}</span>
                    </div>
                    <div class="category-bar">
                        <span class="cat-label">🏅 Thể thao khác</span>
                        <div class="bar-container">
                            <div class="bar-fill" style="width: ${totalArticles > 0 ? (categoryStats['khac']/totalArticles*100) : 0}%; background: #17a2b8;"></div>
                        </div>
                        <span class="cat-count">${categoryStats['khac']}</span>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="admin-card">
            <div class="card-header"><h3>🔥 Bài viết hot nhất</h3></div>
            <div style="padding: 0;">
                ${hotArticles.length > 0 ? hotArticles.map((article, index) => `
                    <div class="hot-article-item">
                        <div class="hot-rank">${index+1}</div>
                        <div class="hot-info">
                            <div class="hot-title">${escapeHtml(article.title)}</div>
                            <div class="hot-meta">
                                <span>${getCategoryName(article.category)}</span>
                                <span>👁️ ${formatNumber(article.views||0)} lượt</span>
                                <span>📅 ${formatDate(article.createdAt)}</span>
                            </div>
                        </div>
                        <div class="hot-views-bar">
                            <div class="views-bar-fill" style="width: ${hotArticles[0]?.views ? Math.min((article.views||0)/(hotArticles[0].views)*100,100) : 0}%;"></div>
                            <span class="views-percent">${hotArticles[0]?.views ? Math.round((article.views||0)/(hotArticles[0].views)*100) : 0}%</span>
                        </div>
                    </div>
                `).join('') : '<div style="padding:40px;text-align:center;color:#999;">Chưa có dữ liệu bài viết</div>'}
            </div>
        </div>
        
        <div class="stats-footer" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-top: 20px;">
            <div class="info-card">
                <div class="info-icon">📈</div>
                <div class="info-content">
                    <div class="info-label">Trung bình lượt xem/bài</div>
                    <div class="info-value">${formatNumber(avgViews)}</div>
                </div>
            </div>
            <div class="info-card">
                <div class="info-icon">📅</div>
                <div class="info-content">
                    <div class="info-label">Bài viết tháng này</div>
                    <div class="info-value">${window.currentMonthlyArticles.data[new Date().getMonth()] || 0}</div>
                </div>
            </div>
            <div class="info-card">
                <div class="info-icon">⭐</div>
                <div class="info-content">
                    <div class="info-label">Lượt xem cao nhất</div>
                    <div class="info-value">${formatNumber(topViewed)}</div>
                </div>
            </div>
        </div>
    `;
    
    setTimeout(() => drawChart(window.currentMonthlyViews, 'views'), 100);
}

function calculateMonthlyViews(news) {
    const monthly = Array(12).fill(0);
    const months = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
    news.forEach(article => { 
        if (article.createdAt) { 
            const month = new Date(article.createdAt).getMonth(); 
            monthly[month] += (article.views || 0); 
        } 
    });
    return { data: monthly, labels: months };
}

function calculateMonthlyArticles(news) {
    const monthly = Array(12).fill(0);
    const months = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
    news.forEach(article => { 
        if (article.createdAt) { 
            const month = new Date(article.createdAt).getMonth(); 
            monthly[month]++; 
        } 
    });
    return { data: monthly, labels: months };
}

function drawChart(dataObj, type) {
    const canvas = document.getElementById('trafficChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const data = dataObj.data;
    const labels = dataObj.labels;
    const maxValue = Math.max(...data, 1);
    const width = canvas.clientWidth, height = 250;
    
    canvas.width = width;
    canvas.height = height;
    
    ctx.clearRect(0, 0, width, height);
    const barWidth = (width - 80) / data.length - 4;
    const color = type === 'views' ? '#e94560' : '#28a745';
    
    for (let i = 0; i < data.length; i++) {
        const barHeight = (data[i] / maxValue) * (height - 70);
        const x = 55 + i * (barWidth + 4);
        ctx.fillStyle = color;
        ctx.fillRect(x, height - 35 - barHeight, barWidth, barHeight);
        ctx.fillStyle = '#888';
        ctx.font = '10px Inter';
        ctx.fillText(labels[i], x + barWidth/2 - 8, height - 20);
        if (data[i] > 0) {
            ctx.fillStyle = '#333';
            const displayValue = type === 'views' ? formatNumberShort(data[i]) : data[i];
            ctx.fillText(displayValue, x + barWidth/2 - 12, height - 40 - barHeight);
        }
    }
}

window.switchChart = function(type) {
    const btnViews = document.getElementById('btnViews');
    const btnArticles = document.getElementById('btnArticles');
    if (type === 'views') {
        btnViews.classList.add('active');
        btnArticles.classList.remove('active');
        drawChart(window.currentMonthlyViews, 'views');
    } else {
        btnViews.classList.remove('active');
        btnArticles.classList.add('active');
        drawChart(window.currentMonthlyArticles, 'articles');
    }
};

// ========== QUẢN LÝ TIN TỨC ==========
async function loadNewsList(container) {
    loadCategoriesFromLocal();
    
    const news = await getAllNews();
    
    let html = `
        <div class="admin-card">
            <div style="padding:16px 20px; border-bottom:1px solid #eef2f6; display:flex; justify-content:space-between; align-items:center; background:#fafbfc;">
                <h3 style="margin:0;">📋 Danh sách tin tức</h3>
                <button id="showAddFormBtn" style="background:#28a745; color:white; border:none; padding:6px 14px; border-radius:6px; cursor:pointer;">+ Thêm mới</button>
            </div>
            
            <!-- FORM THÊM TIN TỨC - ẨN MẶC ĐỊNH -->
            <div id="addFormContainer" style="display:none; padding:20px; border-bottom:1px solid #eef2f6; background:#f9fafb;">
                <h4 style="margin:0 0 15px 0; color:#1a1a2e;">📝 Thêm tin tức mới</h4>
                <form id="addNewsForm">
                    <div style="margin-bottom:15px;">
                        <label style="display:block; margin-bottom:5px; font-weight:500;">Tiêu đề</label>
                        <input type="text" id="addTitle" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;" placeholder="Nhập tiêu đề...">
                    </div>
                    <div style="margin-bottom:15px;">
                        <label style="display:block; margin-bottom:5px; font-weight:500;">Nội dung</label>
                        <textarea id="addDescription" rows="4" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;" placeholder="Nhập nội dung..."></textarea>
                    </div>
                    <div style="display:flex; gap:20px; margin-bottom:15px; flex-wrap:wrap;">
                        <div style="flex:1;">
                            <label style="display:block; margin-bottom:5px; font-weight:500;">Danh mục</label>
                            <select id="addCategory" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;">
                                ${categoriesData.map(cat => `<option value="${cat.id}">${cat.icon} ${cat.name}</option>`).join('')}
                            </select>
                        </div>
                        <div style="flex:1;">
                            <label style="display:block; margin-bottom:5px; font-weight:500;">Ảnh đại diện</label>
                            <input type="file" id="addImage" accept="image/*" style="width:100%; padding:5px;">
                            <div id="addImagePreview" style="margin-top:8px;"></div>
                        </div>
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button type="submit" id="submitAddBtn" style="background:#e94560; color:white; border:none; padding:8px 20px; border-radius:6px; cursor:pointer;">➕ Thêm</button>
                        <button type="button" id="cancelAddBtn" style="background:#6c757d; color:white; border:none; padding:8px 20px; border-radius:6px; cursor:pointer;">❌ Hủy</button>
                    </div>
                </form>
                <div id="addMessage" class="message" style="margin-top:15px;"></div>
            </div>
            
            <!-- BẢNG DANH SÁCH TIN TỨC -->
            <div style="overflow-x:auto;">`;
    
    if (news.length === 0) {
        html += `<div style="text-align:center; padding:60px; color:#999;">📭 Chưa có bài viết nào</div>`;
    } else {
        html += `
            <table style="width:100%; border-collapse:collapse;">
                <thead>
                    <tr style="background:#f8f9fa; border-bottom:1px solid #eef2f6;">
                        <th style="padding:12px; width:50px;">STT</th>
                        <th style="padding:12px; width:80px;">Ảnh</th>
                        <th style="padding:12px;">Tiêu đề</th>
                        <th style="padding:12px; width:120px;">Danh mục</th>
                        <th style="padding:12px; width:120px;">Ngày đăng</th>
                        <th style="padding:12px; width:150px;">Thao tác</th>
                    </tr>
                </thead>
                <tbody>
        `;
        for (let i = 0; i < news.length; i++) {
            const n = news[i];
            // Tìm tên danh mục từ categoriesData
            const catName = categoriesData.find(c => c.id === n.category)?.name || n.category;
            const catIcon = categoriesData.find(c => c.id === n.category)?.icon || '📌';
            
            html += `
                <tr id="row-${n.id}" style="border-bottom:1px solid #eef2f6;">
                    <td style="padding:12px;">${i+1}</td>
                    <td style="padding:12px;">${n.imageUrl ? `<img src="${n.imageUrl}" style="width:55px;height:45px;object-fit:cover;border-radius:6px;">` : '<div style="width:55px;height:45px;background:#f0f2f5;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#999;">📷</div>'}</td>
                    <td style="padding:12px;"><strong>${escapeHtml(n.title)}</strong><br><small style="color:#888;">${escapeHtml((n.description || '').substring(0,80))}...</small></td>
                    <td style="padding:12px;"><span style="padding:4px 10px;border-radius:20px;font-size:12px;background:#f0f2f5;">${catIcon} ${catName}</span></td>
                    <td style="padding:12px;">${formatDate(n.createdAt)}</td>
                    <td style="padding:12px;">
                        <button class="btn-edit-row" onclick="window.showEditForm('${n.id}')" style="background:#ffc107;color:#333;border:none;padding:5px 12px;border-radius:4px;cursor:pointer;margin-right:5px;">✏️ Sửa</button>
                        <button class="btn-delete-row" onclick="window.deleteNewsItem('${n.id}')" style="background:#dc3545;color:white;border:none;padding:5px 12px;border-radius:4px;cursor:pointer;">🗑 Xóa</button>
                    </td>
                </tr>
                <tr id="edit-row-${n.id}" style="display:none; background:#f9f9f9;">
                    <td colspan="6" style="padding:20px;">
                        <div style="background:white; padding:20px; border-radius:8px; border:1px solid #ddd;">
                            <div style="display:flex; justify-content:space-between; margin-bottom:15px;">
                                <h4 style="margin:0;">✏️ Chỉnh sửa tin tức</h4>
                                <button onclick="window.hideEditForm('${n.id}')" style="background:none; border:none; font-size:20px; cursor:pointer;">&times;</button>
                            </div>
                            <div style="margin-bottom:15px;">
                                <label style="display:block; margin-bottom:5px; font-weight:500;">Tiêu đề</label>
                                <input type="text" id="edit-title-${n.id}" value="${escapeHtml(n.title)}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;">
                            </div>
                            <div style="margin-bottom:15px;">
                                <label style="display:block; margin-bottom:5px; font-weight:500;">Danh mục</label>
                                <select id="edit-cat-${n.id}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;">
                                    ${categoriesData.map(cat => `<option value="${cat.id}" ${n.category === cat.id ? 'selected' : ''}>${cat.icon} ${cat.name}</option>`).join('')}
                                </select>
                            </div>
                            <div style="margin-bottom:15px;">
                                <label style="display:block; margin-bottom:5px; font-weight:500;">Nội dung</label>
                                <textarea id="edit-desc-${n.id}" rows="5" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:6px;">${escapeHtml(n.description)}</textarea>
                            </div>
                            <div style="margin-bottom:15px;">
                                <label style="display:block; margin-bottom:5px; font-weight:500;">Ảnh đại diện</label>
                                <input type="file" id="edit-image-${n.id}" accept="image/*" style="width:100%; padding:5px;">
                                ${n.imageUrl ? `
                                    <div style="margin-top:10px;">
                                        <img src="${n.imageUrl}" style="width:80px; height:60px; object-fit:cover; border-radius:4px;">
                                        <label style="margin-left:15px; cursor:pointer;">
                                            <input type="checkbox" id="delete-image-${n.id}"> 🗑 Xóa ảnh hiện tại
                                        </label>
                                    </div>
                                ` : ''}
                            </div>
                            <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:15px;">
                                <button onclick="window.updateNewsItem('${n.id}')" style="background:#28a745; color:white; border:none; padding:8px 20px; border-radius:6px; cursor:pointer;">💾 Lưu</button>
                                <button onclick="window.hideEditForm('${n.id}')" style="background:#6c757d; color:white; border:none; padding:8px 20px; border-radius:6px; cursor:pointer;">❌ Hủy</button>
                            </div>
                        </div>
                     </td>
                 </tr>
            `;
        }
        html += `</tbody></table>`;
    }
    html += `</div></div><div id="globalMessage" class="message"></div>`;
    
    container.innerHTML = html;
    
    // ========== XỬ LÝ HIỆN/ẨN FORM THÊM ==========
    const showAddBtn = document.getElementById('showAddFormBtn');
    const addContainer = document.getElementById('addFormContainer');
    const cancelAddBtn = document.getElementById('cancelAddBtn');
    
    if (showAddBtn && addContainer) {
        showAddBtn.onclick = () => {
            if (addContainer.style.display === 'none') {
                addContainer.style.display = 'block';
                showAddBtn.textContent = '− Đóng';
            } else {
                addContainer.style.display = 'none';
                showAddBtn.textContent = '+ Thêm mới';
            }
        };
    }
    
    if (cancelAddBtn && addContainer) {
        cancelAddBtn.onclick = () => {
            addContainer.style.display = 'none';
            showAddBtn.textContent = '+ Thêm mới';
            document.getElementById('addNewsForm')?.reset();
            document.getElementById('addImagePreview').innerHTML = '';
        };
    }
    
    // ========== PREVIEW ẢNH KHI THÊM ==========
    const addImageInput = document.getElementById('addImage');
    const addPreview = document.getElementById('addImagePreview');
    if (addImageInput) {
        addImageInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    addPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:150px; border-radius:6px;">`;
                };
                reader.readAsDataURL(file);
            } else {
                addPreview.innerHTML = '';
            }
        };
    }
    
    // ========== XỬ LÝ THÊM TIN TỨC ==========
    const addForm = document.getElementById('addNewsForm');
    if (addForm) {
        addForm.onsubmit = async (e) => {
            e.preventDefault();
            const title = document.getElementById('addTitle').value.trim();
            const desc = document.getElementById('addDescription').value.trim();
            const category = document.getElementById('addCategory').value;
            const imgFile = document.getElementById('addImage').files[0];
            const submitBtn = document.getElementById('submitAddBtn');
            
            if (!title || !desc) {
                showAddMessage('Vui lòng nhập đầy đủ!', 'error');
                return;
            }
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = 'Đang xử lý...';
            
            try {
                let imgUrl = '';
                if (imgFile) {
                    const uploadResult = await uploadImage(imgFile, 'news');
                    if (uploadResult.success) {
                        imgUrl = uploadResult.url;
                    } else {
                        showAddMessage('Lỗi upload ảnh!', 'error');
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = '➕ Thêm';
                        return;
                    }
                }
                
                await addNews({
                    title, description: desc, category: category, imageUrl: imgUrl,
                    author: auth.currentUser?.email, views: 0, status: 'published',
                    createdAt: new Date().toISOString()
                });
                
                showAddMessage('✅ Thêm thành công!', 'success');
                addForm.reset();
                addPreview.innerHTML = '';
                
                addContainer.style.display = 'none';
                showAddBtn.textContent = '+ Thêm mới';
                setTimeout(() => loadNewsList(container), 1000);
                
            } catch (error) {
                showAddMessage('Lỗi: ' + error.message, 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '➕ Thêm';
            }
        };
    }
    
    // ========== CÁC HÀM SỬA/XÓA ==========
    window.showEditForm = function(id) {
        document.getElementById(`row-${id}`).style.display = 'none';
        document.getElementById(`edit-row-${id}`).style.display = 'table-row';
    };
    
    window.hideEditForm = function(id) {
        document.getElementById(`row-${id}`).style.display = 'table-row';
        document.getElementById(`edit-row-${id}`).style.display = 'none';
    };
    
    window.updateNewsItem = async function(id) {
        const title = document.getElementById(`edit-title-${id}`).value;
        const desc = document.getElementById(`edit-desc-${id}`).value;
        const cat = document.getElementById(`edit-cat-${id}`).value;
        const imgFile = document.getElementById(`edit-image-${id}`)?.files[0];
        const delImg = document.getElementById(`delete-image-${id}`)?.checked || false;
        
        if (!title || !desc) {
            showGlobalMessage('Vui lòng nhập đầy đủ!', 'error');
            return;
        }
        
        try {
            let imgUrl = null;
            if (delImg) imgUrl = '';
            if (imgFile) {
                const uploadResult = await uploadImage(imgFile, 'news');
                if (uploadResult.success) imgUrl = uploadResult.url;
                else { showGlobalMessage('Lỗi upload ảnh!', 'error'); return; }
            }
            const updateData = { title, description: desc, category: cat };
            if (imgUrl !== null) updateData.imageUrl = imgUrl;
            await updateNews(id, updateData);
            showGlobalMessage('Cập nhật thành công!', 'success');
            window.hideEditForm(id);
            setTimeout(() => loadNewsList(container), 500);
        } catch (error) {
            showGlobalMessage('Lỗi: ' + error.message, 'error');
        }
    };
    
    window.deleteNewsItem = async function(id) {
        if (confirm('Bạn có chắc muốn xóa tin tức này?')) {
            await deleteNews(id);
            showGlobalMessage('Đã xóa!', 'success');
            setTimeout(() => loadNewsList(container), 500);
        }
    };
}

function showAddMessage(text, type) {
    const msgDiv = document.getElementById('addMessage');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

function showGlobalMessage(text, type) {
    const msgDiv = document.getElementById('globalMessage');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

// ========== QUẢN LÝ BÌNH LUẬN ==========
async function loadCommentsList(container) {
    allCommentsData = await getAllComments();
    
    let html = `
        <div class="admin-card">
            <div style="padding:16px 20px; border-bottom:1px solid #eef2f6; background:#fafbfc;">
                <h3 style="margin:0;">📝 Danh sách bình luận</h3>
            </div>
            <div style="overflow-x:auto;">
                <table class="news-table" style="width:100%; border-collapse:collapse;">
                    <thead>
                        <tr style="background:#f8f9fa;">
                            <th style="padding:12px;">STT</th>
                            <th style="padding:12px;">Người dùng</th>
                            <th style="padding:12px;">Bài viết</th>
                            <th style="padding:12px;">Nội dung</th>
                            <th style="padding:12px;">Trạng thái</th>
                            <th style="padding:12px;">Ngày</th>
                            <th style="padding:12px;">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
    `;
    
    if (allCommentsData.length === 0) {
        html += `<tr><td colspan="7" style="text-align:center; padding:40px;">📭 Chưa có bình luận nào</td></tr>`;
    } else {
        for (let i = 0; i < allCommentsData.length; i++) {
            const c = allCommentsData[i];
            const statusClass = c.status === 'pending' ? 'status-pending' : (c.status === 'approved' ? 'status-approved' : 'status-rejected');
            const statusText = c.status === 'pending' ? '⏳ Chờ duyệt' : (c.status === 'approved' ? '✅ Đã duyệt' : '❌ Từ chối');
            
            html += `
                <tr id="comment-row-${c.id}" style="border-bottom:1px solid #eef2f6;">
                    <td style="padding:12px;">${i+1}</td>
                    <td style="padding:12px;"><strong>${escapeHtml(c.authorName || c.authorEmail)}</strong></td>
                    <td style="padding:12px;">${escapeHtml(c.newsTitle || 'Không rõ')}</td>
                    <td style="padding:12px; max-width:300px;">${escapeHtml(c.content.substring(0, 100))}${c.content.length > 100 ? '...' : ''}</td>
                    <td style="padding:12px;"><span class="comment-status ${statusClass}">${statusText}</span></td>
                    <td style="padding:12px;">${formatDate(c.createdAt)}</td>
                    <td style="padding:12px;">
                        ${c.status === 'pending' ? `<button class="btn-sm btn-approve" onclick="window.approveComment('${c.id}')" style="background:#28a745; color:white;">✓ Duyệt</button>` : ''}
                        ${c.status === 'pending' ? `<button class="btn-sm btn-reject" onclick="window.rejectComment('${c.id}')" style="background:#ffc107;">✗ Từ chối</button>` : ''}
                        <button class="btn-sm btn-reply" onclick="window.showReplyForm('${c.id}')" style="background:#17a2b8; color:white;">💬 Phản hồi</button>
                        <button class="btn-sm btn-delete" onclick="window.deleteCommentItem('${c.id}')" style="background:#dc3545; color:white;">🗑 Xóa</button>
                    </td>
                </tr>
                <tr id="reply-form-${c.id}" style="display:none; background:#f9f9f9;">
                    <td colspan="7" style="padding:20px;">
                        <div style="background:white; padding:15px; border-radius:8px;">
                            <textarea id="reply-text-${c.id}" rows="3" placeholder="Nhập phản hồi của bạn..." style="width:100%; padding:10px; border:1px solid #ddd; border-radius:6px;">${c.adminReply ? escapeHtml(c.adminReply) : ''}</textarea>
                            <div style="margin-top:10px; display:flex; gap:10px; justify-content:flex-end;">
                                <button onclick="window.submitReply('${c.id}')" style="background:#28a745; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">📤 Gửi phản hồi</button>
                                <button onclick="window.hideReplyForm('${c.id}')" style="background:#6c757d; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">❌ Hủy</button>
                            </div>
                        </div>
                    </td>
                </tr>
                ${c.adminReply ? `
                <tr style="background:#e8f4f8;">
                    <td colspan="7" style="padding:12px 20px;">
                        <div style="border-left:3px solid #e94560; padding-left:15px;">
                            <strong><i class="fas fa-shield-alt"></i> Phản hồi từ Admin:</strong>
                            <p style="margin-top:8px;">${escapeHtml(c.adminReply)}</p>
                            <small>${formatDate(c.repliedAt)}</small>
                        </div>
                    </td>
                </tr>
                ` : ''}
            `;
        }
    }
    
    html += `</tbody></table></div></div><div id="message" class="message"></div>`;
    container.innerHTML = html;
}

// ========== QUẢN LÝ DANH MỤC ==========
let categoriesData = [
    { id: 'bong-da', name: 'Bóng đá', slug: 'bong-da', icon: '⚽' },
    { id: 'bong-ro', name: 'Bóng rổ', slug: 'bong-ro', icon: '🏀' },
    { id: 'tennis', name: 'Tennis', slug: 'tennis', icon: '🎾' },
    { id: 'khac', name: 'Thể thao khác', slug: 'khac', icon: '🏅' }
];

function saveCategoriesToLocal() {
    localStorage.setItem('news_categories', JSON.stringify(categoriesData));
}

function loadCategoriesFromLocal() {
    const saved = localStorage.getItem('news_categories');
    if (saved) {
        categoriesData = JSON.parse(saved);
    }
}

window.addNewCategory = function() {
    const newId = prompt('📝 Nhập ID danh mục (không dấu, ví dụ: the-thao):');
    if (!newId) return;
    
    if (!/^[a-z0-9-]+$/.test(newId)) {
        showMessage('❌ ID chỉ được chứa chữ thường, số và dấu gạch ngang!', 'error');
        return;
    }
    
    if (categoriesData.find(c => c.id === newId)) {
        showMessage('❌ ID danh mục đã tồn tại!', 'error');
        return;
    }
    
    const newName = prompt('📝 Nhập tên danh mục (ví dụ: Thể thao):');
    if (!newName) return;
    
    const newIcon = prompt('🎨 Nhập icon cho danh mục (emoji, ví dụ: 🏆):', '📌');
    
    categoriesData.push({
        id: newId,
        name: newName,
        slug: newId,
        icon: newIcon || '📌'
    });
    
    saveCategoriesToLocal();
    showMessage(`✅ Đã thêm danh mục: ${newName}`, 'success');
    loadCategories(document.getElementById('page-content'));
};

window.editCategory = function(id) {
    document.getElementById(`cat-row-${id}`).style.display = 'none';
    document.getElementById(`cat-edit-row-${id}`).style.display = 'table-row';
};

window.hideCategoryEdit = function(id) {
    document.getElementById(`cat-row-${id}`).style.display = 'table-row';
    document.getElementById(`cat-edit-row-${id}`).style.display = 'none';
};

window.saveCategory = async function(id) {
    const newName = document.getElementById(`cat-name-${id}`).value;
    const newSlug = document.getElementById(`cat-slug-${id}`).value;
    const newIcon = document.getElementById(`cat-icon-${id}`).value;
    
    if (!newName) {
        showMessage('❌ Vui lòng nhập tên danh mục!', 'error');
        return;
    }
    
    const category = categoriesData.find(c => c.id === id);
    if (category) {
        category.name = newName;
        category.slug = newSlug || id;
        category.icon = newIcon || '📌';
        
        saveCategoriesToLocal();
        showMessage('✅ Đã cập nhật danh mục!', 'success');
        window.hideCategoryEdit(id);
        await loadCategories(document.getElementById('page-content'));
    }
};

window.deleteCategory = async function(id) {
    const news = await getAllNews();
    const newsCount = news.filter(n => n.category === id).length;
    
    if (newsCount > 0) {
        showMessage(`❌ Không thể xóa danh mục vì có ${newsCount} bài viết!`, 'error');
        return;
    }
    
    const categoryName = categoriesData.find(c => c.id === id)?.name;
    if (confirm(`🗑 Xóa danh mục "${categoryName}"?`)) {
        categoriesData = categoriesData.filter(c => c.id !== id);
        saveCategoriesToLocal();
        showMessage('✅ Đã xóa danh mục!', 'success');
        await loadCategories(document.getElementById('page-content'));
    }
};

async function getCategoryCounts() {
    const news = await getAllNews();
    const counts = {};
    for (const cat of categoriesData) {
        counts[cat.id] = news.filter(n => n.category === cat.id).length;
    }
    return counts;
}

async function loadCategories(container) {
    loadCategoriesFromLocal();
    const counts = await getCategoryCounts();
    
    let html = `
        <div class="admin-card">
            <div style="padding:16px 20px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #eef2f6; background:#fafbfc;">
                <h3 style="margin:0;"><i class="fas fa-tags"></i> Danh sách danh mục</h3>
                <button onclick="window.addNewCategory()" style="background:#28a745; color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer;">
                    <i class="fas fa-plus"></i> Thêm danh mục
                </button>
            </div>
            <div style="overflow-x:auto;">
                <table class="news-table" style="width:100%; border-collapse:collapse;">
                    <thead>
                        <tr style="background:#f8f9fa; border-bottom:2px solid #eef2f6;">
                            <th style="padding:12px; text-align:center; width:50px;">STT</th>
                            <th style="padding:12px; text-align:center; width:60px;">Icon</th>
                            <th style="padding:12px; text-align:left;">Tên danh mục</th>
                            <th style="padding:12px; text-align:left;">ID</th>
                            <th style="padding:12px; text-align:left;">Slug</th>
                            <th style="padding:12px; text-align:center; width:100px;">Số bài viết</th>
                            <th style="padding:12px; text-align:center; width:150px;">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
    `;
    
    for (let i = 0; i < categoriesData.length; i++) {
        const cat = categoriesData[i];
        const count = counts[cat.id] || 0;
        
        html += `
            <tr id="cat-row-${cat.id}" style="border-bottom:1px solid #eef2f6;">
                <td style="padding:12px; text-align:center;">${i+1}</td>
                <td style="padding:12px; text-align:center; font-size:24px;">${cat.icon}</td>
                <td style="padding:12px;">
                    <strong>${escapeHtml(cat.name)}</strong>
                </td>
                <td style="padding:12px;"><code>${cat.id}</code></td>
                <td style="padding:12px;"><code>${cat.slug}</code></td>
                <td style="padding:12px; text-align:center;">
                    <span style="background:#e94560; color:white; padding:4px 12px; border-radius:20px;">${count} bài</span>
                </td>
                <td style="padding:12px; text-align:center;">
                    <button onclick="window.editCategory('${cat.id}')" style="background:#ffc107; color:#333; border:none; padding:5px 12px; border-radius:4px; cursor:pointer; margin-right:5px;">✏️ Sửa</button>
                    <button onclick="window.deleteCategory('${cat.id}')" style="background:#dc3545; color:white; border:none; padding:5px 12px; border-radius:4px; cursor:pointer;">🗑 Xóa</button>
                </td>
            </tr>
            <tr id="cat-edit-row-${cat.id}" style="display:none; background:#f9f9f9;">
                <td colspan="7" style="padding:20px;">
                    <div style="background:white; padding:20px; border-radius:8px; border:1px solid #ddd;">
                        <h4>✏️ Chỉnh sửa danh mục</h4>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px;">
                            <div><label>Tên danh mục</label><input type="text" id="cat-name-${cat.id}" value="${escapeHtml(cat.name)}" style="width:100%; padding:8px;"></div>
                            <div><label>Slug</label><input type="text" id="cat-slug-${cat.id}" value="${cat.slug}" style="width:100%; padding:8px;"></div>
                            <div><label>Icon</label><input type="text" id="cat-icon-${cat.id}" value="${cat.icon}" style="width:100%; padding:8px;"></div>
                            <div><label>ID</label><input type="text" value="${cat.id}" disabled style="width:100%; padding:8px;"></div>
                        </div>
                        <div style="margin-top:15px; display:flex; gap:10px; justify-content:flex-end;">
                            <button onclick="window.saveCategory('${cat.id}')" style="background:#28a745; color:white; border:none; padding:8px 20px;">💾 Lưu</button>
                            <button onclick="window.hideCategoryEdit('${cat.id}')" style="background:#6c757d; color:white; border:none; padding:8px 20px;">❌ Hủy</button>
                        </div>
                    </div>
                </td>
            </tr>
        `;
    }
    
    html += `</tbody></table></div></div><div id="message" class="message"></div>`;
    container.innerHTML = html;
}

// ========== QUẢN LÝ NGƯỜI DÙNG ==========
async function getUsersFromFirestore() {
    try {
        const usersRef = collection(db, "users");
        const snapshot = await getDocs(usersRef);
        const users = [];
        snapshot.forEach(doc => {
            users.push({ id: doc.id, ...doc.data() });
        });
        console.log("Đã lấy", users.length, "người dùng");
        return users;
    } catch (error) {
        console.error("Lỗi lấy users:", error);
        return [];
    }
}

async function updateUserRoleFirestore(userId, newRole) {
    try {
        const userRef = doc(db, "users", userId);
        await updateDoc(userRef, { role: newRole });
        return true;
    } catch (error) {
        console.error("Lỗi cập nhật role:", error);
        return false;
    }
}

async function updateUserStatusFirestore(userId, status) {
    try {
        const userRef = doc(db, "users", userId);
        await updateDoc(userRef, { status: status });
        return true;
    } catch (error) {
        console.error("Lỗi cập nhật status:", error);
        return false;
    }
}

async function deleteUserFirestore(userId) {
    try {
        await deleteDoc(doc(db, "users", userId));
        return true;
    } catch (error) {
        console.error("Lỗi xóa user:", error);
        return false;
    }
}

window.editUser = function(id) {
    document.getElementById(`user-row-${id}`).style.display = 'none';
    document.getElementById(`user-edit-row-${id}`).style.display = 'table-row';
};

window.hideUserEdit = function(id) {
    document.getElementById(`user-row-${id}`).style.display = 'table-row';
    document.getElementById(`user-edit-row-${id}`).style.display = 'none';
};

window.saveUser = async function(id) {
    const newRole = document.getElementById(`user-role-${id}`).value;
    const newStatus = document.getElementById(`user-status-${id}`).value;
    
    await updateUserRoleFirestore(id, newRole);
    await updateUserStatusFirestore(id, newStatus);
    
    showMessage('✅ Đã cập nhật người dùng!', 'success');
    window.hideUserEdit(id);
    await loadUsers(document.getElementById('page-content'));
};

window.blockUser = async function(id, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'blocked' : 'active';
    const statusText = newStatus === 'blocked' ? 'chặn' : 'bỏ chặn';
    
    if (confirm(`Bạn có chắc chắn muốn ${statusText} người dùng này?`)) {
        await updateUserStatusFirestore(id, newStatus);
        showMessage(`✅ Đã ${statusText} người dùng!`, 'success');
        await loadUsers(document.getElementById('page-content'));
    }
};

window.deleteUser = async function(id, email) {
    if (email === 'admin@thethao.com' || email === 'kietle123vn@gmail.com') {
        showMessage('❌ Không thể xóa tài khoản Admin!', 'error');
        return;
    }
    
    if (confirm(`🗑 Xóa người dùng "${email}"?`)) {
        await deleteUserFirestore(id);
        showMessage('✅ Đã xóa người dùng!', 'success');
        await loadUsers(document.getElementById('page-content'));
    }
};

        async function loadUsers(container) {
        container.innerHTML = `<div style="text-align:center; padding:50px;"><i class="fas fa-spinner fa-spin"></i> Đang tải dữ liệu...</div>`;
        
        let users = await getUsersFromFirestore();
        
        // Thêm tài khoản admin mặc định nếu chưa có
        const hasAdmin = users.some(u => u.email === 'admin@thethao.com');
        if (!hasAdmin) {
            users.unshift({
                id: 'admin-default',
                email: 'admin@thethao.com',
                fullName: 'Quản trị viên',
                role: 'admin',
                status: 'active',
                createdAt: new Date().toISOString()
            });
        }
        
        const totalUsers = users.length;
        const adminCount = users.filter(u => u.role === 'admin').length;
        const activeCount = users.filter(u => u.status !== 'blocked').length;
        const blockedCount = users.filter(u => u.status === 'blocked').length;
        
        let html = `
            <div class="admin-card">
                <div style="padding:16px 20px; border-bottom:1px solid #eef2f6; background:#fafbfc;">
                    <h3 style="margin:0;"><i class="fas fa-users"></i> Quản lý người dùng</h3>
                </div>
                
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; padding: 20px; background: #f8f9fa; border-bottom:1px solid #eef2f6;">
                    <div style="text-align:center;">
                        <div style="font-size:28px; font-weight:700; color:#1a1a2e;">${totalUsers}</div>
                        <div style="font-size:12px; color:#888;">Tổng người dùng</div>
                    </div>
                    <div style="text-align:center;">
                        <div style="font-size:28px; font-weight:700; color:#e94560;">${adminCount}</div>
                        <div style="font-size:12px; color:#888;">Quản trị viên</div>
                    </div>
                    <div style="text-align:center;">
                        <div style="font-size:28px; font-weight:700; color:#28a745;">${activeCount}</div>
                        <div style="font-size:12px; color:#888;">Đang hoạt động</div>
                    </div>
                    <div style="text-align:center;">
                        <div style="font-size:28px; font-weight:700; color:#dc3545;">${blockedCount}</div>
                        <div style="font-size:12px; color:#888;">Bị chặn</div>
                    </div>
                </div>
                
                <div style="overflow-x:auto;">
                    <table class="news-table" style="width:100%; border-collapse:collapse;">
                        <thead>
                            <tr style="background:#f8f9fa;">
                                <th style="padding:12px; text-align:center; width:50px;">STT</th>
                                <th style="padding:12px; text-align:left;">Họ tên</th>
                                <th style="padding:12px; text-align:left;">Email</th>
                                <th style="padding:12px; text-align:center;">Vai trò</th>
                                <th style="padding:12px; text-align:center;">Trạng thái</th>
                                <th style="padding:12px; text-align:center;">Ngày tạo</th>
                                <th style="padding:12px; text-align:center;">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
        `;
        
        for (let i = 0; i < users.length; i++) {
            const user = users[i];
            const isAdminAccount = user.email === 'admin@thethao.com' || user.email === 'kietle123vn@gmail.com';
            
            html += `
                <tr id="user-row-${user.id}" style="border-bottom:1px solid #eef2f6;">
                    <td style="padding:12px; text-align:center;">${i+1}</td>
                    <td style="padding:12px;">
                        <strong>${escapeHtml(user.fullName || user.displayName || 'Chưa cập nhật')}</strong>
                    </td>
                    <td style="padding:12px;">${escapeHtml(user.email)}</td>
                    <td style="padding:12px; text-align:center;">
                        <span style="background:${user.role === 'admin' ? '#e94560' : '#17a2b8'}; color:white; padding:4px 12px; border-radius:20px; font-size:12px;">
                            ${user.role === 'admin' ? 'Admin' : 'User'}
                        </span>
                    </td>
                    <td style="padding:12px; text-align:center;">
                        <span style="background:${user.status === 'blocked' ? '#dc3545' : '#28a745'}; color:white; padding:4px 12px; border-radius:20px; font-size:12px;">
                            ${user.status === 'blocked' ? 'Bị chặn' : 'Hoạt động'}
                        </span>
                    </td>
                    <td style="padding:12px; text-align:center;">${formatDate(user.createdAt)}</td>
                    <td style="padding:12px; text-align:center;">
                        <button onclick="window.editUser('${user.id}')" style="background:#ffc107; color:#333; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-right:5px;">
                            Sửa
                        </button>
                        ${!isAdminAccount ? `
                            <button onclick="window.blockUser('${user.id}', '${user.status || 'active'}')" style="background:${user.status === 'blocked' ? '#28a745' : '#dc3545'}; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-right:5px;">
                                ${user.status === 'blocked' ? 'Mở' : 'Chặn'}
                            </button>
                            <button onclick="window.deleteUser('${user.id}', '${user.email}')" style="background:#6c757d; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">
                                Xóa
                            </button>
                        ` : `
                            <span style="color:#999; font-size:12px;">Không thể thao tác</span>
                        `}
                    </td>
                </tr>
                <tr id="user-edit-row-${user.id}" style="display:none; background:#f9f9f9;">
                    <td colspan="7" style="padding:20px;">
                        <div style="background:white; padding:20px; border-radius:8px; border:1px solid #ddd;">
                            <h4 style="margin:0 0 15px 0;">Chỉnh sửa người dùng: ${user.fullName || user.email}</h4>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                                <div>
                                    <label style="display:block; margin-bottom:5px; font-size:13px; font-weight:500;">Họ tên</label>
                                    <input type="text" id="user-name-${user.id}" value="${escapeHtml(user.fullName || user.displayName || '')}" 
                                        style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;">
                                </div>
                                <div>
                                    <label style="display:block; margin-bottom:5px; font-size:13px; font-weight:500;">Email</label>
                                    <input type="email" value="${user.email}" disabled 
                                        style="width:100%; padding:8px; background:#f5f5f5; border:1px solid #ddd; border-radius:4px;">
                                </div>
                                <div>
                                    <label style="display:block; margin-bottom:5px; font-size:13px; font-weight:500;">Vai trò</label>
                                    <select id="user-role-${user.id}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;" ${isAdminAccount ? 'disabled' : ''}>
                                        <option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option>
                                        <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                                    </select>
                                </div>
                                <div>
                                    <label style="display:block; margin-bottom:5px; font-size:13px; font-weight:500;">Trạng thái</label>
                                    <select id="user-status-${user.id}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;" ${isAdminAccount ? 'disabled' : ''}>
                                        <option value="active" ${user.status !== 'blocked' ? 'selected' : ''}>Hoạt động</option>
                                        <option value="blocked" ${user.status === 'blocked' ? 'selected' : ''}>Bị chặn</option>
                                    </select>
                                </div>
                            </div>
                            <div style="display:flex; gap:10px; justify-content:flex-end;">
                                ${!isAdminAccount ? `
                                    <button onclick="window.saveUser('${user.id}')" 
                                            style="background:#28a745; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">
                                        Lưu
                                    </button>
                                ` : ''}
                                <button onclick="window.hideUserEdit('${user.id}')" 
                                        style="background:#6c757d; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">
                                    Hủy
                                </button>
                            </div>
                        </div>
                    </td>
                </tr>
            `;
        }
        
        html += `
                        </tbody>
                    </table>
                </div>
            </div>
            <div id="message" class="message"></div>
        `;
        
        container.innerHTML = html;
    }

    function loadSettings(container) {
        container.innerHTML = `<div class="admin-card"><h3>Cài đặt chung</h3><div style="padding:20px;"><p>Đang phát triển...</p></div></div>`;
    }

// ========== HELPER FUNCTIONS ==========
function getCategoryName(cat) {
    const c = { 'bong-da': 'Bóng đá', 'bong-ro': 'Bóng rổ', 'tennis': 'Tennis', 'khac': 'Thể thao khác' };
    return c[cat] || cat;
}

function formatDate(dateString) {
    if (!dateString) return 'Mới đăng';
    return new Date(dateString).toLocaleDateString('vi-VN');
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

function formatNumberShort(num) {
    if (num >= 1000) return (num / 1000).toFixed(0) + 'k';
    return num.toString();
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
}

function showMessage(text, type) {
    const msgDiv = document.getElementById('message');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

function showFormMessage(text, type) {
    const msgDiv = document.getElementById('formMessage');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

// ========== QUẢN LÝ VIDEO ==========

// Lấy tất cả video
async function getAllVideos() {
    try {
        const snapshot = await getDocs(collection(db, "videos"));
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Lỗi lấy video:", error);
        return [];
    }
}

// Thêm video
async function addVideo(videoData) {
    try {
        return await addDoc(collection(db, "videos"), {
            ...videoData,
            createdAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Lỗi thêm video:", error);
        throw error;
    }
}

// Cập nhật video
async function updateVideo(videoId, videoData) {
    try {
        const videoRef = doc(db, "videos", videoId);
        return await updateDoc(videoRef, {
            ...videoData,
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Lỗi cập nhật video:", error);
        throw error;
    }
}

// Xóa video
async function deleteVideo(videoId) {
    try {
        return await deleteDoc(doc(db, "videos", videoId));
    } catch (error) {
        console.error("Lỗi xóa video:", error);
        throw error;
    }
}

// Hàm lấy ID YouTube từ URL
function getYouTubeId(url) {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : '';
}

// Load danh sách video
async function loadVideosList(container) {
    const videos = await getAllVideos();
    
    let html = `
        <!-- Form thêm video -->
        <div class="admin-card" style="margin-bottom: 30px;">
            <div class="card-header"><h3>➕ Thêm video mới</h3></div>
            <div style="padding: 20px;">
                <form id="addVideoForm">
                    <div class="form-group"><label>Tiêu đề video</label><input type="text" id="videoTitle" class="form-control" required placeholder="Nhập tiêu đề..."></div>
                    <div class="form-group"><label>Link YouTube</label><input type="text" id="videoUrl" class="form-control" required placeholder="https://www.youtube.com/watch?v=..."></div>
                    <div class="form-group"><label>Danh mục</label><select id="videoCategory" class="form-control"><option value="bong-da">⚽ Bóng đá</option><option value="bong-ro">🏀 Bóng rổ</option><option value="tennis">🎾 Tennis</option><option value="khac">🏅 Thể thao khác</option></select></div>
                    <div class="form-group"><label>Mô tả</label><textarea id="videoDescription" rows="3" class="form-control" placeholder="Mô tả ngắn về video..."></textarea></div>
                    <div class="form-group"><label>Ảnh thumbnail (tùy chọn)</label><input type="file" id="videoThumb" accept="image/*"><div id="thumbPreview" style="margin-top:10px;"></div><small>Để trống sẽ lấy ảnh từ YouTube</small></div>
                    <button type="submit" class="btn-primary" id="submitVideoBtn">➕ Thêm video</button>
                </form>
                <div id="videoMessage" class="message"></div>
            </div>
        </div>
        
        <!-- Danh sách video -->
        <div class="admin-card">
            <div class="card-header"><h3>📋 Danh sách video</h3></div>
            <div style="overflow-x:auto;">
                <table class="news-table" style="width:100%; border-collapse:collapse;">
                    <thead>
                        <tr style="background:#f8f9fa;">
                            <th style="padding:12px; width:50px;">STT</th>
                            <th style="padding:12px; width:100px;">Thumbnail</th>
                            <th style="padding:12px;">Tiêu đề</th>
                            <th style="padding:12px; width:120px;">Danh mục</th>
                            <th style="padding:12px; width:120px;">Ngày đăng</th>
                            <th style="padding:12px; width:150px;">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody id="videosTableBody">
    `;
    
    if (videos.length === 0) {
        html += `<tr><td colspan="6" style="text-align:center; padding:40px; color:#999;">Chưa có video nào</td></tr>`;
    } else {
        for (let i = 0; i < videos.length; i++) {
            const v = videos[i];
            const youtubeId = getYouTubeId(v.url) || v.youtubeId;
            const thumbUrl = v.thumbnail || `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
            
            html += `
                <tr id="video-row-${v.id}" style="border-bottom:1px solid #eef2f6;">
                    <td style="padding:12px;">${i+1}</td>
                    <td style="padding:12px;"><img src="${thumbUrl}" style="width:80px; height:50px; object-fit:cover; border-radius:6px;" onerror="this.src='https://via.placeholder.com/80x50?text=Video'"></td>
                    <td style="padding:12px;"><strong>${escapeHtml(v.title)}</strong><br><small style="color:#888;">${escapeHtml(v.description?.substring(0,60)||'')}</small></td>
                    <td style="padding:12px;"><span style="padding:4px 10px;border-radius:20px;font-size:12px;background:#f0f2f5;">${getCategoryName(v.category)}</span></td>
                    <td style="padding:12px;">${formatDate(v.createdAt)}</td>
                    <td style="padding:12px;">
                        <button class="btn-sm btn-edit" onclick="window.showVideoEditForm('${v.id}')" style="background:#ffc107;color:#333;border:none;padding:5px 12px;border-radius:4px;cursor:pointer;margin-right:5px;">Sửa</button>
                        <button class="btn-sm btn-delete" onclick="window.deleteVideoItem('${v.id}')" style="background:#dc3545;color:white;border:none;padding:5px 12px;border-radius:4px;cursor:pointer;">Xóa</button>
                    </td>
                </tr>
                <tr id="video-edit-row-${v.id}" style="display:none; background:#f9f9f9;">
                    <td colspan="6" style="padding:20px;">
                        <div style="background:white; padding:20px; border-radius:8px; border:1px solid #ddd;">
                            <h4 style="margin:0 0 15px 0;">✏️ Chỉnh sửa video</h4>
                            <div style="margin-bottom:15px;"><label>Tiêu đề</label><input type="text" id="edit-video-title-${v.id}" value="${escapeHtml(v.title)}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;"></div>
                            <div style="margin-bottom:15px;"><label>Link YouTube</label><input type="text" id="edit-video-url-${v.id}" value="${escapeHtml(v.url)}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;"></div>
                            <div style="margin-bottom:15px;"><label>Danh mục</label><select id="edit-video-cat-${v.id}" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;">
                                <option value="bong-da" ${v.category==='bong-da'?'selected':''}>Bóng đá</option>
                                <option value="bong-ro" ${v.category==='bong-ro'?'selected':''}>Bóng rổ</option>
                                <option value="tennis" ${v.category==='tennis'?'selected':''}>Tennis</option>
                                <option value="khac" ${v.category==='khac'?'selected':''}>Thể thao khác</option>
                            </select></div>
                            <div style="margin-bottom:15px;"><label>Mô tả</label><textarea id="edit-video-desc-${v.id}" rows="3" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;">${escapeHtml(v.description||'')}</textarea></div>
                            <div style="margin-bottom:15px;"><label>Ảnh thumbnail</label><input type="file" id="edit-video-thumb-${v.id}" accept="image/*">${v.thumbnail ? `<div style="margin-top:10px;"><img src="${v.thumbnail}" style="width:80px; height:50px; object-fit:cover; border-radius:4px;"><span style="margin-left:10px;">Ảnh hiện tại</span></div>` : ''}</div>
                            <div style="display:flex; gap:10px; justify-content:flex-end;">
                                <button onclick="window.updateVideoItem('${v.id}')" style="background:#28a745; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">💾 Lưu</button>
                                <button onclick="window.hideVideoEditForm('${v.id}')" style="background:#6c757d; color:white; border:none; padding:8px 20px; border-radius:4px; cursor:pointer;">❌ Hủy</button>
                            </div>
                        </div>
                    </td>
                </tr>
            `;
        }
    }
    
    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
    
    // Preview thumbnail khi thêm mới
    const thumbInput = document.getElementById('videoThumb');
    const thumbPreview = document.getElementById('thumbPreview');
    if (thumbInput) {
        thumbInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => { thumbPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:120px; border-radius:6px;">`; };
                reader.readAsDataURL(file);
            } else { thumbPreview.innerHTML = ''; }
        });
    }
    
    // Xử lý thêm video
    const addForm = document.getElementById('addVideoForm');
    if (addForm) {
        addForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = document.getElementById('videoTitle').value;
            const url = document.getElementById('videoUrl').value;
            const category = document.getElementById('videoCategory').value;
            const description = document.getElementById('videoDescription').value;
            const thumbFile = document.getElementById('videoThumb').files[0];
            const submitBtn = document.getElementById('submitVideoBtn');
            
            if (!title || !url) {
                showVideoMessage('Vui lòng nhập tiêu đề và link YouTube!', 'error');
                return;
            }
            
            const youtubeId = getYouTubeId(url);
            if (!youtubeId) {
                showVideoMessage('Link YouTube không hợp lệ!', 'error');
                return;
            }
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = 'Đang xử lý...';
            
            try {
                let thumbnail = '';
                if (thumbFile) {
                    const uploadResult = await uploadImage(thumbFile, 'videos');
                    if (uploadResult.success) thumbnail = uploadResult.url;
                } else {
                    thumbnail = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
                }
                
                await addVideo({
                    title: title,
                    url: url,
                    youtubeId: youtubeId,
                    category: category,
                    description: description,
                    thumbnail: thumbnail,
                    author: auth.currentUser?.email,
                    views: 0
                });
                
                showVideoMessage('✅ Thêm video thành công!', 'success');
                addForm.reset();
                thumbPreview.innerHTML = '';
                setTimeout(() => loadVideosList(container), 1000);
            } catch (error) {
                showVideoMessage('Lỗi: ' + error.message, 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '➕ Thêm video';
            }
        });
    }
    
    // Các hàm xử lý sửa/xóa video
    window.showVideoEditForm = (id) => {
        document.getElementById(`video-row-${id}`).style.display = 'none';
        document.getElementById(`video-edit-row-${id}`).style.display = 'table-row';
    };
    
    window.hideVideoEditForm = (id) => {
        document.getElementById(`video-row-${id}`).style.display = 'table-row';
        document.getElementById(`video-edit-row-${id}`).style.display = 'none';
    };
    
    window.updateVideoItem = async (id) => {
        const title = document.getElementById(`edit-video-title-${id}`).value;
        const url = document.getElementById(`edit-video-url-${id}`).value;
        const category = document.getElementById(`edit-video-cat-${id}`).value;
        const description = document.getElementById(`edit-video-desc-${id}`).value;
        const thumbFile = document.getElementById(`edit-video-thumb-${id}`)?.files[0];
        
        if (!title || !url) {
            showVideoMessage('Vui lòng nhập đầy đủ thông tin!', 'error');
            return;
        }
        
        const youtubeId = getYouTubeId(url);
        if (!youtubeId) {
            showVideoMessage('Link YouTube không hợp lệ!', 'error');
            return;
        }
        
        try {
            let thumbnail = null;
            if (thumbFile) {
                const uploadResult = await uploadImage(thumbFile, 'videos');
                if (uploadResult.success) thumbnail = uploadResult.url;
                else { showVideoMessage('Lỗi upload ảnh!', 'error'); return; }
            }
            
            const updateData = { title, url, youtubeId, category, description };
            if (thumbnail) updateData.thumbnail = thumbnail;
            
            await updateVideo(id, updateData);
            showVideoMessage('Cập nhật video thành công!', 'success');
            window.hideVideoEditForm(id);
            setTimeout(() => loadVideosList(container), 500);
        } catch (error) {
            showVideoMessage('Lỗi: ' + error.message, 'error');
        }
    };
    
    window.deleteVideoItem = async (id) => {
        if (confirm('Bạn có chắc chắn muốn xóa video này?')) {
            try {
                await deleteVideo(id);
                showVideoMessage('Đã xóa video!', 'success');
                setTimeout(() => loadVideosList(container), 500);
            } catch (error) {
                showVideoMessage('Lỗi: ' + error.message, 'error');
            }
        }
    };
}

function showVideoMessage(text, type) {
    const msgDiv = document.getElementById('videoMessage');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

// ========== QUẢN LÝ BẢNG XẾP HẠNG ==========

// Danh sách giải đấu
const leaguesList = [
    { id: 'premier-league', name: 'Ngoại hạng Anh', icon: '⚽', country: 'Anh' },
    { id: 'la-liga', name: 'La Liga', icon: '🇪🇸', country: 'Tây Ban Nha' },
    { id: 'serie-a', name: 'Serie A', icon: '🇮🇹', country: 'Ý' },
    { id: 'bundesliga', name: 'Bundesliga', icon: '🇩🇪', country: 'Đức' },
    { id: 'ligue-1', name: 'Ligue 1', icon: '🇫🇷', country: 'Pháp' },
    { id: 'v-league', name: 'V-League', icon: '🇻🇳', country: 'Việt Nam' },
    { id: 'nba', name: 'NBA', icon: '🏀', country: 'USA' }
];

// Lấy bảng xếp hạng từ Firestore
async function getRankingFromFirestore(leagueId) {
    try {
        const rankingRef = doc(db, "rankings", leagueId);
        const snapshot = await getDoc(rankingRef);
        if (snapshot.exists()) {
            return snapshot.data();
        }
        return null;
    } catch (error) {
        console.error("Lỗi lấy ranking:", error);
        return null;
    }
}

// Lưu bảng xếp hạng
async function saveRankingToFirestore(leagueId, rankingData) {
    try {
        const rankingRef = doc(db, "rankings", leagueId);
        await setDoc(rankingRef, {
            ...rankingData,
            updatedAt: new Date().toISOString()
        }, { merge: true });
        return { success: true };
    } catch (error) {
        console.error("Lỗi lưu ranking:", error);
        return { success: false, error: error.message };
    }
}

// Load danh sách giải đấu
async function loadRankingsList(container) {
    let html = `
        <div class="admin-card">
            <div class="card-header"><h3>🏆 Quản lý bảng xếp hạng</h3></div>
            <div style="padding: 20px;">
                <p style="margin-bottom: 15px; color: #666;">Chọn giải đấu để chỉnh sửa bảng xếp hạng</p>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 15px;">
    `;
    
    for (const league of leaguesList) {
        const ranking = await getRankingFromFirestore(league.id);
        const teamCount = ranking?.teams?.length || 0;
        html += `
            <div style="background: #f8f9fa; border-radius: 8px; padding: 15px; text-align: center;">
                <div style="font-size: 30px; margin-bottom: 10px;">${league.icon}</div>
                <div style="font-weight: 600;">${league.name}</div>
                <div style="font-size: 12px; color: #888; margin: 5px 0;">${league.country}</div>
                <div style="font-size: 12px; color: #e94560; margin-bottom: 10px;">${teamCount} đội</div>
                <button onclick="window.editRanking('${league.id}', '${league.name}')" class="btn-primary" style="padding: 6px 12px; font-size: 12px;">✏️ Chỉnh sửa</button>
            </div>
        `;
    }
    
    html += `</div></div></div><div id="rankingMessage" class="message"></div>`;
    container.innerHTML = html;
    
    window.editRanking = async (leagueId, leagueName) => {
        const ranking = await getRankingFromFirestore(leagueId);
        const teams = ranking?.teams || [];
        
        let teamsHtml = '';
        for (let i = 0; i < Math.max(teams.length, 20); i++) {
            const team = teams[i] || { rank: i+1, name: '', played: 0, won: 0, drawn: 0, lost: 0, gd: 0, points: 0 };
            teamsHtml += `
                <tr>
                    <td><input type="number" id="rank-${i}" value="${team.rank || i+1}" style="width: 50px;"></td>
                    <td><input type="text" id="name-${i}" value="${escapeHtml(team.name || '')}" placeholder="Tên đội" style="width: 150px;"></td>
                    <td><input type="number" id="played-${i}" value="${team.played || 0}" style="width: 60px;"></td>
                    <td><input type="number" id="won-${i}" value="${team.won || 0}" style="width: 60px;"></td>
                    <td><input type="number" id="drawn-${i}" value="${team.drawn || 0}" style="width: 60px;"></td>
                    <td><input type="number" id="lost-${i}" value="${team.lost || 0}" style="width: 60px;"></td>
                    <td><input type="number" id="gd-${i}" value="${team.gd || 0}" style="width: 60px;"></td>
                    <td><input type="number" id="points-${i}" value="${team.points || 0}" style="width: 60px;"></td>
                </tr>
            `;
        }
        
        const modalHtml = `
            <div id="rankingModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center;">
                <div style="background: white; border-radius: 12px; width: 90%; max-width: 1200px; max-height: 80vh; overflow: auto; padding: 20px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
                        <h3>✏️ Chỉnh sửa bảng xếp hạng - ${leagueName}</h3>
                        <button onclick="closeRankingModal()" style="background: none; border: none; font-size: 24px; cursor: pointer;">&times;</button>
                    </div>
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background: #f8f9fa;">
                                    <th>#</th><th>Đội bóng</th><th>Trận</th><th>Thắng</th><th>Hòa</th><th>Thua</th><th>+/-</th><th>Điểm</th>
                                </tr>
                            </thead>
                            <tbody id="rankingTeamsBody">
                                ${teamsHtml}
                            </tbody>
                        </table>
                    </div>
                    <div style="margin-top: 20px; display: flex; gap: 10px; justify-content: flex-end;">
                        <button onclick="addTeamRow()" class="btn-primary" style="background: #28a745;">+ Thêm đội</button>
                        <button onclick="saveRanking('${leagueId}')" class="btn-primary">💾 Lưu bảng xếp hạng</button>
                        <button onclick="closeRankingModal()" class="btn-cancel">❌ Đóng</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        window.closeRankingModal = () => {
            document.getElementById('rankingModal')?.remove();
        };
        
        window.addTeamRow = () => {
            const tbody = document.getElementById('rankingTeamsBody');
            const rowCount = tbody.children.length;
            const newRow = `
                <tr>
                    <td><input type="number" id="rank-${rowCount}" value="${rowCount+1}" style="width: 50px;"></td>
                    <td><input type="text" id="name-${rowCount}" placeholder="Tên đội" style="width: 150px;"></td>
                    <td><input type="number" id="played-${rowCount}" value="0" style="width: 60px;"></td>
                    <td><input type="number" id="won-${rowCount}" value="0" style="width: 60px;"></td>
                    <td><input type="number" id="drawn-${rowCount}" value="0" style="width: 60px;"></td>
                    <td><input type="number" id="lost-${rowCount}" value="0" style="width: 60px;"></td>
                    <td><input type="number" id="gd-${rowCount}" value="0" style="width: 60px;"></td>
                    <td><input type="number" id="points-${rowCount}" value="0" style="width: 60px;"></td>
                </tr>
            `;
            tbody.insertAdjacentHTML('beforeend', newRow);
        };
        
        window.saveRanking = async (leagueId) => {
            const tbody = document.getElementById('rankingTeamsBody');
            const rows = tbody.children;
            const teams = [];
            
            for (let i = 0; i < rows.length; i++) {
                const name = document.getElementById(`name-${i}`)?.value;
                if (name && name.trim() !== '') {
                    teams.push({
                        rank: parseInt(document.getElementById(`rank-${i}`)?.value) || i+1,
                        name: name,
                        played: parseInt(document.getElementById(`played-${i}`)?.value) || 0,
                        won: parseInt(document.getElementById(`won-${i}`)?.value) || 0,
                        drawn: parseInt(document.getElementById(`drawn-${i}`)?.value) || 0,
                        lost: parseInt(document.getElementById(`lost-${i}`)?.value) || 0,
                        gd: parseInt(document.getElementById(`gd-${i}`)?.value) || 0,
                        points: parseInt(document.getElementById(`points-${i}`)?.value) || 0
                    });
                }
            }
            
            teams.sort((a, b) => a.rank - b.rank);
            
            const result = await saveRankingToFirestore(leagueId, { teams: teams });
            if (result.success) {
                showRankingMessage('✅ Lưu bảng xếp hạng thành công!', 'success');
                setTimeout(() => closeRankingModal(), 1500);
            } else {
                showRankingMessage('❌ Lỗi: ' + result.error, 'error');
            }
        };
    };
}

function showRankingMessage(text, type) {
    const msgDiv = document.getElementById('rankingMessage');
    if (msgDiv) {
        msgDiv.textContent = text;
        msgDiv.className = `message show ${type}`;
        setTimeout(() => msgDiv.classList.remove('show'), 3000);
    }
}

// ========== MENU CLICK ==========
document.querySelectorAll('.admin-menu li').forEach(item => {
    item.addEventListener('click', () => {
        document.querySelectorAll('.admin-menu li').forEach(li => li.classList.remove('active'));
        item.classList.add('active');
        const page = item.dataset.page;
        if (page) window.loadPage(page);
    });
});