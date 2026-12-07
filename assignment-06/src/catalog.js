export const products = [
  { id: 1, name: 'Lenovo IdeaPad', category: 'laptop', price: 45000, stock: 8, ram: '8GB' },
  { id: 2, name: 'ASUS Vivobook', category: 'laptop', price: 55000, stock: 5, ram: '16GB' },
  { id: 3, name: 'MacBook Air', category: 'laptop', price: 90000, stock: 3, ram: '16GB' },
  { id: 4, name: 'Dell Inspiron', category: 'laptop', price: 60000, stock: 0, ram: '16GB' },
  { id: 5, name: 'Logitech Mouse', category: 'accessories', price: 1500, stock: 20 },
  { id: 6, name: 'Mechanical Keyboard', category: 'accessories', price: 3500, stock: 12 },
];

function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function ramGB(product) {
  if (!product.ram) return null;
  const value = Number.parseInt(product.ram, 10);
  return Number.isFinite(value) ? value : null;
}

export function searchProduct(productName) {
  const query = normalize(productName);
  if (!query) return null;

  return (
    products.find((product) => product.name.toLowerCase() === query) ??
    products.find((product) => product.name.toLowerCase().includes(query)) ??
    products.find((product) => query.includes(product.name.toLowerCase())) ??
    null
  );
}

export function filterProducts({ category, maxPrice, minRamGB }) {
  const wanted = normalize(category);

  return products.filter((product) => {
    if (product.category !== wanted) return false;
    if (maxPrice !== undefined && product.price > maxPrice) return false;
    if (minRamGB !== undefined) {
      const ram = ramGB(product);
      if (ram === null || ram < minRamGB) return false;
    }
    return true;
  });
}

export function checkStock(productName) {
  const product = searchProduct(productName);
  if (!product) return null;
  return { ...product, available: product.stock > 0 };
}

export function bundleTotal(items) {
  const lines = [];
  const unknown = [];

  for (const item of items) {
    const product = searchProduct(item.productName);
    if (!product) {
      unknown.push(item.productName);
      continue;
    }
    const quantity = item.quantity ?? 1;
    lines.push({
      name: product.name,
      quantity,
      unitPrice: product.price,
      subtotal: product.price * quantity,
      stock: product.stock,
      available: product.stock >= quantity,
    });
  }

  if (unknown.length > 0) return { unknown, lines, total: null };

  return {
    unknown,
    lines,
    total: lines.reduce((sum, line) => sum + line.subtotal, 0),
  };
}
