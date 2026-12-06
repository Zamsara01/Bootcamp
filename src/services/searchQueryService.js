const dictionary = require('../config/automotiveSynonyms.json');

const STOPWORDS = new Set([
  'de', 'del', 'el', 'la', 'los', 'las', 'que', 'para', 'con', 'en',
  'un', 'una', 'unos', 'unas', 'y', 'o', 'por', 'al', 'se', 'su', 'pieza',
]);

const SEARCH_WEIGHTS = {
  EXACT_SKU_REF: 120,
  EXACT_NAME: 100,
  EXACT_BRAND: 85,
  PARTIAL_NAME_ALL_TOKENS: 55,
  PARTIAL_FIELD_FRAGMENT: 35,
  TRGM_MAX: 28,
  SEMANTIC_PER_TERM: 18,
  SEMANTIC_MAX: 30,
  MIN_THRESHOLD: 12,
};

function normalizeText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function singularizeSpanish(token) {
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s')) return token.slice(0, -1);
  return token;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function textSimilarity(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  if (nb.includes(na) || na.includes(nb)) return 1;
  const wordsB = nb.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const wordsA = na.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (wordsA.length === 0 || wordsB.length === 0) return 0;

  let best = 0;
  for (const wa of wordsA) {
    const sa = singularizeSpanish(wa);
    for (const wb of wordsB) {
      const sb = singularizeSpanish(wb);
      const maxLen = Math.max(sa.length, sb.length);
      if (maxLen === 0) continue;
      const sim = 1 - levenshtein(sa, sb) / maxLen;
      if (sim > best) best = sim;
    }
  }
  return Number(best.toFixed(4));
}

function expandSearchQuery(rawQuery) {
  const cleanQuery = normalizeText(rawQuery);
  if (!cleanQuery) {
    return { cleanQuery: '', tokens: [], singularTokens: [], expandedTerms: [], isFunctionalQuery: false };
  }

  const rawTokens = cleanQuery.split(/[^a-z0-9-]+/).filter((t) => t.length >= 2);
  const tokens = [...new Set(rawTokens.filter((t) => !STOPWORDS.has(t)))];
  const effectiveTokens = tokens.length > 0 ? tokens : rawTokens;
  const singularTokens = effectiveTokens.map((t) => singularizeSpanish(t));
  const expandedSet = new Set();
  let isFunctionalQuery = false;

  // 1. Sinónimos por token y frase
  for (const tk of tokens) {
    const singular = singularizeSpanish(tk);
    for (const key of [tk, singular]) {
      const syns = dictionary.synonyms[key];
      if (Array.isArray(syns)) {
        for (const s of syns) expandedSet.add(normalizeText(s));
      }
    }
  }
  if (dictionary.synonyms[cleanQuery]) {
    for (const s of dictionary.synonyms[cleanQuery]) expandedSet.add(normalizeText(s));
  }

  // 2. Conceptos funcionales / semánticos
  for (const concept of dictionary.functionalConcepts || []) {
    const matchedPattern = concept.patterns.some((pat) => {
      const np = normalizeText(pat);
      return cleanQuery.includes(np) || textSimilarity(np, cleanQuery) >= 0.72;
    });
    if (matchedPattern) {
      isFunctionalQuery = true;
      for (const term of concept.terms) expandedSet.add(normalizeText(term));
    }
  }

  for (const tk of tokens) expandedSet.delete(tk);
  expandedSet.delete(cleanQuery);

  return {
    cleanQuery,
    tokens: effectiveTokens,
    singularTokens,
    expandedTerms: [...expandedSet],
    isFunctionalQuery,
  };
}

/**
 * Evalúa relevancia y extrae términos coincidentes + tipo de coincidencia ('exacta' | 'parcial' | 'relacionada').
 */
function classifyAndHighlightMatch(product, searchCtx, dbScore = null) {
  if (!searchCtx || !searchCtx.cleanQuery) {
    return { relevancia_score: 0, tipo_coincidencia: null, terminos_coincidentes: [] };
  }

  const q = searchCtx.cleanQuery;
  const sku = normalizeText(product.sku);
  const ref = normalizeText(product.referencia_fabricante);
  const nombre = normalizeText(product.producto);
  const marca = normalizeText(product.marca);
  const cat = normalizeText(product.categoria);
  const compat = normalizeText(product.compatibilidad);
  const espec = normalizeText(product.especificacion);
  const fullBlob = `${sku} ${ref} ${nombre} ${marca} ${cat} ${compat} ${espec}`;

  let score = 0;
  let tipo = 'relacionada';
  const matchedTerms = new Set();

  if (sku === q || (ref && ref === q)) {
    score += SEARCH_WEIGHTS.EXACT_SKU_REF;
    tipo = 'exacta';
    matchedTerms.add(q);
  } else if (nombre === q) {
    score += SEARCH_WEIGHTS.EXACT_NAME;
    tipo = 'exacta';
    matchedTerms.add(q);
  } else if (marca === q) {
    score += SEARCH_WEIGHTS.EXACT_BRAND;
    tipo = 'exacta';
    matchedTerms.add(q);
  }

  // Coincidencia parcial por tokens en distinto orden o fragmentos de referencia
  const tokenHits = searchCtx.tokens.filter((tk) => {
    const sing = singularizeSpanish(tk);
    return fullBlob.includes(tk) || fullBlob.includes(sing);
  });

  if (searchCtx.tokens.length > 0 && tokenHits.length === searchCtx.tokens.length) {
    score += SEARCH_WEIGHTS.PARTIAL_NAME_ALL_TOKENS;
    if (tipo !== 'exacta') tipo = 'parcial';
    tokenHits.forEach((t) => matchedTerms.add(t));
  } else if (
    (!searchCtx.isFunctionalQuery && tokenHits.length > 0) ||
    (ref && ref.includes(q)) ||
    sku.includes(q) ||
    nombre.includes(q)
  ) {
    score += SEARCH_WEIGHTS.PARTIAL_FIELD_FRAGMENT;
    if (tipo !== 'exacta') tipo = 'parcial';
    if (tokenHits.length > 0) tokenHits.forEach((t) => matchedTerms.add(t));
    else matchedTerms.add(q);
  }

  // Similitud textual (errores ortográficos / variaciones)
  if (!searchCtx.isFunctionalQuery && tipo !== 'exacta') {
    const maxSim = Math.max(
      textSimilarity(q, nombre),
      textSimilarity(q, marca),
      textSimilarity(q, ref),
      textSimilarity(q, cat)
    );
    if (maxSim >= 0.62) {
      score += Math.round(maxSim * SEARCH_WEIGHTS.TRGM_MAX);
      if (tipo === 'relacionada') tipo = 'parcial';
      if (matchedTerms.size === 0) matchedTerms.add(q);
    }
  }

  // Sinónimos y búsqueda semántica/funcional
  let semanticScore = 0;
  for (const term of searchCtx.expandedTerms) {
    if (fullBlob.includes(term)) {
      semanticScore += SEARCH_WEIGHTS.SEMANTIC_PER_TERM;
      matchedTerms.add(term);
    }
  }
  score += Math.min(SEARCH_WEIGHTS.SEMANTIC_MAX, semanticScore);

  const finalScore = dbScore !== null ? Math.max(score, Number(dbScore)) : score;
  return {
    relevancia_score: Number(finalScore.toFixed(2)),
    tipo_coincidencia: tipo,
    terminos_coincidentes: [...matchedTerms],
  };
}

module.exports = {
  SEARCH_WEIGHTS,
  normalizeText,
  singularizeSpanish,
  textSimilarity,
  expandSearchQuery,
  classifyAndHighlightMatch,
};
