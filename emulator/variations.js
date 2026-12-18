'use strict';

const variationKeys = ['productVariations', 'ProductVariations', 'variations', 'Variations'];
const attributeKeys = ['productAttributes', 'ProductAttributes', 'attributes', 'Attributes'];
const idKeys = ['id', 'Id', 'variationId', 'VariationId'];
const valuesKeys = ['attributeValues', 'AttributeValues', 'attributes', 'Attributes'];
const maxCombinations = 48;

function first(data, keys) {
  return keys.map(key => data[key]).find(value => value != null);
}

function rowsOf(product) {
  const rows = first(product, variationKeys);
  return Array.isArray(rows) ? rows : [];
}

function variationId(row) {
  return first(row, idKeys);
}

function attributesOf(row) {
  return first(row, valuesKeys);
}

function quantityOf(row) {
  const val = first(row, ['stock', 'Stock']);
  if (typeof val !== 'number' && (typeof val !== 'string' || !val.trim())) return NaN;
  const quantity = Number(val);
  return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : NaN;
}

function withQuantity(row, quantity) {
  const key = row.stock !== undefined ? 'stock' : row.Stock !== undefined ? 'Stock' : 'stock';
  return {...row, [key]: quantity};
}

function totalStock(rows) {
  return rows.reduce((total, row) => total + quantityOf(row), 0);
}

function isVariable(product) {
  const type = first(product, ['productType', 'ProductType', 'type', 'Type']);
  return rowsOf(product).length !== 0 || String(type ?? '').toLowerCase() === 'variable';
}

function cents(value) {
  if (!Number.isFinite(value) || value < 0) return NaN;
  const amount = Math.round((value + Number.EPSILON) * 100);
  return Number.isSafeInteger(amount) && amount / 100 === value ? amount : NaN;
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function keyFor(map) {
  return JSON.stringify(Object.entries(map).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

function proposedVariations(before, input, fail, fields) {
  if (!record(input)) fail('invalid-argument', 'Variation definition required');
  fields(input, ['attributes', 'rows']);
  const {attributes, rows} = input;
  if (!Array.isArray(attributes) || attributes.length < 1 || attributes.length > 4 ||
      !Array.isArray(rows) || rows.length < 1 || rows.length > maxCombinations) {
    fail('invalid-argument', 'Unsupported attribute or variation count');
  }
  const allowed = new Map();
  let combinations = 1;
  const parsedAttributes = attributes.map(attribute => {
    if (!record(attribute)) fail('invalid-argument', 'Invalid attribute');
    fields(attribute, ['name', 'values']);
    const name = typeof attribute.name === 'string' ? attribute.name.trim() : '';
    if (!name || name.length > 48 || ['__proto__', 'constructor', 'prototype'].includes(name) ||
        allowed.has(name) || !Array.isArray(attribute.values) ||
        attribute.values.length < 1 || attribute.values.length > 12) {
      fail('invalid-argument', 'Duplicate or invalid attribute');
    }
    const values = attribute.values.map(raw => {
      const value = typeof raw === 'string' ? raw.trim() : '';
      if (!value || value.length > 48) fail('invalid-argument', 'Invalid option');
      return value;
    });
    const distinct = new Set(values);
    if (distinct.size !== values.length) fail('invalid-argument', 'Duplicate option');
    allowed.set(name, distinct);
    combinations *= values.length;
    return {name, values};
  });
  if (combinations > maxCombinations) fail('invalid-argument', 'Too many combinations');

  const oldRows = rowsOf(before);
  const oldById = new Map(oldRows.map(row => [variationId(row), row]));
  if (oldRows.length !== oldById.size) fail('failed-precondition', 'Stored variation IDs are ambiguous');
  const seen = new Set(), skus = new Set(), combinationsSeen = new Set(), openings = [];
  const parsedRows = rows.map(row => {
    if (!record(row)) fail('invalid-argument', 'Invalid variation');
    fields(row, ['id','sku','price','salePrice','attributeValues','openingStock']);
    const {id, price, salePrice, attributeValues} = row;
    const sku = typeof row.sku === 'string' ? row.sku.trim() : '';
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id) ||
        seen.has(id) || !sku || sku.length > 100 || skus.has(sku)) {
      fail('invalid-argument', 'Duplicate or invalid variation ID or SKU');
    }
    if (!record(attributeValues) || Object.keys(attributeValues).length !== allowed.size ||
        Object.entries(attributeValues).some(([name, value]) => !allowed.get(name)?.has(value))) {
      fail('invalid-argument', 'Variation choices must match the declared attributes');
    }
    const combination = keyFor(attributeValues);
    if (combinationsSeen.has(combination)) fail('invalid-argument', 'Duplicate variation combination');
    const prior = oldById.get(id);
    if (prior && (!record(attributesOf(prior)) || keyFor(attributesOf(prior)) !== combination)) {
      fail('failed-precondition', 'Published combinations cannot change');
    }
    if (prior && Object.hasOwn(row, 'openingStock')) fail('invalid-argument', 'Use an inventory movement for existing stock');
    const stock = prior ? quantityOf(prior) : row.openingStock;
    const regularCents = cents(price), saleCents = cents(salePrice);
    if (!Number.isSafeInteger(stock) || stock < 0 || !Number.isSafeInteger(regularCents) ||
        !Number.isSafeInteger(saleCents) || (saleCents !== 0 && saleCents >= regularCents) ||
        (stock > 0 && regularCents === 0)) fail('invalid-argument', 'Invalid variation price or stock');
    seen.add(id); skus.add(sku); combinationsSeen.add(combination);
    if (!prior) openings.push({variationId:id, quantity:stock});
    const updated = {...prior, id, sku, price:regularCents / 100, salePrice:saleCents / 100, attributeValues};
    if (prior) {
      for (const [key, aliases] of Object.entries({sku:['SKU','Sku'], price:['Price'], salePrice:['SalePrice']})) {
        for (const alias of aliases) {
          if (Object.hasOwn(prior, alias)) updated[alias] = updated[key];
        }
      }
    } else updated.stock = stock;
    return updated;
  });
  if (oldRows.some(row => !seen.has(variationId(row)))) fail('failed-precondition', 'Published variations cannot be removed');
  if (!Number.isSafeInteger(totalStock(parsedRows))) fail('invalid-argument', 'Variation totals exceed the safe quantity range');
  return {attributes:parsedAttributes, rows:parsedRows, openings};
}

function writeAliases(product, next, keys, value) {
  next[keys[0]] = value;
  for (const key of keys.slice(1)) {
    if (Object.hasOwn(product, key)) next[key] = value;
  }
}

module.exports = {variationKeys, attributeKeys, first, rowsOf, variationId, attributesOf,
  quantityOf, withQuantity, totalStock, isVariable, cents, proposedVariations, writeAliases};
