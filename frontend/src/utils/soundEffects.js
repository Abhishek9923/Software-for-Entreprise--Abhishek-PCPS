// Web Audio API Synthesizer for Zero-Asset Instant Sound Effects

let audioCtx = null;
let soundEnabled = localStorage.getItem('banana_sound_enabled') !== 'false';

function getAudioContext() {
    if (!audioCtx && typeof window !== 'undefined') {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
            audioCtx = new AudioContext();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

export const isSoundEnabled = () => soundEnabled;

export const toggleSound = () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem('banana_sound_enabled', String(soundEnabled));
    return soundEnabled;
};

// Play a pleasant tone
function playTone(freq, type, duration, delay = 0, gainLevel = 0.15) {
    if (!soundEnabled) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        setTimeout(() => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, ctx.currentTime);

            gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start();
            osc.stop(ctx.currentTime + duration);
        }, delay * 1000);
    } catch (e) {
        // Audio might be blocked until user interaction
    }
}

// Sound effects:
export const playCorrectSound = () => {
    // Joyful ascending arpeggio (C5 -> E5 -> G5 -> C6)
    playTone(523.25, 'triangle', 0.2, 0, 0.2);
    playTone(659.25, 'triangle', 0.2, 0.08, 0.2);
    playTone(783.99, 'triangle', 0.25, 0.16, 0.2);
    playTone(1046.50, 'triangle', 0.45, 0.24, 0.25);
};

export const playWrongSound = () => {
    // Low double buzz
    playTone(220, 'sawtooth', 0.18, 0, 0.12);
    playTone(180, 'sawtooth', 0.25, 0.15, 0.15);
};

export const playClickSound = () => {
    playTone(800, 'sine', 0.04, 0, 0.08);
};

export const playHintSound = () => {
    // Magic sparkle
    playTone(700, 'sine', 0.15, 0, 0.1);
    playTone(950, 'sine', 0.15, 0.06, 0.12);
    playTone(1200, 'sine', 0.2, 0.12, 0.14);
};

export const playStreakSound = () => {
    // Fanfare burst
    playTone(587.33, 'triangle', 0.15, 0, 0.2);
    playTone(739.99, 'triangle', 0.15, 0.1, 0.2);
    playTone(880.00, 'triangle', 0.35, 0.2, 0.25);
};
