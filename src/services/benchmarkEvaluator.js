const { matchAgainstBenchmark } = require('./autopartBenchmarkService');

/**
 * Evalúa el motor de comparación contra un conjunto etiquetado de casos.
 * Calcula Top-1 Accuracy, Top-5 Accuracy, Precision, Recall, F1 por categoría y matriz de confusión.
 */
function evaluateBenchmark(evalCases, catalogProducts) {
  let top1Hits = 0;
  let top5Hits = 0;
  const confusionMatrix = {};
  const categoryStats = {};

  const ensureCat = (cat) => {
    const key = cat || 'No reconocida';
    if (!categoryStats[key]) {
      categoryStats[key] = { tp: 0, fp: 0, fn: 0, support: 0 };
    }
    if (!confusionMatrix[key]) {
      confusionMatrix[key] = {};
    }
    return key;
  };

  for (const item of evalCases) {
    const expectedSku = item.expected_sku || null;
    const expectedCat = ensureCat(item.expected_categoria);
    categoryStats[expectedCat].support += 1;

    const matches = matchAgainstBenchmark(item.ai_observation, catalogProducts);
    const top1 = matches[0] || null;
    const predictedCat = ensureCat(top1 ? top1.categoria : 'No reconocida');

    confusionMatrix[expectedCat][predictedCat] = (confusionMatrix[expectedCat][predictedCat] || 0) + 1;

    if (expectedSku) {
      if (top1 && top1.sku === expectedSku) top1Hits += 1;
      if (matches.some((m) => m.sku === expectedSku)) top5Hits += 1;
    } else if (!top1) {
      // Caso negativo (pieza no perteneciente / no reconocida)
      top1Hits += 1;
      top5Hits += 1;
    }

    if (predictedCat === expectedCat) {
      categoryStats[expectedCat].tp += 1;
    } else {
      categoryStats[expectedCat].fn += 1;
      categoryStats[predictedCat].fp += 1;
    }
  }

  const total = evalCases.length || 1;
  const perCategory = {};
  let macroPrecision = 0;
  let macroRecall = 0;
  let macroF1 = 0;
  const categories = Object.keys(categoryStats);

  for (const cat of categories) {
    const { tp, fp, fn, support } = categoryStats[cat];
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    perCategory[cat] = {
      support,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1_score: Number(f1.toFixed(4)),
    };
    macroPrecision += precision;
    macroRecall += recall;
    macroF1 += f1;
  }

  const catCount = categories.length || 1;
  return {
    total_cases: evalCases.length,
    top1_accuracy: Number((top1Hits / total).toFixed(4)),
    top5_accuracy: Number((top5Hits / total).toFixed(4)),
    macro_precision: Number((macroPrecision / catCount).toFixed(4)),
    macro_recall: Number((macroRecall / catCount).toFixed(4)),
    macro_f1_score: Number((macroF1 / catCount).toFixed(4)),
    per_category: perCategory,
    confusion_matrix: confusionMatrix,
  };
}

module.exports = { evaluateBenchmark };
