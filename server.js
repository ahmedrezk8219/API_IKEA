const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json()); // ضروري لاستقبال بيانات السلة والمفضلة

// --- إعداد المسارات ---
const IMAGES_DIR = path.join(__dirname, 'public', 'images');
const DATA_FILE = path.join(__dirname, 'all_products.json');
const CART_FILE = path.join(__dirname, 'cart.json');
const FAV_FILE = path.join(__dirname, 'favorites.json');

// تفعيل الوصول للصور
app.use('/images', express.static(IMAGES_DIR));

// دالة مساعدة لقراءة ملفات الـ JSON
const readJSON = (filePath) => {
    if (!fs.existsSync(filePath)) return [];
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
};

// ------------------- [1] عرض المنتجات مقسمة حسب الفئة -------------------
app.get('/api/products/categorized', (req, res) => {
    try {
        const productsData = readJSON(DATA_FILE);
        const baseUrl = `${req.protocol}://${req.get('host')}`;
        const folders = fs.readdirSync(IMAGES_DIR);

        const allProducts = folders.map(folderName => {
            const productPath = path.join(IMAGES_DIR, folderName);
            if (fs.lstatSync(productPath).isDirectory()) {
                const files = fs.readdirSync(productPath);
                const images = files
                    .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f))
                    .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}))
                    .map(f => `${baseUrl}/images/${folderName}/${f}`);

                const info = productsData.find(p => p.id.toString() === folderName);
                if (info) {
                    return {
                        id: folderName,
                        name: info.name,
                        typeName: info.typeName || "Other",
                        price: info.price,
                        rating: info.rating,
                        images: { main: images[0], gallery: images },
                        details: info.details
                    };
                }
            }
            return null;
        }).filter(p => p !== null);

        // عملية التقسيم (Categorization)
        const categorized = {};
        allProducts.forEach(product => {
            const category = product.typeName;
            if (!categorized[category]) categorized[category] = [];
            categorized[category].push(product);
        });

        res.json({ success: true, total_categories: Object.keys(categorized).length, data: categorized });
    } catch (e) {
        res.status(500).json({ success: false, message: "Error" });
    }
});

// ------------------- [2] نظام السلة (Add to Cart) -------------------
app.get('/api/cart', (req, res) => res.json(readJSON(CART_FILE)));

app.post('/api/cart', (req, res) => {
    const cart = readJSON(CART_FILE);
    const product = req.body;
    cart.push(product);
    fs.writeFileSync(CART_FILE, JSON.stringify(cart, null, 2));
    res.json({ success: true, message: "تمت الإضافة للسلة", count: cart.length });
});

app.delete('/api/cart/:id', (req, res) => {
    let cart = readJSON(CART_FILE);
    cart = cart.filter(p => p.id !== req.params.id);
    fs.writeFileSync(CART_FILE, JSON.stringify(cart, null, 2));
    res.json({ success: true, message: "تم الحذف من السلة" });
});

// ------------------- [3] نظام المفضلة (Favorites - Toggle) -------------------
app.get('/api/favorites', (req, res) => res.json(readJSON(FAV_FILE)));

app.post('/api/favorites', (req, res) => {
    let favs = readJSON(FAV_FILE);
    const product = req.body;
    const index = favs.findIndex(p => p.id === product.id);
    
    let status = "";
    if (index > -1) {
        favs.splice(index, 1); // حذف لو موجود
        status = "removed";
    } else {
        favs.push(product); // إضافة لو مش موجود
        status = "added";
    }
    fs.writeFileSync(FAV_FILE, JSON.stringify(favs, null, 2));
    res.json({ success: true, status: status, count: favs.length });
});

// ------------------- [4] تشغيل السيرفر -------------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`
    ✅ السيرفر شغال وجاهز!
    📂 المنتجات المقسمة: http://localhost:${PORT}/api/products/categorized
    🛒 السلة (GET/POST): http://localhost:${PORT}/api/cart
    ❤️ المفضلة (GET/POST): http://localhost:${PORT}/api/favorites
    `);
});