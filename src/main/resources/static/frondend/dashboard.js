const API_BASE = 'http://localhost:8081/api';
let allOrders = [];
let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
    refreshDashboard();
});

function refreshDashboard() {
    loadCategories();
    loadProducts();
    loadOrderHistory();
}

function loadCategories() {
    fetch(`${API_BASE}/categories`)
        .then(res => res.json())
        .then(categories => {
            ['productCategory', 'editProductCategory'].forEach(id => {
                const select = document.getElementById(id);
                if (!select) return;
                select.innerHTML = '<option value="">-- Select Category --</option>';
                categories.forEach(cat => select.innerHTML += `<option value="${cat.id}">${cat.name}</option>`);
            });
        }).catch(err => console.error('Error loading categories:', err));
}

function saveCategory() {
    const input = document.getElementById('newCategoryName');
    const name = input ? input.value.trim() : '';
    if (!name) { alert("Enter category name!"); return; }

    fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
    }).then(() => {
        alert("Category added!");
        input.value = '';
        loadCategories();
    }).catch(err => console.error('Error saving category:', err));
}

function loadProducts() {
    fetch(`${API_BASE}/products`)
        .then(res => res.json())
        .then(products => {
            allProducts = products || [];
            renderProducts(allProducts);
        }).catch(err => console.error('Error loading products:', err));
}

function renderProducts(products) {
    const tbody = document.getElementById('productTableBody');
    if (!tbody) return;
    tbody.innerHTML = products.length === 0 ? '<tr><td colspan="8" class="text-center">No products found.</td></tr>' : '';

    products.forEach(prod => {
        const stock = prod.stockQuantity ?? 0;
        const isLowStock = stock <= 5;
        const categoryName = prod.category?.name || 'Uncategorized';
        const categoryId = prod.category?.id || '';
        const weight = prod.weight ?? 0;

        tbody.innerHTML += `
<tr class="${isLowStock ? 'table-danger' : ''}">
<td class="fw-bold">#${prod.id}</td>
<td>${prod.name} ${isLowStock ? '<span class="badge bg-danger">🚨 Low Stock!</span>' : ''}</td>
<td>${categoryName}</td>
<td>${weight}</td>
<td>Rs. ${Number(prod.buyingPrice || 0).toFixed(2)}</td>
<td class="text-success fw-bold">Rs. ${Number(prod.sellingPrice || 0).toFixed(2)}</td>
<td><span class="badge ${isLowStock ? 'bg-danger' : 'bg-info text-dark'}">${stock}</span></td>
<td>
<button class="btn btn-sm btn-outline-warning" onclick="openEditModal(${prod.id}, '${escapeQuotes(prod.name)}', ${weight}, ${prod.buyingPrice}, ${prod.sellingPrice}, ${stock}, '${categoryId}')">✏️ Edit</button>
<button class="btn btn-sm btn-outline-danger" onclick="deleteProduct(${prod.id})">🗑️ Delete</button>
</td>
</tr>
`;
    });
}

function saveProduct() {
    const name = document.getElementById('productName').value.trim();
    const itemCode = document.getElementById('productItemCode') ? document.getElementById('productItemCode').value.trim() : '';
    const categoryId = document.getElementById('productCategory').value;
    const weight = parseFloat(document.getElementById('productWeight').value);
    const buyingPrice = parseFloat(document.getElementById('buyingPrice').value);
    const sellingPrice = parseFloat(document.getElementById('sellingPrice').value);
    const stockQuantity = parseInt(document.getElementById('stockQuantity').value, 10);

    if (!name || !categoryId || isNaN(weight) || isNaN(buyingPrice) || isNaN(sellingPrice) || isNaN(stockQuantity)) {
        alert("Fill all fields properly!");
        return;
    }

    const payload = { name, itemCode, weight, buyingPrice,costPrice:buyingPrice, sellingPrice, stockQuantity, category: { id: Number(categoryId) } };

    fetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    }).then(res => {
        if (!res.ok) throw new Error("Failed to save product: " + res.status);
        return res.json();
    }).then(() => {
        alert("Product added successfully!");
        document.getElementById('productForm').reset();
        loadProducts();
    }).catch(err => {
        console.error('Error saving product:', err);
        alert("Error saving product! Console බලන්න.");
    });
}


function openEditModal(id, name, weight, buyingPrice, sellingPrice, stockQuantity, categoryId) {
    document.getElementById('editProductId').value = id;
    document.getElementById('editProductName').value = name;
    document.getElementById('editProductWeight').value = weight;
    document.getElementById('editBuyingPrice').value = buyingPrice;
    document.getElementById('editSellingPrice').value = sellingPrice;
    document.getElementById('editStockQuantity').value = stockQuantity;
    const catSelect = document.getElementById('editProductCategory');
    if (catSelect) catSelect.value = categoryId;
    new bootstrap.Modal(document.getElementById('editProductModal')).show();
}

function updateProduct() {
    const id = document.getElementById('editProductId').value;
    const payload = {
        name: document.getElementById('editProductName').value.trim(),
        weight: parseFloat(document.getElementById('editProductWeight').value),
        buyingPrice: parseFloat(document.getElementById('editBuyingPrice').value),
        sellingPrice: parseFloat(document.getElementById('editSellingPrice').value),
        stockQuantity: parseInt(document.getElementById('editStockQuantity').value, 10),
        category: { id: Number(document.getElementById('editProductCategory').value) }
    };

    fetch(`${API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    }).then(() => {
        alert("Product updated!");
        bootstrap.Modal.getInstance(document.getElementById('editProductModal')).hide();
        loadProducts();
    }).catch(err => console.error('Error updating product:', err));
}

function deleteProduct(productId) {
    if (!confirm("Delete this product?")) return;
    fetch(`${API_BASE}/products/${productId}`, { method: 'DELETE' })
        .then(() => loadProducts())
        .catch(err => console.error('Error deleting product:', err));
}

function loadOrderHistory() {
    fetch(`${API_BASE}/orders`)
        .then(res => res.json())
        .then(orders => {
            allOrders = (orders || []).sort((a, b) => b.id - a.id);
            updateDailyFinancials(allOrders);
            renderOrderHistory(allOrders);
        }).catch(err => console.error('Error loading orders:', err));
}

function updateDailyFinancials(orders) {
    const todayStr = new Date().toISOString().split('T')[0];
    let dailyRevenue = 0;
    let dailyProfit = 0;
    let dailyCost = 0;

    orders.forEach(o => {
        const orderDateStr = o.orderDate ? new Date(o.orderDate).toISOString().split('T')[0] : '';
        if (orderDateStr === todayStr) {
            dailyRevenue += Number(o.totalPrice || 0);
            dailyProfit += Number(o.totalProfit || 0);
            dailyCost += Number(o.totalCost || 0);
        }
    });

    document.getElementById('totalOrdersCount').innerText = orders.length;
    document.getElementById('dailyRevenueAmount').innerText = `Rs. ${dailyRevenue.toFixed(2)}`;
    document.getElementById('dailyProfitAmount').innerText = `Rs. ${dailyProfit.toFixed(2)}`;
    document.getElementById('dailyCostAmount').innerText = `Rs. ${dailyCost.toFixed(2)}`;
}

function renderOrderHistory(orders) {
    const tbody = document.getElementById('orderHistoryTableBody');
    if (!tbody) return;
    tbody.innerHTML = orders.length === 0 ? '<tr><td colspan="6" class="text-center">No orders found.</td></tr>' : '';

    orders.forEach(order => {
        const formattedDate = order.orderDate ? new Date(order.orderDate).toLocaleString() : 'N/A';
        tbody.innerHTML += `
<tr>
<td class="fw-bold">#${order.id}</td>
<td>${order.customerName || 'Walk-in Customer'}</td>
<td>${formattedDate}</td>
<td class="text-success fw-bold">Rs. ${Number(order.totalPrice || 0).toFixed(2)}</td>
<td class="text-primary fw-bold">Rs. ${Number(order.totalProfit || 0).toFixed(2)}</td>
<td><button class="btn btn-sm btn-outline-primary" onclick="viewOrderDetails(${order.id})">👁️ View Bill</button></td>
</tr>
`;
    });
}

function filterOrders() {
    const query = (document.getElementById('orderSearchInput').value || '').toLowerCase().trim();
    const filtered = allOrders.filter(o => String(o.id).includes(query) || (o.customerName || '').toLowerCase().includes(query));
    renderOrderHistory(filtered);
}

function viewOrderDetails(orderId) {
    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;

    const formattedDate = order.orderDate ? new Date(order.orderDate).toLocaleString() : 'N/A';

    let itemsHtml = '<ul class="list-group mb-3">';
    if (order.orderItems && order.orderItems.length > 0) {
        order.orderItems.forEach(item => {
            itemsHtml += `<li class="list-group-item d-flex justify-content-between">
<span>${item.productName || 'Product'} (x${item.quantity})</span>
<span>Rs. ${Number(item.subtotal || 0).toFixed(2)}</span>
</li>`;
        });
    } else {
        itemsHtml += `<li class="list-group-item">No item details recorded.</li>`;
    }
    itemsHtml += '</ul>';

    document.getElementById('orderModalBody').innerHTML = `
<div class="border p-3 rounded bg-light">
<h5 class="text-center fw-bold mb-3">BILL COPY</h5>
<p class="mb-1"><strong>Order ID:</strong> #${order.id}</p>
<p class="mb-1"><strong>Customer:</strong> ${order.customerName || 'Walk-in Customer'}</p>
<p class="mb-3"><strong>Date & Time:</strong> ${formattedDate}</p>
<hr>
<p class="fw-bold">Items Purchased:</p>
${itemsHtml}
<hr>
<div class="text-end">
<p class="mb-1 text-secondary">Total Cost: Rs. ${Number(order.totalCost || 0).toFixed(2)}</p>
<p class="mb-1 text-primary">Total Profit: Rs. ${Number(order.totalProfit || 0).toFixed(2)}</p>
<h4 class="text-success fw-bold">Grand Total: Rs. ${Number(order.totalPrice || 0).toFixed(2)}</h4>
</div>
</div>
`;

    new bootstrap.Modal(document.getElementById('orderDetailsModal')).show();
}

function escapeQuotes(str) {
    return String(str || '').replace(/'/g, "\\'");
}
