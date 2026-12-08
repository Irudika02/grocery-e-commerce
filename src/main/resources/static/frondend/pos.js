const API_BASE = 'http://localhost:8081/api';
let cart = [];
let products = [];

document.addEventListener("DOMContentLoaded", function () {
    loadPosProducts();
});

function loadPosProducts() {
    fetch(`${API_BASE}/products`)
        .then(res => res.json())
        .then(data => {
            products = data;
            renderPosGrid(products);
        })
        .catch(err => console.error('Error loading POS products:', err));
}

function renderPosGrid(prodList) {
    const grid = document.getElementById('posProductGrid');
    if(!grid) return;
    grid.innerHTML = '';

    if(prodList.length === 0) {
        grid.innerHTML = '<p class="text-muted">No products available.</p>';
        return;
    }

    prodList.forEach(p => {
        const stockBadge = p.stockQuantity <= 5 ?
            `<span class="badge bg-danger">Low Stock: ${p.stockQuantity}</span>` :
            `<span class="badge bg-info text-dark">Stock: ${p.stockQuantity}</span>`;

        grid.innerHTML += `
<div class="col-md-6">
<div class="card h-100 shadow-sm">
<div class="card-body">
<h6 class="card-title fw-bold">${p.name}</h6>
<p class="card-text text-success fw-bold mb-1">Rs. ${parseFloat(p.sellingPrice).toFixed(2)}</p>
<div>${stockBadge}</div>
<button class="btn btn-sm btn-primary mt-2 w-100" onclick="addToCart(${p.id})">Add to Cart</button>
</div>
</div>
</div>
`;
    });
}

function filterPosProducts() {
    const query = document.getElementById('posSearchInput').value.toLowerCase();
    const filtered = products.filter(p => p.name.toLowerCase().includes(query));
    renderPosGrid(filtered);
}
document.addEventListener("DOMContentLoaded", function () {
    const searchInput = document.getElementById("posSearchInput");
    if (searchInput) {
        searchInput.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                console.log("key pressed:",e.key);
                e.preventDefault();
                const code = searchInput.value.trim().toLowerCase();
                if (!code) return;

                const match = products.find(p =>
                    (p.itemCode && String(p.itemCode).toLowerCase() === code) ||
                    String(p.id) === code
                );

                if (match) {
                    addToCart(match.id);
                    searchInput.value = "";
                    filterPosProducts();
                } else {
                    alert("Item code / Barcode හමුවුණේ නැහැ!");
                }
            }
        });
    }
});

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if(!product) return;

    if(product.stockQuantity <= 0) {
        alert("Sorry, this item is out of stock!");
        return;
    }

    const existingIndex = cart.findIndex(item => item.product.id === productId);

    if(existingIndex > -1){
        if(cart[existingIndex].quantity < product.stockQuantity){
            cart[existingIndex].quantity += 1;
        } else {
            alert("Cannot add more, limited stock available!");
        }
    } else {
        cart.push({ product: product, quantity: 1 });
    }

    renderCart();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    renderCart();
}

function updateQuantity(index, newQty) {
    const qty = parseInt(newQty);
    if(isNaN(qty) || qty <= 0) {
        removeFromCart(index);
        return;
    }

    if(qty <= cart[index].product.stockQuantity){
        cart[index].quantity = qty;
    } else {
        alert("Requested quantity exceeds available stock!");
        cart[index].quantity = cart[index].product.stockQuantity;
    }
    renderCart();
}

function renderCart() {
    const tbody = document.getElementById('cartTableBody');
    if(!tbody) return;
    tbody.innerHTML = '';

    if(cart.length === 0){
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Cart is empty</td></tr>';
        document.getElementById('cartTotalDisplay').innerText = "Rs. 0.00";
        return;
    }

    let total = 0;
    cart.forEach((item, index) => {
        const subtotal = item.product.sellingPrice * item.quantity;
        total += subtotal;

        tbody.innerHTML += `
<tr>
<td>${item.product.name}</td>
<td>Rs. ${parseFloat(item.product.sellingPrice).toFixed(2)}</td>
<td>
<input type="number" class="form-control form-control-sm" value="${item.quantity}" min="1" max="${item.product.stockQuantity}" onchange="updateQuantity(${index}, this.value)">
</td>
<td>Rs. ${subtotal.toFixed(2)}</td>
<td><button class="btn btn-sm btn-danger" onclick="removeFromCart(${index})">X</button></td>
</tr>
`;
    });

    document.getElementById('cartTotalDisplay').innerText = "Rs. " + total.toFixed(2);
}

function clearCart() {
    cart = [];
    renderCart();
}

function prepareReceiptPreview() {
    if(cart.length === 0) {
        alert("Cart is empty. Add items first!");
        return;
    }

    const custName = document.getElementById('customerNameInput').value.trim() || 'Walk-in Customer';
    const billNo = Math.floor(1000 + Math.random() * 9000);
    const dateStr = new Date().toLocaleString();

    document.getElementById('recBillNo').innerText = billNo;
    document.getElementById('recDate').innerText = dateStr;
    document.getElementById('recCustomer').innerText = custName;

    const itemsContainer = document.getElementById('recItems');
    itemsContainer.innerHTML = '';

    let totalAmount = 0;
    let totalCost = 0;
    let totalProfit = 0;

    let orderItemsPayload = [];

    cart.forEach(item => {
        const lineTotal = item.product.sellingPrice * item.quantity;
        const lineCost = (item.product.buyingPrice || 0) * item.quantity;
        const lineProfit = lineTotal - lineCost;

        totalAmount += lineTotal;
        totalCost += lineCost;
        totalProfit += lineProfit;

        orderItemsPayload.push({
            product: { id: item.product.id },
            productName: item.product.name,
            quantity: item.quantity,
            price: item.product.sellingPrice,
            subtotal: lineTotal
        });

        itemsContainer.innerHTML += `
<tr>
<td class="qty">${item.quantity}x</td>
<td class="desc">${item.product.name}</td>
<td class="price">Rs. ${lineTotal.toFixed(2)}</td>
</tr>
`;
    });

    document.getElementById('recSubtotal').innerText = totalAmount.toFixed(2);
    document.getElementById('recTotal').innerText = totalAmount.toFixed(2);

    const orderPayload = {
        customerName: custName,
        totalCost: totalCost,
        totalPrice: totalAmount,
        totalProfit: totalProfit,
        orderItems: orderItemsPayload
    };

    saveOrderToBackend(orderPayload);
}

function saveOrderToBackend(orderPayload) {
    fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload)
    })
        .then(res => {
            if(!res.ok) throw new Error("Failed to save order");
            return res.json();
        })
        .then(savedOrder => {
            console.log("Order saved successfully:", savedOrder);
            alert("Bill generated and saved!");
        })
        .catch(err => {
            console.error("Error saving order:", err);
            alert("Could not save order to database.");
        });
}

function printReceipt() {
    prepareReceiptPreview();
    setTimeout(() => {
        window.print();
    }, 500);
}

