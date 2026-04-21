import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, getDocs, addDoc, deleteDoc, updateDoc, doc, orderBy, query, where, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getStorage, ref, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyDffskJlBaHD7ExltMtzGaz_seUB6B5Fok",
    authDomain: "web-the-thao-deploy.firebaseapp.com",
    projectId: "web-the-thao-deploy",
    storageBucket: "web-the-thao-deploy.firebasestorage.app",
    messagingSenderId: "630609952922",
    appId: "1:630609952922:web:dc296d574f7ac2a4be9f23",
    measurementId: "G-333RP7QBS0"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const NEWS_COLLECTION = "news";
export const COMMENTS_COLLECTION = "comments";
export const USERS_COLLECTION = "users";

export { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
};

export const ADMIN_EMAILS = [
    "admin@thethao.com",
    "kietle123vn@gmail.com"
];

export function isAdmin(user) {
    return user && ADMIN_EMAILS.includes(user.email);
}

// ========== NEWS FUNCTIONS ==========
export async function getAllNews() {
    try {
        const q = query(collection(db, NEWS_COLLECTION), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Lỗi lấy tin tức:", error);
        return [];
    }
}

export async function addNews(newsData) {
    try {
        return await addDoc(collection(db, NEWS_COLLECTION), {
            ...newsData,
            createdAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Lỗi thêm tin tức:", error);
        throw error;
    }
}

export async function updateNews(newsId, newsData) {
    try {
        const newsRef = doc(db, NEWS_COLLECTION, newsId);
        return await updateDoc(newsRef, {
            ...newsData,
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Lỗi cập nhật tin tức:", error);
        throw error;
    }
}

export async function deleteNews(newsId) {
    try {
        return await deleteDoc(doc(db, NEWS_COLLECTION, newsId));
    } catch (error) {
        console.error("Lỗi xóa tin tức:", error);
        throw error;
    }
}

// ========== COMMENT FUNCTIONS ==========
// Lấy bình luận theo bài viết - LẤY TẤT CẢ BÌNH LUẬN (kể cả pending)
export async function getCommentsByNews(newsId) {
    try {
        const q = query(
            collection(db, COMMENTS_COLLECTION),
            where("newsId", "==", newsId),
            orderBy("createdAt", "desc")
        );
        const snapshot = await getDocs(q);
        const comments = snapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data()
        }));
        console.log(`📝 Đã lấy ${comments.length} bình luận cho bài viết ${newsId}`);
        return comments;
    } catch (error) {
        console.error("Lỗi lấy bình luận:", error);
        return [];
    }
}

// Lấy bình luận đã được duyệt (cho hiển thị public)
export async function getApprovedCommentsByNews(newsId) {
    try {
        const q = query(
            collection(db, COMMENTS_COLLECTION),
            where("newsId", "==", newsId),
            where("status", "==", "approved"),
            orderBy("createdAt", "desc")
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data()
        }));
    } catch (error) {
        console.error("Lỗi lấy bình luận đã duyệt:", error);
        return [];
    }
}

// Thêm bình luận mới
export async function addComment(commentData) {
    try {
        return await addDoc(collection(db, COMMENTS_COLLECTION), {
            ...commentData,
            createdAt: new Date().toISOString(),
            status: "approved" // TỰ ĐỘNG DUYỆT
        });
    } catch (error) {
        console.error("Lỗi thêm bình luận:", error);
        throw error;
    }
}

// Cập nhật bình luận (duyệt, từ chối, phản hồi)
export async function updateComment(commentId, updateData) {
    try {
        const commentRef = doc(db, COMMENTS_COLLECTION, commentId);
        return await updateDoc(commentRef, updateData);
    } catch (error) {
        console.error("Lỗi cập nhật bình luận:", error);
        throw error;
    }
}

// Xóa bình luận
export async function deleteComment(commentId) {
    try {
        return await deleteDoc(doc(db, COMMENTS_COLLECTION, commentId));
    } catch (error) {
        console.error("Lỗi xóa bình luận:", error);
        throw error;
    }
}

// Lấy tất cả bình luận (cho admin)
export async function getAllComments() {
    try {
        const q = query(collection(db, COMMENTS_COLLECTION), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        const comments = snapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data()
        }));
        console.log("📋 Đã lấy được", comments.length, "bình luận từ Firestore");
        return comments;
    } catch (error) {
        console.error("Lỗi lấy tất cả bình luận:", error);
        return [];
    }
}

// Lấy số lượng bình luận chờ duyệt
export async function getPendingCommentsCount() {
    try {
        const q = query(collection(db, COMMENTS_COLLECTION), where("status", "==", "pending"));
        const snapshot = await getDocs(q);
        return snapshot.size;
    } catch (error) {
        console.error("Lỗi lấy số lượng bình luận chờ:", error);
        return 0;
    }
}

// ========== USER FUNCTIONS ==========
// Lấy tất cả người dùng
export async function getAllUsers() {
    try {
        const usersRef = collection(db, USERS_COLLECTION);
        const snapshot = await getDocs(usersRef);
        if (snapshot.empty) {
            return [
                { id: '1', email: 'admin@thethao.com', role: 'admin', status: 'active', displayName: 'Admin', createdAt: new Date().toISOString() },
                { id: '2', email: 'kietle123vn@gmail.com', role: 'admin', status: 'active', displayName: 'Kiet Le', createdAt: new Date().toISOString() }
            ];
        }
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Lỗi lấy users:", error);
        return [
            { email: 'admin@thethao.com', role: 'admin', status: 'active', displayName: 'Admin' },
            { email: 'kietle123vn@gmail.com', role: 'admin', status: 'active', displayName: 'Kiet Le' }
        ];
    }
}

// Lưu user khi đăng ký
export async function saveUser(user) {
    try {
        const userRef = doc(db, USERS_COLLECTION, user.uid);
        await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            role: ADMIN_EMAILS.includes(user.email) ? 'admin' : 'user',
            status: 'active',
            createdAt: new Date().toISOString()
        }, { merge: true });
        return { success: true };
    } catch (error) {
        console.error("Lỗi lưu user:", error);
        return { success: false, error: error.message };
    }
}

// Cập nhật role user
export async function updateUserRole(uid, newRole) {
    try {
        const userRef = doc(db, USERS_COLLECTION, uid);
        await updateDoc(userRef, { role: newRole, updatedAt: new Date().toISOString() });
        return { success: true };
    } catch (error) {
        console.error("Lỗi cập nhật role:", error);
        return { success: false, error: error.message };
    }
}

// Cập nhật trạng thái user (block/unblock)
export async function updateUserStatus(uid, status) {
    try {
        const userRef = doc(db, USERS_COLLECTION, uid);
        await updateDoc(userRef, { status: status, updatedAt: new Date().toISOString() });
        return { success: true };
    } catch (error) {
        console.error("Lỗi cập nhật status:", error);
        return { success: false, error: error.message };
    }
}

// ========== UPLOAD ẢNH - CHỈ DÙNG DATAURL ==========
export function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Hàm upload ảnh - chỉ dùng DataURL
export async function uploadImage(file, folder = "news") {
    try {
        if (!file) {
            return { success: false, error: "Vui lòng chọn file ảnh" };
        }
        
        if (file.size > 1.5 * 1024 * 1024) {
            return { success: false, error: "Ảnh quá lớn (tối đa 1.5MB)" };
        }
        
        const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return { success: false, error: "Định dạng không hỗ trợ" };
        }
        
        const dataUrl = await fileToDataURL(file);
        
        return { 
            success: true, 
            url: dataUrl,
            method: "dataurl"
        };
        
    } catch (error) {
        console.error("Lỗi xử lý ảnh:", error);
        return { 
            success: true, 
            url: `https://picsum.photos/400/300?random=${Date.now()}`,
            method: "placeholder"
        };
    }
}

export async function deleteImage(imageUrl) {
    try {
        if (imageUrl && imageUrl.startsWith('data:')) {
            return { success: true };
        }
        if (imageUrl && imageUrl.includes('picsum.photos')) {
            return { success: true };
        }
        return { success: true };
    } catch (error) {
        console.error("Lỗi xóa ảnh:", error);
        return { success: false };
    }
}

export function isValidImageUrl(url) {
    if (!url) return false;
    return url.startsWith('http') || url.startsWith('data:image');
}

// ========== VIEWS FUNCTIONS (RAW + UNIQUE VIEWS) ==========
import { getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Tăng lượt xem (cả raw và unique)
export async function incrementViews(newsId, sessionId = null) {
    try {
        const newsRef = doc(db, NEWS_COLLECTION, newsId);
        const newsDoc = await getDoc(newsRef);
        
        // Tạo hoặc lấy session ID từ localStorage
        if (!sessionId) {
            sessionId = localStorage.getItem('viewer_session_id');
            if (!sessionId) {
                sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                localStorage.setItem('viewer_session_id', sessionId);
            }
        }
        
        // Lấy danh sách unique viewers của bài viết
        const viewersRef = collection(db, NEWS_COLLECTION, newsId, "viewers");
        const viewerDoc = await getDoc(doc(viewersRef, sessionId));
        
        let isUnique = false;
        if (!viewerDoc.exists()) {
            // Lưu session ID vào subcollection
            await setDoc(doc(viewersRef, sessionId), {
                sessionId: sessionId,
                firstSeen: new Date().toISOString(),
                userAgent: navigator.userAgent
            });
            isUnique = true;
        }
        
        if (newsDoc.exists()) {
            const currentRawViews = newsDoc.data().rawViews || 0;
            const currentUniqueViews = newsDoc.data().uniqueViews || 0;
            
            await updateDoc(newsRef, { 
                rawViews: currentRawViews + 1,
                uniqueViews: isUnique ? currentUniqueViews + 1 : currentUniqueViews,
                lastViewedAt: new Date().toISOString()
            });
            
            console.log(`✅ Bài ${newsId}: Raw=${currentRawViews + 1}, Unique=${isUnique ? currentUniqueViews + 1 : currentUniqueViews}`);
            return { 
                success: true, 
                rawViews: currentRawViews + 1, 
                uniqueViews: isUnique ? currentUniqueViews + 1 : currentUniqueViews,
                isUnique: isUnique
            };
        }
        return { success: false, error: "Không tìm thấy bài viết" };
    } catch (error) {
        console.error("Lỗi tăng lượt xem:", error);
        return { success: false, error: error.message };
    }
}

// Lấy thống kê lượt xem tổng thể
export async function getViewsStats() {
    try {
        const snapshot = await getDocs(collection(db, NEWS_COLLECTION));
        let totalRawViews = 0;
        let totalUniqueViews = 0;
        
        snapshot.docs.forEach(doc => {
            totalRawViews += doc.data().rawViews || 0;
            totalUniqueViews += doc.data().uniqueViews || 0;
        });
        
        return { totalRawViews, totalUniqueViews };
    } catch (error) {
        console.error("Lỗi lấy thống kê views:", error);
        return { totalRawViews: 0, totalUniqueViews: 0 };
    }
}

// Lấy top bài viết theo raw views
export async function getTopRawViewedNews(limit = 5) {
    try {
        const q = query(collection(db, NEWS_COLLECTION), orderBy("rawViews", "desc"), limit(limit));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Lỗi lấy top bài viết:", error);
        return [];
    }
}

// Lấy top bài viết theo unique views
export async function getTopUniqueViewedNews(limit = 5) {
    try {
        const q = query(collection(db, NEWS_COLLECTION), orderBy("uniqueViews", "desc"), limit(limit));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Lỗi lấy top bài viết:", error);
        return [];
    }
}

// Reset session (dùng khi test)
export function resetViewerSession() {
    localStorage.removeItem('viewer_session_id');
    console.log("Đã reset session ID");
}

// ========== RANKINGS FUNCTIONS (BẢNG XẾP HẠNG) ==========

export const RANKINGS_COLLECTION = "rankings";

// Lấy tất cả bảng xếp hạng
export async function getAllRankings() {
    try {
        const snapshot = await getDocs(collection(db, RANKINGS_COLLECTION));
        const rankings = {};
        snapshot.forEach(doc => {
            rankings[doc.id] = { id: doc.id, ...doc.data() };
        });
        return rankings;
    } catch (error) {
        console.error("Lỗi lấy bảng xếp hạng:", error);
        return {};
    }
}

// Lấy bảng xếp hạng theo giải đấu
export async function getRankingByLeague(leagueId) {
    try {
        const rankingRef = doc(db, RANKINGS_COLLECTION, leagueId);
        const snapshot = await getDoc(rankingRef);
        if (snapshot.exists()) {
            return { id: snapshot.id, ...snapshot.data() };
        }
        return null;
    } catch (error) {
        console.error("Lỗi lấy bảng xếp hạng theo giải:", error);
        return null;
    }
}

// Lưu bảng xếp hạng (thêm mới hoặc cập nhật)
export async function saveRanking(leagueId, rankingData) {
    try {
        const rankingRef = doc(db, RANKINGS_COLLECTION, leagueId);
        await setDoc(rankingRef, {
            ...rankingData,
            updatedAt: new Date().toISOString()
        }, { merge: true });
        return { success: true };
    } catch (error) {
        console.error("Lỗi lưu bảng xếp hạng:", error);
        return { success: false, error: error.message };
    }
}

// Xóa bảng xếp hạng
export async function deleteRanking(leagueId) {
    try {
        await deleteDoc(doc(db, RANKINGS_COLLECTION, leagueId));
        return { success: true };
    } catch (error) {
        console.error("Lỗi xóa bảng xếp hạng:", error);
        return { success: false, error: error.message };
    }
}