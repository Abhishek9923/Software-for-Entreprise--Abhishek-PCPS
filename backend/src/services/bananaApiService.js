/**
 * Marc Conrad Banana API Interoperability Service
 *
 * Interoperability Theme (CIS046-3):
 * Encapsulates communication between this Node.js/Express application and
 * Marc Conrad's external PHP-based Banana web service:
 *   Endpoint: https://marcconrad.com/uob/banana/api.php?out=json
 *   Protocol: HTTPS / REST GET returning JSON (`{ question: "<png-url>", solution: <int> }`)
 *
 * Responsibilities:
 * - Protocol & DTO normalization (converts external PHP JSON payload into internal domain model)
 * - Timeout & retry resilience (prevents external latency from hanging our server)
 * - Strict schema validation before passing data downstream
 * - Deterministic local fallback with telemetry event emission when offline
 *
 * External API Attribution:
 * Marc Conrad, University of Bedfordshire - Banana API (https://marcconrad.com/uob/banana/doc.php)
 * HTTP Client Library: Axios (https://axios-http.com/)
 */

const axios = require('axios');
const { EVENTS, gameEventBus } = require('../events/gameEventBus');

const BANANA_API_URL = 'https://marcconrad.com/uob/banana/api.php?out=json';
const REQUEST_TIMEOUT_MS = 4000;

const FALLBACK_QUESTIONS = [
    {
        question: 'https://www.sanfoh.com/uob/banana/data/t2d443522cdd22b41877d433a69n77.png',
        solution: 7
    },
    {
        question: 'https://www.sanfoh.com/uob/banana/data/t2d6b18466c43301e0f9943042en95.png',
        solution: 5
    },
    {
        question: 'https://www.sanfoh.com/uob/banana/data/t4ddfc14f7b2e3aaef105156a5en32.png',
        solution: 2
    },
    {
        question: 'https://www.sanfoh.com/uob/banana/data/t7b545d6257d0794957e8fa134fn49.png',
        solution: 9
    }
];

let lastInteropTelemetry = {
    endpoint: BANANA_API_URL,
    protocol: 'HTTPS / JSON',
    upstreamStack: 'PHP Web Service (marcconrad.com)',
    lastStatus: 'untested',
    lastLatencyMs: null,
    lastCheckedAt: null
};

/**
 * Validates and normalizes the external Banana API JSON payload.
 * @param {unknown} rawData
 * @returns {{ question: string, solution: number } | null}
 */
function normalizeBananaPayload(rawData) {
    if (!rawData || typeof rawData !== 'object') return null;
    const { question, solution } = rawData;

    if (typeof question !== 'string' || !question.startsWith('http')) {
        return null;
    }

    const parsedSolution = Number.parseInt(solution, 10);
    if (!Number.isInteger(parsedSolution) || parsedSolution < 0 || parsedSolution > 99) {
        return null;
    }

    return {
        question: question.trim(),
        solution: parsedSolution
    };
}

/**
 * Fetches a new puzzle from the external Banana API with retry and fallback.
 * @param {{ disableExternal?: boolean }} [options]
 * @returns {Promise<{ question: string, solution: number, source: string, latencyMs: number }>}
 */
async function fetchPuzzleFromBananaApi(options = {}) {
    const startMs = Date.now();
    const maxAttempts = options.disableExternal ? 0 : 2;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const response = await axios.get(BANANA_API_URL, {
                timeout: REQUEST_TIMEOUT_MS,
                headers: {
                    Accept: 'application/json',
                    'User-Agent': 'BananaMathEnterpriseClient/1.2'
                }
            });

            const normalized = normalizeBananaPayload(response.data);
            if (normalized) {
                const latencyMs = Date.now() - startMs;
                lastInteropTelemetry = {
                    ...lastInteropTelemetry,
                    lastStatus: 'online',
                    lastLatencyMs: latencyMs,
                    lastCheckedAt: new Date().toISOString()
                };
                return {
                    ...normalized,
                    source: 'marc-conrad-api',
                    latencyMs
                };
            }
            lastError = new Error('Malformed payload from external Banana API');
        } catch (err) {
            lastError = err;
        }
    }

    const latencyMs = Date.now() - startMs;
    const fallback = FALLBACK_QUESTIONS[Math.floor(Math.random() * FALLBACK_QUESTIONS.length)];

    lastInteropTelemetry = {
        ...lastInteropTelemetry,
        lastStatus: 'fallback',
        lastLatencyMs: latencyMs,
        lastCheckedAt: new Date().toISOString()
    };

    if (!options.disableExternal) {
        gameEventBus.publish(EVENTS.API_FALLBACK_USED, {
            reason: lastError ? lastError.message : 'External API unavailable',
            fallbackQuestion: fallback.question
        });
    }

    return {
        question: fallback.question,
        solution: fallback.solution,
        source: 'local-fallback',
        latencyMs
    };
}

function getInteropTelemetry() {
    return { ...lastInteropTelemetry };
}

module.exports = {
    BANANA_API_URL,
    FALLBACK_QUESTIONS,
    normalizeBananaPayload,
    fetchPuzzleFromBananaApi,
    getInteropTelemetry
};
