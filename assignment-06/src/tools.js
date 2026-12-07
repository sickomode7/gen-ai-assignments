import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { bundleTotal, checkStock, filterProducts, searchProduct } from './catalog.js';

const inr = (value) => `INR ${value.toLocaleString('en-IN')}`;

function logTool(name, input, result) {
  console.log(`[tool] ${name}(${JSON.stringify(input)}) -> ${result}`);
}

function describeProduct(product) {
  const ram = product.ram ? `, ${product.ram} RAM` : '';
  const stock = product.stock > 0 ? `in stock (${product.stock})` : 'out of stock';
  return `${product.name} (${product.category}${ram}): ${inr(product.price)}, ${stock}`;
}

export const searchProductTool = tool(
  ({ productName }) => {
    const product = searchProduct(productName);
    const answer = product
      ? describeProduct(product)
      : `No store product matched "${productName}".`;
    logTool('search_product', { productName }, answer);
    return answer;
  },
  {
    name: 'search_product',
    description:
      'Look up one product in the store catalogue by name and return its exact price, RAM and stock. Use for "price of X" and "is X available".',
    schema: z.object({
      productName: z.string().min(1).describe('Product name as the customer wrote it, e.g. "MacBook Air".'),
    }),
  },
);

export const filterProductsTool = tool(
  ({ category, maxPrice, minRamGB }) => {
    const matches = filterProducts({ category, maxPrice, minRamGB });
    const filters = [
      `category ${category}`,
      maxPrice !== undefined ? `price <= ${inr(maxPrice)}` : null,
      minRamGB !== undefined ? `RAM >= ${minRamGB}GB` : null,
    ].filter(Boolean).join(', ');

    const answer =
      matches.length > 0
        ? `Products matching ${filters}: ${matches.map(describeProduct).join('; ')}.`
        : `No store products match ${filters}.`;

    logTool('filter_products', { category, maxPrice, minRamGB }, answer);
    return answer;
  },
  {
    name: 'filter_products',
    description:
      'List store products in a category, optionally capped by an inclusive maximum price and a minimum RAM in GB. Returns stock for every match, including out-of-stock items.',
    schema: z.object({
      category: z.string().min(1).describe('Category to filter, e.g. "laptop" or "accessories".'),
      maxPrice: z
        .number()
        .finite()
        .nonnegative()
        .optional()
        .describe('Inclusive maximum price in INR.'),
      minRamGB: z
        .number()
        .finite()
        .positive()
        .optional()
        .describe('Minimum RAM in GB. Accessories without RAM are excluded when this is set.'),
    }),
  },
);

export const checkStockTool = tool(
  ({ productName }) => {
    const product = checkStock(productName);
    const answer = product
      ? `${product.name} is ${product.available ? `in stock (${product.stock} units)` : 'out of stock (0 units)'} at ${inr(product.price)}.`
      : `No store product matched "${productName}".`;
    logTool('check_stock', { productName }, answer);
    return answer;
  },
  {
    name: 'check_stock',
    description:
      'Check whether a named store product is currently available and how many units remain. Use before calling something purchasable.',
    schema: z.object({
      productName: z.string().min(1).describe('Product name to check.'),
    }),
  },
);

export const calculateBundleTool = tool(
  ({ items, budget }) => {
    const result = bundleTotal(items);

    if (result.unknown.length > 0) {
      const answer = `Unknown store product${result.unknown.length === 1 ? '' : 's'}: ${result.unknown.join(', ')}. No total calculated.`;
      logTool('calculate_bundle', { items, budget }, answer);
      return answer;
    }

    const lines = result.lines
      .map(
        (line) =>
          `${line.name} x${line.quantity} at ${inr(line.unitPrice)} = ${inr(line.subtotal)}${line.available ? '' : ' (only ' + line.stock + ' in stock)'}`,
      )
      .join('; ');

    let answer = `Bundle: ${lines}. Combined total: ${inr(result.total)}.`;
    if (budget !== undefined) {
      answer +=
        result.total <= budget
          ? ` This is within the ${inr(budget)} budget, with ${inr(budget - result.total)} left.`
          : ` This exceeds the ${inr(budget)} budget by ${inr(result.total - budget)}.`;
    }

    logTool('calculate_bundle', { items, budget }, answer);
    return answer;
  },
  {
    name: 'calculate_bundle',
    description:
      'Calculate the combined store price of several products and quantities, optionally against a budget. Use for "laptop plus accessories" totals instead of adding prices yourself.',
    schema: z.object({
      items: z
        .array(
          z.object({
            productName: z.string().min(1),
            quantity: z.number().int().positive().max(99).optional(),
          }),
        )
        .min(1),
      budget: z.number().finite().nonnegative().optional().describe('Optional budget in INR to compare against.'),
    }),
  },
);

export const catalogTools = [
  searchProductTool,
  filterProductsTool,
  checkStockTool,
  calculateBundleTool,
];
